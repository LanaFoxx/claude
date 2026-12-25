<?php
/**
 * Dream Desk · Get reviews checklist: a per-project "review request done" tick for recently finished projects.
 * Meta _dwdc_review_done: a date (ticked), 'no' (unticked on purpose), or empty (follow the client's "asked" date).
 */
defined( 'ABSPATH' ) || exit;

add_filter( 'dwdc_contact_row', function ( $c, $pid ) {
	$c['review_done'] = (string) get_post_meta( $pid, '_dwdc_review_done', true );
	return $c;
}, 10, 2 );

add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/crm/contact/(?P<id>\d+)/review-done', array(
		'methods'             => 'POST',
		'permission_callback' => function () { return current_user_can( 'manage_options' ); },
		'callback'            => function ( $r ) {
			$id = (int) $r['id'];
			if ( ! defined( 'DWDC_CONTACT' ) || DWDC_CONTACT !== get_post_type( $id ) ) {
				return new WP_Error( 'dwdc_nf', 'Project not found', array( 'status' => 404 ) );
			}
			$v = $r->get_param( 'done' ) ? current_time( 'Y-m-d' ) : 'no';
			update_post_meta( $id, '_dwdc_review_done', $v );
			return array( 'id' => $id, 'review_done' => $v );
		},
	) );
} );
