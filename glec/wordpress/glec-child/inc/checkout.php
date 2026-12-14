<?php
/**
 * Checkout: billing address warning + required acknowledgement, cancellation policy.
 * Source: Word doc "REGISTRATION: WARNING: BILLING ADDRESS" and "CANCELLATION POLICY" (Garrison asked for a checkbox before billing).
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

/* Required checkbox in the block checkout (WooCommerce Additional Checkout Fields API, WC 8.9+). */
add_action( 'woocommerce_init', function () {
	if ( ! function_exists( 'woocommerce_register_additional_checkout_field' ) ) { return; }
	woocommerce_register_additional_checkout_field( [
		'id'       => 'glec/billing-ack',
		'label'    => 'I confirm my billing address is the mailing address on my credit card statement.',
		'location' => 'order',
		'type'     => 'checkbox',
		'required' => true,
		'error_message' => 'Please confirm your billing address matches your credit card statement.',
	] );
	/* MarkUp #63: required agreement to Terms and Conditions, Cancellation Policy, Hold Harmless Policy. */
	woocommerce_register_additional_checkout_field( [
		'id'       => 'glec/terms-agree',
		'label'    => 'I have read and agree to the Terms and Conditions, the Cancellation Policy and the Hold Harmless Policy.',
		'location' => 'order',
		'type'     => 'checkbox',
		'required' => true,
		'error_message' => 'Please agree to the Terms and Conditions, Cancellation Policy and Hold Harmless Policy.',
	] );
} );
/* MarkUp #64: no coupon codes. */
add_filter( 'woocommerce_coupons_enabled', '__return_false' );

/* Classic checkout fallback (if the classic shortcode checkout is ever used). */
add_action( 'woocommerce_review_order_before_submit', function () {
	echo '<p class="form-row validate-required"><label class="woocommerce-form__label woocommerce-form__label-for-checkbox checkbox"><input type="checkbox" class="woocommerce-form__input woocommerce-form__input-checkbox input-checkbox" name="glec_billing_ack" value="1"> <span>I confirm my billing address is the mailing address on my credit card statement.</span>&nbsp;<abbr class="required" title="required">*</abbr></label></p>';
	echo '<p class="form-row validate-required"><label class="woocommerce-form__label woocommerce-form__label-for-checkbox checkbox"><input type="checkbox" class="woocommerce-form__input woocommerce-form__input-checkbox input-checkbox" name="glec_terms_agree" value="1"> <span>I have read and agree to the Terms and Conditions, the Cancellation Policy and the Hold Harmless Policy.</span>&nbsp;<abbr class="required" title="required">*</abbr></label></p>';
} );
add_action( 'woocommerce_checkout_process', function () {
	if ( isset( $_POST['woocommerce-process-checkout-nonce'] ) && empty( $_POST['glec_terms_agree'] ) ) { wc_add_notice( 'Please agree to the Terms and Conditions, Cancellation Policy and Hold Harmless Policy.', 'error' ); } // phpcs:ignore
	if ( empty( $_POST['glec_billing_ack'] ) ) { wc_add_notice( 'Please confirm your billing address matches your credit card statement.', 'error' ); } // phpcs:ignore
} );

