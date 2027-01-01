<?php
/**
 * Dream Desk · Claude connector. Lets the Claude app read Dream Desk directly (no browser, no computer left on):
 * today's to-dos and calendar, projects and leads, clients, client emails, meetings and the money pages.
 *
 * It is a small MCP server (Model Context Protocol, "Streamable HTTP", JSON answers) on one private link:
 *   /wp-json/dwd/v1/mcp/TOKEN
 * In Claude: Customize → Connectors → Add custom connector → paste the link (no sign-in). The link is the key, so
 * it is shown only in Dream Desk → Connections, and "make a new link" there turns the old one off at once.
 *
 * Read-only: every tool here looks things up. Nothing in Dream Desk can be changed through this link.
 * It reuses the Ask assistant's lookups (ask.php), so passwords, keys and tokens are left out the same way.
 */
defined( 'ABSPATH' ) || exit;

function dwdmcp_token( $new = false ) {
	$t = (string) get_option( 'dwdmcp_token', '' );
	if ( $new || ! preg_match( '/^[a-f0-9]{48}$/', $t ) ) {
		$t = bin2hex( random_bytes( 24 ) );
		update_option( 'dwdmcp_token', $t, false );
	}
	return $t;
}
function dwdmcp_url() {
	return rest_url( 'dwd/v1/mcp/' . dwdmcp_token() );
}
/** For Connections: the link and when Claude last used it. */
function dwdmcp_status() {
	$last = (int) get_option( 'dwdmcp_last', 0 );
	return array( 'url' => dwdmcp_url(), 'last' => $last ? wp_date( 'M j \a\t g:i A', $last, new DateTimeZone( 'America/New_York' ) ) : '' );
}

/** JSON text for Claude: keys, tokens and scripts removed, cut to a sensible size. */
function dwdmcp_json( $v, $max = 80000 ) {
	if ( function_exists( 'dwdc_ai_scrub' ) ) {
		$v = dwdc_ai_scrub( $v );
	}
	$j = (string) wp_json_encode( $v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );
	return strlen( $j ) > $max ? mb_strcut( $j, 0, $max ) . ' …(cut: ask for something narrower to see the rest)' : $j;
}

/** One of the Ask assistant's lookups, as an array (or [ 'error' => … ]). */
function dwdmcp_lookup( $name, $in ) {
	if ( ! function_exists( 'dwdc_ai_read' ) ) {
		return array( 'error' => 'That part of Dream Desk is not available.' );
	}
	$raw = (string) dwdc_ai_read( $name, (array) $in );
	if ( 0 !== strpos( $raw, 'DATA: ' ) ) {
		return array( 'error' => trim( (string) preg_replace( '/^Error:\s*/', '', $raw ) ) );
	}
	$d = json_decode( substr( $raw, 6 ), true );
	return is_array( $d ) ? $d : array( 'error' => 'That answer was too long to read in one go. Ask for something narrower.' );
}

/** Minutes since midnight for "7:35 PM" (or -1). */
function dwdmcp_mins( $t ) {
	return preg_match( '/^\s*(\d{1,2})(?::(\d{2}))?\s*([AaPp])/', (string) $t, $m ) ? ( (int) $m[1] % 12 + ( 'p' === strtolower( $m[3] ) ? 12 : 0 ) ) * 60 + (int) ( $m[2] ?? 0 ) : -1;
}

