// Preview the new design on draft pages only. Live pages keep the current theme until launch.
function tn_new_design_map() {
	// live path => draft page id
	return array(
		'/' => 505, '/about-us/' => 506, '/about-us/value-statement/' => 507, '/about-us/core-values/' => 508,
		'/about-us/charitable-giving-policy/' => 509, '/services/' => 510, '/our_services/log-homes/' => 460,
		'/our_services/log-timber-accents/' => 511, '/our_services/timber-framing/' => 512, '/our_services/log-railing/' => 513,
		'/our_services/log-stairs/' => 514, '/our_services/log-home-restoration/' => 515, '/log-rot-repair/' => 516,
		'/our_services/chinking-and-sealing/' => 517, '/gallery/' => 518, '/testimonials/' => 519,
		'/career-opportunities/' => 520, '/contact/' => 521,
	);
}
function tn_new_design_ids() { return array_merge( array( 461, 462 ), array_values( tn_new_design_map() ) ); }
function tn_new_design_request_id() {
	foreach ( array( 'elementor-preview', 'page_id', 'p', 'preview_id', 'post' ) as $k ) {
		if ( isset( $_GET[ $k ] ) && in_array( (int) $_GET[ $k ], tn_new_design_ids(), true ) ) { return (int) $_GET[ $k ]; }
	}
	if ( isset( $_POST['editor_post_id'] ) && in_array( (int) $_POST['editor_post_id'], tn_new_design_ids(), true ) ) { return (int) $_POST['editor_post_id']; }
	return 0;
}
function tn_new_design_preview_url( $id ) {
	if ( class_exists( 'DS_Public_Post_Preview' ) && method_exists( 'DS_Public_Post_Preview', 'get_preview_link' ) ) {
		$post = get_post( $id );
		if ( $post ) { return DS_Public_Post_Preview::get_preview_link( $post ); }
	}
	return home_url( '/?page_id=' . $id . '&preview=true' );
}
if ( tn_new_design_request_id() ) {
	add_filter( 'pre_option_template', function () { return 'hello-elementor'; } );
	add_filter( 'pre_option_stylesheet', function () { return 'hello-elementor'; } );
	add_filter( 'body_class', function ( $c ) { $c[] = 'tn-new'; return $c; } );
	add_action( 'wp_enqueue_scripts', function () {
		foreach ( array( 'cssmobmenu', 'cssmobmenu-icons', 'mm-compiled-options-mobmenu', 'mm-google-webfont-dosis', 'mobmenu' ) as $h ) { wp_dequeue_style( $h ); wp_dequeue_script( $h ); }
	}, 999 );
	add_action( 'wp_head', function () { echo '<style>body.tn-new{background:#14110E;color:#B3A99C;font-family:Manrope,sans-serif}body.tn-new .mobmenu,body.tn-new .mob-menu-header-holder,body.tn-new .mobmenu-overlay,body.tn-new .mobmenu-panel{display:none!important}.tn-pv{position:relative;z-index:30;background:#C68B4E;color:#14110E;font:500 14px/1.45 Manrope,sans-serif;padding:10px 20px;display:flex;flex-wrap:wrap;gap:6px 18px;justify-content:center;align-items:center;text-align:center}.tn-pv b{font-weight:700}.tn-pv a{color:#14110E;font-weight:700;text-decoration:underline;text-underline-offset:3px}</style>'; }, 99 );
	add_action( 'wp_body_open', function () {
		$id = tn_new_design_request_id();
		if ( isset( $_GET['elementor-preview'] ) || get_post_type( $id ) === 'elementor_library' ) { return; }
		$live = array_search( $id, tn_new_design_map(), true );
		echo '<div class="tn-pv"><span><b>New design preview.</b> Use the menu below to move around the new site.</span>';
		if ( $live ) { echo '<a href="' . esc_url( home_url( $live ) ) . '">See this page on the current site</a>'; }
		echo '</div>';
	} );
	add_action( 'wp_footer', function () {
		if ( isset( $_GET['elementor-preview'] ) ) { return; }
		$map = array();
		foreach ( tn_new_design_map() as $path => $id ) { $map[ $path ] = tn_new_design_preview_url( $id ); }
		$map['/log-homes-colorado/'] = $map['/our_services/log-homes/'];
		echo '<script>(function(){var m=' . wp_json_encode( $map ) . ',h=location.host;document.querySelectorAll("a[href]").forEach(function(a){if(a.closest(".tn-pv"))return;var u;try{u=new URL(a.getAttribute("href"),location.href)}catch(e){return}if(u.host!==h)return;var p=u.pathname.replace(/\/?$/,"/");if(m[p]&&!u.search){a.href=m[p]+(u.hash||"")}})})();</script>';
	}, 99 );
}
// Keep shared preview links working for 30 days while the client reviews.
add_filter( 'ppp_nonce_life', function () { return 30 * DAY_IN_SECONDS; } );
