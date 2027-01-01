<?php
/**
 * Dream Desk · Claude connector, part 2: list / add / edit / delete for every kind of thing in Dream Desk,
 * plus a Dream Desk trash that every delete goes to (list_trash, restore_item).
 *
 * Kinds: project (leads and projects on every list), client, note, payment, work_todo, personal_todo (also
 * calendar items and reminders), bill (bills and subscriptions), money_log (personal money log), connects,
 * asset, hosting, workout_log, workout_done, meditation, meditation_review, goal, trip.
 * Every item has an id; delete takes the id, says exactly what it removed and keeps a copy in the trash for 60 days.
 * Projects, clients and work to-dos go to the WordPress trash as well (restore_item puts them back).
 */
defined( 'ABSPATH' ) || exit;

function dwdmi_kinds() {
	return array( 'project', 'client', 'note', 'payment', 'work_todo', 'personal_todo', 'bill', 'money_log', 'connects', 'asset', 'hosting', 'workout_log', 'workout_done', 'meditation', 'meditation_review', 'goal', 'trip', 'grocery', 'fitness_phase' );
}

/** The four tools plus the trash, as Claude sees them. */
function dwdmi_tools() {
	$kind = array( 'type' => 'string', 'enum' => dwdmi_kinds(), 'description' => 'What kind of item' );
	$help = 'Kinds: project (leads and projects on every list: leads, active (incl. onboarding), hold, limbo = waiting on client, complete, archive; list filter in filter.list), client, note (project_id), payment (project_id), work_todo, personal_todo (personal to-dos, reminders and calendar items; filter.from / filter.to dates, filter.calendar true for calendar events only), bill (bills and subscriptions), money_log (personal money log), connects (Upwork Connects and membership purchases), asset (files on a project page, project_id), hosting (projects that have a hosting fee; edit sets hosting / renewal), workout_log (exercise sets per day), workout_done (days a workout was done), meditation (sessions per day), meditation_review (weekly reviews), goal (yearly goals, filter.year), trip (Travel page trips), grocery (the Fitness grocery checklist: edit {checked true/false}; delete id "all" unticks everything), fitness_phase (cut or build: edit id "phase" {phase}).';
	$obj  = array( 'type' => 'object', 'description' => 'Field names and values' );
	$w    = function ( $t, $d, $dest, $idem ) { return array( 'title' => $t, 'readOnlyHint' => false, 'destructiveHint' => $dest, 'idempotentHint' => $idem, 'openWorldHint' => false ); };
	return array(
		array(
			'name'        => 'list_items',
			'title'       => 'List any kind of Dream Desk item',
			'description' => 'List items of one kind with their ids and fields (the ids are what edit_item and delete_item take). ' . $help,
			'inputSchema' => array( 'type' => 'object', 'properties' => array( 'kind' => $kind, 'project_id' => array( 'type' => 'integer', 'description' => 'For note, payment and asset' ), 'filter' => array( 'type' => 'object', 'description' => 'Optional: list, search, from, to, calendar, year, include_done' ) ), 'required' => array( 'kind' ) ),
			'annotations' => array( 'title' => 'List any kind of Dream Desk item', 'readOnlyHint' => true, 'destructiveHint' => false, 'idempotentHint' => true, 'openWorldHint' => false ),
		),
		array(
			'name'        => 'add_item',
			'title'       => 'Add any kind of Dream Desk item',
			'description' => 'Add one item. Fields by kind: project {name, list (leads/active/hold/limbo/complete/archive), client_name, person, email, phone, company, website, job, price, deadline, followup, next, lead_source}; client {name, email, phone, company, notes}; note {text} + project_id; payment {amount, method (Zelle, Upwork, Stripe, PayPal, Check, Cash, Other), date, note} + project_id; work_todo {text, due, time, project_id}; personal_todo {text, due, time, note, tag}; bill {name, amount, day, month, freq (monthly/yearly/weekly), autopay, scope (personal/business), cat}; money_log {date, label, amount, type (income/expense), cat}; connects {amount, date, qty, type (connects/membership)}; asset {url, name} + project_id (copies a file from a link onto the project); hosting: use edit_item; workout_log {date, exercise, sets [[weight, reps]], note}; workout_done {date}; meditation {date, min, note}; meditation_review {week (any date in that week), note, practiced, avoided, presence}; goal {year, title, area, type (check/number), target, steps [text]}; trip {name, start, end, notes}.',
			'inputSchema' => array( 'type' => 'object', 'properties' => array( 'kind' => $kind, 'project_id' => array( 'type' => 'integer' ), 'fields' => $obj ), 'required' => array( 'kind', 'fields' ) ),
			'annotations' => $w( 'Add any kind of Dream Desk item', '', false, false ),
		),
		array(
			'name'        => 'edit_item',
			'title'       => 'Edit any kind of Dream Desk item',
			'description' => 'Change fields on one item, by id (from list_items). Give only the fields that change, same names as add_item. Extra project fields: ptitle, stage, balance, pending, pay_method, hosting, renewal, staging (staging link), markup (Markup review link), drive (Drive folder link), ptype, completed. To check off a to-do: done true. personal_todo due "" removes the date. Payment: date, note, status (paid / held = still in Upwork) only; to change an amount delete it and add it again.',
			'inputSchema' => array( 'type' => 'object', 'properties' => array( 'kind' => $kind, 'id' => array( 'type' => 'string', 'description' => 'Item id from list_items' ), 'project_id' => array( 'type' => 'integer' ), 'fields' => $obj ), 'required' => array( 'kind', 'id', 'fields' ) ),
			'annotations' => $w( 'Edit any kind of Dream Desk item', '', true, true ),
		),
		array(
			'name'        => 'delete_item',
			'title'       => 'Delete any kind of Dream Desk item',
			'description' => 'Delete one item by its id (from list_items). It goes to the Dream Desk trash and can be put back with restore_item. Answers with exactly what was removed. Only when Michael asks to delete it; if it is unclear which one, list and ask first. A calendar item is also removed from Google Calendar on the next sync. payment: duplicate true keeps what the client owes the same.',
			'inputSchema' => array( 'type' => 'object', 'properties' => array( 'kind' => $kind, 'id' => array( 'type' => 'string' ), 'project_id' => array( 'type' => 'integer' ), 'duplicate' => array( 'type' => 'boolean' ) ), 'required' => array( 'kind', 'id' ) ),
			'annotations' => $w( 'Delete any kind of Dream Desk item', '', true, true ),
		),
		array(
			'name'        => 'send_email',
			'title'       => 'Send an email',
			'description' => 'Send an email from Michael\'s work address (mike@dreamwebdigital.com) with his signature, the same as Dream Desk\'s Send email box. With project_id it is also saved to that project\'s notes. ALWAYS read the recipient, subject and message back to Michael and get a clear yes first, then call with confirm true. Never email passwords (use the secure access form).',
			'inputSchema' => array( 'type' => 'object', 'properties' => array( 'to' => array( 'type' => 'string', 'description' => 'Email address' ), 'subject' => array( 'type' => 'string' ), 'text' => array( 'type' => 'string', 'description' => 'The message (plain text; the signature is added)' ), 'project_id' => array( 'type' => 'integer' ), 'confirm' => array( 'type' => 'boolean', 'description' => 'true only after Michael approved this exact email' ) ), 'required' => array( 'to', 'subject', 'text', 'confirm' ) ),
			'annotations' => array( 'title' => 'Send an email', 'readOnlyHint' => false, 'destructiveHint' => false, 'idempotentHint' => false, 'openWorldHint' => true ),
		),
		array(
			'name'        => 'get_upload_link',
			'title'       => 'Link to upload files from the phone',
			'description' => 'A private web link (works for 48 hours) that opens an upload page on the phone: Michael picks photos or files and they are saved to that project\'s Assets. Give him the link to tap. project_id required.',
			'inputSchema' => array( 'type' => 'object', 'properties' => array( 'project_id' => array( 'type' => 'integer' ) ), 'required' => array( 'project_id' ) ),
			'annotations' => array( 'title' => 'Link to upload files from the phone', 'readOnlyHint' => true, 'destructiveHint' => false, 'idempotentHint' => true, 'openWorldHint' => false ),
		),
		array(
			'name'        => 'list_desk_actions',
			'title'       => 'Every other Dream Desk action',
			'description' => 'The full list of Dream Desk\'s own actions (the same ones its buttons use): settings and connections (Zoom, Google Drive, Fireflies, Quo phone, Plaid bank, taxes, house rules, widget), syncing and refreshing, the ready-made client emails (terms, go-live, Markup review, secure access form), bank subscription settings, Upwork, reviews, invites and more. Use it for anything the other tools do not cover, then run one with run_desk_action. search narrows the list.',
			'inputSchema' => array( 'type' => 'object', 'properties' => array( 'search' => array( 'type' => 'string' ) ) ),
			'annotations' => array( 'title' => 'Every other Dream Desk action', 'readOnlyHint' => true, 'destructiveHint' => false, 'idempotentHint' => true, 'openWorldHint' => false ),
		),
		array(
			'name'        => 'run_desk_action',
			'title'       => 'Run a Dream Desk action',
			'description' => 'Run one action from list_desk_actions: method GET or POST, the path as listed (fill in numbers like the project id), and body (the fields it takes). GET reads; POST changes something. Deletes are not done here: use delete_item so they go to the trash. Anything that emails a client needs confirm true after Michael approved it. Tell him exactly what changed afterwards.',
			'inputSchema' => array( 'type' => 'object', 'properties' => array( 'method' => array( 'type' => 'string', 'enum' => array( 'GET', 'POST' ) ), 'path' => array( 'type' => 'string', 'description' => 'e.g. /crm/zoom' ), 'body' => array( 'type' => 'object' ), 'confirm' => array( 'type' => 'boolean' ) ), 'required' => array( 'method', 'path' ) ),
			'annotations' => array( 'title' => 'Run a Dream Desk action', 'readOnlyHint' => false, 'destructiveHint' => true, 'idempotentHint' => false, 'openWorldHint' => true ),
		),
		array(
			'name'        => 'list_trash',
			'title'       => 'Dream Desk trash',
			'description' => 'What was deleted through Claude in the last 60 days, newest first, with the trash_id restore_item takes.',
			'inputSchema' => array( 'type' => 'object', 'properties' => (object) array() ),
			'annotations' => array( 'title' => 'Dream Desk trash', 'readOnlyHint' => true, 'destructiveHint' => false, 'idempotentHint' => true, 'openWorldHint' => false ),
		),
		array(
			'name'        => 'restore_item',
			'title'       => 'Restore from the trash',
			'description' => 'Put a deleted item back, by trash_id from list_trash.',
			'inputSchema' => array( 'type' => 'object', 'properties' => array( 'trash_id' => array( 'type' => 'string' ) ), 'required' => array( 'trash_id' ) ),
			'annotations' => $w( 'Restore from the trash', '', false, true ),
		),
	);
}

