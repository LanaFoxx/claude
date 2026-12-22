<?php
/**
 * Dream Desk · Goals: a yearly goals page (starts with 2027). Each goal has an area, a "why", a target that is
 * either typed in or tracked automatically from Dream Desk (income, workouts, meditation, weight), and
 * quarterly milestones. Plus a word for the year and a short vision.
 */
defined( 'ABSPATH' ) || exit;

function dwdgoal_areas() {
	return array( 'business' => 'Business', 'money' => 'Money', 'health' => 'Health', 'mind' => 'Mind', 'life' => 'Life & travel', 'people' => 'People' );
}

/** Numbers Dream Desk already knows, for a given year. */
function dwdgoal_auto( $y ) {
	$y   = (string) $y;
	$out = array();
	// Income: the year's total from Income overview (web design + CA Tax Courses + Mojo's), all sources.
	$tot  = function ( $yy ) { if ( function_exists( 'dwdio_overview' ) ) { $o = dwdio_overview( (string) $yy ); return (float) ( $o['total'] ?? 0 ); } return 0; };
	$prev = (int) $y - 1;
	$tax  = function_exists( 'dwdtax_all' ) ? (array) ( dwdtax_all()[ $prev ] ?? array() ) : array();
	$out['income'] = array( 'label' => 'Total income in ' . $y . ' (all sources)', 'value' => round( $tot( $y ) ), 'unit' => '$', 'prev' => round( $tot( $prev ) ), 'prev_year' => $prev, 'prev_tax' => isset( $tax['read']['gross_receipts'] ) && null !== $tax['read']['gross_receipts'] ? (float) $tax['read']['gross_receipts'] : ( isset( $tax['manual'] ) && '' !== $tax['manual'] ? (float) $tax['manual'] : null ) );
	// Workouts ticked off.
	$w = 0;
	if ( function_exists( 'dwdfit_done_map' ) ) {
		foreach ( array_keys( dwdfit_done_map() ) as $d ) {
			$w += 0 === strpos( (string) $d, $y . '-' ) ? 1 : 0;
		}
	}
	$out['workouts'] = array( 'label' => 'Workouts done in ' . $y, 'value' => $w, 'unit' => 'workouts' );
	// Meditation days.
	$m = 0;
	if ( function_exists( 'dwdmind_log' ) ) {
		foreach ( array_keys( dwdmind_log() ) as $d ) {
			$m += 0 === strpos( (string) $d, $y . '-' ) ? 1 : 0;
		}
	}
	$out['meditation'] = array( 'label' => 'Days meditated in ' . $y, 'value' => $m, 'unit' => 'days' );
	// Weight: latest weigh-in (any year), and the first one of this year as the starting point.
	$s    = (array) get_option( 'dwdfit_state', array() );
	$body = (array) ( $s['body'] ?? array() );
	ksort( $body );
	$last = null;
	$first = null;
	foreach ( $body as $d => $b ) {
		$wt = is_array( $b ) ? ( $b[0] ?? '' ) : '';
		if ( '' === $wt || null === $wt ) {
			continue;
		}
		$last = (float) $wt;
		if ( null === $first && 0 === strpos( (string) $d, $y . '-' ) ) {
			$first = (float) $wt;
		}
	}
	// Bank: checking + savings balances (same as Home and the widget).
	$bal  = get_option( 'dwdpl_balances', array() );
	$bank = null;
	foreach ( (array) ( $bal['accounts'] ?? array() ) as $ac ) {
		if ( preg_match( '/checking|savings|money market|cd|depository/i', (string) ( $ac['type'] ?? '' ) ) ) {
			$bank = (float) $bank + (float) ( isset( $ac['available'] ) && null !== $ac['available'] ? $ac['available'] : ( $ac['current'] ?? 0 ) );
		}
	}
	$out['bank'] = array( 'label' => 'Bank balance (checking + savings)', 'value' => null === $bank ? null : round( $bank ), 'unit' => '$' );
	$out['weight'] = array( 'label' => 'Latest weigh-in', 'value' => $last, 'start' => $first, 'unit' => 'lb' );
	return $out;
}

function dwdgoal_seed( $y ) {
	$id = function () { return substr( md5( wp_generate_password( 12, false ) ), 0, 10 ); };
	$st = function ( $q, $t ) use ( $id ) { return array( 'id' => $id(), 'q' => $q, 'text' => $t, 'done' => false ); };
	return array(
		'word'   => '',
		'vision' => '',
		'goals'  => array(
			array( 'id' => $id(), 'area' => 'money', 'title' => 'Make $300k', 'why' => 'About $25k a month. 2026 came in around $250k, so this is a step up, not a leap.', 'type' => 'auto', 'auto' => 'income', 'target' => 300000, 'unit' => '$', 'cur' => '', 'dir' => 'up', 'done' => false, 'steps' => array(
				$st( 1, 'Pick 2 or 3 services to lead with and raise prices on new projects' ),
				$st( 2, 'Offer a monthly care plan to every finished client' ),
				$st( 3, 'Get 10 new client reviews' ),
				$st( 4, 'Plan 2028 pricing and capacity' ),
			) ),
			array( 'id' => $id(), 'area' => 'health', 'title' => 'Train 3 days a week all year', 'why' => 'The Planet Fitness plan: about 150 workouts across 2027.', 'type' => 'auto', 'auto' => 'workouts', 'target' => 150, 'unit' => 'workouts', 'cur' => '', 'dir' => 'up', 'done' => false, 'steps' => array() ),
			array( 'id' => $id(), 'area' => 'health', 'title' => 'Smaller waist, bigger arms and glutes', 'why' => 'The goal from the Fitness plan, checked at each progress checkpoint.', 'type' => 'check', 'auto' => '', 'target' => '', 'unit' => '', 'cur' => '', 'dir' => 'up', 'done' => false, 'steps' => array(
				$st( 1, 'Do the 6-week check-in (measurements + photos)' ),
				$st( 2, 'Mid-year check-in: waist down, lifts up' ),
				$st( 3, 'Switch to the build phase if the cut is done' ),
				$st( 4, 'December check-in and compare photos with January' ),
			) ),
			array( 'id' => $id(), 'area' => 'mind', 'title' => 'Meditate 300 days', 'why' => 'Most days, without needing to be perfect.', 'type' => 'auto', 'auto' => 'meditation', 'target' => 300, 'unit' => 'days', 'cur' => '', 'dir' => 'up', 'done' => false, 'steps' => array() ),
		),
	);
}

