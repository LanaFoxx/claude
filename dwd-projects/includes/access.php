<?php
/**
 * Website access request.
 *
 * From a project or client page, Mike emails the client a private link to a secure form where they
 * give him access to their web hosting and/or domain registrar, in whichever way they prefer:
 *   1. add Mike as a user / delegate (no password shared; step-by-step for the common hosts),
 *   2. create a separate login for Mike and share it,
 *   3. share their main login.
 * Logins are stored encrypted (AES-256-GCM, key from the site's salts) on the project and shown only
 * to an administrator in Dream Desk. Mike is emailed that access arrived; passwords never go by email.
 *
 * Routes: GET/POST /crm/contact/{id}/access-email (preview / send), GET/POST /crm/contact/{id}/access.
 * Public form: /?dwd-access={token}
 */
defined( 'ABSPATH' ) || exit;

/** The address clients add as a user. Saved when Mike sends the request (the form page is public). */
function dwdac_me() {
	$e = (string) get_option( 'dwdac_invite_email', '' );
	return is_email( $e ) ? $e : (string) get_option( 'admin_email' );
}

function dwdac_key() {
	return hash( 'sha256', wp_salt( 'auth' ) . '|dwd-access', true );
}
function dwdac_enc( $plain ) {
	if ( '' === (string) $plain ) {
		return '';
	}
	$iv  = random_bytes( 12 );
	$tag = '';
	$ct  = openssl_encrypt( (string) $plain, 'aes-256-gcm', dwdac_key(), OPENSSL_RAW_DATA, $iv, $tag );
	return false === $ct ? '' : base64_encode( $iv . $tag . $ct );
}
function dwdac_dec( $blob ) {
	$raw = base64_decode( (string) $blob, true );
	if ( ! $raw || strlen( $raw ) < 29 ) {
		return '';
	}
	$out = openssl_decrypt( substr( $raw, 28 ), 'aes-256-gcm', dwdac_key(), OPENSSL_RAW_DATA, substr( $raw, 0, 12 ), substr( $raw, 12, 16 ) );
	return false === $out ? '' : $out;
}

/** The project's private form link (made once, kept). */
function dwdac_link( $id ) {
	$tok = (string) get_post_meta( $id, '_dwdac_token', true );
	if ( ! preg_match( '/^[a-f0-9]{32}$/', $tok ) ) {
		$tok = bin2hex( random_bytes( 16 ) );
		update_post_meta( $id, '_dwdac_token', $tok );
	}
	return add_query_arg( 'dwd-access', $tok, home_url( '/' ) );
}
function dwdac_project_by_token( $tok ) {
	if ( ! preg_match( '/^[a-f0-9]{32}$/', (string) $tok ) ) {
		return 0;
	}
	$ids = get_posts( array( 'post_type' => DWDC_CONTACT, 'post_status' => 'any', 'fields' => 'ids', 'numberposts' => 1, 'meta_key' => '_dwdac_token', 'meta_value' => $tok ) ); // phpcs:ignore WordPress.DB.SlowDBQuery
	return $ids ? (int) $ids[0] : 0;
}

