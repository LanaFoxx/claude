<?php
/**
 * Weekly payment check: looks for money that may have been logged twice on a project.
 *
 * A pair is flagged when two payments on the same project have the same amount, are within 14 days of each
 * other, and at least one of them has no real PayPal/Stripe transaction number (it came from Paid, an email,
 * an old import or a hand entry). Two payments that both have real transaction numbers are real money and are
 * never flagged. Upwork is left out (it's handled by hand).
 *
 * Each pair is raised once, as a to-do on the project. Nothing is ever changed or removed automatically.
 * "Paid more than the price" is deliberately not checked: extra work and hosting make that normal.
 */
defined( 'ABSPATH' ) || exit;

function dwdpc_find() {
	$ref  = function ( $r ) { return function_exists( 'dwds_generic_ref' ) ? dwds_generic_ref( $r ) : ( '' === trim( (string) $r ) ); };
	$num  = function ( $v ) { return round( (float) preg_replace( '/[^\d.]/', '', (string) $v ), 2 ); };
	$skip = array( 'open', 'void', 'draft', 'failed', 'uncollectible', 'held', 'refunded' );
	$out  = array();
	foreach ( get_posts( array( 'post_type' => DWDC_CONTACT, 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => '_dwdc_payments' ) ) as $id ) {
		$pays = get_post_meta( $id, '_dwdc_payments', true );
		if ( ! is_array( $pays ) || count( $pays ) < 2 ) {
			continue;
		}
		$ps = array_values( array_filter( $pays, function ( $p ) use ( $skip ) {
			return is_array( $p ) && 'Upwork' !== ( $p['source'] ?? '' ) && ! in_array( strtolower( (string) ( $p['status'] ?? 'paid' ) ), $skip, true ) && strtotime( (string) ( $p['date'] ?? '' ) );
		} ) );
		// Paid invoices (PayPal/Stripe) by amount: as many same-amount payments as paid invoices are real money (e.g. a 50% deposit and a 50% final).
		$inv = array();
		foreach ( (array) get_post_meta( $id, '_dwdc_invoices', true ) as $v ) {
			if ( is_array( $v ) && 'paid' === strtolower( (string) ( $v['status'] ?? '' ) ) ) {
				$k         = (string) $num( $v['amount'] ?? 0 );
				$inv[ $k ] = ( $inv[ $k ] ?? 0 ) + 1;
			}
		}
		$n = count( $ps );
		for ( $i = 0; $i < $n; $i++ ) {
			for ( $j = $i + 1; $j < $n; $j++ ) {
				$a = $ps[ $i ];
				$b = $ps[ $j ];
				if ( $num( $a['amount'] ?? 0 ) <= 0 || $num( $a['amount'] ?? 0 ) !== $num( $b['amount'] ?? 0 ) ) {
					continue;
				}
				if ( abs( strtotime( $a['date'] ) - strtotime( $b['date'] ) ) > 14 * DAY_IN_SECONDS ) {
					continue;
				}
				$same = count( array_filter( $ps, function ( $p ) use ( $num, $a ) { return $num( $p['amount'] ?? 0 ) === $num( $a['amount'] ?? 0 ); } ) );
				if ( ( $inv[ (string) $num( $a['amount'] ) ] ?? 0 ) >= $same ) {
					continue; // each of these payments has its own paid invoice
				}
				if ( ! $ref( $a['ref'] ?? '' ) && ! $ref( $b['ref'] ?? '' ) ) {
					continue; // both have real transaction numbers: two real payments
				}
				$d     = array( substr( (string) $a['date'], 0, 10 ), substr( (string) $b['date'], 0, 10 ) );
				sort( $d );
				$out[] = array( 'id' => (int) $id, 'name' => html_entity_decode( get_the_title( $id ), ENT_QUOTES, 'UTF-8' ), 'amount' => $num( $a['amount'] ), 'a' => $a, 'b' => $b, 'sig' => $id . ':' . $num( $a['amount'] ) . ':' . implode( ':', $d ) );
			}
		}
	}
	return $out;
}

/** Runs the check and adds a to-do for each pair not raised before. Returns what it found. */
function dwdpc_run() {
	$raised = (array) get_option( 'dwdpc_raised', array() );
	$found  = dwdpc_find();
	$new    = 0;
	foreach ( $found as $f ) {
		if ( isset( $raised[ $f['sig'] ] ) ) {
			continue;
		}
		$fmt = function ( $p ) { return wp_date( 'M j, Y', strtotime( (string) $p['date'] ) ) . ' (' . ( $p['source'] ?? '' ) . ( ! empty( $p['note'] ) ? ', ' . $p['note'] : '' ) . ')'; };
		if ( function_exists( 'dwdc_add_task' ) ) {
			dwdc_add_task( sprintf( 'Possible double payment on %s: $%s on %s and again on %s. If it was only paid once, remove one on the project page and choose "It\'s a duplicate". If both are real, just tick this off.', $f['name'], number_format( $f['amount'], $f['amount'] == (int) $f['amount'] ? 0 : 2 ), $fmt( $f['a'] ), $fmt( $f['b'] ) ), $f['id'], current_time( 'Y-m-d' ) );
		}
		$raised[ $f['sig'] ] = current_time( 'Y-m-d' );
		$new++;
	}
	update_option( 'dwdpc_raised', $raised, false );
	update_option( 'dwdpc_last', array( 'date' => current_time( 'mysql' ), 'found' => count( $found ), 'new' => $new ), false );
	return array( 'found' => count( $found ), 'new' => $new, 'pairs' => array_map( function ( $f ) { return array( 'project' => $f['name'], 'amount' => $f['amount'], 'dates' => array( $f['a']['date'], $f['b']['date'] ), 'refs' => array( $f['a']['ref'] ?? '', $f['b']['ref'] ?? '' ) ); }, $found ) );
}

