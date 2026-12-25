<?php
/**
 * Dream Desk · Android home-screen widget feed. A read-only summary of today (to-dos, next calendar event,
 * meditation, workout, money) behind a private link: /wp-json/dwd/v1/widget?k=TOKEN. Regenerating the
 * link in Dream Desk → Connections turns the old one off.
 */
defined( 'ABSPATH' ) || exit;

function dwdw_token( $new = false ) {
	$t = (string) get_option( 'dwdw_token', '' );
	if ( $new || ! preg_match( '/^[a-f0-9]{40}$/', $t ) ) {
		$t = bin2hex( random_bytes( 20 ) );
		update_option( 'dwdw_token', $t, false );
	}
	return $t;
}
function dwdw_url() {
	return add_query_arg( 'k', dwdw_token(), rest_url( 'dwd/v1/widget' ) );
}

/** Minutes since midnight for "7:35 PM" (or -1). */
function dwdw_mins( $t ) {
	return preg_match( '/^\s*(\d{1,2})(?::(\d{2}))?\s*([AaPp])/', (string) $t, $m ) ? ( (int) $m[1] % 12 + ( 'p' === strtolower( $m[3] ) ? 12 : 0 ) ) * 60 + (int) ( $m[2] ?? 0 ) : -1;
}

function dwdw_summary() {
	$T     = wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) );
	$now   = (int) wp_date( 'G', null, new DateTimeZone( 'America/New_York' ) ) * 60 + (int) wp_date( 'i', null, new DateTimeZone( 'America/New_York' ) );
	$short = function ( $d ) { return wp_date( 'M j', strtotime( $d . ' 12:00:00' ) ); };
	$out   = array( 'date' => $T, 'label' => wp_date( 'l, M j', null, new DateTimeZone( 'America/New_York' ) ), 'at' => wp_date( 'g:i A', null, new DateTimeZone( 'America/New_York' ) ), 'open' => home_url( '/desk/#home' ) );

	// To-dos: work + personal, without routines (workouts, meditation) and calendar events.
	$items = array();
	if ( function_exists( 'dwdc_task' ) && defined( 'DWDC_TASK' ) ) {
		foreach ( get_posts( array( 'post_type' => DWDC_TASK, 'post_status' => 'private', 'posts_per_page' => -1 ) ) as $p ) {
			$t = dwdc_task( $p );
			if ( empty( $t['done'] ) ) {
				$items[] = array( 'text' => (string) $t['text'], 'due' => (string) ( $t['due'] ?? '' ), 'time' => (string) ( $t['time'] ?? '' ), 'k' => 'w' );
			}
		}
	}
	$pe     = function_exists( 'dwdpe_get_local' ) ? dwdpe_get_local() : ( function_exists( 'dwdpe_get' ) ? dwdpe_get() : array( 'todos' => array() ) );
	$events = array();
	foreach ( (array) ( $pe['todos'] ?? array() ) as $t ) {
		if ( ! empty( $t['done'] ) ) {
			continue;
		}
		if ( ! empty( $t['gevent'] ) ) {
			$events[] = $t;
			continue;
		}
		if ( in_array( $t['source'] ?? '', array( 'Fitness', 'Mindfulness' ), true ) ) {
			continue;
		}
		$items[] = array( 'text' => preg_replace( '/^\s*[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]\s*/u', '', (string) $t['text'] ), 'due' => (string) ( $t['due'] ?? '' ), 'time' => (string) ( $t['time'] ?? '' ), 'k' => 'p' );
	}
	$over  = array_values( array_filter( $items, function ( $x ) use ( $T ) { return $x['due'] && $x['due'] < $T; } ) );
	$today = array_values( array_filter( $items, function ( $x ) use ( $T ) { return $x['due'] === $T; } ) );
	$next  = array_values( array_filter( $items, function ( $x ) use ( $T ) { return $x['due'] > $T; } ) );
	$sort  = function ( $a, $b ) { return strcmp( $a['due'] . sprintf( '%05d', dwdw_mins( $a['time'] ) + 1 ), $b['due'] . sprintf( '%05d', dwdw_mins( $b['time'] ) + 1 ) ); };
	usort( $over, $sort );
	usort( $today, $sort );
	usort( $next, $sort );
	$top = array();
	foreach ( array_merge( $over, $today, $next ) as $x ) {
		if ( count( $top ) >= 40 ) {
			break;
		}
		$top[] = array( 'text' => $x['text'], 'when' => $x['due'] < $T ? 'Overdue' : ( $x['due'] === $T ? ( $x['time'] ? $x['time'] : 'Today' ) : $short( $x['due'] ) ), 'late' => $x['due'] && $x['due'] < $T, 'work' => 'w' === $x['k'] );
	}
	$out['todos'] = array( 'overdue' => count( $over ), 'today' => count( $today ), 'open' => count( $items ), 'top' => $top );

	// Next calendar event (today, still to come, or the next day that has one).
	usort( $events, function ( $a, $b ) { return strcmp( ( $a['due'] ?? '' ) . sprintf( '%05d', dwdw_mins( $a['time'] ?? '' ) + 1 ), ( $b['due'] ?? '' ) . sprintf( '%05d', dwdw_mins( $b['time'] ?? '' ) + 1 ) ); } );
	foreach ( $events as $e ) {
		$d = (string) ( $e['due'] ?? '' );
		if ( $d < $T || ( $d === $T && dwdw_mins( $e['time'] ?? '' ) > -1 && dwdw_mins( $e['time'] ) < $now ) ) {
			continue;
		}
		$out['event'] = array( 'title' => preg_replace( '/^\s*[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]\s*/u', '', (string) $e['text'] ), 'when' => ( $d === $T ? 'Today' : wp_date( 'D, M j', strtotime( $d . ' 12:00:00' ) ) ) . ( ! empty( $e['time'] ) ? ' · ' . $e['time'] . ( ! empty( $e['ltz'] ) ? ' ' . $e['ltz'] : '' ) : '' ) );
		break;
	}

	// Meditation: done today, and the streak.
	if ( function_exists( 'dwdmind_log' ) ) {
		$L      = dwdmind_log();
		$streak = 0;
		$d      = isset( $L[ $T ] ) ? $T : gmdate( 'Y-m-d', strtotime( $T . ' -1 day' ) );
		while ( isset( $L[ $d ] ) ) {
			$streak++;
			$d = gmdate( 'Y-m-d', strtotime( $d . ' -1 day' ) );
		}
		$out['meditation'] = array( 'done' => isset( $L[ $T ] ), 'min' => isset( $L[ $T ] ) ? (string) $L[ $T ]['min'] : '', 'streak' => $streak );
	}

	// Workout: today's, a walk day, or the countdown to the start.
	if ( function_exists( 'dwdfit_plan' ) ) {
		$P = dwdfit_plan();
		$w = dwdfit_workout_on( $T );
		if ( $T < $P['start'] ) {
			$days           = (int) round( ( strtotime( $P['start'] ) - strtotime( $T ) ) / DAY_IN_SECONDS );
			$out['workout'] = array( 'kind' => 'soon', 'text' => 'Starts ' . $short( $P['start'] ), 'sub' => $days . ' day' . ( 1 === $days ? '' : 's' ) . ' to go' );
		} elseif ( $w ) {
			$done           = ! empty( dwdfit_done_map()[ $T ] );
			$out['workout'] = array( 'kind' => $done ? 'done' : 'lift', 'text' => $w['name'], 'sub' => $done ? 'Done' : count( $w['ex'] ) . ' exercises' );
		} else {
			$out['workout'] = array( 'kind' => 'walk', 'text' => 'Walk 25–30 min', 'sub' => 'Rest day' );
		}
	}

	// Money: bank (checking + savings), owed by clients, made this month. Same rules as Home.
	$bal  = get_option( 'dwdpl_balances', array() );
	$bank = null;
	foreach ( (array) ( $bal['accounts'] ?? array() ) as $a ) {
		if ( preg_match( '/checking|savings|money market|cd|depository/i', (string) ( $a['type'] ?? '' ) ) ) {
			$bank = (float) $bank + (float) ( isset( $a['available'] ) && null !== $a['available'] ? $a['available'] : ( $a['current'] ?? 0 ) );
		}
	}
	$owed = 0;
	if ( function_exists( 'dwdc_contact' ) && defined( 'DWDC_CONTACT' ) ) {
		foreach ( get_posts( array( 'post_type' => DWDC_CONTACT, 'post_status' => 'private', 'posts_per_page' => -1 ) ) as $p ) {
			$c = dwdc_contact( $p );
			$b = (float) preg_replace( '/[^\d.]/', '', (string) ( $c['balance'] ?? '' ) );
			if ( $b > 0 && ( in_array( $c['list'] ?? '', array( 'active', 'limbo', 'hold' ), true ) || ( 'complete' === ( $c['list'] ?? '' ) && ! empty( $c['owedopen'] ) ) ) ) {
				$owed += $b;
			}
		}
	}
	$made         = function_exists( 'dwdmm_made_month' ) ? dwdmm_made_month() : array( 'total' => 0 );
	$out['money'] = array( 'bank' => null === $bank ? null : round( $bank, 2 ), 'owed' => round( $owed, 2 ), 'month' => round( (float) ( $made['total'] ?? 0 ), 2 ), 'month_label' => wp_date( 'M', null, new DateTimeZone( 'America/New_York' ) ) );
	return $out;
}

