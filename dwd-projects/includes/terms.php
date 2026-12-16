<?php
/**
 * Dream Desk · Payment terms email. When a new client's first (partial) payment comes in on a web design
 * project, they get a thank-you with how the rest of the project works: 50/50 payments, unlimited revisions,
 * feedback within seven days and pausing after 30 days with no feedback. Sent once per project.
 */
defined( 'ABSPATH' ) || exit;

/** The terms, as list items (HTML-safe). */
function dwdterms_items() {
	return array(
		'<strong>50% upfront:</strong> due before the project begins.',
		'<strong>50% remaining balance:</strong> due within seven calendar days of delivering the completed website for your review, even if revisions are still pending due to client delays.',
		'<strong>Unlimited revisions:</strong> continue as agreed within the original project scope, even after final payment.',
		'<strong>Your part:</strong> please send consolidated feedback within seven calendar days of delivery.',
		'<strong>Extended inactivity:</strong> projects with no client feedback for 30 days may be temporarily paused and rescheduled based on availability.',
	);
}

function dwdterms_list_html() {
	return '<ul style="margin:6px 0 0;padding-left:20px">' . implode( '', array_map( function ( $t ) { return '<li style="margin:0 0 10px">' . $t . '</li>'; }, dwdterms_items() ) ) . '</ul>';
}

function dwdterms_html( $first, $project, $amount ) {
	$html = dwdp_email_html( array(
		'eyebrow' => 'Payment received',
		'title'   => 'Thank you, we’re officially underway',
		'intro'   => 'Hi ' . esc_html( $first ?: 'there' ) . ',<br><br>'
			. 'Thank you, I received your first payment' . ( $amount > 0 ? ' of <strong>$' . esc_html( number_format( $amount, $amount == (int) $amount ? 0 : 2 ) ) . '</strong>' : '' ) . ' for <strong>' . esc_html( $project ) . '</strong>. I’m excited to get started.<br><br>'
			. 'So everything is clear from the start, here’s how the rest of the project works:'
			. dwdterms_list_html(),
		'outro'   => 'If you have any questions about any of this, just reply to this email.<br>Michael Tarr, Dream Web Digital',
		'footer'  => 'Dream Web Digital ·',
	) );
	return $html;
}

/** Who and what for a project: [ email, first name, project name ]. */
function dwdterms_who( $id ) {
	$cid   = (int) get_post_meta( $id, '_dwdc_client', true );
	$email = (string) get_post_meta( $id, '_dwdc_email', true );
	if ( ! is_email( $email ) && $cid ) {
		$email = (string) get_post_meta( $cid, '_dwdcl_email', true );
	}
	$who = ( $cid ? get_post_field( 'post_title', $cid ) : '' ) ?: ( get_post_meta( $id, '_dwdc_person', true ) ?: get_post_field( 'post_title', $id ) );
	return array( is_email( $email ) ? $email : '', trim( (string) strtok( ucwords( strtolower( (string) $who ) ), ' ' ) ), get_post_field( 'post_title', $id ) );
}

/** Send the terms email for a project (once, unless $force). Returns true or a WP_Error. */
function dwdterms_send( $id, $amount = 0, $force = false ) {
	if ( ! $force && get_post_meta( $id, '_dwdc_terms_sent', true ) ) {
		return new WP_Error( 'dwdterms_sent', 'The payment terms were already sent.' );
	}
	list( $email, $first, $project ) = dwdterms_who( $id );
	if ( ! $email ) {
		return new WP_Error( 'dwdterms_email', 'There’s no email on this project.' );
	}
	$ok = wp_mail( $email, 'Payment received: next steps for ' . $project, dwdterms_html( $first, $project, (float) $amount ), array( 'Content-Type: text/html; charset=UTF-8', 'Reply-To: Michael Tarr <mike@dreamwebdigital.com>' ) );
	if ( ! $ok ) {
		return new WP_Error( 'dwdterms_mail', 'The email didn’t send.' );
	}
	update_post_meta( $id, '_dwdc_terms_sent', current_time( 'Y-m-d' ) );
	$notes   = (array) get_post_meta( $id, '_dwdc_notes', true );
	$notes[] = array( 'date' => current_time( 'mysql', true ), 'text' => 'Payment terms emailed to ' . $email . ' (50/50, unlimited revisions, 7-day feedback, 30-day pause).' );
	update_post_meta( $id, '_dwdc_notes', array_values( array_filter( $notes ) ) );
	return true;
}

