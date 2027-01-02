<?php
/**
 * Dream Desk · Mindfulness: a daily meditation log (minutes + notes per day), a "Meditate" to-do each day on
 * the personal list, streaks, and a quote for the day.
 */
defined( 'ABSPATH' ) || exit;

/** Quotes for the page, one per day in rotation. */
function dwdmind_quotes() {
	return array(
		array( 'You can’t stop the waves, but you can learn to surf.', 'Jon Kabat-Zinn' ),
		array( 'Wherever you go, there you are.', 'Jon Kabat-Zinn' ),
		array( 'Realize deeply that the present moment is all you have.', 'Eckhart Tolle' ),
		array( 'Life is the dancer and you are the dance.', 'Eckhart Tolle' ),
		array( 'You are the sky. Everything else is just the weather.', 'Pema Chödrön' ),
		array( 'Nothing ever goes away until it has taught us what we need to know.', 'Pema Chödrön' ),
		array( 'Feelings come and go like clouds in a windy sky. Conscious breathing is my anchor.', 'Thich Nhat Hanh' ),
		array( 'Walk as if you are kissing the Earth with your feet.', 'Thich Nhat Hanh' ),
		array( 'Sometimes your joy is the source of your smile, but sometimes your smile can be the source of your joy.', 'Thich Nhat Hanh' ),
		array( 'In the beginner’s mind there are many possibilities, but in the expert’s there are few.', 'Shunryu Suzuki' ),
		array( 'Wisdom tells me I am nothing. Love tells me I am everything. Between the two my life flows.', 'Sri Nisargadatta Maharaj' ),
		array( 'Be still, and know that I am God.', 'Psalm 46:10' ),
		array( 'Therefore do not worry about tomorrow, for tomorrow will worry about itself.', 'Matthew 6:34' ),
		array( 'Cast all your anxiety on him because he cares for you.', '1 Peter 5:7' ),
		array( 'The kingdom of God is within you.', 'Luke 17:21' ),
		array( 'Let everything happen to you: beauty and terror. Just keep going. No feeling is final.', 'Rainer Maria Rilke' ),
		array( 'Be patient toward all that is unsolved in your heart.', 'Rainer Maria Rilke' ),
		array( 'Almost everything will work again if you unplug it for a few minutes, including you.', 'Anne Lamott' ),
		array( 'Within you there is a stillness and a sanctuary to which you can retreat at any time and be yourself.', 'Hermann Hesse' ),
		array( 'Your vision will become clear only when you can look into your own heart.', 'Carl Jung' ),
		array( 'The wound is the place where the Light enters you.', 'Rumi' ),
		array( 'When you realize nothing is lacking, the whole world belongs to you.', 'Lao Tzu' ),
		array( 'Quiet the mind, and the soul will speak.', 'Ma Jaya Sati Bhagavati' ),
		array( 'Breathe. Let go. And remind yourself that this very moment is the only one you know you have for sure.', 'Oprah Winfrey' ),
	);
}

/** Sessions: date => { min, note, at }. A to-do ticked on the list counts as a session too. */
function dwdmind_log() {
	$L   = get_option( 'dwdmind_log', array() );
	$L   = is_array( $L ) ? $L : array();
	$all = get_option( 'dwdpe_data', array() );
	foreach ( (array) ( $all['todos'] ?? array() ) as $t ) {
		if ( preg_match( '/^mind(\d{4})(\d{2})(\d{2})$/', (string) ( $t['id'] ?? '' ), $m ) ) {
			$d = $m[1] . '-' . $m[2] . '-' . $m[3];
			if ( ! empty( $t['done'] ) && empty( $L[ $d ] ) ) {
				$L[ $d ] = array( 'min' => '', 'note' => '', 'at' => (string) ( $t['done_at'] ?? '' ) );
			} elseif ( empty( $t['done'] ) && isset( $L[ $d ] ) && '' === (string) $L[ $d ]['min'] && '' === (string) $L[ $d ]['note'] ) {
				unset( $L[ $d ] ); // unticked on the list and nothing logged
			}
		}
	}
	ksort( $L );
	return $L;
}