/** Step-by-step "add me as a user" for the hosts clients use most. */
function dwdac_hosts() {
	return array(
		'GoDaddy'     => 'Sign in, click your name (top right) → <b>Account Settings</b> → <b>Delegate Access</b> → <b>Invite to Access</b>. Enter my email and choose <b>Products, Domains &amp; Purchase</b>.',
		'SiteGround'  => 'In the Client Area go to <b>Websites</b>, click the <b>⋮</b> menu next to your site → <b>Add Collaborator</b>, and enter my email.',
		'Bluehost'    => 'In your Bluehost account go to <b>Users</b> (or <b>Account Access</b>) → <b>Add User</b>, enter my email and give access to your website and domain.',
		'Hostinger'   => 'In hPanel click your profile → <b>Account Sharing</b> → <b>Grant access</b>, enter my email and allow access to the website and domain.',
		'Namecheap'   => 'Go to <b>Domain List</b> → <b>Manage</b> next to your domain → <b>Sharing &amp; Transfer</b> → <b>Share Access</b>. If it asks for a username, reply and I’ll send mine.',
		'Squarespace' => 'Go to <b>Domains</b>, open your domain → <b>Permissions</b> (or Settings → Permissions) → <b>Invite</b>, and enter my email.',
		'Wix'         => 'In your dashboard go to <b>Settings</b> → <b>Roles &amp; Permissions</b> → <b>Invite People</b>, enter my email and pick <b>Admin (Co-Owner)</b>.',
		'Other'       => 'Look for <b>Users</b>, <b>Team</b>, <b>Delegate</b>, <b>Collaborators</b> or <b>Account access</b> in your account settings, and invite my email with access to the website/hosting and the domain.',
	);
}

function dwdac_email_html( $first, $link ) {
	$me = dwdac_me();
	return dwdp_email_html( array(
		'eyebrow' => 'Website access',
		'title'   => 'Access to your web hosting and domain',
		'intro'   => 'Hi' . ( $first ? ' ' . esc_html( $first ) : ' there' ) . ',<br><br>To work on your website and put it live, I need access to your <strong>web hosting</strong> (where the website lives) and your <strong>domain</strong> (where your web address is registered, e.g. GoDaddy, Namecheap or Squarespace). Often both are with the same company.<br><br>'
			. 'Pick whichever option is easiest for you:<br><br>'
			. '<strong>1. Add me as a user (most secure, recommended)</strong><br>Most hosts let you invite someone with their own login, so you never share your password. Invite <strong>' . esc_html( $me ) . '</strong>. The secure form below has step-by-step instructions for GoDaddy, SiteGround, Bluehost, Hostinger, Namecheap, Squarespace, Wix and others.<br><br>'
			. '<strong>2. Create a separate login for me</strong><br>Make a new user or account just for me and share that login through the secure form.<br><br>'
			. '<strong>3. Share your main login</strong><br>Enter your username and password in the secure form. You can change your password once the work is done.<br><br>'
			. 'Please use the secure form rather than emailing passwords. It is encrypted, and only I can see what you enter.<br><br>'
			. 'Not sure where your website or domain is hosted? Just reply and I’ll look it up and tell you exactly what to do.',
		'buttons' => array( array( 'Share access securely', $link ) ),
		'outro'   => 'Questions? Just reply to this email.<br>Michael Tarr, Dream Web Digital',
		'footer'  => 'Dream Web Digital ·',
	) );
}

function dwdac_who( $id ) {
	if ( function_exists( 'dwdgl_who' ) ) {
		return dwdgl_who( $id );
	}
	$cid = (int) get_post_meta( $id, '_dwdc_client', true );
	$em  = (string) get_post_meta( $id, '_dwdc_email', true ) ?: ( $cid ? (string) get_post_meta( $cid, '_dwdcl_email', true ) : '' );
	$who = (string) get_post_meta( $id, '_dwdc_person', true ) ?: get_post_field( 'post_title', $id );
	return array( $em, trim( (string) strtok( $who, ' ' ) ), get_post_field( 'post_title', $id ), 0 );
}

function dwdac_note( $id, $text ) {
	$notes   = (array) get_post_meta( $id, '_dwdc_notes', true );
	$notes[] = array( 'date' => current_time( 'mysql', true ), 'text' => $text );
	update_post_meta( $id, '_dwdc_notes', array_values( array_filter( $notes ) ) );
	wp_update_post( array( 'ID' => $id ) );
}

