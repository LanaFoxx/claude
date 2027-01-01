<?php
/**
 * Dream Desk · Claude connector. Lets the Claude app read Dream Desk directly (no browser, no computer left on):
 * today's to-dos and calendar, projects and leads, clients, client emails, meetings and the money pages,
 * and make the same changes the Ask assistant inside Dream Desk can make.
 *
 * It is a small MCP server (Model Context Protocol, "Streamable HTTP", JSON answers) on one private link:
 *   /wp-json/dwd/v1/mcp/TOKEN
 * In Claude: Customize → Connectors → Add custom connector → paste the link (no sign-in). The link is the key, so
 * it is shown only in Dream Desk → Connections, and "make a new link" there turns the old one off at once.
 *
 * Lookups reuse the Ask assistant's (ask.php), so passwords, keys and tokens are left out the same way.
 * Changes reuse the Ask assistant's actions too (dwdc_ai_run_tool): rename or update a project or lead, add a
 * note, add / check off / reschedule a work to-do, create a lead, log a payment, log a Connects purchase.
 * Personal to-dos can be added, checked off and changed (add_personal_todo / update_personal_todo).
 * Projects can be created; to-dos, calendar items, projects/leads (to the trash), notes and payments can be deleted. No email can be sent.
 * Every project change made this way is written to that project's notes, so it can be seen and put back.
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
			'personal_id' => (string) ( $t['id'] ?? '' ),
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

/** The tools Claude sees: the lookups first (read-only), then the changes. */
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
	// The changes. "destructive" here means it overwrites a value or moves money totals (nothing is ever deleted).
	$writes = dwdmcp_write_tools();
	foreach ( function_exists( 'dwdc_ai_tools' ) ? dwdc_ai_tools() : array() as $t ) {
		$w = $writes[ $t['name'] ] ?? null;
		if ( ! $w ) {
			continue;
		}
		$tools[] = array(
			'name'        => (string) $t['name'],
			'title'       => $w[0],
			'description' => (string) $t['description'] . ' ' . $w[3],
			'inputSchema' => (array) $t['input_schema'],
			'annotations' => array( 'title' => $w[0], 'readOnlyHint' => false, 'destructiveHint' => $w[1], 'idempotentHint' => $w[2], 'openWorldHint' => false ),
		);
	}
	// Personal to-dos (Dream Desk's own list; ones linked to Google Tasks update there on the next sync).
	$tools[] = array(
		'name'        => 'add_personal_todo',
		'title'       => 'Add a personal to-do',
		'description' => 'Add a to-do or reminder to Michael\'s personal to-do list in Dream Desk (errands, appointments, calls, anything not tied to a client project). No due date means today. Use add_todo instead for client/project work.',
		'inputSchema' => array( 'type' => 'object', 'properties' => array(
			'text' => $s( 'The to-do, short and clear, e.g. "Call the vet"' ),
			'due'  => $s( 'Due date YYYY-MM-DD (US Eastern). Leave out for today; "none" for no date.' ),
			'time' => $s( 'Time if it has one, e.g. "11:00 AM"' ),
			'note' => $s( 'Extra details: phone number, address, what to bring' ),
			'tag'  => array( 'type' => 'string', 'enum' => array( 'urgent', 'important', 'errand', 'birthday', 'home', 'work', 'health', 'bills' ), 'description' => 'Optional category' ),
		), 'required' => array( 'text' ) ),
		'annotations' => array( 'title' => 'Add a personal to-do', 'readOnlyHint' => false, 'destructiveHint' => false, 'idempotentHint' => false, 'openWorldHint' => false ),
	);
	$tools[] = array(
		'name'        => 'update_personal_todo',
		'title'       => 'Check off or change a personal to-do',
		'description' => 'Check off, reschedule, rename or add a note to one personal to-do. personal_id comes from get_todos (list personal) or get_today. due "none" removes the due date (takes it out of overdue). Give only what changes.',
		'inputSchema' => array( 'type' => 'object', 'properties' => array(
			'personal_id' => $s( 'The personal_id from get_todos' ),
			'done'        => array( 'type' => 'boolean', 'description' => 'true to check it off, false to reopen it' ),
			'text'        => $s( 'New wording' ),
			'due'         => $s( 'New due date YYYY-MM-DD, or "none"' ),
			'time'        => $s( 'New time, or "none"' ),
			'note'        => $s( 'New note (replaces the old one)' ),
		), 'required' => array( 'personal_id' ) ),
		'annotations' => array( 'title' => 'Check off or change a personal to-do', 'readOnlyHint' => false, 'destructiveHint' => true, 'idempotentHint' => true, 'openWorldHint' => false ),
	);
	$tools[] = array(
		'name'        => 'delete_todo',
		'title'       => 'Delete a to-do or calendar item',
		'description' => 'Delete a to-do, reminder or calendar item for good, when Michael asks to delete or remove one (not when it is just done: check those off instead). Works on work to-dos (todo_id), personal to-dos (personal_id) and calendar events that show on his Dream Desk. Without an id, give match (words from its title) and optionally date: if exactly one open item matches it is deleted, if several match you get the list back to ask which. A calendar event is also deleted from his Google Calendar on the next sync (about 15 minutes), a Google Task from Google Tasks.',
		'inputSchema' => array( 'type' => 'object', 'properties' => array(
			'todo_id'     => array( 'type' => 'integer', 'description' => 'Work to-do id from get_todos / get_today' ),
			'personal_id' => $s( 'Personal to-do id from get_todos / get_today' ),
			'match'       => $s( 'Words from the title, when there is no id, e.g. "dog grooming"' ),
			'date'        => $s( 'Its date YYYY-MM-DD, to narrow down match (optional)' ),
		) ),
		'annotations' => array( 'title' => 'Delete a to-do or calendar item', 'readOnlyHint' => false, 'destructiveHint' => true, 'idempotentHint' => true, 'openWorldHint' => true ),
	);
	foreach ( function_exists( 'dwdmi_tools' ) ? dwdmi_tools() : array() as $t ) {
		$tools[] = $t;
	}
	$tools[] = array(
		'name'        => 'create_project',
		'title'       => 'Create a project',
		'description' => 'Create a new active project (a hired job, not a lead: use create_lead for leads). Name it after the company or website. An existing client with the same email is reused, otherwise a new client is made. Check with search_desk first that the project is not there already.',
		'inputSchema' => array( 'type' => 'object', 'properties' => array(
			'name'        => $s( 'Project name: the company or website, e.g. "Terminus PT"' ),
			'client_name' => $s( 'Client (person or business) name' ),
			'email'       => $s( 'Client email (optional)' ),
			'phone'       => $s( 'Client phone (optional)' ),
			'job'         => $s( 'What the job is, e.g. "5-page website"' ),
			'price'       => $s( 'Project total, e.g. 1500' ),
			'deadline'    => $s( 'Deadline YYYY-MM-DD (optional)' ),
			'next'        => $s( 'Next step (optional)' ),
			'website'     => $s( 'Website (optional)' ),
		), 'required' => array( 'name', 'client_name' ) ),
		'annotations' => array( 'title' => 'Create a project', 'readOnlyHint' => false, 'destructiveHint' => false, 'idempotentHint' => false, 'openWorldHint' => false ),
	);
	$tools[] = array(
		'name'        => 'delete_project',
		'title'       => 'Delete a project or lead',
		'description' => 'Delete a project or lead (moved to the WordPress trash, where it can be restored for 30 days). Only when Michael clearly asks to delete that one: first find it with search_desk, tell him its name and ask him to confirm, then call with confirm true.',
		'inputSchema' => array( 'type' => 'object', 'properties' => array(
			'project_id' => array( 'type' => 'integer', 'description' => 'Project or lead id from search_desk' ),
			'confirm'    => array( 'type' => 'boolean', 'description' => 'true only after Michael confirmed this exact project' ),
		), 'required' => array( 'project_id', 'confirm' ) ),
		'annotations' => array( 'title' => 'Delete a project or lead', 'readOnlyHint' => false, 'destructiveHint' => true, 'idempotentHint' => true, 'openWorldHint' => false ),
	);
	$tools[] = array(
		'name'        => 'delete_note',
		'title'       => 'Delete a note from a project',
		'description' => 'Delete one note from a project or lead. Give match (words from the note) and optionally date (YYYY-MM-DD); if several notes match you get the list with their note_index to ask which. Or give note_index from an earlier list.',
		'inputSchema' => array( 'type' => 'object', 'properties' => array(
			'project_id' => array( 'type' => 'integer', 'description' => 'Project id' ),
			'match'      => $s( 'Words from the note' ),
			'date'       => $s( 'Date of the note YYYY-MM-DD (optional)' ),
			'note_index' => array( 'type' => 'integer', 'description' => 'note_index from a previous delete_note answer' ),
		), 'required' => array( 'project_id' ) ),
		'annotations' => array( 'title' => 'Delete a note from a project', 'readOnlyHint' => false, 'destructiveHint' => true, 'idempotentHint' => false, 'openWorldHint' => false ),
	);
	$tools[] = array(
		'name'        => 'delete_payment',
		'title'       => 'Delete a payment',
		'description' => 'Remove a logged payment from a project. Give amount and/or date to pick it; if several match you get the list with payment_index to ask which. duplicate true = it was logged twice, so what the client owes stays the same; otherwise the money goes back into what is owed. Confirm with Michael which payment before deleting.',
		'inputSchema' => array( 'type' => 'object', 'properties' => array(
			'project_id'    => array( 'type' => 'integer', 'description' => 'Project id' ),
			'amount'        => $s( 'Payment amount, e.g. 750' ),
			'date'          => $s( 'Payment date YYYY-MM-DD (optional)' ),
			'payment_index' => array( 'type' => 'integer', 'description' => 'payment_index from a previous delete_payment answer' ),
			'duplicate'     => array( 'type' => 'boolean', 'description' => 'true if it was a duplicate entry (owed stays the same)' ),
		), 'required' => array( 'project_id' ) ),
		'annotations' => array( 'title' => 'Delete a payment', 'readOnlyHint' => false, 'destructiveHint' => true, 'idempotentHint' => false, 'openWorldHint' => false ),
	);
	return $tools;
}

