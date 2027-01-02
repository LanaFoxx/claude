<?php
/**
 * Dream Desk · Tax return check. Once a year (after April 15) a to-do asks for last year's tax return from the CPA.
 * Upload it on Income overview; Claude reads the income lines (Schedule C gross receipts and net profit, Form 1040
 * total income and AGI) and they are compared with what Dream Desk counted for that year. The file is stored
 * outside the public web folder and only an admin can open it.
 *
 * GET    /dwd/v1/crm/taxcheck              all years
 * POST   /dwd/v1/crm/taxcheck/2026         upload (file) or { amount } typed in
 * DELETE /dwd/v1/crm/taxcheck/2026
 */
defined( 'ABSPATH' ) || exit;

function dwdtax_dir() {
	$out = dirname( untrailingslashit( ABSPATH ) ) . '/dwd-private';
	if ( ( is_dir( $out ) || @wp_mkdir_p( $out ) ) && is_writable( $out ) ) { // phpcs:ignore WordPress.PHP.NoSilencedErrors
		$dir = $out . '/tax';
	} else {
		$u   = wp_upload_dir();
		$dir = trailingslashit( $u['basedir'] ) . 'dwd-private/tax';
	}
	if ( ! is_dir( $dir ) ) {
		wp_mkdir_p( $dir );
		@file_put_contents( $dir . '/index.php', '<?php // Silence.' ); // phpcs:ignore
		@file_put_contents( $dir . '/.htaccess', "Require all denied\nDeny from all\n" ); // phpcs:ignore
	}
	return $dir;
}

function dwdtax_all() {
	$d = get_option( 'dwdtax_data', array() );
	return is_array( $d ) ? $d : array();
}

/** What Dream Desk counted for a year (same as Income overview). */
function dwdtax_dd( $y ) {
	if ( ! function_exists( 'dwdio_overview' ) ) {
		return null;
	}
	$o = dwdio_overview( (string) $y );
	$t = (array) ( $o['totals'] ?? array() );
	return array( 'total' => (float) ( $o['total'] ?? 0 ), 'web' => (float) ( $t['web']['total'] ?? 0 ), 'mgmt' => (float) ( $t['mgmt']['net'] ?? 0 ), 'mojos' => (float) ( $t['mojos'] ?? 0 ) );
}

/** Ask Claude for the income lines on the return. */
function dwdtax_read( $path, $mime ) {
	if ( ! function_exists( 'dwdc_ai_key' ) || ! dwdc_ai_key() ) {
		return new WP_Error( 'dwdtax_key', 'Add your Claude API key first (open Ask AI and paste it), or type the number in instead.' );
	}
	$data = base64_encode( (string) file_get_contents( $path ) ); // phpcs:ignore
	$doc  = 'application/pdf' === $mime
		? array( 'type' => 'document', 'source' => array( 'type' => 'base64', 'media_type' => 'application/pdf', 'data' => $data ) )
		: array( 'type' => 'image', 'source' => array( 'type' => 'base64', 'media_type' => $mime, 'data' => $data ) );
	$req  = array(
		'model'         => 'claude-opus-5-5',
		'max_tokens'    => 2000,
		'output_config' => array( 'effort' => 'low' ),
		'system'        => 'You read a US tax return (or a page of one) for a freelance web designer and pull out the income figures. Reply with JSON only, no other text: '
			. '{"tax_year": number|null, "gross_receipts": number|null (Schedule C line 1, summed if more than one Schedule C), "net_profit": number|null (Schedule C line 31, summed), '
			. '"total_income": number|null (Form 1040 line 9), "agi": number|null (Form 1040 line 11), "wages": number|null (Form 1040 line 1z), '
			. '"other": [{"label": string, "amount": number}] (other income lines such as 1099 or K-1 income, max 8), "notes": string (one short sentence on anything that affects comparing this to money received, or "")}. '
			. 'Use null for anything not shown. Numbers are plain dollars with no symbols or commas.',
		'messages'      => array( array( 'role' => 'user', 'content' => array( $doc, array( 'type' => 'text', 'text' => 'Pull the income figures from this tax return.' ) ) ) ),
	);
	$res  = wp_remote_post( 'https://api.anthropic.com/v1/messages', array(
		'timeout' => 120,
		'headers' => array( 'x-api-key' => dwdc_ai_key(), 'anthropic-version' => '2026-10-21', 'content-type' => 'application/json' ),
		'body'    => wp_json_encode( $req ),
	) );
	if ( is_wp_error( $res ) ) {
		return $res;
	}
	$body = json_decode( wp_remote_retrieve_body( $res ), true );
	if ( 200 !== wp_remote_retrieve_response_code( $res ) ) {
		return new WP_Error( 'dwdtax_api', $body['error']['message'] ?? 'Claude returned an error.' );
	}
	$text = '';
	foreach ( (array) ( $body['content'] ?? array() ) as $b ) {
		$text .= 'text' === ( $b['type'] ?? '' ) ? $b['text'] : '';
	}
	if ( ! preg_match( '/\{.*\}/s', $text, $m ) || ! is_array( $j = json_decode( $m[0], true ) ) ) {
		return new WP_Error( 'dwdtax_parse', 'Couldn’t read the income lines from that file. Type the number in instead.' );
	}
	$n   = function ( $v ) { return is_numeric( $v ) ? round( (float) $v, 2 ) : null; };
	$oth = array();
	foreach ( array_slice( (array) ( $j['other'] ?? array() ), 0, 8 ) as $o ) {
		if ( is_array( $o ) && is_numeric( $o['amount'] ?? null ) ) {
			$oth[] = array( 'label' => sanitize_text_field( (string) ( $o['label'] ?? '' ) ), 'amount' => round( (float) $o['amount'], 2 ) );
		}
	}
	return array( 'tax_year' => is_numeric( $j['tax_year'] ?? null ) ? (int) $j['tax_year'] : null, 'gross_receipts' => $n( $j['gross_receipts'] ?? null ), 'net_profit' => $n( $j['net_profit'] ?? null ), 'total_income' => $n( $j['total_income'] ?? null ), 'agi' => $n( $j['agi'] ?? null ), 'wages' => $n( $j['wages'] ?? null ), 'other' => $oth, 'notes' => sanitize_text_field( (string) ( $j['notes'] ?? '' ) ) );
}