/** Open to-dos, work and personal together, soonest first. Calendar events and the daily routines are left out. */
function dwdmcp_todo_rows() {
	$rows = array();
	if ( function_exists( 'dwdc_task' ) && defined( 'DWDC_TASK' ) ) {
		foreach ( get_posts( array( 'post_type' => DWDC_TASK, 'post_status' => 'private', 'posts_per_page' => -1 ) ) as $p ) {
			$t = dwdc_task( $p );
			if ( ! is_array( $t ) || ! empty( $t['done'] ) ) {
				continue;
			}
			$rows[] = array(
				'todo_id' => (int) $t['id'],
				'text'    => (string) $t['text'],
				'due'     => (string) ( $t['due'] ?? '' ),
				'time'    => (string) ( $t['time'] ?? '' ),
				'list'    => 'work',
				'project' => ! empty( $t['contact'] ) ? html_entity_decode( (string) get_the_title( (int) $t['contact'] ), ENT_QUOTES, 'UTF-8' ) : '',
			);
		}
	}
	$pe = function_exists( 'dwdpe_get_local' ) ? dwdpe_get_local() : ( function_exists( 'dwdpe_get' ) ? dwdpe_get() : array() );
	foreach ( (array) ( $pe['todos'] ?? array() ) as $t ) {
		if ( ! is_array( $t ) || ! empty( $t['done'] ) || ! empty( $t['gevent'] ) || in_array( $t['source'] ?? '', array( 'Fitness', 'Mindfulness' ), true ) ) {
			continue;
		}
		$rows[] = array(
			'text' => trim( (string) preg_replace( '/^\s*[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]\s*/u', '', (string) ( $t['text'] ?? '' ) ) ),
			'due'  => (string) ( $t['due'] ?? '' ),
			'time' => (string) ( $t['time'] ?? '' ),
			'list' => 'personal',
			'kind' => ! empty( $t['gtask'] ) ? 'Google Task' : '',
		);
	}
	usort( $rows, function ( $a, $b ) {
		$ka = ( '' === $a['due'] ? '9999-99-99' : $a['due'] ) . sprintf( '%05d', dwdmcp_mins( $a['time'] ) + 1 );
		$kb = ( '' === $b['due'] ? '9999-99-99' : $b['due'] ) . sprintf( '%05d', dwdmcp_mins( $b['time'] ) + 1 );
		return strcmp( $ka, $kb );
	} );
	return array_map( function ( $r ) { return array_filter( $r, function ( $v ) { return '' !== $v; } ); }, $rows );
}

/** "What do I have to do today": to-dos, today's calendar and meetings, unread client emails, workout, money. */
function dwdmcp_today() {
	$tz  = new DateTimeZone( 'America/New_York' );
	$T   = wp_date( 'Y-m-d', null, $tz );
	$wk  = gmdate( 'Y-m-d', strtotime( $T . ' +7 days' ) );
	$out = array(
		'today'    => wp_date( 'l, F j, Y', null, $tz ),
		'time_now' => wp_date( 'g:i A', null, $tz ) . ' Eastern',
	);

	$over = array();
	$due  = array();
	$next = array();
	$none = 0;
	foreach ( dwdmcp_todo_rows() as $r ) {
		$d = (string) ( $r['due'] ?? '' );
		if ( '' === $d ) {
			$none++;
		} elseif ( $d < $T ) {
			$over[] = $r;
		} elseif ( $d === $T ) {
			$due[] = $r;
		} elseif ( $d <= $wk ) {
			$next[] = $r;
		}
	}
	$out['todos'] = array(
		'overdue'             => $over,
		'due_today'           => $due,
		'coming_next_7_days'  => array_slice( $next, 0, 30 ),
		'open_without_a_date' => $none,
		'note'                => 'Overdue and due today are what needs doing today. get_todos lists every open to-do.',
	);

	$cal = dwdmcp_lookup( 'get_calendar', array( 'from' => $T, 'to' => $T ) );
	if ( empty( $cal['error'] ) ) {
		// To-dos are listed above: keep the calendar to events, meetings, birthdays and reminders with a time.
		$out['calendar_today'] = array_values( array_filter( (array) ( $cal['items'] ?? array() ), function ( $x ) {
			return 0 !== strpos( (string) ( $x['kind'] ?? '' ), 'business to-do' ) && ( 'personal to-do / reminder' !== ( $x['kind'] ?? '' ) || ! empty( $x['time'] ) ) && 'Google Task' !== ( $x['kind'] ?? '' );
		} ) );
		$out['calendar_note']  = 'The same meeting can appear twice (personal calendar sync and work meeting): same time means one meeting.';
	}

	$mail = dwdmcp_lookup( 'get_emails', array( 'unread_only' => true, 'limit' => 15 ) );
	if ( empty( $mail['error'] ) ) {
		$out['unread_client_emails'] = array(
			'count'  => (int) ( $mail['found'] ?? 0 ),
			'emails' => array_map( function ( $x ) {
				return array( 'client_or_project' => (string) ( $x['client_or_project'] ?? '' ), 'from' => (string) ( $x['from'] ?? '' ), 'subject' => (string) ( $x['subject'] ?? '' ), 'date' => (string) ( $x['date'] ?? '' ) );
			}, (array) ( $mail['emails'] ?? array() ) ),
		);
	}

	if ( function_exists( 'dwdw_summary' ) ) {
		$w = dwdw_summary();
		foreach ( array( 'workout', 'meditation', 'money' ) as $k ) {
			if ( isset( $w[ $k ] ) ) {
				$out[ $k ] = $w[ $k ];
			}
		}
		if ( isset( $out['money'] ) ) {
			$out['money']['note'] = 'bank = checking + savings, owed = still owed by clients, month = money made this month.';
		}
	}
	return $out;
}

