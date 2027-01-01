<?php
/**
 * PinDrop (pindrop.page) review links, made automatically.
 *
 * PinDrop shows no API keys in its app, so Dream Desk signs in the same way coding agents do: OAuth
 * (dynamic client registration + PKCE) against PinDrop's MCP server, then calls its
 * pindrop_create_project tool. Mike clicks "Connect PinDrop" once; the refresh token keeps it connected.
 */
defined( 'ABSPATH' ) || exit;

define( 'DWDPD_AUTH', 'https://www.pindrop.page/api/auth/oauth2' );
define( 'DWDPD_MCP', 'https://mcp.pindrop.page/mcp' );

function dwdpd_cfg() { return (array) get_option( 'dwdpd_oauth', array() ); }
function dwdpd_ready() { $c = dwdpd_cfg(); return ! empty( $c['refresh'] ) || ! empty( $c['access'] ); }
function dwdpd_redirect() { return rest_url( 'dwd/v1/pindrop-callback' ); }

/** Register Dream Desk as an OAuth client once (PinDrop allows dynamic registration). */
function dwdpd_client() {
	$c = dwdpd_cfg();
	if ( ! empty( $c['client_id'] ) && ( $c['redirect'] ?? '' ) === dwdpd_redirect() ) {
		return $c['client_id'];
	}
	$r = wp_remote_post( DWDPD_AUTH . '/register', array(
		'timeout' => 30,
		'headers' => array( 'Content-Type' => 'application/json' ),
		'body'    => wp_json_encode( array(
			'client_name'                => 'Dream Desk',
			'redirect_uris'              => array( dwdpd_redirect() ),
			'grant_types'                => array( 'authorization_code', 'refresh_token' ),
			'response_types'             => array( 'code' ),
			'token_endpoint_auth_method' => 'none',
			'scope'                      => 'pindrop offline_access',
		) ),
	) );
	if ( is_wp_error( $r ) ) {
		return $r;
	}
	$j = json_decode( (string) wp_remote_retrieve_body( $r ), true );
	if ( empty( $j['client_id'] ) ) {
		return new WP_Error( 'dwdpd_reg', 'PinDrop didn’t register Dream Desk' . ( ! empty( $j['error_description'] ) ? ': ' . $j['error_description'] : ( ! empty( $j['message'] ) ? ': ' . $j['message'] : '.' ) ) );
	}
	$c['client_id'] = $j['client_id'];
	$c['secret']    = (string) ( $j['client_secret'] ?? '' );
	$c['redirect']  = dwdpd_redirect();
	update_option( 'dwdpd_oauth', $c, false );
	return $c['client_id'];
}

function dwdpd_b64( $raw ) { return rtrim( strtr( base64_encode( $raw ), '+/', '-_' ), '=' ); }

function dwdpd_token_call( $params ) {
	$c = dwdpd_cfg();
	$params['client_id'] = $c['client_id'] ?? '';
	if ( ! empty( $c['secret'] ) ) {
		$params['client_secret'] = $c['secret'];
	}
	$r = wp_remote_post( DWDPD_AUTH . '/token', array( 'timeout' => 30, 'body' => $params ) );
	if ( is_wp_error( $r ) ) {
		return $r;
	}
	$j = json_decode( (string) wp_remote_retrieve_body( $r ), true );
	if ( empty( $j['access_token'] ) ) {
		return new WP_Error( 'dwdpd_tok', 'PinDrop sign-in failed' . ( ! empty( $j['error_description'] ) ? ': ' . $j['error_description'] : ( ! empty( $j['error'] ) ? ': ' . $j['error'] : '.' ) ) );
	}
	$c['access']  = $j['access_token'];
	$c['expires'] = time() + (int) ( $j['expires_in'] ?? 3600 ) - 60;
	if ( ! empty( $j['refresh_token'] ) ) {
		$c['refresh'] = $j['refresh_token'];
	}
	update_option( 'dwdpd_oauth', $c, false );
	return $c['access'];
}

function dwdpd_access( $force = false ) {
	$c = dwdpd_cfg();
	if ( ! $force && ! empty( $c['access'] ) && (int) ( $c['expires'] ?? 0 ) > time() ) {
		return $c['access'];
	}
	if ( empty( $c['refresh'] ) ) {
		return new WP_Error( 'dwdpd_off', 'Connect PinDrop first.', array( 'needs_key' => true ) );
	}
	return dwdpd_token_call( array( 'grant_type' => 'refresh_token', 'refresh_token' => $c['refresh'], 'resource' => 'https://mcp.pindrop.page/mcp' ) );
}