add_action( 'rest_api_init', function () {
	$can = function () { return current_user_can( 'manage_options' ); };
	register_rest_route( 'dwd/v1', '/crm/contact/(?P<id>\d+)/access-email', array(
		array( 'methods' => 'GET', 'permission_callback' => $can, 'callback' => function ( $r ) {
			$id = (int) $r['id'];
			if ( DWDC_CONTACT !== get_post_type( $id ) ) {
				return new WP_Error( 'dwdc_nf', 'Project not found.', array( 'status' => 404 ) );
			}
			update_option( 'dwdac_invite_email', wp_get_current_user()->user_email, false );
			list( , $first ) = dwdac_who( $id );
			header( 'Content-Type: text/html; charset=UTF-8' );
			echo dwdac_email_html( $first, dwdac_link( $id ) ); // phpcs:ignore WordPress.Security.EscapeOutput
			exit;
		} ),
		array( 'methods' => 'POST', 'permission_callback' => $can, 'callback' => function ( $r ) {
			$id = (int) $r['id'];
			if ( DWDC_CONTACT !== get_post_type( $id ) ) {
				return new WP_Error( 'dwdc_nf', 'Project not found.', array( 'status' => 404 ) );
			}
			update_option( 'dwdac_invite_email', wp_get_current_user()->user_email, false );
			$typed = sanitize_email( (string) $r->get_param( 'email' ) );
			if ( $typed && ! get_post_meta( $id, '_dwdc_email', true ) ) {
				update_post_meta( $id, '_dwdc_email', strtolower( $typed ) );
			}
			list( $email, $first ) = dwdac_who( $id );
			$email                 = $typed ? $typed : $email;
			if ( ! is_email( $email ) ) {
				return new WP_Error( 'dwdc_email', 'Add the client’s email first.', array( 'status' => 400 ) );
			}
			$sent = wp_mail( $email, 'Access to your web hosting and domain', dwdac_email_html( $first, dwdac_link( $id ) ), array( 'Content-Type: text/html; charset=UTF-8', 'Reply-To: Michael Tarr <' . dwdac_me() . '>', 'X-DWD-Own: 1' ) );
			if ( ! $sent ) {
				return new WP_Error( 'dwdc_mail', 'The email didn’t send. Try again in a minute.', array( 'status' => 500 ) );
			}
			update_post_meta( $id, '_dwdac_sent', current_time( 'Y-m-d' ) );
			dwdac_note( $id, 'Emailed ' . $email . ' a secure form to share hosting and domain access (add you as a user, a separate login, or their main login).' );
			return function_exists( 'dwdc_contact' ) ? dwdc_contact( $id, true ) : array( 'ok' => true );
		} ),
	) );
	register_rest_route( 'dwd/v1', '/crm/contact/(?P<id>\d+)/access', array(
		array( 'methods' => 'GET', 'permission_callback' => $can, 'callback' => function ( $r ) {
			$id  = (int) $r['id'];
			$out = array();
			foreach ( (array) get_post_meta( $id, '_dwdac_entries', true ) as $i => $e ) {
				if ( ! is_array( $e ) ) {
					continue;
				}
				$e['i']    = $i;
				$e['pass'] = dwdac_dec( $e['pass'] ?? '' );
				$e['user'] = dwdac_dec( $e['user'] ?? '' );
				$out[]     = $e;
			}
			return array( 'entries' => $out, 'sent' => (string) get_post_meta( $id, '_dwdac_sent', true ), 'link' => get_post_meta( $id, '_dwdac_token', true ) ? dwdac_link( $id ) : '' );
		} ),
		array( 'methods' => 'POST', 'permission_callback' => $can, 'callback' => function ( $r ) {
			$id = (int) $r['id'];
			$E  = (array) get_post_meta( $id, '_dwdac_entries', true );
			if ( 'del' === $r->get_param( 'act' ) ) {
				unset( $E[ (int) $r->get_param( 'i' ) ] );
				update_post_meta( $id, '_dwdac_entries', array_values( $E ) );
			}
			return array( 'ok' => true );
		} ),
	) );
} );