function glec_billing_warning_html() {
	return '<section class="glec-billwarn" aria-labelledby="glec-billwarn-t">'
		. '<div class="glec-billwarn__head"><span class="glec-billwarn__ico" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/></svg></span>'
		. '<h2 id="glec-billwarn-t">Check your billing address before you pay</h2></div>'
		. '<p>Your billing address must be the <b>mailing address on the monthly statement of the credit card</b> you are using. When it does not match, our credit card processor puts a hold on the payment.</p>'
		. '<p class="glec-billwarn__sub">Common mistakes</p><ol>'
		. '<li>You type your current home address, but the bank still has your previous home address on the card.</li>'
		. '<li>With a company credit card, the billing address could be the office, a post office box, or sometimes the owner&rsquo;s home address.</li></ol>'
		. '<p>As of November 11, 2026, we no longer track down customers to get the correct billing address. If your payment is held, you will not have access to the class videos until you call, text or email us the correct billing address.</p>'
		. '<p class="glec-billwarn__sig">Thank you for your understanding. Garrison Michael</p></section>';
}
function glec_agreement_html() {
	$p = home_url( '/policies/' );
	return '<section class="glec-agree"><h2>Before you buy</h2><p>At the bottom of this page you must agree to these policies. Each link opens in a new tab.</p><ul>'
		. '<li><a href="' . esc_url( $p . '#terms' ) . '" target="_blank" rel="noopener">Terms and Conditions</a></li>'
		. '<li><a href="' . esc_url( $p . '#cancellation' ) . '" target="_blank" rel="noopener">Cancellation Policy</a></li>'
		. '<li><a href="' . esc_url( $p . '#hold-harmless' ) . '" target="_blank" rel="noopener">Hold Harmless Policy</a></li></ul></section>';
}
function glec_cancellation_html() {
	return '<section class="glec-cancel"><h2>Cancellation policy</h2><p><b>Online classes are non-refundable.</b> Design and exam prep classes include unlimited 24/7 access for up to one year after purchase, or until you pass your exam, whichever comes first (extensions are available for a fair fee). CEU classes include unlimited 24/7 access for up to 4 months after purchase. <a href="' . esc_url( home_url( '/policies/' ) ) . '">Read our policies</a>.</p></section>';
}
add_filter( 'the_content', function ( $c ) {
	if ( ! function_exists( 'is_checkout' ) || ! is_checkout() || is_wc_endpoint_url( 'order-received' ) || ! in_the_loop() ) { return $c; }
	return glec_billing_warning_html() . glec_agreement_html() . $c . glec_cancellation_html();
}, 5 );

/*
 * Prempt card ("Recommended by GLEC"): order confirmation page, order emails, LMS My courses.
 * Mikesh, Dec 14: no offer/code/price; new copy; App Store + Google Play badges; UTM tags;
 * "Get Prempt" sends iPhone users to the App Store and Android users to Google Play.
 */
const GLEC_PREMPT_WEB     = 'https://prempt.ai/';
const GLEC_PREMPT_IOS     = 'https://apps.apple.com/us/app/prempt/id6779031448';
const GLEC_PREMPT_ANDROID = 'https://play.google.com/store/apps/details?id=ai.prempt.app';

/** Destination URLs with tracking. $place tells the three placements apart (utm_content). */
function glec_prempt_urls( $place = 'thankyou_page' ) {
	$utm = [
		'utm_source'   => 'glec',
		'utm_medium'   => 'order_confirmation',
		'utm_campaign' => 'post_purchase',
		'utm_content'  => sanitize_key( $place ),
	];
	return [
		'web'     => add_query_arg( $utm, GLEC_PREMPT_WEB ),
		'ios'     => add_query_arg( $utm, GLEC_PREMPT_IOS ),
		// Google Play only passes campaign data through to installs via the referrer parameter.
		'android' => add_query_arg( $utm + [ 'referrer' => rawurlencode( http_build_query( $utm ) ) ], GLEC_PREMPT_ANDROID ),
		// "Get Prempt": a small redirect on this site that picks the store from the visitor's phone (works in email too).
		'go'      => add_query_arg( [ 'glec_go' => 'prempt', 'p' => sanitize_key( $place ) ], home_url( '/' ) ),
	];
}

/* /?glec_go=prempt: iPhone/iPad -> App Store, Android -> Google Play, everything else -> prempt.ai. */
add_action( 'init', function () {
	if ( ! isset( $_GET['glec_go'] ) || 'prempt' !== $_GET['glec_go'] ) { return; } // phpcs:ignore
	$place = isset( $_GET['p'] ) ? sanitize_key( wp_unslash( $_GET['p'] ) ) : 'thankyou_page'; // phpcs:ignore
	if ( ! in_array( $place, [ 'thankyou_page', 'order_email', 'lms_my_courses' ], true ) ) { $place = 'thankyou_page'; }
	$u  = glec_prempt_urls( $place );
	$ua = isset( $_SERVER['HTTP_USER_AGENT'] ) ? (string) wp_unslash( $_SERVER['HTTP_USER_AGENT'] ) : ''; // phpcs:ignore
	$to = preg_match( '/iPhone|iPad|iPod/i', $ua ) ? $u['ios'] : ( preg_match( '/Android/i', $ua ) ? $u['android'] : $u['web'] );
	if ( ! defined( 'DONOTCACHEPAGE' ) ) { define( 'DONOTCACHEPAGE', true ); } // the target depends on the device
	nocache_headers();
	header( 'Vary: User-Agent' );
	wp_redirect( $to, 302 ); // phpcs:ignore -- external store/app URLs are fixed above
	exit;
}, 1 );