/* ------------------------------------------------------------------ helpers */

function dwdmi_owner_run( $fn ) {
	$owner = get_users( array( 'role' => 'administrator', 'number' => 1, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ID' ) );
	$prev  = get_current_user_id();
	wp_set_current_user( $owner ? (int) $owner[0] : 0 );
	try {
		return $fn();
	} finally {
		wp_set_current_user( $prev );
	}
}
/** Call one of Dream Desk's own routes as the owner. Returns data or WP_Error. */
function dwdmi_rest( $method, $route, $body = null, $query = array() ) {
	return dwdmi_owner_run( function () use ( $method, $route, $body, $query ) {
		$req = new WP_REST_Request( $method, '/dwd/v1' . $route );
		if ( null !== $body ) {
			$req->set_header( 'content-type', 'application/json' );
			$req->set_body( wp_json_encode( $body ) );
		}
		if ( $query ) {
			$req->set_query_params( $query );
		}
		$res = rest_do_request( $req );
		return $res->is_error() ? $res->as_error() : $res->get_data();
	} );
}
function dwdmi_day( $v ) {
	return preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $v ) ? (string) $v : '';
}
function dwdmi_today() {
	return wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) );
}
function dwdmi_hid( $x ) {
	return substr( md5( wp_json_encode( $x ) ), 0, 10 );
}
function dwdmi_t( $id ) {
	return html_entity_decode( (string) get_the_title( $id ), ENT_QUOTES, 'UTF-8' );
}
function dwdmi_is( $id, $type ) {
	return $id && get_post_type( $id ) === $type;
}
function dwdmi_proj( $pid ) {
	return defined( 'DWDC_CONTACT' ) && dwdmi_is( (int) $pid, DWDC_CONTACT ) ? (int) $pid : 0;
}

/* ------------------------------------------------------------------ trash */

function dwdmi_trash_all() {
	$t = get_option( 'dwdmi_trash', array() );
	$t = is_array( $t ) ? $t : array();
	return array_values( array_filter( $t, function ( $x ) { return strtotime( $x['at'] ) > time() - 60 * DAY_IN_SECONDS; } ) );
}
function dwdmi_trash_put( $kind, $label, $data ) {
	$t   = dwdmi_trash_all();
	$tid = 't' . strtolower( wp_generate_password( 9, false ) );
	$t[] = array( 'trash_id' => $tid, 'kind' => $kind, 'what' => $label, 'at' => gmdate( 'c' ), 'data' => $data );
	update_option( 'dwdmi_trash', array_slice( $t, -400 ), false );
	return $tid;
}

/* ------------------------------------------------------------------ list */

function dwdmi_personal_rows( $F, $kindname ) {
	$pe   = function_exists( 'dwdpe_get_local' ) ? dwdpe_get_local() : dwdpe_get();
	$from = dwdmi_day( $F['from'] ?? '' );
	$to   = dwdmi_day( $F['to'] ?? '' );
	$q    = strtolower( (string) ( $F['search'] ?? '' ) );
	$out  = array();
	foreach ( (array) ( $pe[ $kindname ] ?? array() ) as $x ) {
		if ( 'todos' === $kindname ) {
			if ( ! empty( $x['done'] ) && empty( $F['include_done'] ) ) {
				continue;
			}
			if ( ! empty( $F['calendar'] ) && empty( $x['gevent'] ) ) {
				continue;
			}
			$d = (string) ( $x['due'] ?? '' );
			if ( ( $from && ( '' === $d || $d < $from ) ) || ( $to && ( '' === $d || $d > $to ) ) ) {
				continue;
			}
		}
		if ( $q && false === stripos( wp_json_encode( $x ), $q ) ) {
			continue;
		}
		unset( $x['dirty'], $x['updated'], $x['gsrc'], $x['gowner'] );
		if ( 'todos' === $kindname ) {
			$x['type'] = ! empty( $x['gevent'] ) ? 'calendar item' : ( ! empty( $x['gtask'] ) ? 'Google Task' : ( '' !== (string) ( $x['source'] ?? '' ) ? (string) $x['source'] : 'to-do' ) );
		}
		$out[] = $x;
	}
	return $out;
}

function dwdmi_list( $kind, $pid, $F ) {
	$F = (array) $F;
	switch ( $kind ) {
		case 'project':
			return function_exists( 'dwdmcp_projects' ) ? dwdmcp_projects( (string) ( $F['list'] ?? 'all' ) ) : array();
		case 'hosting':
			$o = array();
			foreach ( get_posts( array( 'post_type' => DWDC_CONTACT, 'post_status' => 'private', 'posts_per_page' => -1 ) ) as $p ) {
				$h = (string) get_post_meta( $p->ID, '_dwdc_hosting', true );
				$r = (string) get_post_meta( $p->ID, '_dwdc_renewal', true );
				if ( '' !== $h || '' !== $r ) {
					$o[] = array( 'id' => $p->ID, 'project' => dwdmi_t( $p->ID ), 'hosting_fee' => $h, 'renewal' => $r, 'list' => (string) get_post_meta( $p->ID, '_dwdc_list', true ) );
				}
			}
			return $o;
		case 'client':
			$q = strtolower( (string) ( $F['search'] ?? '' ) );
			$o = array();
			foreach ( get_posts( array( 'post_type' => DWDC_CLIENT, 'post_status' => 'private', 'posts_per_page' => -1, 'orderby' => 'title', 'order' => 'ASC' ) ) as $p ) {
				$c = dwdc_client( $p );
				if ( $c && ( ! $q || false !== stripos( wp_json_encode( $c ), $q ) ) ) {
					$c['projects'] = array_map( 'intval', get_posts( array( 'post_type' => DWDC_CONTACT, 'post_status' => 'private', 'posts_per_page' => -1, 'fields' => 'ids', 'meta_key' => '_dwdc_client', 'meta_value' => $p->ID ) ) ); // phpcs:ignore
					$o[]           = $c;
				}
			}
			return $o;
		case 'note':
			$o = array();
			foreach ( (array) get_post_meta( $pid, '_dwdc_notes', true ) as $n ) {
				if ( is_array( $n ) ) {
					$o[] = array( 'id' => dwdmi_hid( $n ), 'date' => (string) ( $n['date'] ?? '' ), 'text' => (string) ( $n['text'] ?? '' ) );
				}
			}
			return $o;
		case 'payment':
			$o = array();
			foreach ( (array) get_post_meta( $pid, '_dwdc_payments', true ) as $p ) {
				if ( is_array( $p ) ) {
					$o[] = array( 'id' => dwdmi_hid( $p ) ) + $p;
				}
			}
			return $o;
		case 'work_todo':
			$o = array();
			foreach ( get_posts( array( 'post_type' => DWDC_TASK, 'post_status' => 'private', 'posts_per_page' => -1 ) ) as $p ) {
				$t = dwdc_task( $p );
				if ( is_array( $t ) && ( empty( $t['done'] ) || ! empty( $F['include_done'] ) ) ) {
					$o[] = array( 'id' => (int) $t['id'], 'text' => (string) $t['text'], 'due' => (string) ( $t['due'] ?? '' ), 'time' => (string) ( $t['time'] ?? '' ), 'done' => ! empty( $t['done'] ), 'project_id' => (int) ( $t['contact'] ?? 0 ), 'project' => ! empty( $t['contact'] ) ? dwdmi_t( (int) $t['contact'] ) : '' );
				}
			}
			return $o;
		case 'personal_todo':
			return dwdmi_personal_rows( $F, 'todos' );
		case 'bill':
			return dwdmi_personal_rows( $F, 'bills' );
		case 'money_log':
			return dwdmi_personal_rows( $F, 'money' );
		case 'connects':
			$o = array();
			foreach ( (array) get_option( 'dwdc_upwork_costs', array() ) as $c ) {
				if ( is_array( $c ) && ( empty( $F['year'] ) || 0 === strpos( (string) ( $c['date'] ?? '' ), (string) $F['year'] ) ) ) {
					$o[] = array( 'id' => dwdmi_hid( $c ) ) + $c;
				}
			}
			return $o;
		case 'asset':
			$o = function_exists( 'dwda_list' ) ? dwda_list( $pid ) : array();
			foreach ( function_exists( 'dwdx_form_files' ) ? dwdx_form_files( $pid ) : array() as $f ) {
				$o[] = array( 'id' => 'form', 'name' => $f['name'], 'url' => $f['url'], 'from' => 'onboarding form (delete not possible here)' );
			}
			return $o;
		case 'workout_log':
			$o = array();
			foreach ( (array) get_option( 'dwdfit_log', array() ) as $d => $ex ) {
				if ( ( empty( $F['from'] ) || $d >= $F['from'] ) && ( empty( $F['to'] ) || $d <= $F['to'] ) ) {
					foreach ( (array) $ex as $k => $v ) {
						$o[] = array( 'id' => $d . '|' . $k, 'date' => $d, 'exercise' => $k, 'sets' => $v['s'] ?? array(), 'note' => $v['n'] ?? '' );
					}
				}
			}
			return array_slice( $o, -300 );
		case 'workout_done':
			$s = (array) get_option( 'dwdfit_state', array() );
			return array_map( function ( $d ) { return array( 'id' => $d, 'date' => $d ); }, array_slice( array_keys( (array) ( $s['done'] ?? array() ) ), -120 ) );
		case 'meditation':
			$o = array();
			foreach ( function_exists( 'dwdmind_log' ) ? dwdmind_log() : array() as $d => $x ) {
				$o[] = array( 'id' => $d, 'date' => $d ) + (array) $x;
			}
			return array_slice( $o, -200 );
		case 'meditation_review':
			$o = array();
			foreach ( (array) get_option( 'dwdmind_reviews', array() ) as $wk => $x ) {
				$o[] = array( 'id' => $wk, 'week' => $wk ) + (array) $x;
			}
			return $o;
		case 'goal':
			$y = (string) ( $F['year'] ?? substr( dwdmi_today(), 0, 4 ) );
			return function_exists( 'dwdgoal_get' ) ? (array) ( dwdgoal_get( $y )['goals'] ?? array() ) : array();
		case 'trip':
			return function_exists( 'dwdtr_trips' ) ? dwdtr_trips() : array();
		case 'grocery':
			$s = (array) get_option( 'dwdfit_state', array() );
			$g = (array) ( $s['groc'] ?? array() );
			$o = array();
			foreach ( (array) ( dwdfit_plan()['groceries'] ?? array() ) as $gi => $sec ) {
				foreach ( (array) $sec[1] as $ii => $it ) {
					$o[] = array( 'id' => 'g' . $gi . '_' . $ii, 'section' => $sec[0], 'item' => $it, 'checked' => ! empty( $g[ 'g' . $gi . '_' . $ii ] ) );
				}
			}
			return $o;
		case 'fitness_phase':
			$s = (array) get_option( 'dwdfit_state', array() );
			return array( array( 'id' => 'phase', 'phase' => ( $s['phase'] ?? 'cut' ) ) );
	}
	return null;
}

