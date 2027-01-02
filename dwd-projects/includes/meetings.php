<?php
/**
 * Client meetings for the top of Dream Desk Home: today's Zoom, Upwork and Google Meet calls with their times
 * and join links.
 *
 * Calendly and Upwork both put every booked call on Mike's Google Calendar, so a small Google Apps Script
 * (calendar read-only, no extra services to enable) sends the next 14 days of events here every 15 minutes.
 * Only real meetings are kept: events with a Zoom/Meet/Teams/Upwork link or another guest.
 */
defined( 'ABSPATH' ) || exit;

function dwdmt_token() {
	$t = (string) get_option( 'dwdmt_token', '' );
	if ( '' === $t ) {
		$t = wp_generate_password( 40, false );
		update_option( 'dwdmt_token', $t, false );
	}
	return $t;
}

function dwdmt_script() {
	$url = rest_url( 'dwd/v1/meetings-sync' );
	$tok = dwdmt_token();
		$extra = wp_json_encode( array_values( (array) get_option( 'dwdpe_extra_cals', array( 'mptarr33@gmail.com' ) ) ) );
	return <<<JS
// Dream Desk · Inbox. Read-only: every 15 minutes it sends the next 14 days of your Google Calendar
// (Calendly, Upwork, Zoom and Meet calls), the last 3 days of Upwork emails (invites, client
// messages, hires) and emails to and from your clients (for their project pages) to Dream Desk. It never changes your calendar or your email.
// Click Run on "setup" once; it then updates every 15 minutes.
var DREAM_DESK = '{$url}';
var TOKEN = '{$tok}';
var EXTRA_CALENDARS = {$extra}; // calendars shared with you, e.g. your personal Gmail calendar

function syncMeetings() {
  var me = Session.getEffectiveUser().getEmail().toLowerCase();
  var now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate()), end = new Date(start.getTime() + 14 * 864e5);
  // Every calendar you have turned on in Google Calendar (your own plus shared ones, e.g. your personal Gmail),
  // except holiday and birthday calendars.
  var cals = CalendarApp.getAllCalendars().filter(function (c) { return (c.isSelected() || c.getId() === Session.getEffectiveUser().getEmail()) && c.getId().indexOf('#') < 0; });
  EXTRA_CALENDARS.forEach(function (id) { var c = CalendarApp.getCalendarById(id); if (c && cals.every(function (x) { return x.getId() !== id; })) { cals.push(c); } });
  var seen = {}, all = [];
  cals.forEach(function (c) { c.getEvents(start, end).forEach(function (e) { if (!seen[e.getId()]) { seen[e.getId()] = 1; all.push(e); } }); });
  var events = all.filter(function (e) { return !e.isAllDayEvent(); }).map(function (e) {
    return { id: e.getId(), title: e.getTitle(), start: e.getStartTime().toISOString(), end: e.getEndTime().toISOString(), location: e.getLocation() || '',
      desc: (e.getDescription() || '').slice(0, 3000), guests: e.getGuestList().map(function (g) { return g.getEmail(); }).filter(function (m) { return m.toLowerCase() !== me; }),
      mine: e.getMyStatus() !== CalendarApp.GuestStatus.NO };
  });
  // Upwork emails from the last 3 days: interview invites, client messages, hires, offers, ended contracts.
  var q = 'from:upwork.com newer_than:3d (subject:"Invitation to Interview" OR subject:"sent you a message" OR subject:"hired you" OR subject:offer OR subject:"contract has ended" OR subject:"contract ended")';
  var messages = [];
  GmailApp.search(q, 0, 60).forEach(function (t) {
    t.getMessages().forEach(function (m) {
      if (m.getDate() < new Date(now.getTime() - 3 * 864e5)) { return; }
      messages.push({ id: m.getId(), date: Utilities.formatDate(m.getDate(), 'UTC', "yyyy-MM-dd'T'HH:mm:ss'Z'"), subject: m.getSubject(), body: m.getPlainBody().slice(0, 20000) });
    });
  });
  var r = UrlFetchApp.fetch(DREAM_DESK, { method: 'post', contentType: 'application/json', headers: { 'X-DWD-Token': TOKEN }, payload: JSON.stringify({ events: events, messages: messages }), muteHttpExceptions: true });
  Logger.log(r.getResponseCode() + ' ' + r.getContentText().slice(0, 300));
  try { var plan = JSON.parse(r.getContentText()).mail; if (plan) { syncClientMail(plan); } } catch (err) { Logger.log('Client emails: ' + err); }
}