/** After payments change: a new client's first, partial payment (not Upwork) sends the terms once. */
function dwdterms_maybe( $id ) {
	if ( ! defined( 'DWDC_CONTACT' ) || DWDC_CONTACT !== get_post_type( $id ) || get_post_meta( $id, '_dwdc_terms_sent', true ) ) {
		return;
	}
	if ( function_exists( 'dwdc_is_upwork' ) && dwdc_is_upwork( $id ) ) {
		return;
	}
	if ( in_array( (string) get_post_meta( $id, '_dwdc_list', true ), array( 'complete', 'archive', 'archived' ), true ) ) {
		return;
	}
	$price = (float) preg_replace( '/[^\d.]/', '', (string) get_post_meta( $id, '_dwdc_price', true ) );
	$pays  = get_post_meta( $id, '_dwdc_payments', true );
	if ( $price <= 0 || ! is_array( $pays ) || ! $pays ) {
		return;
	}
	$paid = 0;
	$last = '';
	$lastAmt = 0;
	foreach ( $pays as $p ) {
		if ( 'paid' !== ( $p['status'] ?? '' ) || 'Upwork' === ( $p['source'] ?? '' ) || (float) ( $p['amount'] ?? 0 ) <= 0 ) {
			continue;
		}
		$paid += (float) $p['amount'];
		if ( (string) ( $p['date'] ?? '' ) >= $last ) {
			$last    = (string) $p['date'];
			$lastAmt = (float) $p['amount'];
		}
	}
	// Only a first, partial payment made from now on (older projects never get it by surprise).
	if ( $paid <= 0 || $paid >= $price || $last < '2026-12-15' || $last < gmdate( 'Y-m-d', strtotime( '-7 days' ) ) ) {
		return;
	}
	dwdterms_send( $id, $paid );
}
$GLOBALS['dwdterms_q'] = array();
foreach ( array( 'added_post_meta', 'updated_post_meta' ) as $hook ) {
	add_action( $hook, function ( $mid, $pid, $key ) {
		if ( '_dwdc_payments' === $key ) {
			$GLOBALS['dwdterms_q'][ (int) $pid ] = 1;
		}
	}, 10, 3 );
}
add_action( 'shutdown', function () {
	foreach ( array_keys( (array) $GLOBALS['dwdterms_q'] ) as $pid ) {
		dwdterms_maybe( $pid );
	}
} );

add_action( 'rest_api_init', function () {
	$can = function () { return current_user_can( 'manage_options' ); };
	// Preview the email exactly as a client gets it.
	register_rest_route( 'dwd/v1', '/crm/terms-email/preview', array( 'methods' => 'GET', 'permission_callback' => $can, 'callback' => function ( $r ) {
		$id = (int) $r->get_param( 'id' );
		list( , $first, $project ) = $id ? dwdterms_who( $id ) : array( '', 'Nick', 'Nick Ponte Realty' );
		header( 'Content-Type: text/html; charset=UTF-8' );
		echo dwdterms_html( $first, $project, 1500 ); // phpcs:ignore WordPress.Security.EscapeOutput
		exit;
	} ) );
	// Send it by hand (e.g. to a client who started before this was automatic).
	register_rest_route( 'dwd/v1', '/crm/contact/(?P<id>\d+)/terms-email', array( 'methods' => 'POST', 'permission_callback' => $can, 'callback' => function ( $r ) {
		$id  = (int) $r['id'];
		$res = dwdterms_send( $id, (float) $r->get_param( 'amount' ), (bool) $r->get_param( 'force' ) );
		return is_wp_error( $res ) ? $res : dwdc_contact( $id, true );
	} ) );
} );
