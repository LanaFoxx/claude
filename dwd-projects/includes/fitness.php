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

function dwdfit_state() {
	$s = get_option( 'dwdfit_state', array() );
	$s = is_array( $s ) ? $s : array();
	return array(
		'phase' => ( $s['phase'] ?? 'cut' ) === 'build' ? 'build' : 'cut',
		'groc'  => (object) ( is_array( $s['groc'] ?? null ) ? $s['groc'] : array() ),
		'done'  => (object) ( is_array( $s['done'] ?? null ) ? $s['done'] : array() ),
	);
}

add_action( 'rest_api_init', function () {
	$can  = function () { return current_user_can( 'manage_options' ); };
	$resp = function () { return array( 'plan' => dwdfit_plan(), 'state' => dwdfit_state(), 'today' => wp_date( 'Y-m-d' ) ); };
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
			}
			update_option( 'dwdfit_state', $s, false );
			return $resp();
		} ),
	) );
} );