function dwdtax_resp() {
	$out = array();
	$all = dwdtax_all();
	$now = (int) wp_date( 'Y', null, new DateTimeZone( 'America/New_York' ) );
	$yrs = array_unique( array_merge( array_map( 'intval', array_keys( $all ) ), array( $now - 1 ) ) );
	rsort( $yrs );
	foreach ( $yrs as $y ) {
		$r     = (array) ( $all[ $y ] ?? array() );
		$out[] = array(
			'year'   => $y,
			'dd'     => dwdtax_dd( $y ),
			'file'   => ! empty( $r['file'] ) ? array( 'name' => (string) ( $r['name'] ?? 'Tax return' ), 'url' => home_url( '/dwd-tax-file/' . $y ), 'at' => (string) ( $r['at'] ?? '' ) ) : null,
			'read'   => $r['read'] ?? null,
			'manual' => isset( $r['manual'] ) && '' !== $r['manual'] ? (float) $r['manual'] : null,
			'due'    => $y === $now - 1 && wp_date( 'm-d', null, new DateTimeZone( 'America/New_York' ) ) >= '04-16' && empty( $r ),
		);
	}
	return array( 'years' => $out );
}

/* Each year after April 15: a to-do to upload last year's return (once; ticks itself when it's uploaded). */
function dwdtax_sync_todo() {
	if ( ! function_exists( 'dwdpe_clean' ) || wp_date( 'm-d', null, new DateTimeZone( 'America/New_York' ) ) < '04-16' ) {
		return;
	}
	$y  = (int) wp_date( 'Y', null, new DateTimeZone( 'America/New_York' ) ) - 1;
	$id = 'taxchk' . $y;
	if ( get_option( 'dwdtax_todo' ) === $id ) {
		return;
	}
	update_option( 'dwdtax_todo', $id, false );
	if ( ! empty( dwdtax_all()[ $y ] ) ) {
		return;
	}
	$all = get_option( 'dwdpe_data', array() );
	if ( ! is_array( $all ) ) {
		return;
	}
	foreach ( (array) ( $all['todos'] ?? array() ) as $t ) {
		if ( ( $t['id'] ?? '' ) === $id ) {
			return;
		}
	}
	$all['todos'][] = dwdpe_clean( 'todos', array( 'id' => $id, 'text' => 'Upload your ' . $y . ' tax return from your CPA', 'note' => 'Dream Desk → Income overview → Tax return check. It compares the income on the return with what Dream Desk counted for ' . $y . '.', 'due' => wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) ), 'done' => false, 'tag' => '', 'source' => 'Taxes', 'dirty' => false ) );
	update_option( 'dwdpe_data', $all, false );
}
add_action( 'init', function () {
	if ( current_user_can( 'manage_options' ) ) {
		dwdtax_sync_todo();
	}
}, 42 );

function dwdtax_tick( $y ) {
	$all = get_option( 'dwdpe_data', array() );
	foreach ( (array) ( $all['todos'] ?? array() ) as $i => $t ) {
		if ( ( $t['id'] ?? '' ) === 'taxchk' . $y && empty( $t['done'] ) ) {
			$all['todos'][ $i ]['done']    = true;
			$all['todos'][ $i ]['done_at'] = current_time( 'mysql' );
			update_option( 'dwdpe_data', $all, false );
		}
	}
}

