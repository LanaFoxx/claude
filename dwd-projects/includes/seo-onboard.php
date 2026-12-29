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
	register_rest_route( 'dwd/v1', '/crm/pt-onboarding-setup', array( 'methods' => 'POST', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function () { return dwdpt_setup(); } ) );
} );


/**
 * Physical Therapy Website + SEO onboarding: the Website & SEO form with a "Your practice" step of PT questions
 * (insurance, services, referrals, booking, providers, HIPAA) and PT examples in place of the generic ones.
 */
const DWDPT_FORM = 'Physical Therapy Website & SEO Onboarding';
const DWDPT_SLUG = 'pt-website-seo-onboarding';

function dwdpt_fields() {
	$p     = function ( $t ) { return '<p style="margin:0 0 14px;color:#4B5563;font-size:15px;line-height:1.55">' . $t . '</p>'; };
	$intro = '<div class="dwo-must dwo-v2" style="margin:0 0 18px;padding:14px 16px;border-radius:10px;background:#EEF4FF;border:1px solid #C9D8F5;color:#0F2447;font-size:15px;line-height:1.55">'
		. '<strong>These questions are about your physical therapy practice</strong>: the care you offer, the insurance you take, and how new patients reach you. '
		. 'Patients choose a PT clinic based on these details, and Google uses them to decide who shows up for searches like “physical therapy near me”. Please don’t include any patient health information.</div>';
	$pt = array(
		array( 'pt_step_practice', 'step', 'Your practice' ),
		array( 'pt_intro', 'html', '', false, $intro ),
		array( 'pt_practice_type', 'select', 'What kind of practice are you?', true, "Outpatient private practice\nMultiple clinic locations\nCash-based or concierge practice\nMobile or in-home therapy\nHospital or health-system clinic\nSports performance and rehab\nTelehealth only\nOther" ),
		array( 'pt_locations', 'textarea', 'How many locations do you have? List each one with its address, phone and hours if they differ', true, "Main clinic: 123 Main St, Charlotte, NC, (555) 123-4567, Mon–Fri 7am–7pm\n…" ),
		array( 'pt_services', 'checkbox', 'Which physical therapy services do you offer? (pick all that apply)', true, "Orthopedic physical therapy\nSports injury rehab\nPost-surgical rehab (knee, hip, shoulder, spine)\nBack and neck pain\nVestibular, dizziness and balance\nFall prevention and senior care\nNeurological rehab (stroke, Parkinson’s, MS)\nPelvic floor and women’s health\nPrenatal and postpartum\nPediatric therapy\nConcussion management\nTMJ and jaw pain\nDry needling\nManual therapy\nBlood flow restriction (BFR) training\nAquatic therapy\nLymphedema therapy\nWorkers’ comp, work conditioning and FCEs\nRunning and gait analysis\nSports performance and injury prevention\nWellness or gym memberships\nTelehealth visits\nIn-home visits\nOther" ),
		array( 'pt_services_other', 'text', 'If you ticked Other, or offer something special, describe it', false, '' ),
		array( 'pt_conditions', 'textarea', 'The conditions you treat most, and the ones you want more of (each can get its own page on Google)', true, "Low back pain and sciatica\nACL and meniscus rehab\nRotator cuff and frozen shoulder\nVertigo (BPPV)\n…" ),
		array( 'pt_specialties', 'textarea', 'Anything you are known for or specially trained in? (board certifications like OCS or SCS, manual therapy certifications, sports teams you work with)', false, '' ),

		array( 'pt_insurance_intro', 'html', '', false, $p( '<strong>Insurance and payment.</strong> “Do you take my insurance?” is the first question most patients ask, so the website should answer it clearly.' ) ),
		array( 'pt_payment_model', 'select', 'How do patients pay?', true, "In-network with insurance\nOut-of-network (we give patients a superbill)\nCash-based only, no insurance\nA mix of in-network and self-pay" ),
		array( 'pt_insurance', 'textarea', 'Which insurance plans do you accept or are in-network with? List every one you want shown on the website', true, "Medicare\nBlue Cross Blue Shield\nAetna\nCigna\nUnitedHealthcare\nTricare\n…" ),
		array( 'pt_insurance_special', 'checkbox', 'Do you also accept any of these? (pick all that apply)', false, "Medicare\nMedicaid\nMedicare Advantage plans\nWorkers’ compensation\nAuto accident and personal injury (PIP / letters of protection)\nVA Community Care\nTricare\nHSA and FSA cards\nNone of these" ),
		array( 'pt_self_pay', 'textarea', 'Self-pay rates: what do you charge per visit, and should prices be shown on the website? (evaluation, follow-up visits, packages, dry needling, wellness)', false, 'Evaluation $150, follow-up $120, package of 10 visits $1,000' ),
		array( 'pt_verify', 'select', 'Do you check a patient’s insurance benefits for them before the first visit?', false, "Yes, we verify benefits for every new patient\nYes, if they ask\nNo, patients check with their insurance" ),

		array( 'pt_patients_intro', 'html', '', false, $p( '<strong>New patients and referrals.</strong>' ) ),
		array( 'pt_direct_access', 'select', 'Can patients book without a doctor’s referral (direct access)?', true, "Yes, no referral needed\nYes, with limits (for example, a set number of visits or days)\nNo, a referral or prescription is required\nIt depends on their insurance\nNot sure" ),
		array( 'pt_booking', 'checkbox', 'How should new patients book? (pick all that apply)', true, "Call the clinic\nRequest an appointment form on the website\nOnline self-scheduling\nText us\nFree phone consultation or discovery call\nWalk-ins welcome" ),
		array( 'pt_software', 'text', 'Which scheduling or EMR software do you use? (WebPT, Prompt, Raintree, Jane, Clinicient, Net Health, SimplePractice…) Does it have an online booking link?', false, 'WebPT, online booking link: https://…' ),
		array( 'pt_first_visit', 'textarea', 'What happens at the first visit? (how long it lasts, what to wear or bring, intake forms to fill out before)', false, '' ),
		array( 'pt_wait_time', 'text', 'How soon can a new patient usually be seen?', false, 'Within 48 hours' ),
		array( 'pt_free_offer', 'textarea', 'Do you offer a free screen, injury consultation, discovery visit or new-patient special?', false, '' ),
		array( 'pt_referrals', 'textarea', 'Who refers patients to you? (orthopedic surgeons, primary care doctors, chiropractors, gyms, schools, sports teams) Would you like a page or form for doctors to send referrals?', false, '' ),
		array( 'pt_visit_details', 'textarea', 'Parking, accessibility, languages your staff speak, early-morning, evening or weekend hours: anything patients should know before coming in', false, '' ),

		array( 'pt_team_intro', 'html', '', false, $p( '<strong>Your team.</strong> Patients like to know who will treat them, and provider pages help you show up on Google.' ) ),
		array( 'pt_providers', 'textarea', 'Your therapists and staff: name, credentials (PT, DPT, PTA, OCS, SCS, ATC, CSCS…), specialties, and whether to feature each one with a photo and bio', true, "Dr. Jane Smith, PT, DPT, OCS: clinic owner, sports and spine\n…" ),
		array( 'pt_team_photos', 'select', 'Do you have professional photos of your team and clinic?', false, "Yes, I’ll upload them\nSome, but they’re not great\nNo, I’d like to set up a photo shoot\nNo, please use stock photos for now" ),

		array( 'pt_compliance_intro', 'html', '', false, $p( '<strong>Healthcare rules.</strong> Medical websites have a few extra rules, so I want to get these right.' ) ),
		array( 'pt_testimonial_consent', 'select', 'Do you have written permission from patients to use their reviews, names, photos or stories on the website?', false, "Yes, we collect written consent\nSome patients, not all\nNo, only show public Google reviews\nNot sure" ),
		array( 'pt_forms_hipaa', 'select', 'Should the website’s forms ask patients about their condition or injury? (if yes, the form needs to be HIPAA-secure)', false, "No, just name, phone, email and a short message\nYes, we need intake or injury details online\nWe already use a HIPAA-secure intake form (link below)\nNot sure, please advise" ),
		array( 'pt_forms_link', 'text', 'Link to your current intake forms or patient portal, if you have them', false, 'https://' ),
		array( 'pt_competitors', 'textarea', 'Other physical therapy clinics near you that patients compare you to, including big chains (ATI, Select, Benchmark, Upstream, PT Solutions, Ivy Rehab…). What do you do better?', true, "ABC Physical Therapy, abcpt.com: they rank #1 for back pain, we offer longer one-on-one visits\n…" ),
	);

	// PT examples in place of the generic ones, and labels that fit a clinic.
	$swap = array(
		'business_about'    => array( null, 'Example: Outpatient physical therapy clinic helping active adults and athletes recover from injuries and surgery without pain pills.' ),
		'money_services'    => array( 'Which services, conditions or patient types bring in the most revenue, or are the patients you want more of?', 'Post-surgical knee and shoulder rehab, pelvic floor therapy, cash-pay dry needling…' ),
		'customer_value'    => array( 'Roughly what is a new patient worth to you? (average visits per plan of care × average payment per visit)', 'About 10 visits × $110 = $1,100' ),
		'seasonality'       => array( 'Are there busy or slow seasons, or times of year you want more patients?', 'Slower in December, busy in January when deductibles reset…' ),
		'customer_problems' => array( 'What problems or questions do patients usually come to you with?', 'Back pain that won’t go away, getting back to running after knee surgery, dizziness…' ),
		'how_found'         => array( 'How do your best patients find you today? (doctor referrals, Google, friends and family, insurance directories, social media…)', null ),
		'listings'          => array( 'Other places your practice is listed (Healthgrades, Zocdoc, APTA “Find a PT”, insurance directories, Yelp, Facebook, chamber of commerce…)', null ),
		'compliance'        => array( 'Any healthcare rules I need to follow? (license numbers to show, required disclaimers, state rules about advertising, HIPAA policies)', null ),
		'priority_rankings' => array( null, "physical therapy [your town]\nback pain treatment near me\nsports physical therapy [your town]\npelvic floor therapy near me" ),
	);
	$seo = array();
	foreach ( dwdws_fields() as $q ) {
		if ( 'audience_type' === $q[0] ) {
			continue; // every PT patient is a consumer
		}
		if ( isset( $swap[ $q[0] ] ) ) {
			list( $label, $ph ) = $swap[ $q[0] ];
			if ( null !== $label ) {
				$q[2] = $label;
			}
			if ( null !== $ph ) {
				$q[4] = $ph;
			}
		}
		$seo[] = $q;
	}
	return array_merge( $pt, $seo );
}