/** Find projects, leads and clients by a name, person, company, email or website. */
function dwdmcp_search( $q ) {
	$q = strtolower( trim( (string) $q ) );
	if ( '' === $q || ! function_exists( 'dwdc_contact' ) || ! defined( 'DWDC_CONTACT' ) ) {
		return array( 'error' => '' === $q ? 'Give a name or a few words to look for.' : 'The CRM is not available.' );
	}
	$words = array_filter( preg_split( '/\s+/', $q ) );
	$hit   = function ( $hay ) use ( $words ) {
		$hay = strtolower( $hay );
		foreach ( $words as $w ) {
			if ( false === strpos( $hay, $w ) ) {
				return false;
			}
		}
		return true;
	};
	$projects = array();
	foreach ( get_posts( array( 'post_type' => DWDC_CONTACT, 'post_status' => 'private', 'posts_per_page' => -1 ) ) as $p ) {
		$c = dwdc_contact( $p );
		if ( ! is_array( $c ) || ! $hit( implode( ' ', array( $c['name'] ?? '', $c['person'] ?? '', $c['company'] ?? '', $c['email'] ?? '', $c['website'] ?? '' ) ) ) ) {
			continue;
		}
		$projects[] = array_filter( array(
			'project_id' => (int) $c['id'],
			'project'    => (string) ( $c['name'] ?? '' ),
			'list'       => (string) ( $c['list'] ?? '' ),
			'person'     => (string) ( $c['person'] ?? '' ),
			'company'    => (string) ( $c['company'] ?? '' ),
			'email'      => (string) ( $c['email'] ?? '' ),
			'phone'      => (string) ( $c['phone'] ?? '' ),
			'next_step'  => (string) ( $c['next'] ?? '' ),
			'deadline'   => (string) ( $c['deadline'] ?? '' ),
			'owed'       => (string) ( $c['balance'] ?? '' ),
		), function ( $v ) { return '' !== $v && 0 !== $v; } );
	}
	$clients = array();
	if ( function_exists( 'dwdc_client' ) && defined( 'DWDC_CLIENT' ) ) {
		foreach ( get_posts( array( 'post_type' => DWDC_CLIENT, 'post_status' => 'private', 'posts_per_page' => -1 ) ) as $p ) {
			$k = dwdc_client( $p );
			if ( ! is_array( $k ) || ! $hit( implode( ' ', array( $k['name'] ?? '', $k['company'] ?? '', $k['email'] ?? '' ) ) ) ) {
				continue;
			}
			$clients[] = array_filter( array( 'client_id' => (int) $k['id'], 'name' => (string) ( $k['name'] ?? '' ), 'company' => (string) ( $k['company'] ?? '' ), 'email' => (string) ( $k['email'] ?? '' ), 'phone' => (string) ( $k['phone'] ?? '' ) ), function ( $v ) { return '' !== $v && 0 !== $v; } );
		}
	}
	return array( 'projects_and_leads' => array_slice( $projects, 0, 40 ), 'clients' => array_slice( $clients, 0, 40 ), 'note' => 'Use get_project_details or get_client_details with an id for everything on one of these.' );
}

