<?php
/**
 * SEO Onboarding form (dreamwebdigital.com/seo-onboarding/): what Michael needs before starting SEO work. That covers
 * the business and what earns the most, the areas they serve, their ideal customers and how they search,
 * competitors, goals, past SEO, reviews and listings, content, and access to the Google accounts.
 *
 * Built the same way as the Project Kickoff form (kickoff.php): an Elementor form cloned from the Website Onboarding
 * page (POST /crm/seo-setup). The form name contains "Onboarding", so answers file into Dream Desk on the project.
 */
defined( 'ABSPATH' ) || exit;

const DWDSEO_FORM = 'SEO Onboarding';
const DWDSEO_SLUG = 'seo-onboarding';

function dwdseo_url() {
	$p = get_page_by_path( DWDSEO_SLUG );
	return $p ? get_permalink( $p->ID ) : home_url( '/' . DWDSEO_SLUG . '/' );
}

/** How to give Michael access to the Google accounts SEO needs, without sharing a password. */
function dwdseo_google_html() {
	$s = 'margin:0 0 18px;padding:16px 18px;border-radius:10px;background:#EEF4FF;border:1px solid #C9D8F5;color:#0F2447;font-size:15px;line-height:1.6';
	return '<div class="dwo-must dwo-v2" style="' . $s . '"><strong>Please don’t type any passwords into this form.</strong> Each of these lets you invite me with my email, <strong>mike@dreamwebdigital.com</strong>, and remove me any time.'
		. '<br><br><strong>Google Search Console</strong> (search.google.com/search-console): pick your website → <strong>Settings → Users and permissions → Add user</strong> → my email, permission <strong>Full</strong>.'
		. '<br><br><strong>Google Analytics</strong> (analytics.google.com): <strong>Admin</strong> (gear icon) → <strong>Property access management</strong> → <strong>+ → Add users</strong> → my email, role <strong>Editor</strong>.'
		. '<br><br><strong>Google Business Profile</strong> (business.google.com, or search your business name on Google while signed in): <strong>⋮ menu → Business Profile settings → People and access → Add</strong> → my email, access <strong>Manager</strong>.'
		. '<br><br><strong>Google Ads</strong>, if you run ads: <strong>Admin → Access and security → +</strong> → my email, <strong>Standard</strong> access.'
		. '<br><br>Don’t have one of these yet, or not sure? That’s fine. Tell me below and I’ll set it up or help you find it.</div>';
}