function dwdpt_setup() {
	if ( ! function_exists( 'dwdko_setup' ) ) {
		return new WP_Error( 'dwdpt', 'The form builder is missing.', array( 'status' => 500 ) );
	}
	return dwdko_setup( array(
		'fields'  => 'dwdpt_fields',
		'form'    => DWDPT_FORM,
		'slug'    => DWDPT_SLUG,
		'title'   => 'Physical Therapy Website & SEO Onboarding',
		'button'  => 'Submit Onboarding form',
		'subject' => 'New Physical Therapy Onboarding form from [field id="full_name"]',
		'half'    => array( 'full_name', 'email', 'phone', 'company', 'existing_url', 'target_date', 'deadline_type', 'gbp_status', 'gbp_link', 'pt_practice_type', 'pt_payment_model', 'pt_wait_time', 'pt_team_photos' ),
		'before'  => 'step_timeline',
	) );
}


/**
 * Elementor V4 & Claude setup onboarding (built for Magna Technology Group, works for any client on that job):
 * access, the current build, the V4 brand system, CSS, plugins, templates, Claude's access, backups and launch.
 */
const DWDEC_FORM    = 'Elementor & Claude Setup Onboarding';
const DWDEC_SLUG    = 'magna-onboarding';
const DWDEC_PROJECT = 7231; // Magna Technology Group in Dream Desk: logins from the secure form file onto this project