/** Today's "Meditate" to-do on the personal list. Yesterday's, if it wasn't done, goes away instead of piling up as overdue. */
function dwdmind_sync_todo() {
	if ( ! function_exists( 'dwdpe_clean' ) ) {
		return;
	}
	$today = wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) );
	if ( get_option( 'dwdmind_gen' ) === $today ) {
		return;
	}
	update_option( 'dwdmind_gen', $today, false );
	$all = get_option( 'dwdpe_data', array() );
	if ( ! is_array( $all ) ) {
		return;
	}
	$id    = 'mind' . str_replace( '-', '', $today );
	$todos = array();
	$have  = false;
	foreach ( (array) ( $all['todos'] ?? array() ) as $t ) {
		if ( preg_match( '/^mind(\d{8})$/', (string) ( $t['id'] ?? '' ) ) && ( $t['id'] ?? '' ) !== $id && empty( $t['done'] ) ) {
			continue;
		}
		if ( ( $t['id'] ?? '' ) === $id ) {
			$have = true;
		}
		$todos[] = $t;
	}
	if ( ! $have ) {
		$todos[] = dwdpe_clean( 'todos', array( 'id' => $id, 'text' => 'Meditate', 'note' => 'Log it on the Mindfulness page: minutes and a note.', 'due' => $today, 'done' => false, 'tag' => 'health', 'source' => 'Mindfulness', 'dirty' => false ) );
	}
	// Sundays: a "Weekly meditation review" to-do, unless this week's review is already written.
	$wk  = dwdmind_week( $today );
	$rid = 'mindrv' . str_replace( '-', '', $wk );
	$rv  = dwdmind_reviews();
	if ( false && '7' === wp_date( 'N', null, new DateTimeZone( 'America/New_York' ) ) && empty( $rv[ $wk ] ) ) { // off: the every-2-weeks "Fill out your meditation review" reminder (fitness.php) replaces it
		$hasr = false;
		foreach ( $todos as $t ) {
			if ( ( $t['id'] ?? '' ) === $rid ) {
				$hasr = true;
			}
		}
		if ( ! $hasr ) {
			$todos[] = dwdpe_clean( 'todos', array( 'id' => $rid, 'text' => 'Weekly meditation review', 'note' => 'What did I actually practice? What did I avoid? Am I more present, less caught in mental replay, more willing to connect?', 'due' => $today, 'done' => false, 'tag' => 'health', 'source' => 'Mindfulness', 'dirty' => false ) );
		}
	}
	$all['todos'] = array_values( $todos );
	update_option( 'dwdpe_data', $all, false );
}
add_action( 'init', function () {
	if ( current_user_can( 'manage_options' ) ) {
		dwdmind_sync_todo();
	}
}, 41 );

/** Monday (Y-m-d) of the week a day falls in. Reviews are kept per week, Monday to Sunday. */
function dwdmind_week( $d ) {
	$t = strtotime( $d . ' 12:00:00' );
	return gmdate( 'Y-m-d', $t - ( ( (int) gmdate( 'N', $t ) - 1 ) * DAY_IN_SECONDS ) );
}

/** Weekly reviews: monday => { note, at } (older ones: practiced, avoided, presence). */
function dwdmind_reviews() {
	$R = get_option( 'dwdmind_reviews', array() );
	$R = is_array( $R ) ? $R : array();
	krsort( $R );
	return $R;
}

/** Tick or untick the day's to-do to match the log. */
function dwdmind_set_todo( $d, $on ) {
	dwdmind_set_todo_id( 'mind' . str_replace( '-', '', $d ), $on );
}
function dwdmind_set_todo_id( $id, $on ) {
	$all = get_option( 'dwdpe_data', array() );
	foreach ( (array) ( $all['todos'] ?? array() ) as $i => $t ) {
		if ( ( $t['id'] ?? '' ) === $id ) {
			$all['todos'][ $i ]['done']    = (bool) $on;
			$all['todos'][ $i ]['done_at'] = $on ? current_time( 'mysql' ) : '';
			update_option( 'dwdpe_data', $all, false );
		}
	}
}