// Client emails for the project pages: anything from the last 2 days to or from a client,
// plus the full history of a few clients each run (until every client is loaded).
function syncClientMail(plan) {
  var want = {}; (plan.emails || []).forEach(function (e) { want[e] = 1; });
  var pack = function (m) {
    return { id: m.getId(), thread: m.getThread().getId(), date: Utilities.formatDate(m.getDate(), 'UTC', "yyyy-MM-dd'T'HH:mm:ss'Z'"),
      from: m.getFrom(), to: m.getTo(), cc: m.getCc(), subject: m.getSubject(), body: m.getPlainBody().slice(0, 12000), unread: m.isUnread() };
  };
  var hits = function (m) { return (m.getFrom() + ' ' + m.getTo() + ' ' + m.getCc()).toLowerCase().match(/[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}/g) || []; };
  var out = [], seen = {};
  GmailApp.search('newer_than:2d -in:spam -in:trash -from:upwork.com', 0, 100).forEach(function (t) {
    t.getMessages().forEach(function (m) {
      if (!seen[m.getId()] && hits(m).some(function (a) { return want[a]; })) { seen[m.getId()] = 1; out.push(pack(m)); }
    });
  });
  var state = {}; // emails still new in Dream Desk: read in Gmail since?
  (plan.check || []).forEach(function (id) { try { var gm = GmailApp.getMessageById(id); if (gm) { state[id] = gm.isUnread(); } } catch (e) {} });
  var done = [], t0 = Date.now();
  (plan.backfill || []).forEach(function (e) {
    if (Date.now() - t0 > 200000) { return; } // stay well inside Apps Script's time limit
    GmailApp.search('(from:' + e + ' OR to:' + e + ' OR cc:' + e + ') -in:spam -in:trash', 0, 60).forEach(function (t) {
      t.getMessages().forEach(function (m) { if (!seen[m.getId()]) { seen[m.getId()] = 1; out.push(pack(m)); } });
    });
    done.push(e);
  });
  for (var i = 0; i < out.length || (i === 0 && (done.length || Object.keys(state).length)); i += 150) {
    var r = UrlFetchApp.fetch(DREAM_DESK.replace('meetings-sync', 'client-mail'), { method: 'post', contentType: 'application/json', headers: { 'X-DWD-Token': TOKEN },
      payload: JSON.stringify({ messages: out.slice(i, i + 150), done: i + 150 >= out.length ? done : [], state: i === 0 ? state : {} }), muteHttpExceptions: true });
    Logger.log('Client emails ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
  }
}

function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'syncMeetings') { ScriptApp.deleteTrigger(t); } });
  ScriptApp.newTrigger('syncMeetings').timeBased().everyMinutes(15).create();
  syncMeetings();
}
JS;
}