add_filter( 'dwdc_contact_row', function ( $c, $pid ) {
	$c['access_sent'] = (string) get_post_meta( $pid, '_dwdac_sent', true );
	$c['access_n']    = count( array_filter( (array) get_post_meta( $pid, '_dwdac_entries', true ) ) );
	return $c;
}, 10, 2 );

/* ---------- The client's secure form ---------- */
add_action( 'template_redirect', function () {
	if ( ! isset( $_GET['dwd-access'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
		return;
	}
	$tok = sanitize_key( wp_unslash( $_GET['dwd-access'] ) ); // phpcs:ignore WordPress.Security.NonceVerification
	$id  = dwdac_project_by_token( $tok );
	nocache_headers();
	header( 'X-Robots-Tag: noindex, nofollow' );
	header( 'Referrer-Policy: no-referrer' );
	if ( ! $id ) {
		dwdac_page( '<h1>This link has expired</h1><p>Please reply to Michael’s email and he’ll send you a new one.</p>' );
	}
	$done = false;
	$err  = '';
	if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		$p = wp_unslash( $_POST ); // phpcs:ignore WordPress.Security.NonceVerification
		$E = array_values( array_filter( (array) get_post_meta( $id, '_dwdac_entries', true ) ) );
		if ( ! empty( $p['website'] ) ) { // honeypot
			$done = true;
		} elseif ( count( $E ) >= 30 ) {
			$err = 'Too many submissions on this link. Please reply to Michael’s email instead.';
		} else {
			$how  = in_array( $p['how'] ?? '', array( 'user', 'new', 'main' ), true ) ? $p['how'] : 'user';
			$what = in_array( $p['what'] ?? '', array( 'hosting', 'domain', 'both', 'wordpress' ), true ) ? $p['what'] : 'both';
			$prov = sanitize_text_field( (string) ( $p['provider'] ?? '' ) );
			$user = sanitize_text_field( (string) ( $p['user'] ?? '' ) );
			$pass = (string) ( $p['pass'] ?? '' );
			if ( ! $prov ) {
				$err = 'Please tell me which company it’s with (for example GoDaddy).';
			} elseif ( 'user' !== $how && ( ! $user || '' === $pass ) ) {
				$err = 'Please enter the username and password, or choose “I added you as a user”.';
			} else {
				$E[] = array(
					'date'  => current_time( 'mysql' ),
					'how'   => $how,
					'what'  => $what,
					'prov'  => $prov,
					'url'   => esc_url_raw( (string) ( $p['url'] ?? '' ) ),
					'user'  => dwdac_enc( $user ),
					'pass'  => dwdac_enc( $pass ),
					'notes' => sanitize_textarea_field( (string) ( $p['notes'] ?? '' ) ),
				);
				update_post_meta( $id, '_dwdac_entries', $E );
				$lab = array( 'user' => 'added you as a user', 'new' => 'shared a login made for you', 'main' => 'shared their main login' );
				$wl  = array( 'hosting' => 'web hosting', 'domain' => 'domain', 'both' => 'hosting and domain', 'wordpress' => 'WordPress admin' );
				list( $cem ) = dwdac_who( $id );
				dwdac_note( $id, 'Access received: ' . $prov . ' (' . $wl[ $what ] . ') — ' . $lab[ $how ] . '. See Website access on this project.' );
				$title = html_entity_decode( get_post_field( 'post_title', $id ), ENT_QUOTES, 'UTF-8' );
				wp_mail( dwdac_me(), 'Access received: ' . $prov . ' — ' . $title, dwdp_email_html( array(
					'eyebrow' => 'Website access',
					'title'   => esc_html( $title ) . ' shared access',
					'intro'   => esc_html( $cem ?: 'The client' ) . ' ' . esc_html( $lab[ $how ] ) . ' for <strong>' . esc_html( $prov ) . '</strong> (' . esc_html( $wl[ $what ] ) . ').<br><br>The login is stored encrypted on the project. Open the project in Dream Desk and look under <strong>Website access</strong>.',
					'buttons' => array( array( 'Open the project', admin_url( 'admin.php?page=client-desk#client/' . $id ) ) ),
					'footer'  => 'Dream Desk ·',
				) ), array( 'Content-Type: text/html; charset=UTF-8', 'X-DWD-Own: 1' ) );
				$done = true;
			}
		}
	}
	if ( $done ) {
		dwdac_page( '<h1>Thank you!</h1><p>Michael has been notified and will take it from here.</p><p>Need to share another account (for example your domain is with a different company)? <a href="' . esc_url( dwdac_link( $id ) ) . '">Add another one</a>.</p>' );
	}
	list( , $first, $title ) = dwdac_who( $id );
	$me    = dwdac_me();
	$steps = '';
	foreach ( dwdac_hosts() as $h => $s ) {
		$steps .= '<details><summary>' . esc_html( $h ) . '</summary><p>' . $s . '</p></details>';
	}
	$v  = function ( $k ) { return esc_attr( wp_unslash( (string) ( $_POST[ $k ] ?? '' ) ) ); }; // phpcs:ignore WordPress.Security.NonceVerification
	$ck = function ( $k, $val, $def ) { $cur = wp_unslash( (string) ( $_POST[ $k ] ?? $def ) ); return $cur === $val ? ' checked' : ''; }; // phpcs:ignore WordPress.Security.NonceVerification
	$opts = '';
	foreach ( array( 'GoDaddy', 'SiteGround', 'Bluehost', 'Hostinger', 'Namecheap', 'Squarespace', 'Wix', 'IONOS', 'Network Solutions', 'WP Engine', 'Cloudflare', 'DreamHost', 'HostGator', 'A2 Hosting' ) as $o ) {
		$opts .= '<option value="' . esc_attr( $o ) . '">';
	}
	dwdac_page(
		'<p class="eb">Secure form · ' . esc_html( html_entity_decode( $title, ENT_QUOTES, 'UTF-8' ) ) . '</p><h1>Share access to your website</h1>'
		. '<p>Hi' . ( $first ? ' ' . esc_html( $first ) : '' ) . '! This gives me access to your web hosting and/or domain so I can work on your site and put it live. Everything you enter is sent encrypted and stored encrypted. Only I can see it.</p>'
		. ( $err ? '<p class="err">' . esc_html( $err ) . '</p>' : '' )
		. '<form method="post" autocomplete="off">'
		. '<fieldset><legend>1. How would you like to give me access?</legend>'
		. '<label class="opt"><input type="radio" name="how" value="user"' . $ck( 'how', 'user', 'user' ) . '><span><b>I added you as a user</b> (most secure, recommended)<small>Invite <b>' . esc_html( $me ) . '</b> in your account. Tap your company for the steps:</small></span></label>'
		. '<div class="steps">' . $steps . '</div>'
		. '<label class="opt"><input type="radio" name="how" value="new"' . $ck( 'how', 'new', 'user' ) . '><span><b>I created a separate login for you</b><small>A new user or account just for me.</small></span></label>'
		. '<label class="opt"><input type="radio" name="how" value="main"' . $ck( 'how', 'main', 'user' ) . '><span><b>Here is my main login</b><small>You can change your password once the work is done.</small></span></label></fieldset>'
		. '<fieldset><legend>2. Which account is it?</legend>'
		. '<label>Company<input name="provider" list="dwdac-hosts" required placeholder="e.g. GoDaddy" value="' . $v( 'provider' ) . '"></label><datalist id="dwdac-hosts">' . $opts . '</datalist>'
		. '<div class="row"><label class="opt sm"><input type="radio" name="what" value="both"' . $ck( 'what', 'both', 'both' ) . '><span>Hosting + domain</span></label><label class="opt sm"><input type="radio" name="what" value="hosting"' . $ck( 'what', 'hosting', 'both' ) . '><span>Web hosting</span></label><label class="opt sm"><input type="radio" name="what" value="domain"' . $ck( 'what', 'domain', 'both' ) . '><span>Domain only</span></label><label class="opt sm"><input type="radio" name="what" value="wordpress"' . $ck( 'what', 'wordpress', 'both' ) . '><span>WordPress admin</span></label></div></fieldset>'
		. '<fieldset id="creds"><legend>3. Login details</legend>'
		. '<label>Login page (optional)<input name="url" type="url" inputmode="url" placeholder="https://…" value="' . $v( 'url' ) . '"></label>'
		. '<label>Username or email<input name="user" autocapitalize="off" autocorrect="off" spellcheck="false" value="' . $v( 'user' ) . '"></label>'
		. '<label>Password<input name="pass" type="password" autocomplete="new-password"></label></fieldset>'
		. '<label>Anything else I should know? (optional)<textarea name="notes" rows="3" placeholder="e.g. my account uses 2-step verification, text me for the code">' . esc_textarea( wp_unslash( (string) ( $_POST['notes'] ?? '' ) ) ) . '</textarea></label>' // phpcs:ignore WordPress.Security.NonceVerification
		. '<input name="website" class="hp" tabindex="-1" autocomplete="off">'
		. '<button>Send securely</button><p class="fine">Not sure where your website or domain is? Just reply to Michael’s email and he’ll look it up for you.</p></form>'
		. '<script>(function(){var f=document.querySelector("form"),c=document.getElementById("creds");function s(){var h=(f.querySelector("[name=how]:checked")||{}).value;c.style.display=h==="user"?"none":"";}f.addEventListener("change",s);s();})();</script>'
	);
} );

function dwdac_page( $body ) {
	status_header( 200 );
	header( 'Content-Type: text/html; charset=UTF-8' );
	echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Share website access · Dream Web Digital</title><style>'
		. ':root{--ink:#0f1b3d;--mut:#5b6478;--line:#dfe3ec;--acc:#2f54eb;--bg:#f5f7fb}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}'
		. '.w{max-width:620px;margin:0 auto;padding:28px 16px 60px}.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:24px}.brand{font-weight:800;letter-spacing:.02em;margin:0 0 16px;color:var(--ink)}h1{font-size:26px;line-height:1.2;margin:4px 0 10px}.eb{margin:0;color:var(--acc);font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}'
		. 'fieldset{border:0;padding:0;margin:22px 0 0}legend{font-weight:700;margin-bottom:10px}label{display:block;margin:12px 0 0;font-weight:600;font-size:14px}input:not([type=radio]),textarea{display:block;width:100%;margin-top:6px;padding:12px;border:1px solid var(--line);border-radius:10px;font:inherit;background:#fff}'
		. '.opt{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line);border-radius:12px;padding:12px;font-weight:400;cursor:pointer}.opt input{margin-top:4px}.opt small{display:block;color:var(--mut)}.opt:has(input:checked){border-color:var(--acc);background:#f1f4ff}'
		. '.row{display:flex;flex-wrap:wrap;gap:8px}.opt.sm{padding:8px 12px;margin:8px 0 0}.steps{margin:6px 0 0 6px}details{border-left:3px solid var(--line);padding:4px 0 4px 12px;margin:4px 0}summary{cursor:pointer;font-weight:600;color:var(--acc)}details p{margin:6px 0;font-size:14px}'
		. 'button{margin-top:22px;width:100%;padding:14px;border:0;border-radius:12px;background:var(--acc);color:#fff;font:700 16px/1 inherit;cursor:pointer}.err{background:#fff1f0;border:1px solid #ffccc7;color:#a8071a;padding:10px 12px;border-radius:10px}.fine{color:var(--mut);font-size:13px;text-align:center}.hp{position:absolute;left:-9999px;opacity:0}a{color:var(--acc)}'
		. '</style></head><body><div class="w"><p class="brand">Dream Web Digital</p><div class="card">' . $body . '</div></div></body></html>'; // phpcs:ignore WordPress.Security.EscapeOutput
	exit;
}