/* ------------------------------------------------------------------ add / edit / delete / restore */

/** A personal-list item (todos / bills / money) saved through Dream Desk's own route. */
function dwdmi_pe_save( $k, $item ) {
	return dwdmi_rest( 'POST', '/crm/personal', array( 'kind' => $k, 'item' => $item ) );
}
function dwdmi_pe_find( $k, $id ) {
	foreach ( (array) ( dwdpe_get()[ $k ] ?? array() ) as $x ) {
		if ( ( $x['id'] ?? '' ) === $id ) {
			return $x;
		}
	}
	return null;
}
function dwdmi_pe_key( $kind ) {
	return array( 'personal_todo' => 'todos', 'bill' => 'bills', 'money_log' => 'money' )[ $kind ] ?? '';
}
function dwdmi_fit( $body ) {
	return dwdmi_rest( 'POST', '/crm/fitness', $body );
}

function dwdmi_add( $kind, $pid, $f ) {
	$f = (array) $f;
	switch ( $kind ) {
		case 'project':
			$list = (string) ( $f['list'] ?? 'leads' );
			if ( 'leads' === $list ) {
				$d = array_intersect_key( $f, array_flip( array( 'name', 'person', 'email', 'phone', 'company', 'price', 'lead_source', 'followup', 'job', 'website', 'next' ) ) );
				$d += array( 'list' => 'leads', 'stage' => 'new', 'source' => 'Added through Claude' );
				$r = dwdmi_rest( 'POST', '/crm/contact', array_map( 'strval', $d ) );
			} else {
				$r = dwdmi_rest( 'POST', '/crm/job', array( 'name' => (string) ( $f['name'] ?? '' ), 'client_name' => (string) ( $f['client_name'] ?? $f['person'] ?? $f['name'] ?? '' ), 'email' => (string) ( $f['email'] ?? '' ), 'phone' => (string) ( $f['phone'] ?? '' ), 'title' => (string) ( $f['job'] ?? '' ), 'price' => (string) ( $f['price'] ?? '' ), 'balance' => (string) ( $f['price'] ?? '' ), 'deadline' => (string) ( $f['deadline'] ?? '' ), 'next' => (string) ( $f['next'] ?? '' ), 'website' => (string) ( $f['website'] ?? '' ) ) );
				if ( ! is_wp_error( $r ) && 'active' !== $list ) {
					dwdmi_rest( 'POST', '/crm/contact/' . (int) $r['id'], array( 'list' => $list ) );
				}
			}
			return is_wp_error( $r ) ? $r : 'Added ' . ( 'leads' === $list ? 'lead' : 'project' ) . ' "' . dwdmi_t( (int) $r['id'] ) . '" on ' . $list . ' (id ' . (int) $r['id'] . ').';
		case 'client':
			if ( '' === trim( (string) ( $f['name'] ?? '' ) ) ) {
				return new WP_Error( 'x', 'Give the client name.' );
			}
			$id = dwdmi_owner_run( function () use ( $f ) { return dwdc_save_client( 0, $f ); } );
			return 'Added client "' . dwdmi_t( $id ) . '" (id ' . $id . ').';
		case 'note':
			if ( ! $pid ) {
				return new WP_Error( 'x', 'Give project_id.' );
			}
			$r = dwdmi_rest( 'POST', '/crm/contact/' . $pid . '/note', array( 'text' => (string) ( $f['text'] ?? '' ) ) );
			return is_wp_error( $r ) ? $r : 'Added the note to "' . dwdmi_t( $pid ) . '".';
		case 'payment':
			if ( ! $pid ) {
				return new WP_Error( 'x', 'Give project_id.' );
			}
			$r = dwdmi_rest( 'POST', '/crm/contact/' . $pid . '/payment', array( 'amount' => (string) ( $f['amount'] ?? '' ), 'method' => (string) ( $f['method'] ?? 'Other' ), 'date' => dwdmi_day( $f['date'] ?? '' ), 'note' => (string) ( $f['note'] ?? '' ) ) );
			return is_wp_error( $r ) ? $r : 'Logged a $' . ( $f['amount'] ?? '' ) . ' payment on "' . dwdmi_t( $pid ) . '". Owed now: ' . ( $r['balance'] ?? '' ) . '.';
		case 'work_todo':
			$r = dwdmi_rest( 'POST', '/crm/task', array( 'text' => (string) ( $f['text'] ?? '' ), 'due' => dwdmi_day( $f['due'] ?? '' ), 'contact' => (int) ( $f['project_id'] ?? $pid ), 'time' => (string) ( $f['time'] ?? '' ) ) );
			return is_wp_error( $r ) ? $r : 'Added work to-do "' . ( $r['text'] ?? $f['text'] ?? '' ) . '" (id ' . (int) ( $r['id'] ?? 0 ) . ').';
		case 'personal_todo':
		case 'bill':
		case 'money_log':
			$k         = dwdmi_pe_key( $kind );
			$f['id']   = strtolower( wp_generate_password( 10, false ) );
			$r         = dwdmi_pe_save( $k, $f );
			$x         = is_wp_error( $r ) ? null : dwdmi_pe_find( $k, $f['id'] );
			return is_wp_error( $r ) ? $r : ( $x ? 'Added ' . str_replace( '_', ' ', $kind ) . ' "' . ( $x['text'] ?? $x['name'] ?? $x['label'] ?? '' ) . '" (id ' . $x['id'] . ').' : new WP_Error( 'x', 'Dream Desk did not keep it.' ) );
		case 'connects':
			$amt = round( (float) ( $f['amount'] ?? 0 ), 2 );
			if ( $amt <= 0 ) {
				return new WP_Error( 'x', 'Give the amount.' );
			}
			$c   = (array) get_option( 'dwdc_upwork_costs', array() );
			$new = array( 'date' => dwdmi_day( $f['date'] ?? '' ) ?: dwdmi_today(), 'amount' => $amt, 'type' => 'membership' === ( $f['type'] ?? '' ) ? 'membership' : 'connects', 'qty' => absint( $f['qty'] ?? 0 ), 'ref' => 'manual' );
			$c[] = $new;
			update_option( 'dwdc_upwork_costs', $c, false );
			return 'Added a $' . $amt . ' ' . $new['type'] . ' purchase on ' . $new['date'] . ' (id ' . dwdmi_hid( $new ) . ').';
		case 'asset':
			if ( ! $pid || ! preg_match( '#^https?://#', (string) ( $f['url'] ?? '' ) ) ) {
				return new WP_Error( 'x', 'Give project_id and the file link (url).' );
			}
			require_once ABSPATH . 'wp-admin/includes/file.php';
			require_once ABSPATH . 'wp-admin/includes/media.php';
			require_once ABSPATH . 'wp-admin/includes/image.php';
			$tmp = download_url( $f['url'], 120 );
			if ( is_wp_error( $tmp ) ) {
				return $tmp;
			}
			$name = sanitize_file_name( (string) ( $f['name'] ?? '' ) ?: wp_basename( wp_parse_url( $f['url'], PHP_URL_PATH ) ) );
			$aid  = dwdmi_owner_run( function () use ( $tmp, $name, $pid ) { return media_handle_sideload( array( 'name' => $name, 'tmp_name' => $tmp ), $pid ); } );
			if ( is_wp_error( $aid ) ) {
				@unlink( $tmp ); // phpcs:ignore
				return $aid;
			}
			$ids   = array_values( array_filter( array_map( 'intval', (array) get_post_meta( $pid, '_dwdc_assets', true ) ) ) );
			$ids[] = (int) $aid;
			update_post_meta( $pid, '_dwdc_assets', $ids );
			return 'Added file "' . $name . '" to "' . dwdmi_t( $pid ) . '" (id ' . $aid . ').';
		case 'hosting':
			return new WP_Error( 'x', 'Hosting is set on a project: use edit_item with kind hosting (or project) and fields hosting / renewal.' );
		case 'workout_log':
			$d = dwdmi_day( $f['date'] ?? '' ) ?: dwdmi_today();
			$r = dwdmi_fit( array( 'log' => $d, 'ex' => (string) ( $f['exercise'] ?? '' ), 'k' => sanitize_title( (string) ( $f['exercise'] ?? '' ) ), 's' => (array) ( $f['sets'] ?? array() ), 'n' => (string) ( $f['note'] ?? '' ) ) );
			return is_wp_error( $r ) ? $r : 'Logged ' . ( $f['exercise'] ?? '' ) . ' on ' . $d . ' (id ' . $d . '|' . sanitize_title( (string) ( $f['exercise'] ?? '' ) ) . ').';
		case 'workout_done':
			$d = dwdmi_day( $f['date'] ?? '' ) ?: dwdmi_today();
			$r = dwdmi_fit( array( 'done' => $d, 'on' => 1 ) );
			return is_wp_error( $r ) ? $r : 'Marked the workout on ' . $d . ' done.';
		case 'meditation':
			$d = dwdmi_day( $f['date'] ?? '' ) ?: dwdmi_today();
			$r = dwdmi_rest( 'POST', '/crm/mindfulness', array( 'date' => $d, 'min' => (string) ( $f['min'] ?? '' ), 'note' => (string) ( $f['note'] ?? '' ), 'add' => 1 ) );
			return is_wp_error( $r ) ? $r : 'Logged meditation on ' . $d . '.';
		case 'meditation_review':
			$r = dwdmi_rest( 'POST', '/crm/mindfulness/review', array( 'week' => dwdmi_day( $f['week'] ?? '' ) ?: dwdmi_today() ) + array_intersect_key( $f, array_flip( array( 'note', 'practiced', 'avoided', 'presence' ) ) ) );
			return is_wp_error( $r ) ? $r : 'Saved the meditation review.';
		case 'goal':
			$y            = (string) ( $f['year'] ?? substr( dwdmi_today(), 0, 4 ) );
			$data         = dwdgoal_get( $y );
			$g            = array( 'id' => '', 'title' => (string) ( $f['title'] ?? '' ), 'area' => (string) ( $f['area'] ?? '' ), 'type' => (string) ( $f['type'] ?? 'check' ), 'target' => $f['target'] ?? '', 'steps' => array_map( function ( $s ) { return array( 'text' => is_array( $s ) ? ( $s['text'] ?? '' ) : (string) $s ); }, (array) ( $f['steps'] ?? array() ) ) ) + $f;
			$data['goals'][] = $g;
			$r            = dwdmi_rest( 'POST', '/crm/goals/' . $y, array( 'data' => $data ) );
			return is_wp_error( $r ) ? $r : 'Added goal "' . $g['title'] . '" for ' . $y . '.';
		case 'trip':
			$r = dwdmi_rest( 'POST', '/crm/travel', array( 'trip' => array_intersect_key( $f, array_flip( array( 'name', 'start', 'end', 'notes' ) ) ) ) );
			return is_wp_error( $r ) ? $r : 'Added trip "' . ( $f['name'] ?? '' ) . '" (id ' . ( $r['trip'] ?? '' ) . ').';
	}
	return new WP_Error( 'x', 'Unknown kind.' );
}