/** The questions: [ id, type, label, required, placeholder or options or html ]. */
function dwdseo_fields() {
	$intro = '<div class="dwo-must dwo-v2" style="margin:0 0 18px;padding:14px 16px;border-radius:10px;background:#EEF4FF;border:1px solid #C9D8F5;color:#0F2447;font-size:15px;line-height:1.55">'
		. '<strong>This form helps me plan your SEO</strong>: your ideal customers, the areas you serve, what people search for on Google to find you, and your competitors. '
		. 'You know your business and customers better than anyone, so the more detail you give me, the better the results. Questions marked with * are the ones I need. Your answers save as you go, so you can come back and finish later.</div>';
	$p = function ( $t ) { return '<p style="margin:0 0 14px;color:#4B5563;font-size:15px;line-height:1.55">' . $t . '</p>'; };
	return array(
		array( 'step_you', 'step', 'You' ),
		array( 'step_you_intro', 'html', '', false, $intro ),
		array( 'full_name', 'text', 'Your full name', true, 'Jane Smith' ),
		array( 'email', 'email', 'Your email address', true, 'jane@company.com' ),
		array( 'phone', 'tel', 'Your phone number', true, '(555) 123-4567' ),
		array( 'company', 'text', 'Business name (exactly as customers see it)', true, '' ),
		array( 'existing_url', 'text', 'Your website', true, 'https://' ),
		array( 'approver', 'text', 'Who approves new pages and content? (name and email, if it isn’t you)', false, 'Jane Smith, jane@company.com' ),

		array( 'step_business', 'step', 'Your business' ),
		array( 'business_about', 'textarea', 'In a few sentences, what does your business do and who is it for?', true, '' ),
		array( 'services', 'textarea', 'Your products or services, most important first', true, "1. Kitchen remodeling\n2. Bathroom remodeling\n3. Deck building\n…" ),
		array( 'money_services', 'textarea', 'Which services or products bring in the most money, or the customers you want more of?', true, '' ),
		array( 'customer_value', 'text', 'Roughly what is a new customer worth to you? (average sale, or yearly value)', false, '$2,500 per job' ),
		array( 'differentiators', 'textarea', 'What makes you different from competitors? (experience, guarantees, awards, pricing, certifications, specialties)', true, '' ),
		array( 'seasonality', 'textarea', 'Are there busy or slow seasons, or times of year you want more work?', false, '' ),

		array( 'step_location_intro', 'html', '', false, $p( '<strong>Location.</strong> Google shows different results in different towns, so I need to know exactly which areas you serve.' ) ),
		array( 'business_model', 'select', 'How do you serve customers?', true, "Customers come to my location\nI go to my customers (service area business)\nBoth\nOnline only, anywhere in the country\nOnline, worldwide\nMultiple locations" ),
		array( 'address', 'textarea', 'Business address(es), exactly as listed on Google and other sites. If you work from home and hide your address, say so', true, "123 Main St, Suite 4, Charlotte, NC 28202\n…" ),
		array( 'service_areas', 'textarea', 'Cities, counties or regions you serve, most important first', true, "Charlotte, Matthews, Huntersville, Concord…" ),
		array( 'expand_areas', 'textarea', 'Any new areas you want to grow into?', false, '' ),
		array( 'languages', 'text', 'Languages your customers search in', false, 'English, Spanish' ),

		array( 'step_audience', 'step', 'Your customers' ),
		array( 'ideal_customer', 'textarea', 'Describe your ideal customer: who they are, what they need, and what makes them a great fit', true, 'Homeowners 35–65 with older homes who want a full kitchen remodel…' ),
		array( 'audience_type', 'select', 'Who do you mainly sell to?', true, "Consumers (B2C)\nBusinesses (B2B)\nBoth" ),
		array( 'customer_problems', 'textarea', 'What problems or questions do customers usually come to you with?', true, '' ),
		array( 'search_terms', 'textarea', 'What would a customer type into Google to find a business like yours? List as many as you can think of', true, "kitchen remodel near me\nkitchen contractors charlotte nc\ncost to remodel a kitchen\n…" ),
		array( 'customer_questions', 'textarea', 'Questions customers ask you all the time (these make great pages and blog posts)', false, '' ),
		array( 'how_found', 'textarea', 'How do your best customers find you today? (Google, referrals, social media, ads, directories…)', false, '' ),

		array( 'step_competitors', 'step', 'Competitors' ),
		array( 'competitors', 'textarea', 'Your main competitors: name and website for each, especially the ones who show up above you on Google', true, "ABC Remodeling, abcremodeling.com\n…" ),
		array( 'competitor_notes', 'textarea', 'What do they do well, or what do you do better than them?', false, '' ),
		array( 'admired_sites', 'textarea', 'Any websites (in or outside your industry) you like the look or content of?', false, '' ),

		array( 'step_goals', 'step', 'Goals' ),
		array( 'goals', 'checkbox', 'What do you want SEO to bring you? (pick all that apply)', true, "More phone calls\nMore form or quote requests\nMore bookings or appointments\nMore online sales\nMore walk-in visits\nRank higher in Google Maps\nMore traffic and brand awareness\nOutrank specific competitors" ),
		array( 'priority_rankings', 'textarea', 'The services, pages or searches you most want to rank for first', true, '' ),
		array( 'current_numbers', 'textarea', 'Roughly how many leads, calls or sales come from your website each month now?', false, '' ),
		array( 'success_looks_like', 'textarea', 'What would success look like 6 and 12 months from now?', true, '' ),
		array( 'other_marketing', 'textarea', 'Other marketing you do or plan to do (Google Ads, Facebook, email, print, radio…)', false, '' ),

		array( 'step_history', 'step', 'History' ),
		array( 'past_seo', 'select', 'Has anyone done SEO for your website before?', true, "No, never\nYes, I did some myself\nYes, an agency or freelancer\nYes, and they still are\nNot sure" ),
		array( 'past_seo_details', 'textarea', 'If so: who, when, what did they do, and how did it go? (reports, keyword lists or results help a lot)', false, '' ),
		array( 'traffic_issues', 'textarea', 'Any sudden drops in traffic or rankings, Google warnings, website moves, new domains or redesigns in the last few years?', false, '' ),
		array( 'other_domains', 'textarea', 'Other website addresses (domains) you own or used to use', false, 'oldname.com, mybusiness.net' ),

		array( 'rep_intro', 'html', '', false, $p( '<strong>Reviews and listings.</strong> Google trusts businesses whose details match everywhere they’re listed.' ) ),
		array( 'gbp_status', 'select', 'Do you have a Google Business Profile (the listing that shows on Google Maps)?', true, "Yes, and I can manage it\nYes, but I can’t log in to it\nI think so, but I’m not sure\nNo" ),
		array( 'gbp_link', 'text', 'Link to your Google Business Profile, if you have it', false, 'https://maps.app.goo.gl/…' ),
		array( 'reviews', 'textarea', 'Roughly how many Google reviews do you have, and do you ask customers for reviews?', false, '' ),
		array( 'listings', 'textarea', 'Other places your business is listed (Yelp, Facebook, BBB, Angi, Houzz, industry directories, chamber of commerce…)', false, '' ),
		array( 'nap_changes', 'textarea', 'Has your business name, address or phone number changed in the past? What were the old ones?', false, '' ),
		array( 'partners', 'textarea', 'Associations, suppliers, partners, sponsorships or press mentions that could link to your website', false, '' ),

		array( 'step_content', 'step', 'Content' ),
		array( 'content_help', 'select', 'Who will write new pages and blog posts?', true, "Please write them for me, I’ll review\nI’ll write them, please optimize them\nA mix of both\nLet’s discuss" ),
		array( 'brand_voice', 'textarea', 'How should your content sound? (friendly, professional, expert, local…) Any words, claims or topics to avoid?', false, '' ),
		array( 'content_assets', 'textarea', 'What do you have that we can use? (photos of your work, case studies, testimonials, videos, FAQs, guides)', false, '' ),
		array( 'compliance', 'textarea', 'Anything legal or industry rules I need to follow (licensing numbers, disclaimers, medical or legal rules)?', false, '' ),

		array( 'step_access', 'step', 'Access and files' ),
		array( 'google_help', 'html', '', false, dwdseo_google_html() ),
		array( 'access_added', 'checkbox', 'Which have you added me to? (pick all that apply)', false, "Google Search Console\nGoogle Analytics\nGoogle Business Profile\nGoogle Ads\nMy website’s admin (as an Administrator)\nNone yet" ),
		array( 'site_access', 'select', 'Website admin access: have you added mike@dreamwebdigital.com as an Administrator on your website?', true, "Yes, it’s done\nI’ll do it in the next day or two\nI need help with this\nDream Web Digital built or hosts my website already" ),
		array( 'site_access_help', 'html', '', false, function_exists( 'dwdko_access_html' ) ? dwdko_access_html() : '' ),
		array( 'access_notes', 'textarea', 'Anything you don’t have, can’t find, or that someone else controls (and who that is)', false, '' ),

		array( 'files_upload', 'upload', 'Upload anything that helps: past SEO reports, keyword lists, brand guidelines, logos, photos (you can pick several files)', false, '' ),
		array( 'shared_folder', 'text', 'Or paste a link to a Google Drive, Dropbox or WeTransfer folder', false, 'Paste the folder link' ),
		array( 'anything_else', 'textarea', 'Anything else I should know before getting started?', false, '' ),
	);
}

