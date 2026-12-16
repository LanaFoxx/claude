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

/*
 * After a client's first hosting purchase (not a yearly renewal), email them asking for access to
 * wherever their domain is registered, so Mike can point the domain at the new hosting.
 * Runs after dwdc_from_order (priority 20) so the order is already filed on the client's project.
 */
function dwdgl_domain_html( $first ) {
	return dwdp_email_html( array(
		'eyebrow' => 'Next step',
		'title'   => 'Thanks for choosing my hosting!',
		'intro'   => 'Hi' . ( $first ? ' ' . esc_html( $first ) : ' there' ) . ',<br><br>Thank you for setting up hosting with me. Your hosting is being set up now. To get your website live on it, I need to point your domain name (your web address) to the new server.<br><br>'
			. '<strong>What I need from you</strong><br>Access to wherever your domain is registered, for example GoDaddy, Namecheap, Network Solutions, Squarespace Domains, Google/Squarespace, Bluehost or IONOS. Either option works:<br><br>'
			. '• <strong>Add me as a user</strong> (often called a delegate, team member or account access). This is the most secure option, and you never have to share your password.<br>'
			. '• <strong>Or reply with the login</strong> (username and password) for that account. You can change the password once your site is live.<br><br>'
			. 'All I’ll change is where the domain points. Your domain stays registered to you and stays in your name.<br><br>'
			. '<strong>Not sure where your domain is registered?</strong> No problem. Just reply and let me know, and I’ll look it up and tell you exactly what to do.',
		'outro'   => 'Just reply to this email with the access or any questions.<br>Michael Tarr, Dream Web Digital',
		'footer'  => 'Dream Web Digital ·',
	) );
}

function dwdgl_domain_request( $order_id ) {
	$o = function_exists( 'wc_get_order' ) ? wc_get_order( $order_id ) : null;
	if ( ! $o || $o->get_meta( '_dwdgl_domain_sent' ) ) {
		return;
	}
	if ( $o->get_meta( '_wps_sfw_renewal_order' ) || $o->get_meta( 'wps_sfw_renewal_order' ) || $o->get_parent_id() ) {
		return; // yearly renewal: the domain already points here
	}
	$pid     = function_exists( 'dwdp_hosting_product_id' ) ? dwdp_hosting_product_id() : 0;
	$hosting = false;
	foreach ( $o->get_items() as $item ) {
		if ( $pid && ( (int) $item->get_product_id() === $pid || (int) $item->get_variation_id() === $pid ) ) {
			$hosting = true;
			break;
		}
	}
	$email = sanitize_email( $o->get_billing_email() );
	if ( ! $hosting || ! is_email( $email ) ) {
		return;
	}
	$cid = (int) $o->get_meta( '_dwdc_contact' );
	if ( $cid && get_post_meta( $cid, '_dwdgl_domain_sent', true ) ) {
		return; // this client was already asked (e.g. a second hosting order)
	}
	$sent = wp_mail( $email, 'Next step: access to your domain so I can put your website live', dwdgl_domain_html( trim( (string) $o->get_billing_first_name() ) ), array( 'Content-Type: text/html; charset=UTF-8', 'Reply-To: Michael Tarr <mike@dreamwebdigital.com>', 'X-DWD-Own: 1' ) );
	if ( ! $sent ) {
		return; // the processing → completed status change gets a second try
	}
	$o->update_meta_data( '_dwdgl_domain_sent', current_time( 'mysql' ) );
	$o->save();
	if ( $cid && DWDC_CONTACT === get_post_type( $cid ) ) {
		update_post_meta( $cid, '_dwdgl_domain_sent', current_time( 'Y-m-d' ) );
		$notes   = (array) get_post_meta( $cid, '_dwdc_notes', true );
		$notes[] = array( 'date' => current_time( 'mysql', true ), 'text' => 'Hosting purchased: emailed ' . $email . ' asking for access to their domain registrar (login or add you as a user) to point the domain to the new hosting.' );
		update_post_meta( $cid, '_dwdc_notes', array_values( array_filter( $notes ) ) );
		wp_update_post( array( 'ID' => $cid ) );
	}
}
add_action( 'woocommerce_order_status_processing', 'dwdgl_domain_request', 20 );
add_action( 'woocommerce_order_status_completed', 'dwdgl_domain_request', 20 );