/** Find a hashed-id row in a post-meta list. Returns [ index, row ] or null. */
function dwdmi_meta_row( $pid, $key, $id ) {
	foreach ( (array) get_post_meta( $pid, $key, true ) as $i => $x ) {
		if ( is_array( $x ) && dwdmi_hid( $x ) === $id ) {
			return array( $i, $x );
		}
	}
	return null;
}

function dwdmi_edit( $kind, $id, $pid, $f ) {
	$f = (array) $f;
	switch ( $kind ) {
		case 'project':
		case 'hosting':
			$pid = dwdmi_proj( $id );
			if ( ! $pid ) {
				return new WP_Error( 'x', 'No project with that id.' );
			}
			$ok = array( 'name', 'ptitle', 'list', 'stage', 'followup', 'deadline', 'next', 'price', 'balance', 'pending', 'person', 'email', 'phone', 'company', 'website', 'lead_source', 'pay_method', 'job', 'hosting', 'renewal', 'staging', 'markup', 'drive', 'ptype', 'completed', 'flag' );
			$d  = array_map( 'strval', array_intersect_key( $f, array_flip( $ok ) ) );
			if ( ! $d ) {
				return new WP_Error( 'x', 'Nothing to change. Fields: ' . implode( ', ', $ok ) . '.' );
			}
			$r = function_exists( 'dwdmcp_write' ) ? dwdmcp_write( 'update_project', array( 'project_id' => $pid, 'fields' => $d ) ) : null;
			if ( is_array( $r ) && ! $r[1] ) {
				$extra = array_diff_key( $d, array_flip( array( 'name', 'ptitle', 'list', 'stage', 'followup', 'deadline', 'next', 'price', 'balance', 'pending', 'person', 'email', 'phone', 'company', 'website', 'lead_source', 'pay_method', 'job', 'hosting', 'renewal' ) ) );
				if ( $extra ) {
					dwdmi_rest( 'POST', '/crm/contact/' . $pid, $extra );
				}
				return $r[0];
			}
			$x = dwdmi_rest( 'POST', '/crm/contact/' . $pid, $d );
			return is_wp_error( $x ) ? $x : 'Updated "' . dwdmi_t( $pid ) . '": ' . implode( ', ', array_map( function ( $k, $v ) { return $k . ' = ' . ( '' === $v ? '(cleared)' : $v ); }, array_keys( $d ), $d ) ) . '.';
		case 'client':
			$cid = (int) $id;
			if ( ! dwdmi_is( $cid, DWDC_CLIENT ) ) {
				return new WP_Error( 'x', 'No client with that id.' );
			}
			$r = dwdmi_rest( 'POST', '/crm/client/' . $cid, array_intersect_key( $f, array_flip( array( 'name', 'email', 'phone', 'company', 'notes' ) ) ) );
			return is_wp_error( $r ) ? $r : 'Updated client "' . dwdmi_t( $cid ) . '" (their projects\' contact details follow).';
		case 'note':
			$row = $pid ? dwdmi_meta_row( $pid, '_dwdc_notes', $id ) : null;
			if ( ! $row ) {
				return new WP_Error( 'x', 'No note with that id on that project (list_items kind note first).' );
			}
			$n                = (array) get_post_meta( $pid, '_dwdc_notes', true );
			$n[ $row[0] ]['text'] = sanitize_textarea_field( (string) ( $f['text'] ?? $row[1]['text'] ) );
			update_post_meta( $pid, '_dwdc_notes', $n );
			return 'Note on "' . dwdmi_t( $pid ) . '" now says: ' . $n[ $row[0] ]['text'];
		case 'payment':
			$row = $pid ? dwdmi_meta_row( $pid, '_dwdc_payments', $id ) : null;
			if ( ! $row ) {
				return new WP_Error( 'x', 'No payment with that id on that project.' );
			}
			if ( isset( $f['amount'] ) ) {
				return new WP_Error( 'x', 'To change an amount, delete the payment and add it again.' );
			}
			$P = (array) get_post_meta( $pid, '_dwdc_payments', true );
			$p = $P[ $row[0] ];
			if ( isset( $f['date'] ) && dwdmi_day( $f['date'] ) ) {
				$p['date'] = $f['date'];
				if ( isset( $p['earned'] ) ) {
					$p['earned'] = $f['date'];
				}
			}
			if ( isset( $f['note'] ) ) {
				$p['note'] = sanitize_text_field( (string) $f['note'] );
			}
			$P[ $row[0] ] = $p;
			update_post_meta( $pid, '_dwdc_payments', $P );
			if ( isset( $f['status'] ) && in_array( $f['status'], array( 'paid', 'held' ), true ) && $f['status'] !== ( $p['status'] ?? 'paid' ) ) {
				dwdmi_rest( 'POST', '/crm/contact/' . $pid . '/payment/' . $row[0] . '/bank', array( 'bank' => 'paid' === $f['status'] ? 1 : 0 ) );
			}
			return 'Updated the $' . $p['amount'] . ' payment on "' . dwdmi_t( $pid ) . '" (' . $p['date'] . ( isset( $f['status'] ) ? ', ' . $f['status'] : '' ) . ').';
		case 'work_todo':
			if ( ! dwdmi_is( (int) $id, DWDC_TASK ) ) {
				return new WP_Error( 'x', 'No work to-do with that id.' );
			}
			$b = array_intersect_key( $f, array_flip( array( 'text', 'done', 'due', 'time' ) ) );
			if ( isset( $f['project_id'] ) ) {
				$b['contact'] = (int) $f['project_id'];
			}
			$r = dwdmi_rest( 'POST', '/crm/task/' . (int) $id, $b );
			return is_wp_error( $r ) ? $r : 'Work to-do now: "' . ( $r['text'] ?? '' ) . '"' . ( ! empty( $r['due'] ) ? ', due ' . $r['due'] : '' ) . ( ! empty( $r['done'] ) ? ', done' : '' ) . '.';
		case 'personal_todo':
		case 'bill':
		case 'money_log':
			$k = dwdmi_pe_key( $kind );
			$x = dwdmi_pe_find( $k, (string) $id );
			if ( ! $x ) {
				return new WP_Error( 'x', 'No ' . str_replace( '_', ' ', $kind ) . ' with that id.' );
			}
			unset( $f['id'] );
			$r = dwdmi_pe_save( $k, array( 'id' => $id ) + $f );
			$x = dwdmi_pe_find( $k, (string) $id );
			return is_wp_error( $r ) ? $r : 'Updated: ' . wp_json_encode( array_intersect_key( $x, array_flip( array( 'text', 'name', 'label', 'due', 'time', 'done', 'amount', 'day', 'freq', 'date', 'note' ) ) ) );
		case 'connects':
			$c = (array) get_option( 'dwdc_upwork_costs', array() );
			foreach ( $c as $i => $x ) {
				if ( is_array( $x ) && dwdmi_hid( $x ) === $id ) {
					if ( isset( $f['amount'] ) ) {
						$c[ $i ]['amount'] = round( (float) $f['amount'], 2 );
					}
					if ( isset( $f['date'] ) && dwdmi_day( $f['date'] ) ) {
						$c[ $i ]['date'] = $f['date'];
					}
					if ( isset( $f['qty'] ) ) {
						$c[ $i ]['qty'] = absint( $f['qty'] );
					}
					if ( isset( $f['type'] ) ) {
						$c[ $i ]['type'] = 'membership' === $f['type'] ? 'membership' : 'connects';
					}
					update_option( 'dwdc_upwork_costs', $c, false );
					return 'Connects purchase now: $' . $c[ $i ]['amount'] . ' on ' . $c[ $i ]['date'] . ' (new id ' . dwdmi_hid( $c[ $i ] ) . ').';
				}
			}
			return new WP_Error( 'x', 'No Connects purchase with that id.' );
		case 'asset':
			$aid = (int) $id;
			if ( ! $pid || ! in_array( $aid, array_map( 'intval', (array) get_post_meta( $pid, '_dwdc_assets', true ) ), true ) ) {
				return new WP_Error( 'x', 'No file with that id on that project.' );
			}
			if ( isset( $f['name'] ) ) {
				wp_update_post( array( 'ID' => $aid, 'post_title' => sanitize_text_field( $f['name'] ) ) );
			}
			return 'Renamed the file to "' . get_the_title( $aid ) . '".';
		case 'workout_log':
			list( $d, $k ) = array_pad( explode( '|', (string) $id, 2 ), 2, '' );
			$L = (array) get_option( 'dwdfit_log', array() );
			if ( ! isset( $L[ $d ][ $k ] ) ) {
				return new WP_Error( 'x', 'No workout entry with that id.' );
			}
			$r = dwdmi_fit( array( 'log' => $d, 'ex' => $k, 'k' => $k, 's' => (array) ( $f['sets'] ?? $L[ $d ][ $k ]['s'] ), 'n' => (string) ( $f['note'] ?? $L[ $d ][ $k ]['n'] ) ) );
			return is_wp_error( $r ) ? $r : 'Updated ' . $k . ' on ' . $d . '.';
		case 'meditation':
			$L = function_exists( 'dwdmind_log' ) ? dwdmind_log() : array();
			if ( ! isset( $L[ $id ] ) ) {
				return new WP_Error( 'x', 'No meditation logged on that day.' );
			}
			$r = dwdmi_rest( 'POST', '/crm/mindfulness', array( 'date' => $id, 'min' => (string) ( $f['min'] ?? $L[ $id ]['min'] ), 'note' => (string) ( $f['note'] ?? $L[ $id ]['note'] ) ) );
			return is_wp_error( $r ) ? $r : 'Updated meditation on ' . $id . '.';
		case 'meditation_review':
			$R = (array) get_option( 'dwdmind_reviews', array() );
			if ( ! isset( $R[ $id ] ) ) {
				return new WP_Error( 'x', 'No review for that week.' );
			}
			$r = dwdmi_rest( 'POST', '/crm/mindfulness/review', array( 'week' => $id ) + array_intersect_key( $f, array_flip( array( 'note', 'practiced', 'avoided', 'presence' ) ) ) + array_intersect_key( $R[ $id ], array_flip( array( 'note', 'practiced', 'avoided', 'presence' ) ) ) );
			return is_wp_error( $r ) ? $r : 'Updated the review for the week of ' . $id . '.';
		case 'goal':
			$y    = (string) ( $f['year'] ?? substr( dwdmi_today(), 0, 4 ) );
			$data = dwdgoal_get( $y );
			foreach ( (array) $data['goals'] as $i => $g ) {
				if ( ( $g['id'] ?? '' ) === $id ) {
					unset( $f['year'], $f['id'] );
					if ( isset( $f['steps'] ) ) {
						$f['steps'] = array_map( function ( $s ) { return is_array( $s ) ? $s : array( 'text' => (string) $s ); }, (array) $f['steps'] );
					}
					$data['goals'][ $i ] = array_merge( $g, $f );
					$r = dwdmi_rest( 'POST', '/crm/goals/' . $y, array( 'data' => $data ) );
					return is_wp_error( $r ) ? $r : 'Updated goal "' . $data['goals'][ $i ]['title'] . '".';
				}
			}
			return new WP_Error( 'x', 'No goal with that id in ' . $y . ' (give fields.year for another year).' );
		case 'trip':
			foreach ( dwdtr_trips() as $t ) {
				if ( $t['id'] === $id ) {
					$r = dwdmi_rest( 'POST', '/crm/travel', array( 'trip' => array_merge( $t, array_intersect_key( $f, array_flip( array( 'name', 'start', 'end', 'notes', 'items', 'recs', 'todos' ) ) ) ) ) );
					return is_wp_error( $r ) ? $r : 'Updated trip "' . ( $f['name'] ?? $t['name'] ) . '".';
				}
			}
			return new WP_Error( 'x', 'No trip with that id.' );
		case 'workout_done':
			return new WP_Error( 'x', 'A workout day is either done or not: add_item marks it done, delete_item unmarks it.' );
		case 'grocery':
			if ( ! preg_match( '/^g\d+_\d+$/', $id ) ) {
				return new WP_Error( 'x', 'No grocery item with that id (list_items kind grocery).' );
			}
			$on = ! isset( $f['checked'] ) || ( true === $f['checked'] || in_array( strtolower( (string) $f['checked'] ), array( '1', 'true', 'yes' ), true ) );
			$r  = dwdmi_fit( array( 'groc' => $id, 'on' => $on ? 1 : 0 ) );
			return is_wp_error( $r ) ? $r : ( $on ? 'Ticked ' : 'Unticked ' ) . $id . ' on the grocery list.';
		case 'fitness_phase':
			$ph = 'build' === strtolower( (string) ( $f['phase'] ?? '' ) ) ? 'build' : ( 'cut' === strtolower( (string) ( $f['phase'] ?? '' ) ) ? 'cut' : '' );
			if ( ! $ph ) {
				return new WP_Error( 'x', 'phase must be cut or build.' );
			}
			$r = dwdmi_fit( array( 'phase' => $ph ) );
			return is_wp_error( $r ) ? $r : 'Fitness phase is now ' . ( 'cut' === $ph ? 'cutting' : 'building' ) . '.';
	}
	return new WP_Error( 'x', 'Unknown kind.' );
}