/**
 * "Check bank" on a "Possible double payment" to-do: looks for each of the two payments as its own deposit in the
 * bank feed (Plaid, dwdbk_get). Two separate deposits of that amount near the two dates means both are real: the
 * to-do is ticked off, the pair is never raised again, and a note goes on the project. One deposit means it was
 * probably logged twice (nothing is removed: Michael decides). PayPal and Stripe payments with real transaction
 * numbers count as confirmed without a deposit (PayPal transfers to the bank in lumps).
 */
function dwdpc_verify( $task ) {
	$task = (int) $task;
	if ( ! $task || ( defined( 'DWDC_TASK' ) && DWDC_TASK !== get_post_type( $task ) ) ) {
		return new WP_Error( 'dwdpc', 'That to-do is gone.', array( 'status' => 404 ) );
	}
	$text = html_entity_decode( (string) get_the_title( $task ), ENT_QUOTES, 'UTF-8' );
	$pid  = (int) get_post_meta( $task, '_dwdc_contact', true );
	if ( ! preg_match( '/\$([\d,]+(?:\.\d+)?) on (\w{3} \d{1,2}, \d{4}) \(([^,)]*)[^)]*\) and again on (\w{3} \d{1,2}, \d{4}) \(([^,)]*)/u', $text, $m ) || ! $pid ) {
		return new WP_Error( 'dwdpc', 'This to-do isn’t a double payment check.', array( 'status' => 400 ) );
	}
	$amt  = round( (float) str_replace( ',', '', $m[1] ), 2 );
	$ds   = array( gmdate( 'Y-m-d', strtotime( $m[2] ) ), gmdate( 'Y-m-d', strtotime( $m[4] ) ) );
	$srcs = array( trim( $m[3] ), trim( $m[5] ) );
	$num  = function ( $v ) { return round( (float) preg_replace( '/[^\d.]/', '', (string) $v ), 2 ); };
	// The two logged payments, as stored on the project.
	$pays = array();
	foreach ( (array) get_post_meta( $pid, '_dwdc_payments', true ) as $p ) {
		if ( is_array( $p ) && $num( $p['amount'] ?? 0 ) === $amt && in_array( substr( (string) ( $p['date'] ?? '' ), 0, 10 ), $ds, true ) ) {
			$pays[] = $p;
		}
	}
	if ( count( $pays ) < 2 ) {
		return array( 'verdict' => 'gone', 'msg' => 'One of these payments is no longer on the project, so there’s nothing left to fix. You can tick this off.' );
	}
	$bank   = function_exists( 'dwdbk_get' ) ? dwdbk_get()['tx'] : array();
	$latest = '';
	foreach ( $bank as $t ) {
		$latest = max( $latest, (string) ( $t['date'] ?? '' ) );
	}
	$used  = array();
	$found = array();
	foreach ( array( 0, 1 ) as $i ) {
		$p   = $pays[ $i ];
		$d   = substr( (string) $p['date'], 0, 10 );
		$ref = (string) ( $p['ref'] ?? '' );
		$real = in_array( $p['source'] ?? '', array( 'PayPal', 'Stripe' ), true ) && function_exists( 'dwds_generic_ref' ) && ! dwds_generic_ref( $ref );
		if ( $real ) {
			$found[ $i ] = array( 'date' => $d, 'desc' => ( $p['source'] ?? '' ) . ' transaction ' . $ref, 'amt' => $amt );
			continue;
		}
		$best = null;
		foreach ( $bank as $k => $t ) {
			if ( isset( $used[ $k ] ) || abs( (float) ( $t['amt'] ?? 0 ) - $amt ) > 0.01 ) {
				continue;
			}
			$gap = ( strtotime( (string) $t['date'] ) - strtotime( $d ) ) / DAY_IN_SECONDS;
			if ( $gap < -2 || $gap > 5 ) {
				continue;
			}
			if ( null === $best || abs( $gap ) < $best[1] ) {
				$best = array( $k, abs( $gap ) );
			}
		}
		if ( $best ) {
			$used[ $best[0] ] = 1;
			$found[ $i ]      = array( 'date' => $bank[ $best[0] ]['date'], 'desc' => (string) $bank[ $best[0] ]['desc'], 'amt' => $amt );
		}
	}
	$money = '$' . number_format( $amt, $amt == (int) $amt ? 0 : 2 );
	$fd    = function ( $d ) { return wp_date( 'M j', strtotime( $d . ' 12:00:00' ) ); };
	$list  = array_values( $found );
	if ( 2 === count( $found ) ) {
		$why = 'Confirmed both are real: ' . implode( ' and ', array_map( function ( $x ) use ( $fd ) { return $fd( $x['date'] ) . ' (' . $x['desc'] . ')'; }, $list ) ) . '.';
		update_post_meta( $task, '_dwdc_done', '1' );
		update_post_meta( $task, '_dwdc_done_at', current_time( 'mysql' ) );
		$raised = (array) get_option( 'dwdpc_raised', array() );
		foreach ( dwdpc_find() as $f ) {
			if ( $f['id'] === $pid && $f['amount'] === $amt ) {
				$raised[ $f['sig'] ] = 'ok';
			}
		}
		update_option( 'dwdpc_raised', $raised, false );
		$notes   = get_post_meta( $pid, '_dwdc_notes', true );
		$notes   = is_array( $notes ) ? $notes : array();
		$notes[] = array( 'date' => current_time( 'mysql', true ), 'text' => 'Double payment check: two separate ' . $money . ' payments. ' . $why );
		update_post_meta( $pid, '_dwdc_notes', $notes );
		return array( 'verdict' => 'both', 'done' => true, 'found' => $list, 'msg' => 'Both payments are real. I found two separate ' . $money . ' deposits: ' . implode( ' and ', array_map( function ( $x ) use ( $fd ) { return $fd( $x['date'] ) . ' (' . $x['desc'] . ')'; }, $list ) ) . '. Nothing to fix, so I ticked this off.' );
	}
	$later = max( $ds );
	if ( '' === $latest || $latest < $later ) {
		return array( 'verdict' => 'unknown', 'found' => $list, 'msg' => 'Your bank feed only runs to ' . ( $latest ? $fd( $latest ) : 'no date yet' ) . ', so I can’t check the ' . $fd( $later ) . ' payment yet. Refresh the bank balance and try again.' );
	}
	if ( 1 === count( $found ) ) {
		$miss = isset( $found[0] ) ? 1 : 0;
		return array( 'verdict' => 'one', 'found' => $list, 'msg' => 'Only one ' . $money . ' deposit reached your bank (' . $fd( $list[0]['date'] ) . ', ' . $list[0]['desc'] . '). The ' . $fd( substr( (string) $pays[ $miss ]['date'], 0, 10 ) ) . ' (' . ( $pays[ $miss ]['source'] ?? '' ) . ') entry looks like a duplicate: remove it on the project page and choose "It’s a duplicate".' );
	}
	return array( 'verdict' => 'none', 'found' => array(), 'msg' => 'Neither ' . $money . ' payment shows up as a deposit in your bank feed. It may have been paid another way (cash, check, PayPal balance), so check the project before removing anything.' );
}

