<?php
/**
 * Dream Desk · Fitness: Michael's plan from January 1 (meals, workouts, groceries), the phase he's in
 * (cutting or building), grocery checks and the workouts he ticked off.
 */
defined( 'ABSPATH' ) || exit;

/** The plan itself: meals (cut / build), three workouts, the weekly grocery list and the rules. */
function dwdfit_plan() {
	return array(
		'start'   => '2027-01-01',
		'intro'   => '2027-01-17', // first two weeks: two sets each
		'summary' => 'Lift three days a week, eat about 150 g of protein a day, and use the cutting portions until your waist is where you want it. Then keep the same meals and add food to support muscle growth.',
		'meals'   => array(
			array( 'id' => 'b', 'name' => 'Breakfast', 'cut' => '3 eggs, ¾ cup liquid egg whites and 1 oz cheddar, scrambled. 1 banana on the side.', 'build' => 'Same breakfast, plus ½ cup dry oats, cooked.', 'add' => '+ ½ cup dry oats, cooked' ),
			array( 'id' => 'l', 'name' => 'Lunch', 'cut' => 'Bean and cheese burrito: 1 cup refried beans, 1 oz cheddar, 1 large tortilla. 1 cup plain nonfat Greek yogurt on the side or as sour cream.', 'build' => 'Same lunch.', 'add' => '' ),
			array( 'id' => 'd', 'name' => 'Dinner', 'cut' => '7 oz cooked blackened salmon with asparagus, or 6 oz cooked chicken breast with hibachi veggies. 1 cup cooked rice, 1 tsp oil for cooking.', 'build' => 'Same dinner, with 1½ cups cooked rice.', 'add' => '1½ cups rice instead of 1' ),
			array( 'id' => 's', 'name' => 'Snack', 'cut' => '1 apple and 1 oz almonds.', 'build' => 'Same snack.', 'add' => '' ),
		),
		'dinners' => 'Blackened salmon five nights, homemade hibachi chicken two nights. Swap the order whenever you want.',
		'cutnote' => 'About 2,000–2,200 calories and 150 g protein a day. Count any extra oil or hibachi sauce. Waist shrinking? Keep the portions. No change in waist or weekly average weight after three consistent weeks? Take out 100–150 calories a day: extra oil, sauce, or a smaller rice portion first.',
		'buildnote' => 'The oats and extra rice add about 250 calories a day. If your weight is steady and your lifts keep improving, stay there. No need to force a bulk.',
		'workouts' => array(
			array( 'day' => 1, 'name' => 'Monday', 'ex' => array( array( 'Hip thrust', '3×8–12' ), array( 'Dumbbell bench press', '3×8–12' ), array( 'Lat pulldown', '3×8–12' ), array( 'Dumbbell curl', '3×10–15' ), array( 'Triceps pushdown', '3×10–15' ) ) ),
			array( 'day' => 3, 'name' => 'Wednesday', 'ex' => array( array( 'Romanian deadlift', '3×8–10' ), array( 'Bulgarian split squat', '2×8–12 per leg' ), array( 'Seated cable row', '3×8–12' ), array( 'Dumbbell shoulder press', '2×8–12' ), array( 'Hammer curl', '2×10–15' ), array( 'Overhead cable triceps extension', '2×10–15' ), array( 'Dead bug', '2×8–12 per side' ) ) ),
			array( 'day' => 5, 'name' => 'Friday', 'ex' => array( array( 'Leg press', '3×10–15' ), array( 'Hip thrust', '2×10–15' ), array( 'Incline dumbbell press', '3×8–12' ), array( 'Lat pulldown', '2×8–12' ), array( 'Cable curl', '3×10–15' ), array( 'Triceps pushdown', '3×10–15' ), array( 'Reverse crunch', '2×10–15' ) ) ),
		),
		'rules'   => array(
			'Fri, Jan 1: do the Monday workout. The normal schedule starts Mon, Jan 4.',
			'First two weeks: two sets per exercise, ending each set with about three clean reps left.',
			'After that, use the sets listed. Hit the top of the rep range on every set with good form? Add a little weight.',
			'Most non-lifting days: a 25–30 minute walk.',
		),
		'groceries' => array(
			array( 'Protein and dairy', array( '2 dozen eggs', '3 × 16 oz cartons liquid egg whites', '16 oz cheddar', '2 × 32 oz tubs plain nonfat Greek yogurt', 'About 3 lb raw salmon', '1 lb raw chicken breast' ) ),
			array( 'Beans and grains', array( '5 × 16 oz cans refried beans', '1 pack large tortillas (at least 7)', '1 bag rice (2 lb)', 'Rolled oats (once you’re building)' ) ),
			array( 'Produce', array( '7 bananas', '7 apples', 'About 2 lb asparagus', 'Hibachi veggies (or zucchini, mushrooms and onion)' ) ),
			array( 'Pantry', array( '1 bag almonds (at least 7 oz)', 'Cooking oil', 'Blackening seasoning', 'Soy sauce or hibachi sauce' ) ),
		),
		'prep'    => 'Portion the cheese and almonds into 1 oz servings, cook a batch of rice, and freeze the salmon you won’t cook in the next couple of days.',
	);
}