function dwdmi_delete( $kind, $id, $pid, $dup = false ) {
	$id = (string) $id;
	switch ( $kind ) {
		case 'project':
		case 'client':
		case 'work_todo':
			$type = array( 'project' => DWDC_CONTACT, 'client' => DWDC_CLIENT, 'work_todo' => DWDC_TASK )[ $kind ];
			$pid2 = (int) $id;
			if ( ! dwdmi_is( $pid2, $type ) ) {
				return new WP_Error( 'x', 'No ' . str_replace( '_', ' ', $kind ) . ' with that id.' );
			}
			if ( 'client' === $kind && get_posts( array( 'post_type' => DWDC_CONTACT, 'post_status' => 'private', 'posts_per_page' => 1, 'fields' => 'ids', 'meta_key' => '_dwdc_client', 'meta_value' => $pid2 ) ) ) { // phpcs:ignore
				return new WP_Error( 'x', 'This client still has projects. Delete or move those first.' );
			}
			$label = ( 'project' === $kind ? ( 'leads' === get_post_meta( $pid2, '_dwdc_list', true ) ? 'lead' : 'project' ) : str_replace( '_', ' ', $kind ) ) . ' "' . dwdmi_t( $pid2 ) . '" (id ' . $pid2 . ')';
			$st    = get_post_status( $pid2 );
			wp_trash_post( $pid2 );
			$tid = dwdmi_trash_put( $kind, $label, array( 'post' => $pid2, 'status' => $st ) );
			return 'Deleted ' . $label . '. It is in the trash (trash_id ' . $tid . ').';
		case 'note':
		case 'payment':
			$key = 'note' === $kind ? '_dwdc_notes' : '_dwdc_payments';
			$row = $pid ? dwdmi_meta_row( $pid, $key, $id ) : null;
			if ( ! $row ) {
				return new WP_Error( 'x', 'No ' . $kind . ' with that id on that project (list_items first).' );
			}
			if ( 'note' === $kind ) {
				$n = (array) get_post_meta( $pid, $key, true );
				array_splice( $n, $row[0], 1 );
				update_post_meta( $pid, $key, array_values( $n ) );
				$label = 'note on "' . dwdmi_t( $pid ) . '": ' . mb_substr( (string) $row[1]['text'], 0, 160 );
			} else {
				$r = dwdmi_rest( 'DELETE', '/crm/contact/' . $pid . '/payment/' . $row[0], null, $dup ? array( 'dup' => 1 ) : array() );
				if ( is_wp_error( $r ) ) {
					return $r;
				}
				$label = '$' . $row[1]['amount'] . ' payment (' . ( $row[1]['source'] ?? '' ) . ', ' . ( $row[1]['date'] ?? '' ) . ') on "' . dwdmi_t( $pid ) . '"' . ( $dup ? ', owed unchanged' : ', added back into what is owed' );
			}
			$tid = dwdmi_trash_put( $kind, $label, array( 'project' => $pid, 'row' => $row[1], 'dup' => $dup ) );
			return 'Deleted the ' . $label . '. It is in the trash (trash_id ' . $tid . ').';
		case 'personal_todo':
		case 'bill':
		case 'money_log':
			$k = dwdmi_pe_key( $kind );
			$x = dwdmi_pe_find( $k, $id );
			if ( ! $x ) {
				return new WP_Error( 'x', 'No ' . str_replace( '_', ' ', $kind ) . ' with that id.' );
			}
			$r = dwdmi_rest( 'POST', '/crm/personal', array( 'kind' => $k, 'delete' => $id ) );
			if ( is_wp_error( $r ) ) {
				return $r;
			}
			$label = ( ! empty( $x['gevent'] ) ? 'calendar item' : str_replace( '_', ' ', $kind ) ) . ' "' . ( $x['text'] ?? $x['name'] ?? $x['label'] ?? '' ) . '"' . ( ! empty( $x['due'] ) ? ' (' . $x['due'] . ( ! empty( $x['time'] ) ? ' ' . $x['time'] : '' ) . ')' : '' );
			$tid   = dwdmi_trash_put( $kind, $label, array( 'item' => $x, 'k' => $k ) );
			return 'Deleted the ' . $label . ( ! empty( $x['gevent'] ) ? '; it comes off Google Calendar on the next sync' : ( ! empty( $x['gtask'] ) ? '; it comes off Google Tasks on the next sync' : '' ) ) . '. It is in the trash (trash_id ' . $tid . ').';
		case 'connects':
			$c = (array) get_option( 'dwdc_upwork_costs', array() );
			foreach ( $c as $i => $x ) {
				if ( is_array( $x ) && dwdmi_hid( $x ) === $id ) {
					array_splice( $c, $i, 1 );
					update_option( 'dwdc_upwork_costs', array_values( $c ), false );
					$label = '$' . $x['amount'] . ' ' . ( $x['type'] ?? 'connects' ) . ' purchase on ' . ( $x['date'] ?? '' );
					$tid   = dwdmi_trash_put( $kind, $label, array( 'row' => $x ) );
					return 'Deleted the ' . $label . '. It is in the trash (trash_id ' . $tid . ').';
				}
			}
			return new WP_Error( 'x', 'No Connects purchase with that id.' );
		case 'asset':
			$aid = (int) $id;
			$ids = array_values( array_filter( array_map( 'intval', (array) get_post_meta( $pid, '_dwdc_assets', true ) ) ) );
			if ( ! $pid || ! in_array( $aid, $ids, true ) ) {
				return new WP_Error( 'x', 'No file with that id on that project.' );
			}
			update_post_meta( $pid, '_dwdc_assets', array_values( array_diff( $ids, array( $aid ) ) ) ); // the file itself is kept so it can be restored
			$label = 'file "' . wp_basename( (string) get_attached_file( $aid ) ) . '" on "' . dwdmi_t( $pid ) . '"';
			$tid   = dwdmi_trash_put( $kind, $label, array( 'project' => $pid, 'aid' => $aid ) );
			return 'Deleted the ' . $label . ' from the project. It is in the trash (trash_id ' . $tid . ').';
		case 'hosting':
			$p = dwdmi_proj( $id );
			if ( ! $p ) {
				return new WP_Error( 'x', 'No project with that id.' );
			}
			$old = array( 'hosting' => (string) get_post_meta( $p, '_dwdc_hosting', true ), 'renewal' => (string) get_post_meta( $p, '_dwdc_renewal', true ) );
			dwdmi_rest( 'POST', '/crm/contact/' . $p, array( 'hosting' => '', 'renewal' => '' ) );
			$label = 'hosting ($' . $old['hosting'] . ', renews ' . $old['renewal'] . ') on "' . dwdmi_t( $p ) . '"';
			$tid   = dwdmi_trash_put( $kind, $label, array( 'project' => $p, 'old' => $old ) );
			return 'Removed the ' . $label . '. It is in the trash (trash_id ' . $tid . ').';
		case 'workout_log':
			list( $d, $k ) = array_pad( explode( '|', $id, 2 ), 2, '' );
			$L = (array) get_option( 'dwdfit_log', array() );
			if ( ! isset( $L[ $d ][ $k ] ) ) {
				return new WP_Error( 'x', 'No workout entry with that id.' );
			}
			$old = $L[ $d ][ $k ];
			dwdmi_fit( array( 'log' => $d, 'ex' => $k, 'k' => $k, 's' => array(), 'n' => '' ) );
			$tid = dwdmi_trash_put( $kind, $k . ' on ' . $d, array( 'd' => $d, 'k' => $k, 'v' => $old ) );
			return 'Deleted ' . $k . ' on ' . $d . '. It is in the trash (trash_id ' . $tid . ').';
		case 'workout_done':
			$r = dwdmi_fit( array( 'done' => $id, 'on' => 0 ) );
			if ( is_wp_error( $r ) ) {
				return $r;
			}
			$tid = dwdmi_trash_put( $kind, 'workout done on ' . $id, array( 'd' => $id ) );
			return 'Unmarked the workout on ' . $id . '. It is in the trash (trash_id ' . $tid . ').';
		case 'meditation':
			$L = function_exists( 'dwdmind_log' ) ? dwdmind_log() : array();
			if ( ! isset( $L[ $id ] ) ) {
				return new WP_Error( 'x', 'No meditation logged on that day.' );
			}
			dwdmi_rest( 'POST', '/crm/mindfulness', array( 'date' => $id, 'remove' => 1 ) );
			$tid = dwdmi_trash_put( $kind, 'meditation on ' . $id, array( 'd' => $id, 'v' => $L[ $id ] ) );
			return 'Deleted the meditation on ' . $id . '. It is in the trash (trash_id ' . $tid . ').';
		case 'meditation_review':
			$R = (array) get_option( 'dwdmind_reviews', array() );
			if ( ! isset( $R[ $id ] ) ) {
				return new WP_Error( 'x', 'No review for that week.' );
			}
			dwdmi_rest( 'POST', '/crm/mindfulness/review', array( 'week' => $id, 'remove' => 1 ) );
			$tid = dwdmi_trash_put( $kind, 'meditation review for the week of ' . $id, array( 'w' => $id, 'v' => $R[ $id ] ) );
			return 'Deleted the meditation review for the week of ' . $id . '. It is in the trash (trash_id ' . $tid . ').';
		case 'goal':
			$all = (array) get_option( 'dwdgoal_data', array() );
			foreach ( $all as $y => $data ) {
				foreach ( (array) ( $data['goals'] ?? array() ) as $i => $g ) {
					if ( ( $g['id'] ?? '' ) === $id ) {
						array_splice( $data['goals'], $i, 1 );
						$r = dwdmi_rest( 'POST', '/crm/goals/' . $y, array( 'data' => $data ) );
						if ( is_wp_error( $r ) ) {
							return $r;
						}
						$tid = dwdmi_trash_put( $kind, 'goal "' . $g['title'] . '" (' . $y . ')', array( 'y' => $y, 'g' => $g ) );
						return 'Deleted the goal "' . $g['title'] . '" (' . $y . '). It is in the trash (trash_id ' . $tid . ').';
					}
				}
			}
			return new WP_Error( 'x', 'No goal with that id.' );
		case 'grocery':
			$s   = (array) get_option( 'dwdfit_state', array() );
			$old = (array) ( $s['groc'] ?? array() );
			if ( 'all' === $id ) {
				dwdmi_fit( array( 'grocClear' => 1 ) );
				$tid = dwdmi_trash_put( $kind, 'grocery ticks (' . count( $old ) . ')', array( 'groc' => $old ) );
				return 'Unticked every grocery item (' . count( $old ) . '). It is in the trash (trash_id ' . $tid . ').';
			}
			if ( empty( $old[ $id ] ) ) {
				return new WP_Error( 'x', 'That grocery item is not ticked. The grocery list itself comes from the plan; delete "all" unticks everything.' );
			}
			dwdmi_fit( array( 'groc' => $id, 'on' => 0 ) );
			$tid = dwdmi_trash_put( $kind, 'grocery tick ' . $id, array( 'groc' => array( $id => 1 ) ) );
			return 'Unticked ' . $id . '. It is in the trash (trash_id ' . $tid . ').';
		case 'fitness_phase':
			return new WP_Error( 'x', 'The phase is always cut or build: use edit_item.' );
		case 'trip':
			foreach ( dwdtr_trips() as $t ) {
				if ( $t['id'] === $id ) {
					$r = dwdmi_rest( 'DELETE', '/crm/travel/' . $id );
					if ( is_wp_error( $r ) ) {
						return $r;
					}
					$tid = dwdmi_trash_put( $kind, 'trip "' . $t['name'] . '"', array( 't' => $t ) );
					return 'Deleted the trip "' . $t['name'] . '". It is in the trash (trash_id ' . $tid . ').';
				}
			}
			return new WP_Error( 'x', 'No trip with that id.' );
	}
	return new WP_Error( 'x', 'Unknown kind.' );
}