add_action( 'dwdpc_weekly', 'dwdpc_run' );
add_action( 'init', function () {
	// Already checked with Mike (Nov 18, 2026): both are real payments, so never raise them.
	if ( ! get_option( 'dwdpc_seeded' ) ) {
		$raised = (array) get_option( 'dwdpc_raised', array() );
		foreach ( dwdpc_find() as $f ) {
			if ( in_array( $f['name'], array( 'Soar Growth Consulting LLC', 'Brenda Siebert' ), true ) ) {
				$raised[ $f['sig'] ] = 'ok';
			}
		}
		update_option( 'dwdpc_raised', $raised, false );
		update_option( 'dwdpc_seeded', 1, false );
	}
	if ( ! wp_next_scheduled( 'dwdpc_weekly' ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'weekly', 'dwdpc_weekly' );
	}
}, 40 );

add_action( 'rest_api_init', function () {
	// POST { task }: check a "Possible double payment" to-do against the bank feed (dwdpc_verify).
	register_rest_route( 'dwd/v1', '/crm/paycheck/verify', array( 'methods' => 'POST', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function ( $r ) { return dwdpc_verify( (int) $r->get_param( 'task' ) ); } ) );
	// GET: what the check sees right now (changes nothing).
	register_rest_route( 'dwd/v1', '/crm/paycheck', array( 'methods' => 'GET', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function () {
		$raised = (array) get_option( 'dwdpc_raised', array() );
		return array( 'last' => get_option( 'dwdpc_last' ), 'next' => wp_next_scheduled( 'dwdpc_weekly' ) ? wp_date( 'c', wp_next_scheduled( 'dwdpc_weekly' ) ) : null, 'pairs' => array_map( function ( $f ) use ( $raised ) { return array( 'project' => $f['name'], 'amount' => $f['amount'], 'dates' => array( $f['a']['date'], $f['b']['date'] ), 'refs' => array( $f['a']['ref'] ?? '', $f['b']['ref'] ?? '' ), 'raised' => $raised[ $f['sig'] ] ?? null ); }, dwdpc_find() ) );
	} ) );
} );