/** Turn raw calendar events into meetings (or nothing, for flights, reminders and the like). */
function dwdmt_parse( $events ) {
	$out = array();
	foreach ( array_slice( (array) $events, 0, 300 ) as $e ) {
		$e     = (array) $e;
		$title = trim( sanitize_text_field( (string) ( $e['title'] ?? '' ) ) );
		$loc   = (string) ( $e['location'] ?? '' );
		$desc  = (string) ( $e['desc'] ?? '' );
		$s     = strtotime( (string) ( $e['start'] ?? '' ) );
		if ( ! $s || '' === $title || ( isset( $e['mine'] ) && ! $e['mine'] ) ) {
			continue;
		}
		$hay  = $loc . ' ' . $desc;
		$link = '';
		$kind = '';
		foreach ( array(
			'Zoom'        => '#https://[\w.-]*zoom\.us/(?:j|my|w)/[^\s"<>]+#i',
			'Upwork'      => '#https://www\.upwork\.com/(?:ab/)?messages/rooms/[^\s"<>?]+(?:\?uvm=true)?#i',
			'Google Meet' => '#https://meet\.google\.com/[a-z0-9-]+#i',
			'Teams'       => '#https://teams\.microsoft\.com/[^\s"<>]+#i',
		) as $k => $re ) {
			if ( preg_match( $re, $hay, $m ) ) {
				$link = $m[0];
				$kind = $k;
				break;
			}
		}
		// Upwork puts the join link last; prefer that one over the plain room link.
		if ( 'Upwork' === $kind && preg_match( '#https://www\.upwork\.com/ab/messages/rooms/[^\s"<>]+\?uvm=true#i', $hay, $m ) ) {
			$link = $m[0];
		}
		$guests = array_values( array_filter( array_map( 'sanitize_email', (array) ( $e['guests'] ?? array() ) ) ) );
		// Booked through someone else's booking page (Google appointment page, Calendly…): they organize it,
		// so they aren't listed as a guest and a phone call has no link. Keep those too.
		$booked = preg_match( '/Booked by|Invitee|calendly\.com|appointment|I will call you/i', $desc ) || preg_match( '/\b(?:call|meeting|chat|consult(?:ation)?|interview)\s+with\b/i', $title );
		if ( '' === $link && ! $guests && ! $booked ) {
			continue;
		}
		if ( '' === $link && preg_match( '/I will call you|phone call|call you at/i', $desc ) ) {
			$kind = 'Phone call';
		}
		$src = stripos( $hay, 'calendly.com' ) !== false ? 'Calendly' : ( stripos( $hay, 'upwork.com' ) !== false ? 'Upwork' : '' );
		// Who: "Aliny and Dream Web Digital" → Aliny; "Sherry / Michael" → Sherry.
		$who = preg_replace( '/\s+(?:and|&|\/|-|with|x)\s+(?:Dream Web Digital|Michael(?: Tarr)?|Mike)\s*$/i', '', $title );
		$who = preg_replace( '/^(?:Dream Web Digital|Michael(?: Tarr)?|Mike)\s+(?:and|&|\/|-|with|x)\s+/i', '', $who );
		$about = '';
		if ( preg_match( '/meeting with .+? about <a[^>]*>([^<]+)</i', $desc, $m ) ) {
			$about = html_entity_decode( $m[1], ENT_QUOTES );
		} elseif ( preg_match( '/Event Name\s*\n\s*([^\n]+)/', $desc, $m ) ) {
			$about = $m[1];
		}
		$out[] = array(
			'id'     => substr( sanitize_text_field( (string) ( $e['id'] ?? '' ) ), 0, 120 ),
			'title'  => $title,
			'who'    => $who,
			'about'  => sanitize_text_field( $about ),
			'start'  => gmdate( 'c', $s ),
			'end'    => gmdate( 'c', strtotime( (string) ( $e['end'] ?? '' ) ) ?: $s + 1800 ),
			'kind'   => $kind ? $kind : 'Meeting',
			'source' => $src,
			'link'   => esc_url_raw( $link ),
			'guests' => array_slice( $guests, 0, 5 ),
		);
	}
	usort( $out, function ( $a, $b ) { return strcmp( $a['start'], $b['start'] ); } );
	return $out;
}

/** Remember meeting links by calendar event id (without "@google.com"). */
function dwdmt_save_links( $map ) {
	$lk = (array) get_option( 'dwdmt_links', array() );
	foreach ( (array) $map as $id => $link ) {
		$id   = preg_replace( '/@google\.com$/', '', sanitize_text_field( (string) $id ) );
		$link = esc_url_raw( (string) $link );
		if ( $id && preg_match( '#^https://#', $link ) ) {
			$lk[ $id ] = $link;
		}
	}
	update_option( 'dwdmt_links', array_slice( $lk, -300, null, true ), false );
}