function dwdmi_restore( $tid ) {
	$all = dwdmi_trash_all();
	$hit = null;
	foreach ( $all as $i => $t ) {
		if ( $t['trash_id'] === $tid ) {
			$hit = $t;
			array_splice( $all, $i, 1 );
			break;
		}
	}
	if ( ! $hit ) {
		return new WP_Error( 'x', 'Nothing in the trash with that id (list_trash).' );
	}
	$d = (array) $hit['data'];
	switch ( $hit['kind'] ) {
		case 'project':
		case 'client':
		case 'work_todo':
			wp_untrash_post( (int) $d['post'] );
			wp_update_post( array( 'ID' => (int) $d['post'], 'post_status' => $d['status'] && 'trash' !== $d['status'] ? $d['status'] : 'private' ) );
			break;
		case 'note':
			$n   = (array) get_post_meta( (int) $d['project'], '_dwdc_notes', true );
			$n[] = $d['row'];
			usort( $n, function ( $a, $b ) { return strcmp( (string) ( $a['date'] ?? '' ), (string) ( $b['date'] ?? '' ) ); } );
			update_post_meta( (int) $d['project'], '_dwdc_notes', array_values( $n ) );
			break;
		case 'payment':
			$pid = (int) $d['project'];
			$p   = (array) $d['row'];
			$P   = (array) get_post_meta( $pid, '_dwdc_payments', true );
			$P[] = $p;
			usort( $P, function ( $a, $b ) { return strcmp( (string) ( $b['date'] ?? '' ), (string) ( $a['date'] ?? '' ) ); } );
			update_post_meta( $pid, '_dwdc_payments', array_values( $P ) );
			$amt   = (float) preg_replace( '/[^\d.]/', '', (string) ( $p['amount'] ?? 0 ) );
			$field = array( 'Stripe' => 'stripe', 'PayPal' => 'paypal', 'Upwork' => 'billed' )[ (string) ( $p['source'] ?? '' ) ] ?? 'manual';
			if ( 'held' !== ( $p['status'] ?? 'paid' ) ) {
				update_post_meta( $pid, '_dwdc_' . $field, (string) round( (float) get_post_meta( $pid, '_dwdc_' . $field, true ) + $amt, 2 ) );
			}
			if ( empty( $d['dup'] ) ) { // the delete put it back into what's owed: take it off again
				$bal = (float) preg_replace( '/[^\d.]/', '', (string) get_post_meta( $pid, '_dwdc_balance', true ) );
				update_post_meta( $pid, '_dwdc_balance', (string) max( 0, round( $bal - $amt, 2 ) ) );
			}
			break;
		case 'personal_todo':
		case 'bill':
		case 'money_log':
			$x  = (array) $d['item'];
			$pe = dwdpe_get();
			$pe[ $d['k'] ][] = $x;
			update_option( 'dwdpe_data', $pe, false );
			// It must not be deleted from Google on the next sync, or hidden when Google sends it again.
			foreach ( array( 'dwdpe_gone' => $x['gtask'] ?? '', 'dwdpe_gone_ev' => $x['gevent'] ?? '', 'dwdmt_todo_gone' => $x['id'] ?? '', 'dwdtr_gone' => $x['id'] ?? '' ) as $opt => $v ) {
				if ( '' !== (string) $v ) {
					update_option( $opt, array_values( array_diff( (array) get_option( $opt, array() ), array( $v ) ) ), false );
				}
			}
			if ( function_exists( 'dwdpe_sig' ) ) {
				update_option( 'dwdpe_gone_sig', array_values( array_diff( (array) get_option( 'dwdpe_gone_sig', array() ), array( dwdpe_sig( $x['text'] ?? '', $x['due'] ?? '' ) ) ) ), false );
			}
			break;
		case 'connects':
			$c   = (array) get_option( 'dwdc_upwork_costs', array() );
			$c[] = $d['row'];
			update_option( 'dwdc_upwork_costs', $c, false );
			break;
		case 'asset':
			$ids   = array_values( array_filter( array_map( 'intval', (array) get_post_meta( (int) $d['project'], '_dwdc_assets', true ) ) ) );
			$ids[] = (int) $d['aid'];
			update_post_meta( (int) $d['project'], '_dwdc_assets', array_values( array_unique( $ids ) ) );
			break;
		case 'hosting':
			dwdmi_rest( 'POST', '/crm/contact/' . (int) $d['project'], (array) $d['old'] );
			break;
		case 'workout_log':
			dwdmi_fit( array( 'log' => $d['d'], 'ex' => $d['k'], 'k' => $d['k'], 's' => (array) ( $d['v']['s'] ?? array() ), 'n' => (string) ( $d['v']['n'] ?? '' ) ) );
			break;
		case 'workout_done':
			dwdmi_fit( array( 'done' => $d['d'], 'on' => 1 ) );
			break;
		case 'meditation':
			$L              = (array) get_option( 'dwdmind_log', array() );
			$L[ $d['d'] ]   = (array) $d['v'];
			ksort( $L );
			update_option( 'dwdmind_log', $L, false );
			if ( function_exists( 'dwdmind_set_todo' ) ) {
				dwdmind_set_todo( $d['d'], true );
			}
			break;
		case 'meditation_review':
			$R            = (array) get_option( 'dwdmind_reviews', array() );
			$R[ $d['w'] ] = (array) $d['v'];
			update_option( 'dwdmind_reviews', $R, false );
			break;
		case 'goal':
			$data            = dwdgoal_get( (string) $d['y'] );
			$data['goals'][] = (array) $d['g'];
			dwdmi_rest( 'POST', '/crm/goals/' . $d['y'], array( 'data' => $data ) );
			break;
		case 'grocery':
			foreach ( array_keys( (array) $d['groc'] ) as $k ) {
				dwdmi_fit( array( 'groc' => $k, 'on' => 1 ) );
			}
			break;
		case 'trip':
			$t = (array) $d['t'];
			if ( function_exists( 'dwdtr_save' ) ) {
				$trips   = dwdtr_trips();
				$trips[] = $t;
				dwdtr_save( $trips );
			}
			break;
	}
	update_option( 'dwdmi_trash', $all, false );
	return 'Restored the ' . $hit['what'] . '.';
}

