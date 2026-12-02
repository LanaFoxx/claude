<?php
/**
 * "Ready to go live" email from the project page (⋯ menu → Email: ready to go live).
 * Tells the client the site is finished and asks how they want it hosted: access to their own
 * hosting, or Mike's managed hosting (price, benefits, a link to /hosting/ and a one-click signup
 * link that files the order on this client). Preview: GET /crm/contact/{id}/golive-email?preview=1.
 */
defined( 'ABSPATH' ) || exit;

/** Who to send to and how to greet them: array( email, first name, project title, yearly price ). */
function dwdgl_who( $id ) {
	$cid   = (int) get_post_meta( $id, '_dwdc_client', true );
	$email = (string) get_post_meta( $id, '_dwdc_email', true ) ?: ( $cid ? (string) get_post_meta( $cid, '_dwdcl_email', true ) : '' );
	$who   = (string) get_post_meta( $id, '_dwdc_person', true ) ?: ( $cid ? get_post_field( 'post_title', $cid ) : '' ) ?: get_post_field( 'post_title', $id );
	$fee   = (float) preg_replace( '/[^\d.]/', '', (string) get_post_meta( $id, '_dwdc_hosting', true ) );
	return array( $email, trim( (string) strtok( $who, ' ' ) ), html_entity_decode( get_post_field( 'post_title', $id ), ENT_QUOTES, 'UTF-8' ), $fee > 0 ? $fee : 500 );
}

function dwdgl_html( $id ) {
	list( , $first, $project, $fee ) = dwdgl_who( $id );
	$price  = '$' . number_format( $fee, $fee == (int) $fee ? 0 : 2 ); // phpcs:ignore Universal.Operators.StrictComparisons
	$signup = function_exists( 'dwdc_paylink' ) ? dwdc_paylink( $id ) : home_url( '/checkout/?dwd-order=hosting' );
	return dwdp_email_html( array(
		'eyebrow' => 'Ready to launch',
		'title'   => 'Your website is ready to go live',
		'intro'   => 'Hi' . ( $first ? ' ' . esc_html( $first ) : ' there' ) . ',<br><br>Great news: <strong>' . esc_html( $project ) . '</strong> is finished and ready to launch. The last step is putting it live on web hosting, and there are two ways to do that:<br><br>'
			. '<strong>1. You already have web hosting</strong><br>Just reply to this email with the login for your hosting account (or add me as a user), and I’ll take care of moving the site over and getting it live.<br><br>'
			. '<strong>2. You’d like me to host it for you</strong><br>My managed hosting is <strong>' . esc_html( $price ) . ' a year</strong>. The biggest benefit: I’m your one point of contact for any issue or help you need with your website, so you never have to wait on hold for overseas support. You just reach out to me, the person who built your site.<br><br>'
			. '• Daily backups, so your site can always be restored<br>'
			. '• 99.9% uptime, with 24/7 monitoring<br>'
			. '• Fast servers in a central US location<br>'
			. '• WordPress updates and security looked after for you<br>'
			. '• No contract. You can leave at any time, and I’ll help you move.<br><br>'
			. 'And to be clear: <strong>you own your website completely</strong>. The site, the domain and all the content are yours. I don’t own any of it, I just host it for you.<br><br>'
			. 'Use the first button below to set up hosting in a couple of minutes, or see all the details on my hosting page.',
		'buttons' => array(
			array( 'Set up my hosting', $signup ),
			array( 'See hosting details', home_url( '/hosting/' ) ),
		),
		'outro'   => 'Questions? Just reply to this email.<br>Michael Tarr, Dream Web Digital',
		'footer'  => 'Dream Web Digital ·',
	) );
}

add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/crm/contact/(?P<id>\d+)/golive-email', array(
		array( 'methods' => 'GET', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function ( $r ) {
			$id = (int) $r['id'];
			if ( DWDC_CONTACT !== get_post_type( $id ) ) {
				return new WP_Error( 'dwdc_nf', 'Project not found.', array( 'status' => 404 ) );
			}
			header( 'Content-Type: text/html; charset=UTF-8' );
			echo dwdgl_html( $id ); // phpcs:ignore WordPress.Security.EscapeOutput
			exit;
		} ),
		array( 'methods' => 'POST', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function ( $r ) {
			$id = (int) $r['id'];
			if ( DWDC_CONTACT !== get_post_type( $id ) ) {
				return new WP_Error( 'dwdc_nf', 'Project not found.', array( 'status' => 404 ) );
			}
			$typed = sanitize_email( (string) $r->get_param( 'email' ) );
			if ( $typed && ! get_post_meta( $id, '_dwdc_email', true ) ) {
				update_post_meta( $id, '_dwdc_email', strtolower( $typed ) );
			}
			list( $email ) = dwdgl_who( $id );
			$email         = $typed ? $typed : $email;
			if ( ! is_email( $email ) ) {
				return new WP_Error( 'dwdc_email', 'Add the client’s email first.', array( 'status' => 400 ) );
			}
			$sent = wp_mail( $email, 'Your website is ready to go live', dwdgl_html( $id ), array( 'Content-Type: text/html; charset=UTF-8', 'Reply-To: Michael Tarr <mike@dreamwebdigital.com>', 'X-DWD-Own: 1' ) );
			if ( ! $sent ) {
				return new WP_Error( 'dwdc_mail', 'The email didn’t send. Try again in a minute.', array( 'status' => 500 ) );
			}
			update_post_meta( $id, '_dwdc_golive_sent', current_time( 'Y-m-d' ) );
			$notes   = (array) get_post_meta( $id, '_dwdc_notes', true );
			$notes[] = array( 'date' => current_time( 'mysql', true ), 'text' => 'Emailed ' . $email . ' that the website is ready to go live (their hosting access, or set up hosting with you).' );
			update_post_meta( $id, '_dwdc_notes', array_values( array_filter( $notes ) ) );
			wp_update_post( array( 'ID' => $id ) );
			return dwdc_contact( $id, true );
		} ),
	) );
} );

/* The project record says when it was sent, for the menu label. */
add_filter( 'dwdc_contact_row', function ( $c, $pid ) {
	$c['golive_sent'] = (string) get_post_meta( $pid, '_dwdc_golive_sent', true );
	return $c;
}, 10, 2 );