/** The workout on a date: Jan 1 is the Monday workout, then Mon/Wed/Fri from Jan 4. Null on other days. */
function dwdfit_workout_on( $d ) {
	$P = dwdfit_plan();
	if ( $d < $P['start'] ) {
		return null;
	}
	if ( $d === $P['start'] ) {
		return $P['workouts'][0];
	}
	if ( $d < gmdate( 'Y-m-d', strtotime( $P['start'] . ' +3 days' ) ) ) {
		return null;
	}
	$wd = (int) gmdate( 'w', strtotime( $d . ' 12:00:00' ) );
	foreach ( $P['workouts'] as $w ) {
		if ( $w['day'] === $wd ) {
			return $w;
		}
	}
	return null;
}

/** The to-do id for a workout date: fit20270104. */
function dwdfit_tid( $d ) {
	return 'fit' . str_replace( '-', '', $d );
}

/**
 * Keep the next three weeks of workouts on the personal to-do list (once per day). A workout to-do Michael
 * deleted is never put back.
 */
function dwdfit_sync_todos( $force = false ) {
	if ( ! function_exists( 'dwdpe_clean' ) ) {
		return;
	}
	$today = wp_date( 'Y-m-d' );
	if ( ! $force && get_option( 'dwdfit_gen2' ) === $today ) {
		return;
	}
	update_option( 'dwdfit_gen2', $today, false );
	$P    = dwdfit_plan();
	$made = (array) get_option( 'dwdfit_made', array() );
	$all  = get_option( 'dwdpe_data', array() );
	if ( ! is_array( $all ) ) {
		return;
	}
	$all['todos'] = (array) ( $all['todos'] ?? array() );
	$ids          = array_column( $all['todos'], 'id' );
	$from         = $today;
	$changed      = false;
	// Workouts in the next week only, so the to-do count isn't padded with ones weeks away.
	foreach ( $all['todos'] as $i => $tt ) {
		if ( preg_match( '/^fit(\d{4})(\d{2})(\d{2})$/', (string) ( $tt['id'] ?? '' ), $m ) && empty( $tt['done'] ) && $m[1] . '-' . $m[2] . '-' . $m[3] > gmdate( 'Y-m-d', strtotime( $today . ' +7 days' ) ) ) {
			unset( $all['todos'][ $i ] );
			$made    = array_values( array_diff( $made, array( $tt['id'] ) ) );
			$changed = true;
		}
	}
	$all['todos'] = array_values( $all['todos'] );
	$ids          = array_column( $all['todos'], 'id' );
	for ( $i = 0; $i < 8; $i++ ) {
		$d = gmdate( 'Y-m-d', strtotime( $from . ' +' . $i . ' days' ) );
		$w = dwdfit_workout_on( $d );
		if ( ! $w ) {
			continue;
		}
		$id = dwdfit_tid( $d );
		if ( in_array( $id, $made, true ) || in_array( $id, $ids, true ) ) {
			continue;
		}
		$names          = array_map( function ( $e ) { return $e[0]; }, array_slice( $w['ex'], 0, 3 ) );
		$all['todos'][] = dwdpe_clean( 'todos', array(
			'id'     => $id,
			'text'   => 'Workout: ' . $w['name'] . ( $d === $P['start'] ? ' (day one!)' : '' ),
			'note'   => implode( ', ', $names ) . '…',
			'due'    => $d,
			'done'   => false,
			'tag'    => 'health',
			'source' => 'Fitness',
			'dirty'  => false,
		) );
		$made[]  = $id;
		$changed = true;
	}
	if ( $changed ) {
		update_option( 'dwdpe_data', $all, false );
		update_option( 'dwdfit_made', array_slice( $made, -300 ), false );
	}
}
add_action( 'init', function () {
	if ( current_user_can( 'manage_options' ) ) {
		dwdfit_sync_todos();
	}
}, 40 );

/** Ticked off on the to-do list or on the Fitness page: both stay in step. */
function dwdfit_set_done( $d, $on ) {
	$all = get_option( 'dwdpe_data', array() );
	$id  = dwdfit_tid( $d );
	foreach ( (array) ( $all['todos'] ?? array() ) as $i => $t ) {
		if ( ( $t['id'] ?? '' ) === $id ) {
			$all['todos'][ $i ]['done']    = (bool) $on;
			$all['todos'][ $i ]['done_at'] = $on ? current_time( 'mysql' ) : '';
			update_option( 'dwdpe_data', $all, false );
		}
	}
}