/** Run one of these tools. Returns [ text, is_error ] or null when the name isn't one of them. */
function dwdmi_call( $name, $in ) {
	$in   = (array) $in;
	$kind = (string) ( $in['kind'] ?? '' );
	$pid  = dwdmi_proj( $in['project_id'] ?? 0 );
	$need = in_array( $kind, array( 'note', 'payment', 'asset' ), true );
	$out  = function ( $r ) { return is_wp_error( $r ) ? array( $r->get_error_message(), true ) : array( is_string( $r ) ? $r : wp_json_encode( $r, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ), false ); };
	switch ( $name ) {
		case 'send_email':
			return dwdmi_send_email( $in );
		case 'get_upload_link':
			$p = dwdmi_proj( $in['project_id'] ?? 0 );
			return $p ? array( 'Upload link for "' . dwdmi_t( $p ) . '" (works for 48 hours): ' . dwdmi_up_url( $p ), false ) : array( 'No project with that id.', true );
		case 'list_desk_actions':
			return $out( dwdmi_actions( (string) ( $in['search'] ?? '' ) ) );
		case 'run_desk_action':
			return $out( dwdmi_run_action( $in ) );
		case 'list_trash':
			return $out( array_map( function ( $t ) { return array( 'trash_id' => $t['trash_id'], 'kind' => $t['kind'], 'what' => $t['what'], 'deleted' => $t['at'] ); }, array_reverse( dwdmi_trash_all() ) ) );
		case 'restore_item':
			return $out( dwdmi_owner_run( function () use ( $in ) { return dwdmi_restore( (string) ( $in['trash_id'] ?? '' ) ); } ) );
	}
	if ( ! in_array( $name, array( 'list_items', 'add_item', 'edit_item', 'delete_item' ), true ) ) {
		return null;
	}
	if ( ! in_array( $kind, dwdmi_kinds(), true ) ) {
		return array( 'kind must be one of: ' . implode( ', ', dwdmi_kinds() ) . '.', true );
	}
	if ( $need && ! $pid && 'add_item' !== $name ) {
		return array( 'Give project_id for ' . $kind . ' (search_desk finds it).', true );
	}
	$f = (array) ( $in['fields'] ?? array() );
	switch ( $name ) {
		case 'list_items':
			$r = dwdmi_list( $kind, $pid, $in['filter'] ?? array() );
			return $out( array( 'kind' => $kind, 'count' => is_array( $r ) ? count( $r ) : 0, 'items' => $r ) );
		case 'add_item':
			if ( $need && ! $pid ) {
				return array( 'Give project_id.', true );
			}
			return $out( dwdmi_owner_run( function () use ( $kind, $pid, $f ) { return dwdmi_add( $kind, $pid, $f ); } ) );
		case 'edit_item':
			return $out( dwdmi_owner_run( function () use ( $kind, $in, $pid, $f ) { return dwdmi_edit( $kind, (string) ( $in['id'] ?? '' ), $pid, $f ); } ) );
		case 'delete_item':
			return $out( dwdmi_owner_run( function () use ( $kind, $in, $pid ) { return dwdmi_delete( $kind, (string) ( $in['id'] ?? '' ), $pid, ! empty( $in['duplicate'] ) ); } ) );
	}
	return null;
}