function dwdgoal_get( $y ) {
	$all = get_option( 'dwdgoal_data', array() );
	$all = is_array( $all ) ? $all : array();
	if ( ! isset( $all[ $y ] ) ) {
		$all[ $y ] = dwdgoal_seed( $y );
		update_option( 'dwdgoal_data', $all, false );
	}
	return $all[ $y ];
}

function dwdgoal_clean( $in ) {
	$in    = (array) $in;
	$areas = dwdgoal_areas();
	$autos = array( 'income', 'bank', 'workouts', 'meditation', 'weight' );
	$key   = function ( $v ) { $v = sanitize_key( (string) $v ); return $v ? substr( $v, 0, 16 ) : substr( md5( wp_generate_password( 12, false ) ), 0, 10 ); };
	$num   = function ( $v ) { $v = preg_replace( '/[^\d.\-]/', '', (string) $v ); return '' === $v || ! is_numeric( $v ) ? '' : round( (float) $v, 2 ); };
	$goals = array();
	foreach ( array_slice( (array) ( $in['goals'] ?? array() ), 0, 60 ) as $g ) {
		$g     = (array) $g;
		$title = mb_substr( sanitize_text_field( (string) ( $g['title'] ?? '' ) ), 0, 140 );
		if ( '' === $title ) {
			continue;
		}
		$type  = in_array( $g['type'] ?? '', array( 'auto', 'number', 'check' ), true ) ? $g['type'] : 'check';
		$auto  = in_array( $g['auto'] ?? '', $autos, true ) ? $g['auto'] : '';
		if ( 'auto' === $type && ! $auto ) {
			$type = 'number';
		}
		$steps = array();
		foreach ( array_slice( (array) ( $g['steps'] ?? array() ), 0, 40 ) as $s ) {
			$s = (array) $s;
			$t = mb_substr( sanitize_text_field( (string) ( $s['text'] ?? '' ) ), 0, 200 );
			if ( '' !== $t ) {
				$q       = (int) ( $s['q'] ?? 0 );
				$steps[] = array( 'id' => $key( $s['id'] ?? '' ), 'q' => $q >= 1 && $q <= 4 ? $q : 0, 'text' => $t, 'done' => ! empty( $s['done'] ) );
			}
		}
		$goals[] = array(
			'id'     => $key( $g['id'] ?? '' ),
			'area'   => isset( $areas[ $g['area'] ?? '' ] ) ? $g['area'] : 'life',
			'title'  => $title,
			'why'    => mb_substr( sanitize_textarea_field( (string) ( $g['why'] ?? '' ) ), 0, 600 ),
			'type'   => $type,
			'auto'   => 'auto' === $type ? $auto : '',
			'target' => 'check' === $type ? '' : $num( $g['target'] ?? '' ),
			'start'  => $num( $g['start'] ?? '' ),
			'unit'   => mb_substr( sanitize_text_field( (string) ( $g['unit'] ?? '' ) ), 0, 20 ),
			'cur'    => 'number' === $type ? $num( $g['cur'] ?? '' ) : '',
			'dir'    => 'down' === ( $g['dir'] ?? '' ) ? 'down' : 'up',
			'done'   => ! empty( $g['done'] ),
			'beat'   => 'auto' === $type && 'income' === $auto && ! empty( $g['beat'] ),
			'steps'  => $steps,
		);
	}
	return array(
		'word'   => mb_substr( sanitize_text_field( (string) ( $in['word'] ?? '' ) ), 0, 40 ),
		'vision' => mb_substr( sanitize_textarea_field( (string) ( $in['vision'] ?? '' ) ), 0, 1500 ),
		'goals'  => $goals,
	);
}

add_action( 'rest_api_init', function () {
	$can  = function () { return current_user_can( 'manage_options' ); };
	$resp = function ( $y ) { return array( 'year' => (int) $y, 'today' => wp_date( 'Y-m-d', null, new DateTimeZone( 'America/New_York' ) ), 'areas' => dwdgoal_areas(), 'data' => dwdgoal_get( $y ), 'auto' => dwdgoal_auto( $y ) ); };
	register_rest_route( 'dwd/v1', '/crm/goals/(?P<y>20\d\d)', array(
		array( 'methods' => 'GET', 'permission_callback' => $can, 'callback' => function ( $r ) use ( $resp ) { return $resp( $r['y'] ); } ),
		array( 'methods' => 'POST', 'permission_callback' => $can, 'callback' => function ( $r ) use ( $resp ) {
			$all = get_option( 'dwdgoal_data', array() );
			$all = is_array( $all ) ? $all : array();
			$all[ $r['y'] ] = dwdgoal_clean( $r->get_param( 'data' ) );
			update_option( 'dwdgoal_data', $all, false );
			return $resp( $r['y'] );
		} ),
	) );
} );