function dwdec_fields() {
	if ( ! defined( 'DWDEC_ACCESS_LINK' ) ) {
		define( 'DWDEC_ACCESS_LINK', function_exists( 'dwdac_link' ) && get_post( DWDEC_PROJECT ) ? dwdac_link( DWDEC_PROJECT ) : '' );
	}
	$box = function ( $t ) { return '<div class="dwo-must dwo-v2" style="margin:0 0 18px;padding:14px 16px;border-radius:10px;background:#EEF4FF;border:1px solid #C9D8F5;color:#0F2447;font-size:15px;line-height:1.55">' . $t . '</div>'; };
	$p   = function ( $t ) { return '<p style="margin:0 0 14px;color:#4B5563;font-size:15px;line-height:1.55">' . $t . '</p>'; };
	return array(
		array( 'step_you', 'step', 'You' ),
		array( 'ec_intro', 'html', '', false, $box( '<strong>Thanks for choosing Dream Web Digital!</strong> This form covers everything I need to set up your staging site, your Elementor V4 brand system and Claude’s access, and to plan the launch. Questions marked with * are the ones I need to start. Your answers save as you go, so you can come back and finish later. If you don’t know an answer, just say so and we’ll figure it out together.' ) ),
		array( 'full_name', 'text', 'Your full name', true, '' ),
		array( 'email', 'email', 'Your email address', true, '' ),
		array( 'phone', 'tel', 'Your phone number', false, '' ),
		array( 'company', 'text', 'Company name', true, '' ),
		array( 'existing_url', 'text', 'Live website address', true, 'https://' ),
		array( 'approver', 'textarea', 'Who else should I be in touch with? (names, roles, emails, and who gives the final approval)', false, '' ),
		array( 'contact_pref', 'select', 'Best way to reach you with quick questions', true, "Upwork messages\nEmail\nText or phone\nSlack (I’ll invite you)" ),

		array( 'step_access', 'step', 'Logins & URLs' ),
		array( 'access_intro', 'html', '', false, $box( '<strong>I need access to three things:</strong> your WordPress admin, your hosting account (to build the staging site and push it live), and, at launch, wherever your domain’s DNS is managed. '
			. 'There are two ways to give it to me. Use whichever is easier for each one.' ) ),
		array( 'secure_logins', 'html', '', false, DWDEC_ACCESS_LINK
			? '<div class="dwo-must dwo-v2" style="margin:0 0 18px;padding:16px 18px;border-radius:10px;background:#ECFDF3;border:1px solid #B7E4C7;color:#0F2447;font-size:15px;line-height:1.6"><strong>Option 1: share logins securely.</strong> Please don’t type passwords into this form or send them by email. Use your private, encrypted login form instead. Only I can see what you enter there:<br><br>'
				. '<a href="' . esc_url( DWDEC_ACCESS_LINK ) . '" target="_blank" rel="noopener" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#2EA36B;color:#fff;font-weight:600;text-decoration:none">Open the secure login form</a><br><br>'
				. 'Fill it in once for each login: pick <strong>WordPress admin</strong>, <strong>Web hosting</strong> or <strong>Domain</strong>, then come back here.</div>'
			: '' ),
		array( 'site_access_help', 'html', '', false, function_exists( 'dwdko_access_html' ) ? str_replace( 'Please don’t type any passwords into this form.</strong> Instead, add me as a user.', 'Option 2: add me as a user.</strong>', dwdko_access_html() ) : '' ),
		array( 'existing_login', 'text', 'WordPress login address (if it isn’t /wp-admin, for example a custom or hidden login page)', false, 'https://yoursite.com/wp-admin' ),
		array( 'site_access', 'select', 'WordPress admin access', true, "Shared it in the secure login form\nAdded you as an Administrator\nI’ll do it today or tomorrow\nI need help with this" ),
		array( 'host', 'text', 'Who hosts the website? (WP Engine, Kinsta, SiteGround, Flywheel, Cloudways, GoDaddy…)', true, '' ),
		array( 'host_login_url', 'text', 'Hosting login address', false, 'https://my.wpengine.com' ),
		array( 'host_access', 'select', 'Hosting access', true, "Shared it in the secure login form\nInvited you as a user\nI’ll do it soon\nSomeone else controls hosting (I’ll list them below)\nNot sure" ),
		array( 'staging_now', 'select', 'Do you already have a staging site?', true, "No, please set one up\nYes, through our host\nYes, a separate install\nNot sure" ),
		array( 'staging_url', 'text', 'Staging address and its login page, if you have one', false, 'https://staging.yoursite.com/wp-admin' ),
		array( 'staging_lock', 'text', 'Is staging password-protected (a pop-up login before the site loads)? If so, add it to the secure login form', false, '' ),
		array( 'dns_access', 'text', 'Where is the domain and DNS managed (GoDaddy, Cloudflare, Namecheap…), and who can log in? (needed at launch)', false, 'Cloudflare, managed by our IT team' ),
		array( 'other_logins', 'textarea', 'Other accounts and their addresses I may need: Google Tag Manager, Analytics, Search Console, Salesforce or form tools, CDN, email sending (SMTP), Elementor Pro license account', false, '' ),
		array( 'twofa', 'text', 'Do any of these use 2-step verification? Who should I contact for codes, and how?', false, 'Text Leah at …' ),
		array( 'access_notes', 'textarea', 'Anything you can’t find, or that someone else controls (and who to ask)', false, '' ),

		array( 'step_build', 'step', 'Current site' ),
		array( 'versions', 'textarea', 'Current versions, if you know them: WordPress, PHP, Elementor, Elementor Pro, and your theme and child theme', false, 'WordPress 6.x, Elementor 3.x, Hello Elementor + child theme…' ),
		array( 'plugins_keep', 'textarea', 'Plugins you know you need to keep (forms, CRM or Salesforce connectors, analytics, SEO, caching, security…)', true, '' ),
		array( 'plugins_unsure', 'textarea', 'Plugins or code from the old agency you’re unsure about, or want gone', false, '' ),
		array( 'ext_plugin', 'textarea', 'Your custom “elementor-extension” plugin: what does it do, who built it, and do you have its source code or the developer’s contact?', false, '' ),
		array( 'ea_widgets', 'textarea', 'Essential Addons widgets: which ones matter most to you, and are there pages where they must look exactly the same?', false, '' ),
		array( 'integrations', 'textarea', 'Anything the site connects to that must keep working (Salesforce or HubSpot forms, Google Tag Manager, chat, scheduling, email marketing…)', true, '' ),
		array( 'known_issues', 'textarea', 'What’s broken, slow or frustrating about the current build today?', false, '' ),

		array( 'step_design', 'step', 'Design & brand' ),
		array( 'design_status', 'select', 'Where are the new designs?', true, "Done, ready to hand over\nIn progress in Claude\nSome pages done, others not yet\nNot started" ),
		array( 'design_link', 'textarea', 'Links to the designs (Claude artifacts, Figma, screenshots or a shared folder)', false, '' ),
		array( 'brand_colors', 'textarea', 'Brand colors with hex codes, and what each is for (primary, secondary, text, backgrounds, buttons, borders)', true, '#0B1F3A primary, #00A3FF accent…' ),
		array( 'fonts', 'textarea', 'Fonts: confirm Geist (headings and body?) and Geist Mono (where?), plus sizes or a type scale if you have one', true, 'Geist for headings and body, Geist Mono for labels and code' ),
		array( 'brand_files', 'upload', 'Upload a brand guide, logos (SVG if possible) and anything else for the brand system (you can pick several files)', false, '' ),
		array( 'templates_scope', 'checkbox', 'Which templates should I build, and which do you want me to show you how to do? (pick the ones I should build)', true, "Header\nFooter\nMobile menu\nBlog archive\nSingle blog post\n404 page\nSearch results\nShow me how to do all of them" ),
		array( 'pages', 'textarea', 'Pages on the new site, and which ones you or Claude will build vs. which you want me to build', false, '' ),

		array( 'step_css', 'step', 'Custom CSS' ),
		array( 'css_intro', 'html', '', false, $p( 'You mentioned about 85 KB of custom CSS in the child theme and Additional CSS. I’ll go through it, keep what’s still needed as V4 classes, and remove the rest.' ) ),
		array( 'css_must_keep', 'textarea', 'Any styles you know must stay (animations, special layouts, third-party embeds, print styles…)?', false, '' ),
		array( 'css_preference', 'select', 'For the CSS cleanup, would you like me to:', true, "Do all of it\nDo most of it and show you how, so you can finish\nShow you how, and you’ll do it" ),

		array( 'step_claude', 'step', 'Claude' ),
		array( 'claude_intro', 'html', '', false, $p( 'Claude will get its own restricted WordPress account and an application password, so it never uses yours and you can switch it off any time.' ) ),
		array( 'claude_plan', 'select', 'Which Claude plan will you use to build the site?', true, "Claude Pro\nClaude Max\nClaude Team\nClaude Enterprise\nNot sure" ),
		array( 'claude_users', 'textarea', 'Who on your team will use Claude on the site? (names and emails)', true, '' ),
		array( 'claude_mcp', 'select', 'Is the Elementor MCP connector already set up in Claude?', true, "No, please set it up with us\nYes, connected to the live site\nYes, connected to staging\nNot sure" ),
		array( 'claude_limits', 'checkbox', 'What should Claude be allowed to do? (pick all that apply)', true, "Build and edit pages\nEdit global styles, variables and classes\nEdit templates (header, footer, blog)\nWrite and edit blog posts\nUpload media\nEdit SEO settings\nInstall or change plugins (not recommended)" ),
		array( 'claude_notes', 'textarea', 'Anything Claude has already struggled with or broken, or anything you want it kept away from?', false, '' ),

		array( 'step_launch', 'step', 'Backups & launch' ),
		array( 'backups_now', 'textarea', 'How is the site backed up today? (host backups, a plugin like UpdraftPlus, nothing, not sure)', true, '' ),
		array( 'launch_target', 'text', 'Target launch date, and is it firm?', false, 'Late January, flexible' ),
		array( 'launch_window', 'text', 'Best time to launch, when traffic is lowest (day and time, your time zone)', false, 'A weekday after 7 pm ET' ),
		array( 'urls_changing', 'select', 'Will any page addresses (URLs) change on the new site?', true, "Yes, some pages are being renamed, moved or removed\nNo, the same URLs\nNot sure yet" ),
		array( 'redirects', 'textarea', 'Old pages that need to point to new ones, if you know them (old URL → new URL), and any pages that get the most traffic or leads', false, '' ),
		array( 'launch_checks', 'textarea', 'What must work perfectly on launch day? (forms reaching the right inbox or Salesforce, tracking, specific pages…)', false, '' ),

		array( 'step_wrap', 'step', 'Anything else' ),
		array( 'walkthrough', 'textarea', 'Who should be on the walkthrough call, and what do you most want to learn?', false, '' ),
		array( 'shared_folder', 'text', 'Link to a shared folder with anything else that helps (Google Drive, Dropbox…)', false, 'Paste the folder link' ),
		array( 'files_upload', 'upload', 'Upload anything else that helps (you can pick several files)', false, '' ),
		array( 'anything_else', 'textarea', 'Anything else I should know before getting started?', false, '' ),
	);
}

function dwdec_setup() {
	if ( ! function_exists( 'dwdko_setup' ) ) {
		return new WP_Error( 'dwdec', 'The form builder is missing.', array( 'status' => 500 ) );
	}
	return dwdko_setup( array(
		'fields'  => 'dwdec_fields',
		'form'    => DWDEC_FORM,
		'slug'    => DWDEC_SLUG,
		'title'   => 'Elementor & Claude Setup Onboarding',
		'button'  => 'Submit Onboarding form',
		'subject' => 'New Elementor & Claude Setup Onboarding form from [field id="full_name"]',
		'half'    => array( 'full_name', 'email', 'phone', 'company', 'existing_url', 'contact_pref', 'host', 'host_access', 'staging_now', 'staging_url', 'design_status', 'claude_plan', 'claude_mcp', 'launch_target', 'launch_window' ),
	) );
}

add_action( 'rest_api_init', function () {
	register_rest_route( 'dwd/v1', '/crm/elementor-claude-setup', array( 'methods' => 'POST', 'permission_callback' => function () { return current_user_can( 'manage_options' ); }, 'callback' => function () { return dwdec_setup(); } ) );
} );