add_action( 'rest_api_init', function () {
	$can  = function () { return current_user_can( 'manage_options' ); };
	$resp = function () {
		dwdmind_sync_todo();
		return array( 'log' => (object) dwdmind_log(), 'quotes' => dwdmind_quotes(), 'today' => wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) ), 'week' => dwdmind_week( wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) ) ), 'reviews' => (object) dwdmind_reviews() );
	};
	// The weekly review: { week (any day in it), note } (older reviews also have practiced, avoided, presence), or { week, remove: 1 }.
	register_rest_route( 'dwd/v1', '/crm/mindfulness/review', array( 'methods' => 'POST', 'permission_callback' => $can, 'callback' => function ( $r ) use ( $resp ) {
		$p = (array) $r->get_json_params();
		$d = (string) ( $p['week'] ?? wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) ) );
		if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $d ) || $d > wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) ) ) {
			return new WP_Error( 'dwdmind_week', 'Pick this week or an earlier one.', array( 'status' => 400 ) );
		}
		$wk = dwdmind_week( $d );
		$R  = get_option( 'dwdmind_reviews', array() );
		$R  = is_array( $R ) ? $R : array();
		if ( ! empty( $p['remove'] ) ) {
			unset( $R[ $wk ] );
		} else {
			$x = array();
			foreach ( array( 'note', 'practiced', 'avoided', 'presence' ) as $k ) {
				$x[ $k ] = mb_substr( sanitize_textarea_field( (string) ( $p[ $k ] ?? '' ) ), 0, 4000 );
			}
			if ( '' === $x['note'] . $x['practiced'] . $x['avoided'] . $x['presence'] ) {
				return new WP_Error( 'dwdmind_empty', 'Write a few words about your week.', array( 'status' => 400 ) );
			}
			$x['at']   = current_time( 'mysql' );
			$R[ $wk ] = $x;
			dwdmind_set_todo_id( 'mindrv' . str_replace( '-', '', $wk ), true );
			dwdmind_set_todo_id( 'mwr' . gmdate( 'Ymd', strtotime( $wk . ' +6 days' ) ), true ); // the Sunday "Fill out your weekly meditation review" to-do
		}
		update_option( 'dwdmind_reviews', $R, false );
		return $resp();
	} ) );
	register_rest_route( 'dwd/v1', '/crm/mindfulness', array(
		array( 'methods' => 'GET', 'permission_callback' => $can, 'callback' => $resp ),
		// Save a day's session (minutes and/or a note), or remove it with { date, remove: 1 }.
		array( 'methods' => 'POST', 'permission_callback' => $can, 'callback' => function ( $r ) use ( $resp ) {
			$p = (array) $r->get_json_params();
			$d = (string) ( $p['date'] ?? '' );
			if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $d ) || $d > wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) ) ) {
				return new WP_Error( 'dwdmind_date', 'Pick today or an earlier day.', array( 'status' => 400 ) );
			}
			$L = get_option( 'dwdmind_log', array() );
			$L = is_array( $L ) ? $L : array();
			if ( ! empty( $p['remove'] ) ) {
				unset( $L[ $d ] );
				dwdmind_set_todo( $d, false );
			} else {
				$min     = '' === (string) ( $p['min'] ?? '' ) ? '' : max( 0, min( 600, (int) $p['min'] ) );
				$note = sanitize_textarea_field( (string) ( $p['note'] ?? '' ) );
				if ( ! empty( $p['add'] ) && isset( $L[ $d ] ) ) { // the form clears after saving: a second save the same day adds to it
					$min  = '' === $min ? $L[ $d ]['min'] : ( (int) $L[ $d ]['min'] + $min );
					$note = trim( (string) $L[ $d ]['note'] . ( '' !== $note && '' !== (string) $L[ $d ]['note'] ? "\n" : '' ) . $note );
				}
				$L[ $d ] = array( 'min' => $min, 'note' => mb_substr( $note, 0, 4000 ), 'at' => $L[ $d ]['at'] ?? current_time( 'mysql' ) );
				dwdmind_set_todo( $d, true );
			}
			ksort( $L );
			update_option( 'dwdmind_log', $L, false );
			return $resp();
		} ),
	) );
} );

/**
 * Nightly reminder email at 9 PM Eastern (checked hourly, sent once a night):
 * - "Meditate" only if nothing is logged for today on the Mindfulness page.
 * - "Burn your intention" every night from Dec 24, 2026 through Jan 5, 2027 (13 nights).
 * Nothing is sent on a night with neither.
 */
function dwdmind_nightly() {
	$tz  = new DateTimeZone( 'America/New_York' );
	$now = new DateTime( 'now', $tz );
	$day = $now->format( 'Y-m-d' );
	if ( (int) $now->format( 'G' ) < 21 || get_option( 'dwdmind_nightly_sent' ) === $day ) {
		return;
	}
	$items = array();
	$log   = dwdmind_log();
	if ( empty( $log[ $day ] ) ) {
		$items[] = array( 'Meditate', 'You haven’t logged a session today. Even 5 minutes counts. Log it on Dream Desk when you’re done.' );
	}
	if ( $day >= '2026-12-24' && $day <= '2027-01-05' ) {
		$n       = (int) ( new DateTime( '2026-12-24', $tz ) )->diff( new DateTime( $day, $tz ) )->days + 1;
		$items[] = array( 'Burn your intention', 'Night ' . $n . ' of 13.' );
	}
	update_option( 'dwdmind_nightly_sent', $day, false );
	if ( ! $items ) {
		return;
	}
	$subj = 'Tonight: ' . implode( ' + ', array_map( function ( $i ) { return $i[0]; }, $items ) );
	$html = '<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;max-width:520px">';
	foreach ( $items as $i ) {
		$html .= '<p style="margin:0 0 16px"><b style="font-size:18px">☐ ' . esc_html( $i[0] ) . '</b><br>' . esc_html( $i[1] ) . '</p>';
	}
	$html .= '<p style="margin:20px 0 0"><a href="' . esc_url( home_url( '/desk/#mindfulness' ) ) . '" style="color:#1B7EC3;font-weight:600;text-decoration:none">Open Mindfulness in Dream Desk</a></p></div>';
	wp_mail( 'mike@dreamwebdigital.com', $subj, $html, array( 'Content-Type: text/html; charset=UTF-8', 'X-DWD-Own: 1' ) );
}
add_action( 'dwdmind_nightly', 'dwdmind_nightly' );
add_action( 'init', function () {
	if ( ! wp_next_scheduled( 'dwdmind_nightly' ) ) {
		wp_schedule_event( time() + 300, 'hourly', 'dwdmind_nightly' );
	}
}, 40 );