add_action( 'rest_api_init', function () {
	$can = function () { return current_user_can( 'manage_options' ); };
	register_rest_route( 'dwd/v1', '/crm/taxcheck', array( 'methods' => 'GET', 'permission_callback' => $can, 'callback' => 'dwdtax_resp' ) );
	register_rest_route( 'dwd/v1', '/crm/taxcheck/(?P<y>20\d\d)', array(
		array( 'methods' => 'POST', 'permission_callback' => $can, 'callback' => function ( $r ) {
			$y   = (int) $r['y'];
			$all = dwdtax_all();
			$rec = (array) ( $all[ $y ] ?? array() );
			$f   = $r->get_file_params()['file'] ?? null;
			if ( $f && empty( $f['error'] ) && is_uploaded_file( $f['tmp_name'] ) ) {
				$mime = wp_check_filetype_and_ext( $f['tmp_name'], $f['name'] )['type'] ?: '';
				if ( ! in_array( $mime, array( 'application/pdf', 'image/jpeg', 'image/png', 'image/webp' ), true ) ) {
					return new WP_Error( 'dwdtax_type', 'Upload a PDF or a photo (JPG or PNG) of the return.', array( 'status' => 400 ) );
				}
				if ( $f['size'] > 25 * MB_IN_BYTES ) {
					return new WP_Error( 'dwdtax_big', 'That file is over 25 MB. Upload just the first pages (Form 1040 and Schedule C).', array( 'status' => 400 ) );
				}
				$ext  = array( 'application/pdf' => 'pdf', 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp' )[ $mime ];
				$dest = dwdtax_dir() . '/' . $y . '-' . wp_generate_password( 16, false ) . '.' . $ext;
				if ( ! move_uploaded_file( $f['tmp_name'], $dest ) ) {
					return new WP_Error( 'dwdtax_save', 'Couldn’t save the file. Try again.', array( 'status' => 500 ) );
				}
				if ( ! empty( $rec['file'] ) && file_exists( dwdtax_dir() . '/' . $rec['file'] ) ) {
					wp_delete_file( dwdtax_dir() . '/' . $rec['file'] );
				}
				$rec['file'] = basename( $dest );
				$rec['mime'] = $mime;
				$rec['name'] = sanitize_file_name( $f['name'] );
				$rec['at']   = current_time( 'mysql' );
				$read        = dwdtax_read( $dest, $mime );
				$rec['read'] = is_wp_error( $read ) ? null : $read;
				$all[ $y ]   = $rec;
				update_option( 'dwdtax_data', $all, false );
				dwdtax_tick( $y );
				$out = dwdtax_resp();
				if ( is_wp_error( $read ) ) {
					$out['warning'] = $read->get_error_message();
				}
				return $out;
			}
			$p = (array) $r->get_json_params();
			if ( array_key_exists( 'amount', $p ) ) {
				$v             = preg_replace( '/[^\d.]/', '', (string) $p['amount'] );
				$rec['manual'] = '' === $v ? '' : round( (float) $v, 2 );
				$all[ $y ]     = $rec;
				update_option( 'dwdtax_data', $all, false );
				if ( '' !== $v ) {
					dwdtax_tick( $y );
				}
				return dwdtax_resp();
			}
			return new WP_Error( 'dwdtax_none', 'Choose a file to upload.', array( 'status' => 400 ) );
		} ),
		array( 'methods' => 'DELETE', 'permission_callback' => $can, 'callback' => function ( $r ) {
			$y   = (int) $r['y'];
			$all = dwdtax_all();
			if ( ! empty( $all[ $y ]['file'] ) && file_exists( dwdtax_dir() . '/' . $all[ $y ]['file'] ) ) {
				wp_delete_file( dwdtax_dir() . '/' . $all[ $y ]['file'] );
			}
			unset( $all[ $y ] );
			update_option( 'dwdtax_data', $all, false );
			return dwdtax_resp();
		} ),
	) );
} );

// The uploaded return, only for a signed-in admin.
add_action( 'init', function () {
	if ( ! preg_match( '#^/dwd-tax-file/(20\d\d)$#', strtok( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), '?' ), $m ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		return;
	}
	if ( ! current_user_can( 'manage_options' ) ) {
		auth_redirect();
	}
	$rec = (array) ( dwdtax_all()[ (int) $m[1] ] ?? array() );
	$f   = ! empty( $rec['file'] ) ? dwdtax_dir() . '/' . basename( $rec['file'] ) : '';
	if ( ! $f || ! file_exists( $f ) ) {
		status_header( 404 );
		exit;
	}
	nocache_headers();
	header( 'Content-Type: ' . ( $rec['mime'] ?? 'application/pdf' ) );
	header( 'Content-Disposition: inline; filename="' . ( $rec['name'] ?? 'tax-return.pdf' ) . '"' );
	header( 'X-Robots-Tag: noindex' );
	readfile( $f ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	exit;
}, 1 );