/** Workout dates that are done: ticked here, or the to-do ticked on the list. */
function dwdfit_done_map() {
	$s    = (array) get_option( 'dwdfit_state', array() );
	$done = (array) ( $s['done'] ?? array() );
	$all  = get_option( 'dwdpe_data', array() );
	foreach ( (array) ( $all['todos'] ?? array() ) as $t ) {
		if ( preg_match( '/^fit(\d{4})(\d{2})(\d{2})$/', (string) ( $t['id'] ?? '' ), $m ) ) {
			$k = $m[1] . '-' . $m[2] . '-' . $m[3];
			if ( ! empty( $t['done'] ) ) {
				$done[ $k ] = 1;
			} else {
				unset( $done[ $k ] );
			}
		}
	}
	return $done;
}

function dwdfit_state() {
	$s = get_option( 'dwdfit_state', array() );
	$s = is_array( $s ) ? $s : array();
	return array(
		'phase' => ( $s['phase'] ?? 'cut' ) === 'build' ? 'build' : 'cut',
		'groc'  => (object) ( is_array( $s['groc'] ?? null ) ? $s['groc'] : array() ),
		'done'  => (object) dwdfit_done_map(),
		'log'   => (object) ( is_array( get_option( 'dwdfit_log' ) ) ? get_option( 'dwdfit_log' ) : array() ),
	);
}

add_action( 'rest_api_init', function () {
	$can  = function () { return current_user_can( 'manage_options' ); };
	$resp = function () { dwdfit_sync_todos(); return array( 'plan' => dwdfit_plan(), 'state' => dwdfit_state(), 'today' => wp_date( 'Y-m-d' ) ); };
	register_rest_route( 'dwd/v1', '/crm/fitness', array(
		array( 'methods' => 'GET', 'permission_callback' => $can, 'callback' => $resp ),
		// One change at a time: phase, a grocery check, clear all grocery checks, or a workout done/undone.
		array( 'methods' => 'POST', 'permission_callback' => $can, 'callback' => function ( $r ) use ( $resp ) {
			$s = (array) get_option( 'dwdfit_state', array() );
			$p = (array) $r->get_json_params();
			if ( isset( $p['phase'] ) ) {
				$s['phase'] = 'build' === $p['phase'] ? 'build' : 'cut';
			}
			if ( isset( $p['groc'] ) ) {
				$k = substr( sanitize_key( (string) $p['groc'] ), 0, 40 );
				$g = (array) ( $s['groc'] ?? array() );
				if ( ! empty( $p['on'] ) ) {
					$g[ $k ] = 1;
				} else {
					unset( $g[ $k ] );
				}
				$s['groc'] = $g;
			}
			if ( ! empty( $p['grocClear'] ) ) {
				$s['groc'] = array();
			}
			if ( isset( $p['done'] ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $p['done'] ) ) {
				$d = (array) ( $s['done'] ?? array() );
				if ( ! empty( $p['on'] ) ) {
					$d[ $p['done'] ] = 1;
				} else {
					unset( $d[ $p['done'] ] );
				}
				ksort( $d );
				$s['done'] = array_slice( $d, -400, null, true );
				dwdfit_set_done( $p['done'], ! empty( $p['on'] ) );
			}
			// One exercise on one day: the sets (weight × reps) and a note.
			if ( isset( $p['log'], $p['ex'] ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $p['log'] ) ) {
				$L   = (array) get_option( 'dwdfit_log', array() );
				$k   = substr( sanitize_title( (string) $p['ex'] ), 0, 60 );
				$set = array();
				foreach ( array_slice( (array) ( $p['s'] ?? array() ), 0, 8 ) as $x ) {
					$x     = (array) $x;
					$set[] = array( '' === (string) ( $x[0] ?? '' ) ? '' : round( (float) $x[0], 1 ), '' === (string) ( $x[1] ?? '' ) ? '' : (int) $x[1] );
				}
				$note = mb_substr( sanitize_textarea_field( (string) ( $p['n'] ?? '' ) ), 0, 1000 );
				$has  = '' !== $note || count( array_filter( $set, function ( $x ) { return '' !== $x[0] || '' !== $x[1]; } ) );
				if ( $has ) {
					$L[ $p['log'] ][ $k ] = array( 's' => $set, 'n' => $note );
				} else {
					unset( $L[ $p['log'] ][ $k ] );
					if ( empty( $L[ $p['log'] ] ) ) {
						unset( $L[ $p['log'] ] );
					}
				}
				ksort( $L );
				update_option( 'dwdfit_log', $L, false );
			}
			update_option( 'dwdfit_state', $s, false );
			return $resp();
		} ),
	) );
} );