/** Admin only: empty trash entries whose description contains a word (and delete their posts for good). */
add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/crm/claude-trash/purge', array( 'methods' => 'POST', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function ( $r ) {
		$w    = (string) $r->get_param( 'match' );
		$keep = array();
		$gone = 0;
		foreach ( dwdmi_trash_all() as $t ) {
			if ( strlen( $w ) >= 3 && false !== stripos( $t['what'], $w ) ) {
				if ( ! empty( $t['data']['post'] ) && 'trash' === get_post_status( (int) $t['data']['post'] ) ) {
					wp_delete_post( (int) $t['data']['post'], true );
				}
				if ( 'asset' === $t['kind'] && ! empty( $t['data']['aid'] ) ) {
					wp_delete_attachment( (int) $t['data']['aid'], true );
				}
				$gone++;
			} else {
				$keep[] = $t;
			}
		}
		update_option( 'dwdmi_trash', $keep, false );
		return array( 'removed' => $gone, 'left' => count( $keep ) );
	} ) );
} );


/* ------------------------------------------------------------------ email */

function dwdmi_send_email( $in ) {
	$to = sanitize_email( (string) ( $in['to'] ?? '' ) );
	if ( ! is_email( $to ) || '' === trim( (string) ( $in['subject'] ?? '' ) ) || '' === trim( (string) ( $in['text'] ?? '' ) ) ) {
		return array( 'Need a valid address, a subject and the message.', true );
	}
	if ( true !== ( $in['confirm'] ?? null ) && 'true' !== (string) ( $in['confirm'] ?? '' ) ) {
		return array( 'Not sent. Read it back to Michael (to ' . $to . ', subject "' . $in['subject'] . '") and call again with confirm true once he says yes.', true );
	}
	$r = dwdmi_rest( 'POST', '/crm/send-email', array( 'to' => $to, 'subject' => (string) $in['subject'], 'text' => (string) $in['text'], 'contact' => dwdmi_proj( $in['project_id'] ?? 0 ) ) );
	if ( is_wp_error( $r ) ) {
		return array( $r->get_error_message(), true );
	}
	return empty( $r['sent'] ) ? array( 'The site could not send it (mail error).', true ) : array( 'Sent to ' . $to . ': "' . $in['subject'] . '".', false );
}

/* ------------------------------------------------------------------ upload page for the phone */

function dwdmi_up_sig( $pid, $exp ) {
	return substr( hash_hmac( 'sha256', $pid . '|' . $exp, (string) get_option( 'dwdmcp_token', '' ) . wp_salt( 'auth' ) ), 0, 32 );
}
function dwdmi_up_url( $pid ) {
	$exp = time() + 2 * DAY_IN_SECONDS;
	return add_query_arg( array( 'dwd-up' => $pid, 'e' => $exp, 's' => dwdmi_up_sig( $pid, $exp ) ), home_url( '/' ) );
}
add_action( 'template_redirect', function () {
	if ( empty( $_GET['dwd-up'] ) ) { // phpcs:ignore
		return;
	}
	$pid = (int) $_GET['dwd-up']; // phpcs:ignore
	$exp = (int) ( $_GET['e'] ?? 0 ); // phpcs:ignore
	$sig = (string) ( $_GET['s'] ?? '' ); // phpcs:ignore
	nocache_headers();
	header( 'X-Robots-Tag: noindex, nofollow' );
	$ok = dwdmi_proj( $pid ) && $exp > time() && hash_equals( dwdmi_up_sig( $pid, $exp ), $sig );
	$msg = '';
	if ( $ok && 'POST' === $_SERVER['REQUEST_METHOD'] && ! empty( $_FILES['f'] ) ) { // phpcs:ignore
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';
		$F   = $_FILES['f']; // phpcs:ignore
		$n   = 0;
		$ids = array_values( array_filter( array_map( 'intval', (array) get_post_meta( $pid, '_dwdc_assets', true ) ) ) );
		foreach ( (array) $F['name'] as $i => $name ) {
			if ( UPLOAD_ERR_OK !== (int) $F['error'][ $i ] ) {
				continue;
			}
			$aid = dwdmi_owner_run( function () use ( $F, $i, $name, $pid ) {
				add_filter( 'upload_mimes', 'dwdmi_up_mimes' );
				$a = media_handle_sideload( array( 'name' => sanitize_file_name( $name ), 'tmp_name' => $F['tmp_name'][ $i ], 'size' => $F['size'][ $i ] ), $pid );
				remove_filter( 'upload_mimes', 'dwdmi_up_mimes' );
				return $a;
			} );
			if ( ! is_wp_error( $aid ) ) {
				$ids[] = (int) $aid;
				$n++;
			}
		}
		update_post_meta( $pid, '_dwdc_assets', $ids );
		$msg = $n ? $n . ' file' . ( 1 === $n ? '' : 's' ) . ' saved to ' . esc_html( dwdmi_t( $pid ) ) . '.' : 'Nothing was saved (that file type may not be allowed).';
	}
	echo '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Upload</title><style>body{font-family:system-ui,sans-serif;background:#0d1117;color:#e6edf3;margin:0;padding:28px 20px}h1{font-size:20px}p{color:#9da7b3}.b{display:block;width:100%;padding:16px;margin:14px 0;border-radius:12px;border:0;font-size:17px;font-weight:600}input[type=file]{background:#161b22;color:#e6edf3}.go{background:#13a6ee;color:#fff}.m{background:#12361f;color:#7ee2a8;padding:12px;border-radius:10px}</style></head><body>'; // phpcs:ignore
	if ( ! $ok ) {
		echo '<h1>This upload link has expired</h1><p>Ask Claude for a new one.</p></body></html>';
		exit;
	}
	echo '<h1>Upload to ' . esc_html( dwdmi_t( $pid ) ) . '</h1><p>Photos and files go to this project’s Assets in Dream Desk.</p>' . ( $msg ? '<p class="m">' . $msg . '</p>' : '' ) . '<form method="post" enctype="multipart/form-data"><input class="b" type="file" name="f[]" multiple required><button class="b go" type="submit">Upload</button></form></body></html>'; // phpcs:ignore
	exit;
}, 0 );
function dwdmi_up_mimes( $m ) {
	return function_exists( 'dwda_mimes' ) ? dwda_mimes( $m ) : $m;
}

/* ------------------------------------------------------------------ every other Dream Desk action */

/** Routes the connector never runs through run_desk_action. */
function dwdmi_blocked( $method, $path, $body ) {
	if ( 'DELETE' === $method ) {
		return 'Deletes go through delete_item, so they land in the trash.';
	}
	if ( preg_match( '#^/(mcp|crm/claude-link|crm/claude-trash|personal-sync|client-mail|upwork-mail|crm/ask/key)#', $path ) ) {
		return 'That one is not available from Claude (it would cut off this connection or is for the site itself).';
	}
	if ( 'POST' === $method && ( isset( $body['delete'] ) || isset( $body['remove'] ) ) ) {
		return 'Deletes go through delete_item, so they land in the trash.';
	}
	return '';
}
function dwdmi_actions( $q ) {
	$out = array();
	foreach ( rest_get_server()->get_routes( 'dwd/v1' ) as $route => $handlers ) {
		if ( 0 !== strpos( $route, '/dwd/v1/' ) ) {
			continue;
		}
		$path = substr( $route, 7 );
		$ms   = array();
		foreach ( $handlers as $h ) {
			foreach ( array_keys( (array) $h['methods'] ) as $m ) {
				if ( in_array( $m, array( 'GET', 'POST' ), true ) && ! dwdmi_blocked( $m, preg_replace( '/\(\?P<[a-z]+>[^)]*\)/', '1', $path ), array() ) ) {
					$ms[ $m ] = 1;
				}
			}
		}
		if ( ! $ms ) {
			continue;
		}
		$nice = preg_replace( '/\(\?P<([a-z]+)>[^)]*\)/', '{$1}', $path );
		if ( '' !== $q && false === stripos( $nice, $q ) ) {
			continue;
		}
		$out[] = implode( '/', array_keys( $ms ) ) . ' ' . $nice;
	}
	sort( $out );
	return array( 'count' => count( $out ), 'actions' => $out, 'how' => 'Fill in {id} with the project id. Most POST actions take the same field names Dream Desk shows. If unsure, run the GET first to see the current values.' );
}
function dwdmi_run_action( $in ) {
	$m    = strtoupper( (string) ( $in['method'] ?? 'GET' ) );
	$path = '/' . ltrim( (string) ( $in['path'] ?? '' ), '/' );
	$path = preg_replace( '#^/?wp-json/dwd/v1#', '', $path );
	$path = preg_replace( '#^/dwd/v1#', '', $path );
	$body = (array) ( $in['body'] ?? array() );
	if ( ! in_array( $m, array( 'GET', 'POST' ), true ) ) {
		return new WP_Error( 'x', 'method must be GET or POST.' );
	}
	$why = dwdmi_blocked( $m, $path, $body );
	if ( $why ) {
		return new WP_Error( 'x', $why );
	}
	if ( 'POST' === $m && preg_match( '#(email|mail|send|invite|review)#', $path ) && true !== ( $in['confirm'] ?? null ) && 'true' !== (string) ( $in['confirm'] ?? '' ) ) {
		return new WP_Error( 'x', 'This one sends something to a person. Tell Michael what will go out and to whom, then call again with confirm true.' );
	}
	$q = array();
	if ( false !== strpos( $path, '?' ) ) {
		list( $path, $qs ) = explode( '?', $path, 2 );
		parse_str( $qs, $q );
	}
	if ( 'GET' === $m ) {
		$q    = array_merge( $q, $body );
		$body = null;
	}
	$r = dwdmi_rest( $m, $path, $body, $q );
	if ( is_wp_error( $r ) ) {
		return $r;
	}
	$j = wp_json_encode( $r, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
	$j = preg_replace( '/"(secret|password|pass|pwd|token|key|api_key|access_token|refresh_token)"\s*:\s*"[^"]*"/i', '"$1":"(hidden)"', (string) $j );
	return strlen( $j ) > 60000 ? substr( $j, 0, 60000 ) . '… (cut short)' : $j;
}
