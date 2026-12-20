<?php
// Cabrera Torres SEO (Dec 2026 SEO project): installed on cabreratorres.com through Code Snippets as "CT SEO".
// Keep this file in sync with the live snippet.
//
//  1. LegalService (LocalBusiness) structured data on every page, next to Yoast's Organization/WebPage graph:
//     name, address, geo/map, phone, languages, founder and the Gwinnett County area the firm serves.
//  2. Server-side hreflang links for every page that has an English and a Spanish version (the header toggle's
//     script only adds them in the browser, which crawlers may not run).

add_action( 'wp_head', function () {
	$site = home_url( '/' );
	$data = array(
		'@context'     => 'https://schema.org',
		'@type'        => 'LegalService',
		'@id'          => $site . '#legalservice',
		'name'         => 'Cabrera Torres Law Firm',
		'url'          => $site,
		'telephone'    => '+1-770-777-4878',
		'email'        => 'info@cabreratorres.com',
		'logo'         => $site . 'wp-content/uploads/2026/11/cabrera-torres-law-firm-logo-dark.webp',
		'image'        => $site . 'wp-content/uploads/2026/11/cabrera-torres-law-firm-office-norcross-ga.webp',
		'description'  => 'Bilingual personal injury law firm in Norcross, Georgia, handling car, truck and motorcycle accidents, slip and falls, dog bites and wrongful death claims across Gwinnett County and metro Atlanta.',
		'address'      => array(
			'@type'           => 'PostalAddress',
			'streetAddress'   => '1770 Indian Trail Lilburn Rd NW, Suite 350',
			'addressLocality' => 'Norcross',
			'addressRegion'   => 'GA',
			'postalCode'      => '30093',
			'addressCountry'  => 'US',
		),
		'areaServed'   => array_map( function ( $c ) {
			return array( '@type' => 'City', 'name' => $c . ', GA' );
		}, array( 'Norcross', 'Lawrenceville', 'Duluth', 'Lilburn', 'Peachtree Corners', 'Snellville', 'Buford', 'Atlanta' ) ),
		'knowsLanguage' => array( 'en', 'es' ),
		'geo'          => array(
			'@type'     => 'GeoCoordinates',
			'latitude'  => '33.92196',
			'longitude' => '-84.17117',
		),
		'hasMap'       => 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode( 'Cabrera Torres Law Firm, 1770 Indian Trail Lilburn Rd NW, Suite 350, Norcross, GA 30093' ),
		// Office hours Mon-Fri 9-5 (Angel, Dec 20); the phone is answered 24/7.
		'openingHoursSpecification' => array(
			array(
				'@type'     => 'OpeningHoursSpecification',
				'dayOfWeek' => array( 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday' ),
				'opens'     => '09:00',
				'closes'    => '17:00',
			),
		),
		'contactPoint' => array(
			'@type'             => 'ContactPoint',
			'telephone'         => '+1-770-777-4878',
			'contactType'       => 'customer service',
			'availableLanguage' => array( 'English', 'Spanish' ),
			'hoursAvailable'    => array(
				'@type'     => 'OpeningHoursSpecification',
				'dayOfWeek' => array( 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday' ),
				'opens'     => '00:00',
				'closes'    => '23:59',
			),
		),
		'priceRange'   => 'Free consultation',
		'founder'      => array(
			'@type'    => 'Person',
			'name'     => 'Jennifer Cabrera-Torres',
			'jobTitle' => 'Founder & Managing Attorney',
			'url'      => $site . 'meet-jennifer/',
		),
		'parentOrganization' => array( '@id' => $site . '#organization' ),
	);
	echo "\n<script type=\"application/ld+json\" id=\"ct-legalservice\">" . wp_json_encode( $data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . "</script>\n";
}, 20 );

add_action( 'wp_head', function () {
	if ( ! is_singular() && ! is_front_page() ) {
		return;
	}
	// English path => Spanish path.
	$pairs = array(
		'/'                        => '/es/',
		'/about/'                  => '/es/nosotros/',
		'/our-approach/'           => '/es/nuestro-enfoque/',
		'/meet-jennifer/'          => '/es/conozca-a-jennifer/',
		'/practice-areas/'         => '/es/casos-que-manejamos/',
		'/case-results/'           => '/es/resultados/',
		'/testimonials/'           => '/es/testimonios/',
		'/faq/'                    => '/es/preguntas-frecuentes/',
		'/contact/'                => '/es/contacto/',
		'/car-accident-lawyer/'    => '/es/abogado-de-accidentes-de-auto/',
		'/truck-accident-lawyer/'  => '/es/abogado-de-accidentes-de-camion/',
		'/slip-and-fall-lawyer/'   => '/es/abogado-de-resbalones-y-caidas/',
	);
	$path = trailingslashit( wp_parse_url( get_permalink() ?: home_url( '/' ), PHP_URL_PATH ) );
	if ( is_front_page() ) {
		$path = '/';
	}
	$en = isset( $pairs[ $path ] ) ? $path : array_search( $path, $pairs, true );
	if ( false === $en ) {
		return;
	}
	// Only link versions that exist (and are not noindexed drafts).
	foreach ( array( $en, $pairs[ $en ] ) as $p ) {
		$id = url_to_postid( home_url( $p ) );
		if ( '/' !== $p && ( ! $id || 'publish' !== get_post_status( $id ) || '1' === get_post_meta( $id, '_yoast_wpseo_meta-robots-noindex', true ) ) ) {
			return;
		}
	}
	$en_url = home_url( $en );
	$es_url = home_url( $pairs[ $en ] );
	printf( "<link rel=\"alternate\" hreflang=\"en\" href=\"%s\" />\n<link rel=\"alternate\" hreflang=\"es\" href=\"%s\" />\n<link rel=\"alternate\" hreflang=\"x-default\" href=\"%s\" />\n", esc_url( $en_url ), esc_url( $es_url ), esc_url( $en_url ) );
}, 2 );

// 3. Titles and meta descriptions for the legal pages (they are not built with the site's deploy script).
$ct_legal_meta = array(
	'privacy-policy' => array( 'Privacy Policy | Cabrera Torres Law Firm', 'How Cabrera Torres Law Firm collects, uses and protects the information you share through our website, forms, phone calls and text messages.' ),
	'sms-terms'      => array( 'SMS Terms | Cabrera Torres Law Firm', 'Terms for text messages from Cabrera Torres Law Firm: what we send, message frequency, rates, and how to opt out with STOP or get help with HELP.' ),
);
add_filter( 'wpseo_title', function ( $t ) use ( $ct_legal_meta ) {
	$p = get_queried_object();
	return ( is_page() && $p && isset( $ct_legal_meta[ $p->post_name ] ) ) ? $ct_legal_meta[ $p->post_name ][0] : $t;
} );
add_filter( 'wpseo_metadesc', function ( $d ) use ( $ct_legal_meta ) {
	$p = get_queried_object();
	return ( is_page() && $p && isset( $ct_legal_meta[ $p->post_name ] ) ) ? $ct_legal_meta[ $p->post_name ][1] : $d;
} );
foreach ( array( 'wpseo_opengraph_title' => 0, 'wpseo_opengraph_desc' => 1 ) as $ct_f => $ct_i ) {
	add_filter( $ct_f, function ( $v ) use ( $ct_legal_meta, $ct_i ) {
		$p = get_queried_object();
		return ( is_page() && $p && isset( $ct_legal_meta[ $p->post_name ] ) ) ? $ct_legal_meta[ $p->post_name ][ $ct_i ] : $v;
	} );
}

// 4. Spanish pages (/es/...): Spanish language tag and og:locale (Angel's SEO scan, Dec 15). The site has no
//    translation plugin, so WordPress and Yoast would otherwise output en-US / en_US on every page.
function ct_is_es_request() {
	$path = wp_parse_url( isset( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '', PHP_URL_PATH );
	return is_string( $path ) && ( '/es' === untrailingslashit( $path ) || 0 === strpos( $path, '/es/' ) );
}
add_filter( 'language_attributes', function ( $output ) {
	return ct_is_es_request() ? preg_replace( '/lang="[^"]*"/', 'lang="es-US"', $output ) : $output;
} );
add_filter( 'wpseo_locale', function ( $locale ) {
	return ct_is_es_request() ? 'es_US' : $locale;
} );
add_filter( 'wpseo_og_locale', function ( $locale ) {
	return ct_is_es_request() ? 'es_US' : $locale;
} );

// 5. Blog posts that repeat the new case pages: 301 to the page (Angel's list, Dec 18), and keep them out of the
//    post sitemap. The posts stay in WordPress (credited to Jennifer); only the public URL moves.
function ct_post_redirects() {
	return array(
		'truck-accidents-different' => '/truck-accident-lawyer/',
		'georgia-dog-bite-law'      => '/dog-bite-lawyer/',
		'fell-in-a-store'           => '/slip-and-fall-lawyer/',
	);
}
add_action( 'template_redirect', function () {
	if ( ! is_singular( 'post' ) ) {
		return;
	}
	$map = ct_post_redirects();
	$slug = get_post_field( 'post_name', get_queried_object_id() );
	if ( isset( $map[ $slug ] ) ) {
		wp_safe_redirect( home_url( $map[ $slug ] ), 301 );
		exit;
	}
}, 1 );
add_filter( 'wpseo_exclude_from_sitemap_by_post_ids', function ( $ids ) {
	foreach ( array_keys( ct_post_redirects() ) as $slug ) {
		$post = get_page_by_path( $slug, OBJECT, 'post' );
		if ( $post ) {
			$ids[] = $post->ID;
		}
	}
	return $ids;
} );

// 6. Security headers (HSTS with subdomains, X-Frame-Options SAMEORIGIN, X-Content-Type-Options nosniff) are set
//    in W3 Total Cache > Browser Cache > Security Headers, which writes them to .htaccess so cached pages get them too.

// 7. Twitter title and image: Yoast leaves them out when they match Open Graph; output them explicitly.
add_filter( 'wpseo_twitter_title', function ( $title, $presentation = null ) {
	return ( '' === (string) $title && $presentation ) ? $presentation->open_graph_title : $title;
}, 10, 2 );
add_filter( 'wpseo_twitter_image', function ( $image, $presentation = null ) {
	if ( '' !== (string) $image || ! $presentation ) {
		return $image;
	}
	$images = $presentation->open_graph_images;
	$first  = is_array( $images ) ? reset( $images ) : null;
	return ( is_array( $first ) && ! empty( $first['url'] ) ) ? $first['url'] : $image;
}, 10, 2 );