function dwdmt_store( $events, $via ) {
	$m = dwdmt_parse( $events );
	update_option( 'dwdmt_data', array( 'at' => current_time( 'mysql' ), 'via' => $via, 'meetings' => $m ), false );
	if ( function_exists( 'dwdff_cal_log' ) ) {
		dwdff_cal_log( $m ); // kept so Fireflies recordings can be filed by the call they belong to
	}
	return array( 'ok' => true, 'meetings' => count( $m ) );
}

/** Today's meetings plus the next few, with times in the site's time zone (for the Home bar). */
function dwdmt_summary() {
	$d = get_option( 'dwdmt_data', array() );
	if ( empty( $d['at'] ) ) {
		return null;
	}
	$tz    = wp_timezone();
	$today = current_time( 'Y-m-d' );
	$now   = time();
	$list  = array();
	foreach ( (array) ( $d['meetings'] ?? array() ) as $m ) {
		$s = strtotime( $m['start'] );
		$e = strtotime( $m['end'] );
		if ( $e < $now - DAY_IN_SECONDS ) {
			continue; // the browser shows dates and times in Mike's own time zone and drops past days
		}
		// Meet / Zoom links Google keeps outside the event text (sent by the Personal calendar sync).
		if ( empty( $m['link'] ) ) {
			$lk = (array) get_option( 'dwdmt_links', array() );
			$k  = preg_replace( '/@google\.com$/', '', (string) $m['id'] );
			if ( ! empty( $lk[ $k ] ) ) {
				$m['link'] = $lk[ $k ];
				$m['kind'] = false !== strpos( $lk[ $k ], 'meet.google.com' ) ? 'Google Meet' : ( false !== strpos( $lk[ $k ], 'zoom.us' ) ? 'Zoom' : $m['kind'] );
			}
		}
		$m['date'] = wp_date( 'Y-m-d', $s, $tz );
		$m['time'] = wp_date( 'g:i A', $s, $tz );
		$m['ts']   = $s;
		$m['te']   = $e;
		$list[]    = $m;
	}
	$fresh = 'script' === ( $d['via'] ?? '' ) && current_time( 'timestamp' ) - strtotime( $d['at'] ) < 2 * HOUR_IN_SECONDS;
	return array( 'at' => $d['at'], 'via' => $d['via'] ?? '', 'fresh' => $fresh, 'today' => $today, 'list' => array_slice( $list, 0, 40 ) );
}