/** One MCP JSON-RPC request (Streamable HTTP: the answer may come as JSON or as an SSE stream). */
function dwdpd_rpc( $method, $params, $sid = '', $retry = true ) {
	$tok = dwdpd_access();
	if ( is_wp_error( $tok ) ) {
		return $tok;
	}
	$h = array( 'Authorization' => 'Bearer ' . $tok, 'Content-Type' => 'application/json', 'Accept' => 'application/json, text/event-stream', 'MCP-Protocol-Version' => '2025-06-18' );
	if ( $sid ) {
		$h['Mcp-Session-Id'] = $sid;
	}
	$body = array( 'jsonrpc' => '2.0', 'method' => $method, 'params' => (object) $params );
	if ( 0 !== strpos( $method, 'notifications/' ) ) {
		$body['id'] = wp_rand( 1, 999999 );
	}
	$r = wp_remote_post( DWDPD_MCP, array( 'timeout' => 60, 'headers' => $h, 'body' => wp_json_encode( $body ) ) );
	if ( is_wp_error( $r ) ) {
		return $r;
	}
	$code = wp_remote_retrieve_response_code( $r );
	if ( 401 === $code && $retry ) {
		$t = dwdpd_access( true );
		return is_wp_error( $t ) ? $t : dwdpd_rpc( $method, $params, $sid, false );
	}
	if ( 401 === $code || 403 === $code ) {
		return new WP_Error( 'dwdpd_auth', 'PinDrop disconnected Dream Desk. Click Connect PinDrop again.', array( 'needs_key' => true ) );
	}
	$raw = (string) wp_remote_retrieve_body( $r );
	$j   = json_decode( $raw, true );
	if ( ! is_array( $j ) && preg_match_all( '/^data:\s*(.+)$/m', $raw, $m ) ) {
		foreach ( $m[1] as $line ) {
			$x = json_decode( trim( $line ), true );
			if ( is_array( $x ) && ( isset( $x['result'] ) || isset( $x['error'] ) ) ) {
				$j = $x;
			}
		}
	}
	$out = array( 'sid' => (string) wp_remote_retrieve_header( $r, 'mcp-session-id' ), 'code' => $code );
	if ( is_array( $j ) && isset( $j['error'] ) ) {
		return new WP_Error( 'dwdpd_rpc', 'PinDrop: ' . ( $j['error']['message'] ?? 'error' ) );
	}
	$out['result'] = is_array( $j ) ? ( $j['result'] ?? array() ) : array();
	return $out;
}

/** Call one PinDrop tool; returns its result (text parsed as JSON when it is JSON). */
function dwdpd_tool( $name, $args ) {
	$init = dwdpd_rpc( 'initialize', array( 'protocolVersion' => '2025-06-18', 'capabilities' => (object) array(), 'clientInfo' => array( 'name' => 'Dream Desk', 'version' => DWDP_VERSION ) ) );
	if ( is_wp_error( $init ) ) {
		return $init;
	}
	$sid = $init['sid'];
	dwdpd_rpc( 'notifications/initialized', array(), $sid );
	$res = dwdpd_rpc( 'tools/call', array( 'name' => $name, 'arguments' => (object) $args ), $sid );
	if ( is_wp_error( $res ) ) {
		return $res;
	}
	$r = $res['result'];
	if ( ! empty( $r['isError'] ) ) {
		$t = '';
		foreach ( (array) ( $r['content'] ?? array() ) as $c ) {
			$t .= (string) ( $c['text'] ?? '' );
		}
		return new WP_Error( 'dwdpd_tool', 'PinDrop: ' . ( $t ?: 'the request failed' ) );
	}
	$data = $r['structuredContent'] ?? null;
	foreach ( (array) ( $r['content'] ?? array() ) as $c ) {
		$x = json_decode( (string) ( $c['text'] ?? '' ), true );
		$data = $data ?: ( is_array( $x ) ? $x : null );
		if ( ! $data ) {
			$data = array( 'text' => (string) ( $c['text'] ?? '' ) );
		}
	}
	return (array) $data;
}