/** Projects and leads in one or more lists, with their next step, deadline, money and latest notes. */
function dwdmcp_projects( $list ) {
	if ( ! function_exists( 'dwdc_ai_desk_context' ) ) {
		return array( 'error' => 'The CRM is not available.' );
	}
	$all   = array( 'leads', 'active', 'hold', 'limbo', 'complete', 'archive' );
	$list  = strtolower( trim( (string) $list ) );
	$want  = in_array( $list, $all, true ) ? array( $list ) : ( 'all' === $list ? $all : array( 'leads', 'active', 'hold', 'limbo' ) );
	$ctx   = dwdc_ai_desk_context();
	$rows  = array_values( array_filter( (array) ( $ctx['projects_and_leads'] ?? array() ), function ( $x ) use ( $want ) { return in_array( $x['list'] ?? '', $want, true ); } ) );
	$short = count( $rows ) > 60;
	if ( $short ) { // a long list: the essentials only
		$rows = array_map( function ( $x ) { unset( $x['recent_notes_and_actions'], $x['payments'], $x['contacts'], $x['job'] ); return $x; }, $rows );
	}
	return array(
		'lists'    => $want,
		'count'    => count( $rows ),
		'meaning'  => 'list: leads, active, hold (on hold), limbo (waiting on the client), complete, archive. owed = balance still due. id = project_id for get_project_details.',
		'projects' => $rows,
		'note'     => $short ? 'Long list, so notes and payments are left out. Use get_project_details for one project.' : '',
	);
}

/** The tools Claude sees. All of them only read. */
function dwdmcp_tools() {
	$s     = function ( $d ) { return array( 'type' => 'string', 'description' => $d ); };
	$none  = array( 'type' => 'object', 'properties' => (object) array() );
	$tools = array(
		array(
			'name'        => 'get_today',
			'title'       => 'Today on Dream Desk',
			'description' => 'What Michael has to do today in Dream Desk, his CRM and to-do list: overdue to-dos, to-dos due today (work and personal), what is coming in the next 7 days, today\'s calendar events and client meetings, unread client emails, today\'s workout and meditation, and the money snapshot (bank, owed by clients, made this month). Use this first for "what do I have to do today", "what\'s on my Dream Desk" or "what\'s on my plate".',
			'inputSchema' => $none,
		),
		array(
			'name'        => 'get_todos',
			'title'       => 'Dream Desk to-dos',
			'description' => 'Every open to-do in Dream Desk, work and personal, soonest first, with due date, time and the project it belongs to. when: all (default), overdue, today, week (overdue through the next 7 days) or undated. list: all (default), work or personal.',
			'inputSchema' => array( 'type' => 'object', 'properties' => array(
				'when' => array( 'type' => 'string', 'enum' => array( 'all', 'overdue', 'today', 'week', 'undated' ), 'description' => 'Which to-dos by date (default all)' ),
				'list' => array( 'type' => 'string', 'enum' => array( 'all', 'work', 'personal' ), 'description' => 'Work, personal or both (default all)' ),
			) ),
		),
		array(
			'name'        => 'list_projects',
			'title'       => 'Dream Desk projects and leads',
			'description' => 'Projects and leads in the CRM with client, contact details, next step, follow-up date, deadline, price, what is still owed, and the latest notes and actions. list: open (default: leads, active, on hold and waiting on client), leads, active, hold, limbo, complete, archive or all.',
			'inputSchema' => array( 'type' => 'object', 'properties' => array(
				'list' => array( 'type' => 'string', 'enum' => array( 'open', 'leads', 'active', 'hold', 'limbo', 'complete', 'archive', 'all' ), 'description' => 'Which list (default open)' ),
			) ),
		),
		array(
			'name'        => 'search_desk',
			'title'       => 'Find a project or client',
			'description' => 'Find projects, leads and clients in Dream Desk by name, contact person, company, email or website. Returns their ids for get_project_details, get_client_details and get_emails.',
			'inputSchema' => array( 'type' => 'object', 'properties' => array( 'query' => $s( 'Name or words to look for' ) ), 'required' => array( 'query' ) ),
		),
	);
	$titles = array( 'get_project_details' => 'One project in full', 'get_client_details' => 'One client in full', 'get_emails' => 'Client emails', 'get_dashboard_data' => 'Money, Upwork, ads and meetings', 'get_calendar' => 'Calendar' );
	foreach ( function_exists( 'dwdc_ai_read_tools' ) ? dwdc_ai_read_tools() : array() as $t ) {
		$schema = (array) ( $t['input_schema'] ?? array() );
		if ( empty( $schema['properties'] ) ) {
			$schema = $none;
		}
		$tools[] = array( 'name' => (string) $t['name'], 'title' => $titles[ $t['name'] ] ?? (string) $t['name'], 'description' => (string) $t['description'], 'inputSchema' => $schema );
	}
	foreach ( $tools as $i => $t ) {
		$tools[ $i ]['annotations'] = array( 'title' => $t['title'], 'readOnlyHint' => true, 'destructiveHint' => false, 'idempotentHint' => true, 'openWorldHint' => false );
	}
	return $tools;
}