add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/meetings-sync', array(
		'methods'             => 'POST',
		'permission_callback' => function ( $r ) {
			$t = (string) $r->get_header( 'x_dwd_token' );
			return '' !== $t && hash_equals( dwdmt_token(), $t );
		},
		'callback'            => function ( $r ) {
			$d   = (array) $r->get_json_params();
			$res = dwdmt_store( (array) ( $d['events'] ?? array() ), 'script' );
			$msg = array_slice( (array) ( $d['messages'] ?? array() ), 0, 200 );
			if ( $msg ) {
				$res['inbox'] = dwdin_apply_mail( $msg );
				if ( function_exists( 'dwdm_apply' ) ) {
					$res['upwork'] = dwdm_apply( $msg );
				}
			}
			$res['calls'] = dwdin_apply_meetings( dwdmt_parse( (array) ( $d['events'] ?? array() ) ) );
			$res['todos']   = dwdmt_todos();
			$res['headsup'] = dwdmt_headsup();
			update_option( 'dwdin_last', current_time( 'mysql' ), false );
			if ( function_exists( 'dwdcm_plan' ) ) {
				$res['mail'] = dwdcm_plan(); // the script then sends emails to/from these clients
			}
			return $res;
		},
	) );
	$admin = function () { return current_user_can( 'manage_options' ); };
	// Attach a meeting link to a calendar event by hand (or from the Personal sync).
	register_rest_route( 'dwd/v1', '/crm/meeting-link', array( 'methods' => 'POST', 'permission_callback' => $admin, 'callback' => function ( $r ) {
		dwdmt_save_links( array( (string) $r->get_param( 'id' ) => (string) $r->get_param( 'link' ) ) );
		return array( 'ok' => true, 'meetings' => dwdmt_summary() );
	} ) );
	register_rest_route( 'dwd/v1', '/crm/meetings/todos', array( 'methods' => 'POST', 'permission_callback' => $admin, 'callback' => function () { return array( 'changed' => dwdmt_todos() ); } ) );
	register_rest_route( 'dwd/v1', '/crm/meetings', array(
		array( 'methods' => 'GET', 'permission_callback' => $admin, 'callback' => function () { return array( 'meetings' => dwdmt_summary(), 'script' => dwdmt_script() ); } ),
		// Admin load (used once to fill today in before the script is set up).
		array( 'methods' => 'POST', 'permission_callback' => $admin, 'callback' => function ( $r ) {
			$d = get_option( 'dwdmt_data', array() );
			if ( 'script' === ( $d['via'] ?? '' ) ) {
				return array( 'ok' => false, 'reason' => 'The calendar script is already sending meetings.' );
			}
			return dwdmt_store( (array) ( $r->get_json_params()['events'] ?? array() ), 'manual' );
		} ),
	) );
} );

/**
 * Every meeting becomes a to-do with its join link, and Mike gets an email heads-up shortly before it starts.
 * Runs on each calendar sync (every 15 minutes). Meeting to-dos have source 'Meeting' and id 'mtg' + a hash of the
 * event id; they follow the calendar (time changes, cancellations) until they are done.
 */
function dwdmt_todos() {
	if ( ! function_exists( 'dwdpe_get' ) || ! function_exists( 'dwdpe_clean' ) ) {
		return 0;
	}
	$d = get_option( 'dwdmt_data', array() );
	$tz = new DateTimeZone( 'America/New_York' );
	$now = time();
	$want = array();
	foreach ( (array) ( $d['meetings'] ?? array() ) as $m ) {
		$s = strtotime( (string) $m['start'] );
		if ( ! $s || $s < $now - 2 * HOUR_IN_SECONDS || $s > $now + 14 * DAY_IN_SECONDS ) {
			continue;
		}
		$link = (string) ( $m['link'] ?? '' );
		if ( '' === $link ) {
			$lk = (array) get_option( 'dwdmt_links', array() );
			$k  = preg_replace( '/@google\.com$/', '', (string) $m['id'] );
			$link = (string) ( $lk[ $k ] ?? '' );
		}
		$id = 'mtg' . substr( md5( preg_replace( '/@google\.com$/', '', (string) $m['id'] ) . '|' . gmdate( 'Ymd', $s ) ), 0, 10 );
		$want[ $id ] = array(
			'text'   => $m['title'],
			'due'    => wp_date( 'Y-m-d', $s, $tz ),
			'time'   => wp_date( 'g:i A', $s, $tz ),
			'link'   => $link,
			'note'   => trim( ( $link ? 'Join: ' . $link . "\n" : '' ) . ( ! empty( $m['kind'] ) && 'Meeting' !== $m['kind'] ? $m['kind'] . ' meeting' : 'Meeting' ) . ( ! empty( $m['guests'] ) ? ' with ' . implode( ', ', array_map( function ( $g ) { return strstr( $g, '@', true ); }, (array) $m['guests'] ) ) : '' ) ),
			'tag'    => 'work',
			'source' => 'Meeting',
		);
	}
	$all     = get_option( 'dwdpe_data', array() );
	$all     = is_array( $all ) ? $all : array();
	$todos   = isset( $all['todos'] ) && is_array( $all['todos'] ) ? array_values( $all['todos'] ) : array();
	$deleted = (array) get_option( 'dwdmt_todo_gone', array() );
	$have    = array();
	$changed = 0;
	foreach ( $todos as $i => $t ) {
		$id = (string) ( $t['id'] ?? '' );
		if ( 0 !== strpos( $id, 'mtg' ) ) {
			continue;
		}
		$have[ $id ] = 1;
		if ( ! empty( $t['done'] ) ) {
			continue;
		}
		if ( isset( $want[ $id ] ) ) {
			$n = $want[ $id ];
			if ( $n['text'] !== ( $t['text'] ?? '' ) || $n['due'] !== ( $t['due'] ?? '' ) || $n['time'] !== ( $t['time'] ?? '' ) || $n['link'] !== ( $t['link'] ?? '' ) ) {
				$todos[ $i ] = dwdpe_clean( 'todos', $n + array( 'dirty' => false ), $t );
				$changed++;
			}
		} else {
			unset( $todos[ $i ] ); // over, cancelled or moved off the calendar
			$changed++;
		}
	}
	foreach ( $want as $id => $n ) {
		if ( isset( $have[ $id ] ) || in_array( $id, $deleted, true ) ) {
			continue;
		}
		$todos[] = dwdpe_clean( 'todos', $n + array( 'id' => $id, 'done' => false, 'dirty' => false ) );
		$changed++;
	}
	if ( $changed ) {
		$all['todos'] = array_values( $todos );
		update_option( 'dwdpe_data', $all, false );
	}
	return $changed;
}