function dwdseo_setup() {
	if ( ! function_exists( 'dwdko_setup' ) ) {
		return new WP_Error( 'dwdseo', 'The form builder is missing.', array( 'status' => 500 ) );
	}
	return dwdko_setup( array(
		'fields'  => 'dwdseo_fields',
		'form'    => DWDSEO_FORM,
		'slug'    => DWDSEO_SLUG,
		'title'   => 'SEO Onboarding',
		'button'  => 'Submit SEO Onboarding form',
		'subject' => 'New SEO Onboarding form from [field id="full_name"]',
		'half'    => array( 'full_name', 'email', 'phone', 'company', 'existing_url', 'approver', 'gbp_status', 'gbp_link' ),
	) );
}

add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/crm/seo-setup', array( 'methods' => 'POST', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function () { return dwdseo_setup(); } ) );
} );

/** The questions on a form page (id, type, label, required), read from its Elementor data. Admin only. */
function dwdseo_page_fields( $slug ) {
	$pg = get_page_by_path( $slug );
	if ( ! $pg ) {
		return array();
	}
	$data = json_decode( (string) get_post_meta( $pg->ID, '_elementor_data', true ), true );
	$out  = array();
	$walk = function ( $els ) use ( &$walk, &$out ) {
		foreach ( (array) $els as $el ) {
			if ( 'form' === ( $el['widgetType'] ?? '' ) ) {
				foreach ( (array) ( $el['settings']['form_fields'] ?? array() ) as $f ) {
					$out[] = array( $f['custom_id'] ?? '', $f['field_type'] ?? 'text', wp_strip_all_tags( (string) ( $f['field_label'] ?? '' ) ), ! empty( $f['required'] ) );
				}
			}
			if ( ! empty( $el['elements'] ) ) {
				$walk( $el['elements'] );
			}
		}
	};
	$walk( $data );
	return $out;
}
add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/crm/form-fields', array( 'methods' => 'GET', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function ( $r ) { return dwdseo_page_fields( sanitize_title( (string) $r->get_param( 'slug' ) ) ); } ) );
} );