add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/widget', array(
		'methods'             => 'GET',
		'permission_callback' => function ( $r ) {
			$k = (string) $r->get_param( 'k' );
			return '' !== $k && hash_equals( dwdw_token(), $k );
		},
		'callback'            => function () {
			$r = rest_ensure_response( dwdw_summary() );
			$r->header( 'Cache-Control', 'no-store, private' );
			return $r;
		},
	) );
	// Dream Desk → Connections: show the link, or make a new one (the old one stops working).
	register_rest_route( 'dwd/v1', '/crm/widget-link', array(
		array( 'methods' => 'GET', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function () { return array( 'url' => dwdw_url(), 'apk' => home_url( '/dream-desk-widget.apk' ) ); } ),
		array( 'methods' => 'POST', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function () { dwdw_token( true ); return array( 'url' => dwdw_url(), 'apk' => home_url( '/dream-desk-widget.apk' ) ); } ),
	) );
} );

// The widget app's install file, served from the plugin (only to a signed-in admin).
add_action( 'init', function () {
	if ( '/dream-desk-widget.apk' !== strtok( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), '?' ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		return;
	}
	$f = DWDP_DIR . 'assets/widget/dream-desk-widget.apk';
	if ( ! current_user_can( 'manage_options' ) ) {
		auth_redirect();
	}
	if ( ! file_exists( $f ) ) {
		status_header( 404 );
		exit;
	}
	nocache_headers();
	header( 'Content-Type: application/vnd.android.package-archive' );
	header( 'Content-Disposition: attachment; filename="dream-desk-widget.apk"' );
	header( 'Content-Length: ' . filesize( $f ) );
	readfile( $f ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	exit;
}, 1 );