/** Run one of Dream Desk's own routes as the site owner. Returns the WP_REST_Response. */
function dwdmcp_as_owner( $method, $route, $body = null, $query = array() ) {
	$owner = get_users( array( 'role' => 'administrator', 'number' => 1, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ID' ) );
	$prev  = get_current_user_id();
	wp_set_current_user( $owner ? (int) $owner[0] : 0 );
	try {
		$req = new WP_REST_Request( $method, $route );
		if ( null !== $body ) {
			$req->set_header( 'content-type', 'application/json' );
			$req->set_body( wp_json_encode( $body ) );
		}
		foreach ( $query as $k => $v ) {
			$req->set_query_params( array_merge( $req->get_query_params(), array( $k => $v ) ) );
		}
		return rest_do_request( $req );
	} finally {
		wp_set_current_user( $prev );
	}
}

/** Create a project; delete a project/lead, a note or a payment. Returns [ text, is_error ]. */
function dwdmcp_more( $name, $in ) {
	$pid   = (int) ( $in['project_id'] ?? 0 );
	$title = function ( $id ) { return html_entity_decode( (string) get_the_title( $id ), ENT_QUOTES, 'UTF-8' ); };
	$fail  = function ( $res ) { return array( $res->as_error()->get_error_message(), true ); };
	if ( 'create_project' === $name ) {
		$b = array();
		foreach ( array( 'name', 'client_name', 'email', 'phone', 'price', 'deadline', 'next', 'website' ) as $k ) {
			if ( isset( $in[ $k ] ) ) {
				$b[ $k ] = sanitize_text_field( (string) $in[ $k ] );
			}
		}
		if ( empty( $b['name'] ) || empty( $b['client_name'] ) ) {
			return array( 'Give the project name and the client name.', true );
		}
		$b['title'] = sanitize_text_field( (string) ( $in['job'] ?? '' ) );
		if ( isset( $b['price'] ) && ! isset( $b['balance'] ) ) {
			$b['balance'] = $b['price'];
		}
		$res = dwdmcp_as_owner( 'POST', '/dwd/v1/crm/job', $b );
		if ( $res->is_error() ) {
			return $fail( $res );
		}
		$d = (array) $res->get_data();
		return array( 'Created active project "' . $title( (int) $d['id'] ) . '" (project_id ' . (int) $d['id'] . ')' . ( ! empty( $b['price'] ) ? ', price ' . $b['price'] : '' ) . '.', false );
	}
	if ( ! $pid || ! defined( 'DWDC_CONTACT' ) || DWDC_CONTACT !== get_post_type( $pid ) ) {
		return array( 'No project with that id. Use search_desk to find it.', true );
	}
	if ( 'delete_project' === $name ) {
		if ( true !== ( $in['confirm'] ?? null ) && 'true' !== (string) ( $in['confirm'] ?? '' ) ) {
			return array( 'Not deleted. Ask Michael to confirm "' . $title( $pid ) . '" first, then call again with confirm true.', true );
		}
		$t = $title( $pid );
		if ( function_exists( 'dwdmi_delete' ) ) {
			$r = dwdmi_owner_run( function () use ( $pid ) { return dwdmi_delete( 'project', (string) $pid, 0 ); } );
			return is_wp_error( $r ) ? array( $r->get_error_message(), true ) : array( $r, false );
		}
		$res = dwdmcp_as_owner( 'DELETE', '/dwd/v1/crm/contact/' . $pid );
		return $res->is_error() ? $fail( $res ) : array( 'Deleted "' . $t . '" (moved to the trash; it can be restored from WordPress → Trash for 30 days).', false );
	}
	$plain = function ( $t ) { return strtolower( trim( (string) preg_replace( '/[^\p{L}\p{N}.]+/u', ' ', html_entity_decode( (string) $t, ENT_QUOTES, 'UTF-8' ) ) ) ); };
	if ( 'delete_note' === $name ) {
		$notes = get_post_meta( $pid, '_dwdc_notes', true );
		$notes = is_array( $notes ) ? $notes : array();
		$hits  = array();
		if ( isset( $in['note_index'] ) && '' !== (string) $in['note_index'] ) {
			$i = (int) $in['note_index'];
			if ( isset( $notes[ $i ] ) ) {
				$hits[] = $i;
			}
		} else {
			$words = array_filter( explode( ' ', $plain( $in['match'] ?? '' ) ) );
			$date  = (string) ( $in['date'] ?? '' );
			if ( ! $words && ! $date ) {
				return array( 'Give words from the note (match) or its date.', true );
			}
			foreach ( $notes as $i => $n ) {
				$nt = ' ' . $plain( $n['text'] ?? '' ) . ' ';
				$ok = true;
				foreach ( $words as $w ) {
					$ok = $ok && false !== strpos( $nt, $w );
				}
				$nd = isset( $n['date'] ) ? wp_date( 'Y-m-d', strtotime( $n['date'] . ' UTC' ), new DateTimeZone( 'America/New_York' ) ) : '';
				if ( $ok && ( ! $date || $nd === $date ) ) {
					$hits[] = $i;
				}
			}
		}
		if ( ! $hits ) {
			return array( 'No note on "' . $title( $pid ) . '" matches that.', true );
		}
		if ( count( $hits ) > 1 ) {
			$l = array_map( function ( $i ) use ( $notes ) { return '- note_index ' . $i . ' (' . substr( (string) ( $notes[ $i ]['date'] ?? '' ), 0, 10 ) . '): ' . mb_substr( (string) $notes[ $i ]['text'], 0, 120 ); }, array_slice( $hits, -15 ) );
			return array( count( $hits ) . " notes match, nothing was deleted. Ask which one, then call again with its note_index:\n" . implode( "\n", $l ), true );
		}
		$gone = $notes[ $hits[0] ];
		if ( function_exists( 'dwdmi_delete' ) ) {
			$r = dwdmi_owner_run( function () use ( $gone, $pid ) { return dwdmi_delete( 'note', dwdmi_hid( $gone ), $pid ); } );
			return is_wp_error( $r ) ? array( $r->get_error_message(), true ) : array( $r, false );
		}
		array_splice( $notes, $hits[0], 1 );
		update_post_meta( $pid, '_dwdc_notes', array_values( $notes ) );
		return array( 'Deleted the note on "' . $title( $pid ) . '": ' . mb_substr( (string) $gone['text'], 0, 160 ), false );
	}
	if ( 'delete_payment' === $name ) {
		$pays = get_post_meta( $pid, '_dwdc_payments', true );
		$pays = is_array( $pays ) ? $pays : array();
		$num  = function ( $v ) { return (float) preg_replace( '/[^\d.]/', '', (string) $v ); };
		$hits = array();
		if ( isset( $in['payment_index'] ) && '' !== (string) $in['payment_index'] ) {
			if ( isset( $pays[ (int) $in['payment_index'] ] ) ) {
				$hits[] = (int) $in['payment_index'];
			}
		} else {
			$amt  = isset( $in['amount'] ) && '' !== (string) $in['amount'] ? $num( $in['amount'] ) : null;
			$date = (string) ( $in['date'] ?? '' );
			foreach ( $pays as $i => $p ) {
				if ( ( null === $amt || abs( $num( $p['amount'] ?? 0 ) - $amt ) < 0.01 ) && ( ! $date || (string) ( $p['date'] ?? '' ) === $date ) ) {
					$hits[] = $i;
				}
			}
		}
		if ( ! $hits ) {
			return array( 'No payment on "' . $title( $pid ) . '" matches that.' . ( $pays ? ' Its payments: ' . implode( '; ', array_map( function ( $p ) { return '$' . $p['amount'] . ' ' . ( $p['date'] ?? '' ) . ' ' . ( $p['source'] ?? '' ); }, $pays ) ) : ' It has no payments.' ), true );
		}
		if ( count( $hits ) > 1 ) {
			$l = array_map( function ( $i ) use ( $pays ) { return '- payment_index ' . $i . ': $' . $pays[ $i ]['amount'] . ' on ' . ( $pays[ $i ]['date'] ?? '' ) . ' (' . ( $pays[ $i ]['source'] ?? '' ) . ')'; }, $hits );
			return array( count( $hits ) . " payments match, nothing was deleted. Ask which one, then call again with its payment_index:\n" . implode( "\n", $l ), true );
		}
		$p   = $pays[ $hits[0] ];
		$dup = ! empty( $in['duplicate'] ) && 'false' !== (string) $in['duplicate'];
		if ( function_exists( 'dwdmi_delete' ) ) {
			$r = dwdmi_owner_run( function () use ( $p, $pid, $dup ) { return dwdmi_delete( 'payment', dwdmi_hid( $p ), $pid, $dup ); } );
			return is_wp_error( $r ) ? array( $r->get_error_message(), true ) : array( $r, false );
		}
		$res = dwdmcp_as_owner( 'DELETE', '/dwd/v1/crm/contact/' . $pid . '/payment/' . $hits[0], null, $dup ? array( 'dup' => 1 ) : array() );
		return $res->is_error() ? $fail( $res ) : array( 'Deleted the $' . $p['amount'] . ' payment (' . ( $p['source'] ?? '' ) . ', ' . ( $p['date'] ?? '' ) . ') from "' . $title( $pid ) . '"' . ( $dup ? '; owed stays the same (duplicate).' : '; it went back into what the client owes.' ), false );
	}
	return null;
}

/** Delete one work to-do, personal to-do or calendar item. Returns [ text, is_error ]. */
function dwdmcp_delete( $in ) {
	$wid  = (int) ( $in['todo_id'] ?? 0 );
	$pid  = preg_replace( '/[^a-z0-9]/', '', (string) ( $in['personal_id'] ?? '' ) );
	$q    = strtolower( trim( sanitize_text_field( (string) ( $in['match'] ?? '' ) ) ) );
	$date = preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) ( $in['date'] ?? '' ) ) ? (string) $in['date'] : '';
	$plain = function ( $t ) { return strtolower( trim( (string) preg_replace( '/[^\p{L}\p{N}]+/u', ' ', html_entity_decode( (string) $t, ENT_QUOTES, 'UTF-8' ) ) ) ); };
	$hits  = array(); // [ kind w|p, id, text, due, time ]
	$ptodo = (array) ( dwdpe_get()['todos'] ?? array() );
	if ( $wid ) {
		if ( ! defined( 'DWDC_TASK' ) || DWDC_TASK !== get_post_type( $wid ) ) {
			return array( 'No work to-do with that id.', true );
		}
		$hits[] = array( 'w', $wid, html_entity_decode( get_the_title( $wid ), ENT_QUOTES, 'UTF-8' ), (string) get_post_meta( $wid, '_dwdc_due', true ), '' );
	} elseif ( $pid ) {
		foreach ( $ptodo as $t ) {
			if ( ( $t['id'] ?? '' ) === $pid ) {
				$hits[] = array( 'p', $pid, (string) $t['text'], (string) ( $t['due'] ?? '' ), (string) ( $t['time'] ?? '' ) );
			}
		}
		if ( ! $hits ) {
			return array( 'No personal to-do with that id.', true );
		}
	} elseif ( '' !== $q ) {
		$words = array_filter( explode( ' ', $plain( $q ) ), function ( $w ) { return strlen( $w ) > 1; } );
		$ok    = function ( $text ) use ( $words, $plain ) { $t = ' ' . $plain( $text ) . ' '; foreach ( $words as $w ) { if ( false === strpos( $t, $w ) ) { return false; } } return (bool) $words; };
		foreach ( $ptodo as $t ) {
			if ( empty( $t['done'] ) && $ok( $t['text'] ?? '' ) && ( ! $date || ( $t['due'] ?? '' ) === $date ) ) {
				$hits[] = array( 'p', (string) $t['id'], (string) $t['text'], (string) ( $t['due'] ?? '' ), (string) ( $t['time'] ?? '' ) );
			}
		}
		if ( defined( 'DWDC_TASK' ) ) {
			foreach ( get_posts( array( 'post_type' => DWDC_TASK, 'post_status' => 'private', 'posts_per_page' => -1, 'meta_query' => array( array( 'key' => '_dwdc_done', 'value' => '1', 'compare' => '!=' ) ) ) ) as $p ) {
				$due = (string) get_post_meta( $p->ID, '_dwdc_due', true );
				if ( $ok( $p->post_title ) && ( ! $date || $due === $date ) ) {
					$hits[] = array( 'w', $p->ID, html_entity_decode( $p->post_title, ENT_QUOTES, 'UTF-8' ), $due, (string) get_post_meta( $p->ID, '_dwdc_time', true ) );
				}
			}
		}
		if ( ! $hits ) {
			return array( 'Nothing open matches "' . $q . '"' . ( $date ? ' on ' . $date : '' ) . '.', true );
		}
		if ( count( $hits ) > 1 ) {
			$l = array_map( function ( $h ) { return '- "' . $h[2] . '"' . ( $h[3] ? ' (' . $h[3] . ( $h[4] ? ' ' . $h[4] : '' ) . ')' : '' ) . ' → ' . ( 'w' === $h[0] ? 'todo_id ' . $h[1] : 'personal_id ' . $h[1] ); }, array_slice( $hits, 0, 15 ) );
			return array( count( $hits ) . " items match, nothing was deleted. Ask which one (or all), then call delete_todo with its id:\n" . implode( "\n", $l ), true );
		}
	} else {
		return array( 'Say which item: todo_id, personal_id or match.', true );
	}
	$h = $hits[0];
	if ( function_exists( 'dwdmi_delete' ) ) { // through the trash, so it can be restored
		$r = dwdmi_owner_run( function () use ( $h ) { return dwdmi_delete( 'w' === $h[0] ? 'work_todo' : 'personal_todo', (string) $h[1], 0 ); } );
		return is_wp_error( $r ) ? array( $r->get_error_message(), true ) : array( $r, false );
	}
	$owner = get_users( array( 'role' => 'administrator', 'number' => 1, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ID' ) );
	if ( ! $owner ) {
		return array( 'Dream Desk could not find the site owner account.', true );
	}
	$prev = get_current_user_id();
	wp_set_current_user( (int) $owner[0] );
	$cal = false;
	try {
		if ( 'w' === $h[0] ) {
			$res = rest_do_request( new WP_REST_Request( 'DELETE', '/dwd/v1/crm/task/' . (int) $h[1] ) );
		} else {
			foreach ( $ptodo as $t ) {
				if ( ( $t['id'] ?? '' ) === $h[1] ) {
					$cal = ! empty( $t['gevent'] ) ? 'calendar' : ( ! empty( $t['gtask'] ) ? 'tasks' : false );
				}
			}
			$req = new WP_REST_Request( 'POST', '/dwd/v1/crm/personal' );
			$req->set_header( 'content-type', 'application/json' );
			$req->set_body( wp_json_encode( array( 'kind' => 'todos', 'delete' => $h[1] ) ) );
			$res = rest_do_request( $req );
		}
	} finally {
		wp_set_current_user( $prev );
	}
	if ( $res->is_error() ) {
		return array( $res->as_error()->get_error_message(), true );
	}
	return array( 'Deleted "' . $h[2] . '"' . ( $h[3] ? ' (' . $h[3] . ( $h[4] ? ' ' . $h[4] : '' ) . ')' : '' ) . ' from Dream Desk' . ( 'calendar' === $cal ? '; it comes off Google Calendar on the next sync (within about 15 minutes)' : ( 'tasks' === $cal ? '; it comes off Google Tasks on the next sync' : '' ) ) . '.', false );
}

/**
 * Add or change a personal to-do through Dream Desk's own save route (same rules as the to-do screen, so a
 * Google-linked one is updated in Google Tasks on the next sync). Returns [ text, is_error ].
 */
function dwdmcp_personal( $name, $in ) {
	$item = array();
	$day  = function ( $v ) { $v = strtolower( trim( (string) $v ) ); return in_array( $v, array( 'none', 'no date', 'clear' ), true ) ? '' : ( preg_match( '/^\d{4}-\d{2}-\d{2}$/', $v ) ? $v : null ); };
	if ( 'add_personal_todo' === $name ) {
		$item['text'] = sanitize_text_field( (string) ( $in['text'] ?? '' ) );
		if ( '' === $item['text'] ) {
			return array( 'Say what the to-do is.', true );
		}
		if ( isset( $in['due'] ) && '' !== (string) $in['due'] ) {
			$d = $day( $in['due'] );
			if ( null === $d ) {
				return array( 'The due date must be YYYY-MM-DD.', true );
			}
			$item['due'] = '' === $d ? '' : $d;
		} else {
			$item['due'] = wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) );
		}
		foreach ( array( 'time', 'note', 'tag' ) as $k ) {
			if ( isset( $in[ $k ] ) ) {
				$item[ $k ] = 'note' === $k ? sanitize_textarea_field( (string) $in[ $k ] ) : sanitize_text_field( (string) $in[ $k ] );
			}
		}
		$item['id'] = strtolower( wp_generate_password( 10, false ) );
		$none_due   = '' === $item['due'];
	} else {
		$id  = preg_replace( '/[^a-z0-9]/', '', (string) ( $in['personal_id'] ?? '' ) );
		$cur = null;
		foreach ( (array) ( dwdpe_get()['todos'] ?? array() ) as $t ) {
			if ( $id && ( $t['id'] ?? '' ) === $id ) {
				$cur = $t;
			}
		}
		if ( ! $cur ) {
			return array( 'No personal to-do with that id. Use get_todos with list personal to find it.', true );
		}
		$item = array( 'id' => $id );
		if ( isset( $in['done'] ) ) {
			$item['done'] = is_bool( $in['done'] ) ? $in['done'] : in_array( strtolower( (string) $in['done'] ), array( '1', 'true', 'yes', 'done' ), true );
		}
		if ( isset( $in['text'] ) && '' !== trim( (string) $in['text'] ) ) {
			$item['text'] = sanitize_text_field( (string) $in['text'] );
		}
		if ( isset( $in['due'] ) ) {
			$d = $day( $in['due'] );
			if ( null === $d ) {
				return array( 'The due date must be YYYY-MM-DD or "none".', true );
			}
			$item['due'] = $d;
		}
		if ( isset( $in['time'] ) ) {
			$item['time'] = 'none' === strtolower( trim( (string) $in['time'] ) ) ? '' : sanitize_text_field( (string) $in['time'] );
		}
		if ( isset( $in['note'] ) ) {
			$item['note'] = sanitize_textarea_field( (string) $in['note'] );
		}
		if ( 1 === count( $item ) ) {
			return array( 'Nothing to change: give done, text, due, time or note.', true );
		}
		$none_due = false;
	}
	$owner = get_users( array( 'role' => 'administrator', 'number' => 1, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ID' ) );
	if ( ! $owner ) {
		return array( 'Dream Desk could not find the site owner account to save this under.', true );
	}
	$prev = get_current_user_id();
	wp_set_current_user( (int) $owner[0] );
	try {
		$req = new WP_REST_Request( 'POST', '/dwd/v1/crm/personal' );
		$req->set_header( 'content-type', 'application/json' );
		$req->set_body( wp_json_encode( array( 'kind' => 'todos', 'item' => $item ) ) );
		$res = rest_do_request( $req );
		// No date asked for: the save route puts new to-dos on today, so clear it afterwards.
		if ( ! $res->is_error() && ! empty( $none_due ) ) {
			$req2 = new WP_REST_Request( 'POST', '/dwd/v1/crm/personal' );
			$req2->set_header( 'content-type', 'application/json' );
			$req2->set_body( wp_json_encode( array( 'kind' => 'todos', 'item' => array( 'id' => $item['id'], 'due' => '' ) ) ) );
			rest_do_request( $req2 );
		}
	} finally {
		wp_set_current_user( $prev );
	}
	if ( $res->is_error() ) {
		$e = $res->as_error();
		return array( $e->get_error_message(), true );
	}
	$saved = null;
	foreach ( (array) ( dwdpe_get()['todos'] ?? array() ) as $t ) {
		if ( ( $t['id'] ?? '' ) === $item['id'] ) {
			$saved = $t;
		}
	}
	if ( ! $saved ) {
		return array( 'Dream Desk did not keep the change.', true );
	}
	$desc = '"' . $saved['text'] . '"' . ( $saved['due'] ? ', due ' . $saved['due'] : ', no due date' ) . ( $saved['time'] ? ' at ' . $saved['time'] : '' ) . ( ! empty( $saved['done'] ) ? ', checked off' : '' );
	return array( ( 'add_personal_todo' === $name ? 'Added to the personal to-do list: ' : 'Personal to-do now: ' ) . $desc . ' (personal_id ' . $saved['id'] . ').', false );
}

/** The changes Claude can make: name => [ title, overwrites something, safe to repeat, extra guidance ]. */
function dwdmcp_write_tools() {
	$find = 'Find the id with search_desk or list_projects first.';
	return array(
		'update_project'        => array( 'Change a project or lead', true, true, 'To rename a project set ptitle (what the project lists show), and name as well when the name is generic. ' . $find . ' The change is logged in the project\'s notes.' ),
		'add_note'              => array( 'Add a note to a project', false, false, $find ),
		'add_todo'              => array( 'Add a work to-do', false, true, 'Work (client/project) to-dos only: for personal to-dos and reminders use add_personal_todo.' ),
		'update_todo'           => array( 'Check off or change a work to-do', true, true, 'todo_id comes from get_todos or get_today (work to-dos only; for personal ones use update_personal_todo with personal_id).' ),
		'create_lead'           => array( 'Create a lead', false, false, 'Check with search_desk that the lead is not there already.' ),
		'log_payment'           => array( 'Log a payment', true, false, 'Only when Michael gives the project, the amount and how it was paid. It cannot be removed through Claude, so never log the same payment twice. ' . $find ),
		'add_connects_purchase' => array( 'Log an Upwork Connects purchase', false, false, 'Only when Michael gives the amount.' ),
	);
}

/**
 * Make one change. Returns [ text, is_error ].
 * The private link is the sign-in here, and Dream Desk's own save routes only answer the site owner, so the
 * change is saved as the site's first administrator and the request steps straight back afterwards.
 */
function dwdmcp_write( $name, $in ) {
	if ( ! function_exists( 'dwdc_ai_run_tool' ) ) {
		return array( 'That part of Dream Desk is not available.', true );
	}
	// Plain text only, whatever was sent (a note keeps its line breaks).
	$clean = function ( $v, $k = '' ) use ( &$clean, $name ) {
		if ( is_array( $v ) ) {
			$o = array();
			foreach ( $v as $kk => $x ) {
				$o[ $kk ] = $clean( $x, (string) $kk );
			}
			return $o;
		}
		if ( ! is_string( $v ) ) {
			return is_scalar( $v ) || null === $v ? $v : '';
		}
		return 'add_note' === $name && 'text' === $k ? sanitize_textarea_field( $v ) : sanitize_text_field( $v );
	};
	$in = $clean( $in );
	if ( isset( $in['done'] ) && ! is_bool( $in['done'] ) ) {
		$in['done'] = in_array( strtolower( (string) $in['done'] ), array( '1', 'true', 'yes', 'done' ), true );
	}

	$labels = array( 'name' => 'project name', 'ptitle' => 'project title', 'list' => 'list', 'stage' => 'lead stage', 'followup' => 'follow-up date', 'deadline' => 'deadline', 'next' => 'next step', 'price' => 'price', 'balance' => 'owed', 'pending' => 'pending in Upwork', 'person' => 'contact person', 'email' => 'email', 'phone' => 'phone', 'company' => 'company', 'website' => 'website', 'lead_source' => 'lead source', 'pay_method' => 'pay method', 'job' => 'job', 'hosting' => 'hosting fee', 'renewal' => 'hosting renewal' );
	$pid    = 0;
	$before = array();
	if ( 'update_project' === $name ) {
		$pid = (int) ( $in['project_id'] ?? 0 );
		if ( ! $pid || ! defined( 'DWDC_CONTACT' ) || DWDC_CONTACT !== get_post_type( $pid ) ) {
			return array( 'No project with that id. Use search_desk to find it.', true );
		}
		$in['fields'] = is_array( $in['fields'] ?? null ) ? array_intersect_key( $in['fields'], $labels ) : array();
		if ( ! $in['fields'] ) {
			return array( 'Nothing to change: give at least one field.', true );
		}
		if ( isset( $in['fields']['name'] ) && '' === trim( (string) $in['fields']['name'] ) ) {
			return array( 'A project needs a name, so the name cannot be cleared.', true );
		}
		foreach ( array_keys( $in['fields'] ) as $f ) {
			$before[ $f ] = 'name' === $f ? html_entity_decode( (string) get_post_field( 'post_title', $pid ), ENT_QUOTES, 'UTF-8' ) : (string) get_post_meta( $pid, '_dwdc_' . $f, true );
		}
	}

	$prev  = get_current_user_id();
	$owner = get_users( array( 'role' => 'administrator', 'number' => 1, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ID' ) );
	if ( ! $owner ) {
		return array( 'Dream Desk could not find the site owner account to save this under.', true );
	}
	wp_set_current_user( (int) $owner[0] );
	try {
		$out = (string) dwdc_ai_run_tool( $name, $in );
	} finally {
		wp_set_current_user( $prev );
	}
	if ( 0 !== strpos( $out, 'OK' ) ) {
		return array( trim( (string) preg_replace( '/^Error:\s*/', '', $out ) ), true );
	}

	// A project change is written to its notes (what it was, what it is now), so it can be seen and put back.
	if ( $pid ) {
		$parts = array();
		foreach ( $before as $f => $was ) {
			$now = 'name' === $f ? html_entity_decode( (string) get_post_field( 'post_title', $pid ), ENT_QUOTES, 'UTF-8' ) : (string) get_post_meta( $pid, '_dwdc_' . $f, true );
			if ( $now !== $was ) {
				$parts[] = $labels[ $f ] . ' "' . $was . '" → "' . $now . '"';
			}
		}
		if ( $parts ) {
			$notes   = get_post_meta( $pid, '_dwdc_notes', true );
			$notes   = is_array( $notes ) ? $notes : array();
			$notes[] = array( 'date' => current_time( 'mysql', true ), 'text' => 'Changed through Claude: ' . implode( '; ', $parts ) . '.' );
			update_post_meta( $pid, '_dwdc_notes', $notes );
		} else {
			return array( 'Nothing changed: it already says that.', false );
		}
	}
	return array( trim( (string) preg_replace( '/^OK:\s*/', '', $out ) ), false );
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
		case 'list_items':
		case 'add_item':
		case 'edit_item':
		case 'delete_item':
		case 'list_trash':
		case 'restore_item':
		case 'send_email':
		case 'get_upload_link':
		case 'list_desk_actions':
		case 'run_desk_action':
			return dwdmi_call( $name, $in );
		case 'delete_todo':
			return dwdmcp_delete( $in );
		case 'create_project':
		case 'delete_project':
		case 'delete_note':
		case 'delete_payment':
			return dwdmcp_more( $name, $in );
		case 'add_personal_todo':
		case 'update_personal_todo':
			return dwdmcp_personal( $name, $in );
		default:
			return isset( dwdmcp_write_tools()[ $name ] ) ? dwdmcp_write( $name, $in ) : null;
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
				'instructions'    => 'Dream Desk is Michael Tarr\'s CRM, to-do list and calendar for Dream Web Digital, inside his WordPress site. When he asks what he has to do today or what is on his Dream Desk, call get_today and tell him the overdue and due-today to-dos first, then today\'s meetings and events, then anything else worth knowing. For one client or project, call search_desk to find its id, then get_project_details. You can also make changes when he asks for one: update_project (rename it, move it to another list, set the next step, deadline, price and so on), add_note, add_todo and update_todo (work to-dos), add_personal_todo and update_personal_todo (his personal to-do list and reminders: errands, appointments, calls; anything not for a client project goes there), create_lead, log_payment and add_connects_purchase, For anything else (clients, notes, payments, bills and subscriptions, the personal money log, Connects, project files, hosting, staging and Markup links, workouts, meditation, goals, trips) use list_items / add_item / edit_item / delete_item with a kind; every delete goes to the Dream Desk trash (list_trash, restore_item). send_email sends an email (read it back and get a yes first). get_upload_link gives him a link to upload photos or files from his phone to a project. For anything else Dream Desk can do (settings, connections, syncing, ready-made client emails, bank settings and the rest) use list_desk_actions and run_desk_action. create_project (a hired job; create_lead is for leads), delete_todo (a to-do, reminder or calendar item), delete_project (a project or lead, to the trash), delete_note and delete_payment. Delete only when he says delete or remove; if several match, ask which; for a project or payment, confirm which one with him before deleting. Change only what he asked for, find the id first, ask if it is unclear which project he means or an amount is missing, and afterwards tell him in a line exactly what changed; say it was done only when the tool did not return an error. A project is named after the company or its website, never something generic like "Website redesign". He often talks to you by voice from his phone, so the start of a message may be cut off: if a request is unclear, ask one short question. Keep answers short. Dates are YYYY-MM-DD and times are US Eastern.',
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
				$res = array( 'Dream Desk could not do that (' . $e->getMessage() . ').', true );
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