/**
 * Website + SEO onboarding: the whole Website Onboarding form with three SEO steps added before Timeline.
 * Questions the website form already asks (contact details, services, audience, competitors, search terms…) are not repeated.
 */
const DWDWS_FORM = 'Website Onboarding (with SEO)';
const DWDWS_SLUG = 'website-seo-onboarding';

function dwdws_fields() {
	$p   = function ( $t ) { return '<p style="margin:0 0 14px;color:#4B5563;font-size:15px;line-height:1.55">' . $t . '</p>'; };
	$all = array();
	foreach ( dwdseo_fields() as $q ) {
		$all[ $q[0] ] = $q;
	}
	$q = function ( $id ) use ( $all ) { return $all[ $id ]; };
	return array(
		array( 'seo_step_market', 'step', 'Your market' ),
		array( 'seo_market_intro', 'html', '', false, $p( '<strong>The next three steps are for your SEO</strong>, so your new website gets found on Google. You know your business and customers best, so the more detail, the better the results.' ) ),
		$q( 'business_about' ), $q( 'money_services' ), $q( 'customer_value' ), $q( 'seasonality' ),
		$q( 'step_location_intro' ), $q( 'business_model' ),
		array( 'seo_address', 'textarea', 'Business address(es), exactly as listed on Google and other sites. If you work from home and hide your address, say so', true, $all['address'][4] ),
		$q( 'service_areas' ), $q( 'expand_areas' ), $q( 'languages' ),
		$q( 'audience_type' ), $q( 'customer_problems' ), $q( 'how_found' ),

		array( 'seo_step_goals', 'step', 'SEO goals' ),
		$q( 'competitor_notes' ),
		$q( 'goals' ), $q( 'priority_rankings' ), $q( 'current_numbers' ), $q( 'success_looks_like' ), $q( 'other_marketing' ),
		$q( 'past_seo' ), $q( 'past_seo_details' ), $q( 'traffic_issues' ), $q( 'other_domains' ),
		$q( 'rep_intro' ), $q( 'gbp_status' ), $q( 'gbp_link' ), $q( 'reviews' ), $q( 'listings' ), $q( 'nap_changes' ), $q( 'partners' ),

		array( 'seo_step_access', 'step', 'SEO access' ),
		array( 'seo_content_help', 'select', 'Who will write blog posts and new SEO pages after launch?', true, $all['content_help'][4] ),
		$q( 'brand_voice' ), $q( 'compliance' ),
		$q( 'google_help' ), $q( 'access_added' ), $q( 'access_notes' ),
		array( 'seo_files', 'upload', 'Past SEO reports, keyword lists or anything else that helps (you can pick several files)', false, '' ),
	);
}

function dwdws_setup() {
	return dwdko_setup( array(
		'fields'  => 'dwdws_fields',
		'form'    => DWDWS_FORM,
		'slug'    => DWDWS_SLUG,
		'title'   => 'Website & SEO Onboarding',
		'button'  => 'Submit Website & SEO Onboarding form',
		'subject' => 'New Website & SEO Onboarding form from [field id="full_name"]',
		'half'    => array( 'full_name', 'email', 'phone', 'company', 'existing_url', 'target_date', 'deadline_type', 'gbp_status', 'gbp_link' ),
		'before'  => 'step_timeline',
	) );
}

add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/crm/website-seo-setup', array( 'methods' => 'POST', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function () { return dwdws_setup(); } ) );
} );