/** Run one tool. Returns [ text, is_error ]. */
function dwdmcp_call( $name, $in ) {
	$in = is_array( $in ) ? $in : array();
	switch ( $name ) {
		case 'get_today':
			$d = dwdmcp_today();
			break;
		case 'get_todos':
			$tz   = new DateTimeZone( 'America/New_York' );
			$T    = wp_date( 'Y-m-d', null, $tz );
			$wk   = gmdate( 'Y-m-d', strtotime( $T . ' +7 days' ) );
			$when = (string) ( $in['when'] ?? 'all' );
			$list = (string) ( $in['list'] ?? 'all' );
			$rows = array_values( array_filter( dwdmcp_todo_rows(), function ( $r ) use ( $T, $wk, $when, $list ) {
				$d = (string) ( $r['due'] ?? '' );
				if ( in_array( $list, array( 'work', 'personal' ), true ) && $r['list'] !== $list ) {
					return false;
				}
				switch ( $when ) {
					case 'overdue':
						return '' !== $d && $d < $T;
					case 'today':
						return $d === $T;
					case 'week':
						return '' !== $d && $d <= $wk;
					case 'undated':
						return '' === $d;
				}
				return true;
			} ) );
			$d = array( 'today' => $T, 'count' => count( $rows ), 'todos' => array_slice( $rows, 0, 400 ) );
			break;
		case 'list_projects':
			$d = dwdmcp_projects( $in['list'] ?? 'open' );
			break;
		case 'search_desk':
			$d = dwdmcp_search( $in['query'] ?? '' );
			break;
		case 'get_project_details':
		case 'get_client_details':
		case 'get_emails':
		case 'get_dashboard_data':
		case 'get_calendar':
			if ( ! function_exists( 'dwdc_ai_read' ) ) {
				return array( 'That part of Dream Desk is not available.', true );
			}
			$raw = (string) dwdc_ai_read( $name, $in );
			return 0 === strpos( $raw, 'DATA: ' ) ? array( substr( $raw, 6 ), false ) : array( trim( (string) preg_replace( '/^Error:\s*/', '', $raw ) ), true );
		default:
			return null;
	}
	if ( ! empty( $d['error'] ) ) {
		return array( (string) $d['error'], true );
	}
	return array( dwdmcp_json( $d ), false );
}

/** One JSON-RPC message in, one answer out (null for notifications, which get no answer). */
function dwdmcp_rpc( $m ) {
	$err = function ( $id, $code, $msg ) { return array( 'jsonrpc' => '2.0', 'id' => $id, 'error' => array( 'code' => $code, 'message' => $msg ) ); };
	if ( ! is_array( $m ) || '2.0' !== ( $m['jsonrpc'] ?? '' ) ) {
		return $err( null, -32600, 'Invalid request' );
	}
	if ( ! isset( $m['method'] ) || ! is_string( $m['method'] ) ) {
		return array_key_exists( 'result', $m ) || array_key_exists( 'error', $m ) ? null : $err( $m['id'] ?? null, -32600, 'Invalid request' );
	}
	$note = ! array_key_exists( 'id', $m );
	$id   = $m['id'] ?? null;
	$p    = isset( $m['params'] ) && is_array( $m['params'] ) ? $m['params'] : array();
	$ok   = function ( $result ) use ( $id ) { return array( 'jsonrpc' => '2.0', 'id' => $id, 'result' => $result ); };
	if ( $note ) {
		return null; // notifications/initialized, notifications/cancelled …
	}
	switch ( $m['method'] ) {
		case 'initialize':
			$known = array( '2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05' );
			$ask   = (string) ( $p['protocolVersion'] ?? '' );
			return $ok( array(
				'protocolVersion' => in_array( $ask, $known, true ) ? $ask : '2025-06-18',
				'capabilities'    => array( 'tools' => array( 'listChanged' => false ) ),
				'serverInfo'      => array( 'name' => 'dream-desk', 'title' => 'Dream Desk', 'version' => defined( 'DWDP_VERSION' ) ? DWDP_VERSION : '1.0.0' ),
				'instructions'    => 'Dream Desk is Michael Tarr\'s CRM, to-do list and calendar for Dream Web Digital, inside his WordPress site. When he asks what he has to do today or what is on his Dream Desk, call get_today and tell him the overdue and due-today to-dos first, then today\'s meetings and events, then anything else worth knowing. For one client or project, call search_desk to find its id, then get_project_details. Everything here is read-only. Dates are YYYY-MM-DD and times are US Eastern.',
			) );
		case 'ping':
			return $ok( (object) array() );
		case 'tools/list':
			return $ok( array( 'tools' => dwdmcp_tools() ) );
		case 'resources/list':
			return $ok( array( 'resources' => array() ) );
		case 'resources/templates/list':
			return $ok( array( 'resourceTemplates' => array() ) );
		case 'prompts/list':
			return $ok( array( 'prompts' => array() ) );
		case 'tools/call':
			$name = (string) ( $p['name'] ?? '' );
			try {
				$res = dwdmcp_call( $name, $p['arguments'] ?? array() );
			} catch ( \Throwable $e ) {
				$res = array( 'Dream Desk could not read that (' . $e->getMessage() . ').', true );
			}
			if ( null === $res ) {
				return $err( $id, -32602, 'Unknown tool: ' . $name );
			}
			if ( time() - (int) get_option( 'dwdmcp_last', 0 ) > 60 ) {
				update_option( 'dwdmcp_last', time(), false );
			}
			return $ok( array( 'content' => array( array( 'type' => 'text', 'text' => (string) $res[0] ) ), 'isError' => (bool) $res[1] ) );
	}
	return $err( $id, -32601, 'Method not found' );
}