/** Email heads-up about 15–35 minutes before each meeting, with the join link. Once per meeting. */
function dwdmt_headsup() {
	$d    = get_option( 'dwdmt_data', array() );
	$sent = (array) get_option( 'dwdmt_warned', array() );
	$tz   = new DateTimeZone( 'America/New_York' );
	$now  = time();
	$to   = function_exists( 'dwdac_me' ) ? dwdac_me() : get_option( 'admin_email' );
	$n    = 0;
	foreach ( (array) ( $d['meetings'] ?? array() ) as $m ) {
		$s   = strtotime( (string) $m['start'] );
		$key = md5( (string) $m['id'] . '|' . $s );
		if ( ! $s || $s <= $now || $s > $now + 40 * MINUTE_IN_SECONDS || in_array( $key, $sent, true ) ) {
			continue;
		}
		$link = (string) ( $m['link'] ?? '' );
		if ( '' === $link ) {
			$lk   = (array) get_option( 'dwdmt_links', array() );
			$link = (string) ( $lk[ preg_replace( '/@google\.com$/', '', (string) $m['id'] ) ] ?? '' );
		}
		$mins = max( 1, (int) round( ( $s - $now ) / 60 ) );
		$when = wp_date( 'g:i A', $s, $tz ) . ' ET';
		$html = dwdp_email_html( array(
			'eyebrow' => 'Meeting soon',
			'title'   => $m['title'],
			'intro'   => 'Starts at <strong>' . esc_html( $when ) . '</strong> (in about ' . $mins . ' minutes).' . ( $link ? '' : '<br><br>No join link was found on the calendar invite. Check the invite email.' ),
			'rows'    => array_values( array_filter( array(
				array( 'When', $when ),
				! empty( $m['kind'] ) ? array( 'Where', $m['kind'] ) : null,
				! empty( $m['guests'] ) ? array( 'With', implode( ', ', (array) $m['guests'] ) ) : null,
				$link ? array( 'Link', $link ) : null,
			) ) ),
			'buttons' => $link ? array( array( 'Join meeting', $link ) ) : array(),
			'footer'  => 'Dream Desk ·',
		) );
		wp_mail( $to, 'In ' . $mins . ' min: ' . $m['title'] . ' (' . $when . ')', $html, array( 'Content-Type: text/html; charset=UTF-8', 'X-DWD-Own: 1' ) );
		$sent[] = $key;
		$n++;
	}
	if ( $n ) {
		update_option( 'dwdmt_warned', array_slice( $sent, -200 ), false );
	}
	return $n;
}