function glec_prempt_offer_html( $place = 'thankyou_page' ) {
	$img   = get_stylesheet_directory_uri() . '/assets/img/';
	$u     = glec_prempt_urls( $place );
	$check = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
	$ext   = '<span class="screen-reader-text"> (opens in a new tab)</span>';
	$new   = ' target="_blank" rel="noopener"';
	return '<section class="glec-prempt" aria-labelledby="glec-prempt-t">'
		. '<div class="glec-prempt__head"><img src="' . esc_url( $img . 'prempt-logo.png' ) . '" alt="Prempt" width="130" height="30"><span class="glec-prempt__rec">Recommended by GLEC</span></div>'
		. '<div class="glec-prempt__grid"><div class="glec-prempt__body">'
		. '<h2 id="glec-prempt-t">Never miss a job because you couldn&#8217;t pick up the phone</h2>'
		. '<p class="glec-prempt__sub">Prempt is an AI receptionist built for HVAC contractors. It answers your calls while you&#8217;re on the job.</p>'
		. '<ul class="glec-prempt__list">'
		. '<li>' . $check . 'Answers every call, day or night</li>'
		. '<li>' . $check . 'Sounds professional to every customer</li>'
		. '<li>' . $check . 'Like a full-time receptionist, without the cost of hiring one</li></ul>'
		. '<div class="glec-prempt__btns">'
		. '<a class="glec-prempt__btn" href="' . esc_url( $u['go'] ) . '" data-ios="' . esc_url( $u['ios'] ) . '" data-android="' . esc_url( $u['android'] ) . '" data-web="' . esc_url( $u['web'] ) . '"' . $new . '>Get Prempt' . $ext . '</a>'
		. '<div class="glec-prempt__stores">'
		. '<a class="glec-prempt__store" href="' . esc_url( $u['ios'] ) . '"' . $new . '><img src="' . esc_url( $img . 'app-store-badge.svg' ) . '" alt="Download on the App Store" width="144" height="48">' . $ext . '</a>'
		. '<a class="glec-prempt__store" href="' . esc_url( $u['android'] ) . '"' . $new . '><img src="' . esc_url( $img . 'google-play-badge.png' ) . '" alt="Get it on Google Play" width="161" height="48">' . $ext . '</a>'
		. '</div></div></div>'
		. '<div class="glec-prempt__media"><img src="' . esc_url( $img . 'prempt-glec-hero-640.webp' ) . '" srcset="' . esc_url( $img . 'prempt-glec-hero-640.webp' ) . ' 640w, ' . esc_url( $img . 'prempt-glec-hero-1280.webp' ) . ' 1280w" sizes="(max-width: 900px) 100vw, 640px" width="640" height="400" loading="lazy" decoding="async" alt="Prempt app answering a customer call and booking the job"></div>'
		. '</div>'
		// Point "Get Prempt" straight at the right store on the phone itself (skips the redirect hop).
		. '<script>(function(){var a=document.querySelector(".glec-prempt__btn[data-ios]");if(!a)return;var u=navigator.userAgent;if(/iPhone|iPad|iPod/i.test(u))a.href=a.dataset.ios;else if(/Android/i.test(u))a.href=a.dataset.android;})();</script>'
		. '</section>';
}
add_action( 'woocommerce_thankyou', function () { echo glec_prempt_offer_html( 'thankyou_page' ); }, 5 ); // phpcs:ignore