/** The link itself: POST a JSON-RPC message (or a batch), get JSON back. */
function dwdmcp_handle( $r ) {
	$hdr = array( 'Cache-Control' => 'no-store, private', 'X-Robots-Tag' => 'noindex, nofollow' );
	$url = (array) $r->get_url_params(); // the link's own token only, never a "k" sent in the body
	if ( ! hash_equals( dwdmcp_token(), strtolower( (string) ( $url['k'] ?? '' ) ) ) ) {
		return new WP_REST_Response( array( 'code' => 'rest_no_route', 'message' => 'No route was found matching the URL and request method.', 'data' => array( 'status' => 404 ) ), 404, $hdr );
	}
	if ( 'POST' !== $r->get_method() ) { // no event stream and no sessions here: plain request and answer
		return new WP_REST_Response( array( 'jsonrpc' => '2.0', 'id' => null, 'error' => array( 'code' => -32000, 'message' => 'Method not allowed. Send JSON-RPC with POST.' ) ), 405, $hdr + array( 'Allow' => 'POST' ) );
	}
	$body = json_decode( (string) $r->get_body(), true );
	if ( ! is_array( $body ) ) {
		return new WP_REST_Response( array( 'jsonrpc' => '2.0', 'id' => null, 'error' => array( 'code' => -32700, 'message' => 'Parse error' ) ), 400, $hdr );
	}
	$batch = $body && array_keys( $body ) === range( 0, count( $body ) - 1 );
	$out   = array();
	foreach ( $batch ? $body : array( $body ) as $m ) {
		$a = dwdmcp_rpc( $m );
		if ( null !== $a ) {
			$out[] = $a;
		}
	}
	if ( ! $out ) {
		return new WP_REST_Response( null, 202, $hdr ); // only notifications: accepted, nothing to say
	}
	return new WP_REST_Response( $batch ? $out : $out[0], 200, $hdr );
}

add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/mcp/(?P<k>[A-Za-z0-9]{8,80})', array(
		'methods'             => 'GET, POST, DELETE',
		'permission_callback' => '__return_true', // the private link is checked in the handler, so a wrong one reads as "not found"
		'callback'            => 'dwdmcp_handle',
	) );
	// Dream Desk → Connections: show the link, or make a new one (the old one stops working).
	$admin = function () { return current_user_can( 'manage_options' ); };
	register_rest_route( 'dwd/v1', '/crm/claude-link', array(
		array( 'methods' => 'GET', 'permission_callback' => $admin, 'callback' => function () { return dwdmcp_status(); } ),
		array( 'methods' => 'POST', 'permission_callback' => $admin, 'callback' => function () { dwdmcp_token( true ); delete_option( 'dwdmcp_last' ); return dwdmcp_status(); } ),
	) );
} );