/** Make (or reuse) a PinDrop project for a staging URL and return the client review link. */
function dwdpd_create( $site, $title ) {
	$d = dwdpd_tool( 'pindrop_create_project', array( 'url' => $site, 'title' => $title ) );
	if ( is_wp_error( $d ) && false !== stripos( $d->get_error_message(), 'url' ) ) { // the tool may name it targetUrl
		$d = dwdpd_tool( 'pindrop_create_project', array( 'targetUrl' => $site, 'title' => $title ) );
	}
	if ( is_wp_error( $d ) ) {
		return $d;
	}
	$link = function_exists( 'dwdc_pindrop_link' ) ? dwdc_pindrop_link( $d ) : '';
	if ( ! $link && preg_match( '#https://(www\.)?pindrop\.page/s/[^\s"\')<>\]]+#', wp_json_encode( $d, JSON_UNESCAPED_SLASHES ), $m ) ) {
		$link = $m[0];
	}
	return $link ? $link : new WP_Error( 'dwdpd_link', 'PinDrop made the project but didn’t return a review link. Open PinDrop to copy it.' );
}

add_action( 'rest_api_init', function () {
	$can = function () { return current_user_can( 'edit_posts' ); };
	// Start: register (once), then send Mike's browser to PinDrop to approve.
	register_rest_route( 'dwd/v1', '/crm/pindrop/connect', array( 'methods' => 'GET', 'permission_callback' => $can, 'callback' => function ( $r ) {
		$cid = dwdpd_client();
		if ( is_wp_error( $cid ) ) {
			wp_die( esc_html( $cid->get_error_message() ) );
		}
		$ver   = dwdpd_b64( random_bytes( 48 ) );
		$state = dwdpd_b64( random_bytes( 24 ) );
		set_transient( 'dwdpd_state_' . $state, array( 'ver' => $ver, 'back' => esc_url_raw( (string) $r->get_param( 'back' ) ) ), 20 * MINUTE_IN_SECONDS );
		$url = DWDPD_AUTH . '/authorize?' . http_build_query( array(
			'response_type'         => 'code',
			'client_id'             => $cid,
			'redirect_uri'          => dwdpd_redirect(),
			'scope'                 => 'pindrop offline_access',
			'state'                 => $state,
			'code_challenge'        => dwdpd_b64( hash( 'sha256', $ver, true ) ),
			'code_challenge_method' => 'S256',
			'resource'              => 'https://mcp.pindrop.page/mcp',
			'prompt'                => 'consent',
		), '', '&', PHP_QUERY_RFC3986 );
		wp_redirect( $url ); // phpcs:ignore WordPress.Security.SafeRedirect
		exit;
	} ) );
	// PinDrop sends the browser back here with a one-time code (checked against the saved state).
	register_rest_route( 'dwd/v1', '/pindrop-callback', array( 'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => function ( $r ) {
		$state = (string) $r->get_param( 'state' );
		$st    = $state ? get_transient( 'dwdpd_state_' . $state ) : false;
		$back  = home_url( '/desk/' );
		if ( ! $st ) {
			wp_die( 'This PinDrop sign-in link has expired. Click Connect PinDrop in Dream Desk again.' );
		}
		delete_transient( 'dwdpd_state_' . $state );
		if ( $r->get_param( 'error' ) ) {
			wp_die( 'PinDrop didn’t connect: ' . esc_html( (string) $r->get_param( 'error_description' ) ?: (string) $r->get_param( 'error' ) ) );
		}
		$t = dwdpd_token_call( array( 'grant_type' => 'authorization_code', 'code' => (string) $r->get_param( 'code' ), 'redirect_uri' => dwdpd_redirect(), 'code_verifier' => $st['ver'], 'resource' => 'https://mcp.pindrop.page/mcp' ) );
		if ( is_wp_error( $t ) ) {
			wp_die( esc_html( $t->get_error_message() ) );
		}
		wp_redirect( ( $st['back'] ?: $back ) . ( false === strpos( (string) $st['back'], '#' ) ? '' : '' ) ); // phpcs:ignore WordPress.Security.SafeRedirect
		exit;
	} ) );
	register_rest_route( 'dwd/v1', '/crm/pindrop', array( 'methods' => 'GET', 'permission_callback' => $can, 'callback' => function () {
		return array( 'ready' => dwdpd_ready() );
	} ) );
} );