/* Same card in the customer's order emails (processing + completed). Email-safe tables, inline styles, JPG/PNG images. */
add_action( 'woocommerce_email_after_order_table', function ( $order, $sent_to_admin, $plain_text, $email = null ) {
	if ( $sent_to_admin || ! $email || ! in_array( $email->id, [ 'customer_processing_order', 'customer_completed_order' ], true ) ) { return; }
	$u = glec_prempt_urls( 'order_email' );
	if ( $plain_text ) {
		echo "\n----------------------------------------\nRECOMMENDED BY GLEC: PREMPT\n\n"
			. "Never miss a job because you couldn't pick up the phone.\n"
			. "Prempt is an AI receptionist built for HVAC contractors. It answers your calls while you're on the job.\n\n"
			. "- Answers every call, day or night\n- Sounds professional to every customer\n- Like a full-time receptionist, without the cost of hiring one\n\n"
			. 'Get Prempt: ' . esc_url_raw( $u['go'] ) . "\n"
			. 'App Store: ' . esc_url_raw( $u['ios'] ) . "\n"
			. 'Google Play: ' . esc_url_raw( $u['android'] ) . "\n----------------------------------------\n\n";
		return;
	}
	$img  = get_stylesheet_directory_uri() . '/assets/img/';
	$navy = '#0B2A42';
	$t    = 'font-family:Helvetica,Arial,sans-serif;color:#1E293B;';
	$li   = '<tr><td width="24" valign="top" style="' . $t . 'color:#1F7A4D;font-size:16px;line-height:24px;">&#10003;</td><td style="' . $t . 'font-size:16px;line-height:24px;padding-bottom:6px;">%s</td></tr>';
	echo '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:32px 0 8px;background:#FBF7F2;border:1px solid #EADBC8;border-radius:14px;"><tr><td style="padding:24px 24px 8px;">' // phpcs:ignore
		. '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
		. '<td valign="middle"><img src="' . esc_url( $img . 'prempt-logo.png' ) . '" alt="Prempt" width="104" height="24" style="display:block;border:0;height:24px;width:104px;"></td>'
		. '<td valign="middle" align="right"><span style="' . $t . 'display:inline-block;font-size:13px;font-weight:bold;color:#7A4A22;background:#F3E3D1;border-radius:999px;padding:6px 12px;">Recommended by GLEC</span></td>'
		. '</tr></table>'
		. '<h2 style="' . $t . 'color:' . $navy . ';font-size:22px;line-height:28px;font-weight:bold;margin:18px 0 8px;">Never miss a job because you couldn&#8217;t pick up the phone</h2>'
		. '<p style="' . $t . 'font-size:16px;line-height:24px;margin:0 0 14px;">Prempt is an AI receptionist built for HVAC contractors. It answers your calls while you&#8217;re on the job.</p>'
		. '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;">'
		. sprintf( $li, 'Answers every call, day or night' ) . sprintf( $li, 'Sounds professional to every customer' ) . sprintf( $li, 'Like a full-time receptionist, without the cost of hiring one' )
		. '</table>'
		. '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="' . $navy . '" style="border-radius:10px;">'
		. '<a href="' . esc_url( $u['go'] ) . '" target="_blank" style="display:block;padding:16px 24px;font-family:Helvetica,Arial,sans-serif;font-size:18px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:10px;">Get Prempt</a>'
		. '</td></tr></table>'
		. '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:12px 0 8px;"><tr>'
		. '<td align="right" width="50%" style="padding-right:6px;"><a href="' . esc_url( $u['ios'] ) . '" target="_blank"><img src="' . esc_url( $img . 'app-store-badge.png' ) . '" alt="Download on the App Store" width="132" height="44" style="display:inline-block;border:0;width:132px;height:44px;"></a></td>'
		. '<td align="left" width="50%" style="padding-left:6px;"><a href="' . esc_url( $u['android'] ) . '" target="_blank"><img src="' . esc_url( $img . 'google-play-badge.png' ) . '" alt="Get it on Google Play" width="148" height="44" style="display:inline-block;border:0;width:148px;height:44px;"></a></td>'
		. '</tr></table>'
		. '<img src="' . esc_url( $img . 'prempt-glec-hero-email.jpg' ) . '" alt="Prempt app answering a customer call and booking the job" width="520" style="display:block;border:0;width:100%;max-width:520px;height:auto;margin:8px auto 16px;">'
		. '</td></tr></table>';
}, 20, 4 );
