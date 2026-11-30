<?php
/**
 * Plugin Name: TECHNE Connect
 * Description: Feeds the homepage TECHNE Connect section from the podcast's Acast RSS feed. New episodes appear automatically; add a standout guest quote, headshot or edition to any episode from TECHNE Connect in the admin menu.
 * Version:     1.0.0
 * Author:      Dreamweb Digital
 * Requires PHP: 7.4
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Techne_Connect {

	const OPT        = 'techne_connect';          // settings + per-episode overrides
	const CACHE      = 'techne_connect_feed';     // transient: parsed feed
	const LAST_GOOD  = 'techne_connect_lastgood'; // option: last successful parse
	const CACHE_TTL  = 1800;                      // 30 minutes
	const MAX_ITEMS  = 60;
	const DEF_FEED   = 'https://feeds.acast.com/public/shows/68b93be0093397eb056e68da';
	const SPOTIFY    = 'https://open.spotify.com/show/3Cg8sNhqt97vP3lFV6AwKo';

	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_post_techne_connect_save', array( __CLASS__, 'save' ) );
		add_action( 'admin_post_techne_connect_refresh', array( __CLASS__, 'refresh' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'admin_assets' ) );
	}

	/* ------------------------------------------------------------------ settings */

	public static function default_editions() {
		$s = self::SPOTIFY;
		return implode(
			"\n",
			array(
				"Defence | $s | #D98A8A",
				"Space | $s | #A295DD",
				"Robotics | $s | #FF9D6A",
				"Advanced Mobility | $s | #62B86F",
				"Health Tech | $s | #2BB8CA",
				"Critical Materials | $s | #E8C27A",
			)
		);
	}

	public static function opts() {
		$o = get_option( self::OPT, array() );
		return wp_parse_args(
			is_array( $o ) ? $o : array(),
			array(
				'feed'     => self::DEF_FEED,
				'spotify'  => self::SPOTIFY,
				'editions' => self::default_editions(),
				'eps'      => array(), // guid => array(guest, role, edition, headshot, quote, quote_on, hide)
			)
		);
	}

	public static function editions() {
		$out = array();
		foreach ( preg_split( '/\r\n|\r|\n/', (string) self::opts()['editions'] ) as $line ) {
			$p = array_map( 'trim', explode( '|', $line ) );
			if ( '' === $p[0] ) {
				continue;
			}
			$color = isset( $p[2] ) ? sanitize_hex_color( $p[2] ) : '';
			$out[] = array(
				'name'  => $p[0],
				'url'   => isset( $p[1] ) && $p[1] ? esc_url_raw( $p[1] ) : self::opts()['spotify'],
				'color' => $color ? $color : '#94D6D8',
			);
		}
		return $out;
	}

	/* ------------------------------------------------------------------ feed */

	private static function clean( $html ) {
		$t = wp_strip_all_tags( html_entity_decode( (string) $html, ENT_QUOTES | ENT_HTML5, 'UTF-8' ) );
		$t = preg_replace( '/\s+/u', ' ', $t );
		$t = preg_replace( '/\s*Hosted on Acast\.? See acast\.com\/privacy.*$/iu', '', $t );
		return trim( $t );
	}

	private static function summary( $text, $max = 240 ) {
		if ( mb_strlen( $text ) <= $max ) {
			return $text;
		}
		$cut = mb_substr( $text, 0, $max );
		$dot = mb_strrpos( $cut, '. ' );
		if ( $dot && $dot > 80 ) {
			return mb_substr( $cut, 0, $dot + 1 );
		}
		return rtrim( mb_substr( $cut, 0, mb_strrpos( $cut, ' ' ) ), ' ,;:' ) . '…';
	}

	/** Pull "Connect to X" / "Behind the X" edition from title or description. */
	private static function edition( $title, $desc ) {
		foreach ( array( $title, $desc ) as $s ) {
			if ( preg_match( '/\b(Connect to (?:the )?[A-Z][\w\-]*(?: [A-Z][\w\-]*){0,3})/u', $s, $m ) ) {
				return str_replace( 'HealthTech', 'Health Tech', $m[1] );
			}
		}
		if ( preg_match( '/^(Behind the [A-Za-z]+)/u', $title, $m ) ) {
			return ucwords( strtolower( $m[1] ) );
		}
		return '';
	}

	/** Best-effort guest name and role from the episode title. Editors can override both. */
	private static function guest( $title ) {
		$r = preg_replace( '/^(Connect to [^:|]+|Behind the [^:|]+|The Techne Connect Special[^:|]*)\s*[:|\-–]\s*/iu', '', trim( $title ) );
		$guest = $r;
		$role  = '';
		if ( false !== strpos( $r, ':' ) ) {
			list( $guest, $role ) = array_map( 'trim', explode( ':', $r, 2 ) );
		} elseif ( false !== strpos( $r, ',' ) ) {
			list( $guest, $role ) = array_map( 'trim', explode( ',', $r, 2 ) );
		}
		$words = preg_split( '/\s+/', trim( $guest ) );
		if ( count( $words ) > 4 && ! preg_match( '/^\S+ \S+ & \S+ \S+$/u', trim( $guest ) ) ) {
			$role  = trim( implode( ' ', array_slice( $words, 2 ) ) . ( $role ? ', ' . $role : '' ) );
			$guest = implode( ' ', array_slice( $words, 0, 2 ) );
		}
		$role = preg_replace( '/\s+(for|at)\s+/u', ', ', $role );
		return array( trim( $guest ), trim( $role ) );
	}

	/** Richer "Role, Company" from show notes, e.g. "joined by Jane Doe, CEO of Acme, the ...". */
	private static function role_from_notes( $guest, $desc ) {
		if ( ! $guest || mb_strlen( $guest ) < 4 ) {
			return '';
		}
		$q = preg_quote( $guest, '/' );
		if ( ! preg_match( '/' . $q . ',\s+([^,;]{4,100}?)(?=,|;|\.\s|\.$| who | which | where )/u', $desc, $m ) ) {
			return '';
		}
		$chunk = trim( $m[1] );
		foreach ( array( ' at ', ' of ' ) as $sep ) {
			$pos = mb_strrpos( $chunk, $sep );
			if ( false !== $pos && $pos > 1 ) {
				return trim( mb_substr( $chunk, 0, $pos ) ) . ', ' . trim( mb_substr( $chunk, $pos + mb_strlen( $sep ) ) );
			}
		}
		return '';
	}

	/** Drop the "In this episode of ..." opener so the summary starts with the guest's story. */
	private static function story( $desc ) {
		$parts = preg_split( '/(?<=[.!?])\s+(?=[A-Z])/u', $desc );
		$parts = array_values( array_filter( $parts, function ( $p ) {
			return ! preg_match( '/^(This podcast|Whether you|Techne Connect offers|TECHNE Connect offers|Listen to|Subscribe|Follow us)/iu', $p );
		} ) );
		if ( count( $parts ) > 1 && preg_match( '/^(In (this|the latest) episode|This week)/iu', $parts[0] ) ) {
			array_shift( $parts );
		}
		return implode( ' ', $parts );
	}

	public static function fetch( $force = false ) {
		if ( ! $force ) {
			$c = get_transient( self::CACHE );
			if ( is_array( $c ) ) {
				return $c;
			}
		}
		$items = array();
		$res   = wp_remote_get( self::opts()['feed'], array( 'timeout' => 20 ) );
		if ( ! is_wp_error( $res ) && 200 === wp_remote_retrieve_response_code( $res ) ) {
			$prev = libxml_use_internal_errors( true );
			$xml  = simplexml_load_string( wp_remote_retrieve_body( $res ) );
			libxml_use_internal_errors( $prev );
			if ( $xml && isset( $xml->channel ) ) {
				$ns      = 'http://www.itunes.com/dtds/podcast-1.0.dtd';
				$ch_img  = '';
				$ch_it   = $xml->channel->children( $ns );
				if ( isset( $ch_it->image ) ) {
					$ch_img = (string) $ch_it->image->attributes()->href;
				}
				foreach ( $xml->channel->item as $it ) {
					if ( count( $items ) >= self::MAX_ITEMS ) {
						break;
					}
					$itn   = $it->children( $ns );
					$title = trim( (string) $it->title );
					$desc  = self::clean( (string) $it->description );
					$img   = isset( $itn->image ) ? (string) $itn->image->attributes()->href : $ch_img;
					$audio = isset( $it->enclosure ) ? (string) $it->enclosure->attributes()->url : '';
					list( $g, $r ) = self::guest( $title );
					$rn            = self::role_from_notes( $g, $desc );
					if ( $rn ) {
						$r = $rn;
					}
					$r = $r ? ucfirst( $r ) : $r;
					$guid  = trim( (string) $it->guid );
					$items[] = array(
						'id'       => md5( $guid ? $guid : $title ),
						'title'    => $title,
						'date'     => gmdate( 'c', strtotime( (string) $it->pubDate ) ),
						'link'     => esc_url_raw( (string) $it->link ),
						'audio'    => esc_url_raw( $audio ),
						'image'    => esc_url_raw( $img ),
						'duration' => (string) $itn->duration,
						'summary'  => self::summary( self::story( $desc ) ),
						'guest'    => $g,
						'role'     => $r,
						'edition'  => self::edition( $title, $desc ),
					);
				}
			}
		}
		if ( $items ) {
			set_transient( self::CACHE, $items, self::CACHE_TTL );
			update_option( self::LAST_GOOD, $items, false );
			return $items;
		}
		$last = get_option( self::LAST_GOOD, array() );
		set_transient( self::CACHE, $last, 300 ); // retry in 5 min
		return is_array( $last ) ? $last : array();
	}

	/** Feed items merged with editor overrides. */
	public static function episodes( $include_hidden = false ) {
		$o   = self::opts();
		$out = array();
		foreach ( self::fetch() as $e ) {
			$x = isset( $o['eps'][ $e['id'] ] ) ? $o['eps'][ $e['id'] ] : array();
			if ( ! empty( $x['hide'] ) && ! $include_hidden ) {
				continue;
			}
			foreach ( array( 'guest', 'role', 'edition' ) as $k ) {
				if ( ! empty( $x[ $k ] ) ) {
					$e[ $k ] = $x[ $k ];
				}
			}
			$e['headshot'] = ! empty( $x['headshot'] ) ? $x['headshot'] : '';
			$e['quote']    = ( ! empty( $x['quote'] ) && ! empty( $x['quote_on'] ) ) ? $x['quote'] : '';
			$e['hidden']   = ! empty( $x['hide'] );
			$out[]         = $e;
		}
		return $out;
	}

	/* ------------------------------------------------------------------ REST */

	public static function routes() {
		register_rest_route(
			'techne/v1',
			'/connect',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true',
				'callback'            => function () {
					$eps = array_slice( self::episodes(), 0, 24 );
					$res = new WP_REST_Response(
						array(
							'spotify'  => self::opts()['spotify'],
							'editions' => self::editions(),
							'episodes' => array_map(
								function ( $e ) {
									unset( $e['hidden'] );
									return $e;
								},
								$eps
							),
						)
					);
					$res->header( 'Cache-Control', 'public, max-age=300' );
					return $res;
				},
			)
		);
	}

	/* ------------------------------------------------------------------ admin */

	public static function menu() {
		add_menu_page( 'TECHNE Connect', 'TECHNE Connect', 'edit_pages', 'techne-connect', array( __CLASS__, 'page' ), 'dashicons-microphone', 21 );
	}

	public static function admin_assets( $hook ) {
		if ( 'toplevel_page_techne-connect' !== $hook ) {
			return;
		}
		wp_enqueue_media();
		$css = '.tc-wrap .tc-ep{display:grid;grid-template-columns:96px 1fr;gap:18px;padding:18px;margin:0 0 12px;background:#fff;border:1px solid #dcdcde;border-radius:4px}'
			. '.tc-wrap .tc-ep.is-hidden{opacity:.55}.tc-wrap .tc-ep img{width:96px;height:96px;object-fit:cover;border-radius:4px;background:#eee}'
			. '.tc-wrap .tc-ep h3{margin:0 0 4px;font-size:14px}.tc-wrap .tc-meta{color:#646970;font-size:12px;margin-bottom:12px}'
			. '.tc-wrap .tc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 14px}.tc-wrap label{display:block;font-weight:600;font-size:12px;margin-bottom:3px}'
			. '.tc-wrap input[type=text],.tc-wrap input[type=url],.tc-wrap textarea{width:100%}.tc-wrap .tc-q{grid-column:1/-1}'
			. '.tc-wrap .tc-row{display:flex;gap:16px;align-items:center;margin-top:8px}.tc-wrap .tc-hs{display:flex;gap:6px}'
			. '.tc-wrap .tc-badge{display:inline-block;padding:1px 7px;border-radius:9px;background:#e6f6f6;color:#0b5d5f;font-size:11px;margin-left:6px}'
			. '@media(max-width:1100px){.tc-wrap .tc-grid{grid-template-columns:1fr}}';
		wp_register_style( 'techne-connect-admin', false, array(), '1.0.0' );
		wp_enqueue_style( 'techne-connect-admin' );
		wp_add_inline_style( 'techne-connect-admin', $css );
		$js = "jQuery(function($){\$(document).on('click','.tc-pick',function(e){e.preventDefault();var inp=\$(this).prev('input');var f=wp.media({title:'Choose headshot',library:{type:'image'},multiple:false});f.on('select',function(){var a=f.state().get('selection').first().toJSON();inp.val((a.sizes&&a.sizes.medium?a.sizes.medium.url:a.url));});f.open();});});";
		wp_add_inline_script( 'jquery-core', $js );
	}

	public static function page() {
		if ( ! current_user_can( 'edit_pages' ) ) {
			return;
		}
		$o    = self::opts();
		$eps  = array_slice( self::episodes( true ), 0, 40 );
		$post = esc_url( admin_url( 'admin-post.php' ) );
		echo '<div class="wrap tc-wrap"><h1>TECHNE Connect</h1>';
		if ( isset( $_GET['saved'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			echo '<div class="notice notice-success is-dismissible"><p>Saved. The homepage updates straight away.</p></div>';
		}
		if ( isset( $_GET['refreshed'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			echo '<div class="notice notice-success is-dismissible"><p>Feed refreshed.</p></div>';
		}
		echo '<p style="max-width:780px">Episodes come straight from the podcast feed, so a new episode appears on the homepage automatically (within 30 minutes of going live on Acast). Use this page to add a <strong>standout quote</strong>, a cleaner <strong>headshot</strong>, or to correct the guest name, role or edition. Quotes that are switched on rotate through the homepage.</p>';

		echo '<form method="post" action="' . $post . '" style="margin:14px 0 22px">';
		wp_nonce_field( 'techne_connect_refresh' );
		echo '<input type="hidden" name="action" value="techne_connect_refresh"><button class="button">Refresh feed now</button></form>';

		echo '<form method="post" action="' . $post . '">';
		wp_nonce_field( 'techne_connect_save' );
		echo '<input type="hidden" name="action" value="techne_connect_save">';
		echo '<h2>Latest episodes</h2>';
		if ( ! $eps ) {
			echo '<p><em>The feed could not be loaded. Check the feed URL below.</em></p>';
		}
		foreach ( $eps as $e ) {
			$x   = isset( $o['eps'][ $e['id'] ] ) ? $o['eps'][ $e['id'] ] : array();
			$n   = 'eps[' . esc_attr( $e['id'] ) . ']';
			$val = function ( $k ) use ( $x ) {
				return isset( $x[ $k ] ) ? $x[ $k ] : '';
			};
			echo '<div class="tc-ep' . ( $e['hidden'] ? ' is-hidden' : '' ) . '">';
			echo '<img src="' . esc_url( $e['headshot'] ? $e['headshot'] : $e['image'] ) . '" alt="">';
			echo '<div><h3>' . esc_html( $e['title'] ) . ( $e['quote'] ? '<span class="tc-badge">Quote live</span>' : '' ) . '</h3>';
			echo '<div class="tc-meta">' . esc_html( mysql2date( 'j M Y', $e['date'] ) ) . ' &middot; <a href="' . esc_url( $e['link'] ) . '" target="_blank" rel="noopener">Episode page</a></div>';
			echo '<div class="tc-grid">';
			echo '<div><label>Guest name</label><input type="text" name="' . $n . '[guest]" value="' . esc_attr( $val( 'guest' ) ) . '" placeholder="' . esc_attr( $e['guest'] ) . '"></div>';
			echo '<div><label>Role &amp; company</label><input type="text" name="' . $n . '[role]" value="' . esc_attr( $val( 'role' ) ) . '" placeholder="' . esc_attr( $e['role'] ) . '"></div>';
			echo '<div><label>Edition</label><input type="text" name="' . $n . '[edition]" value="' . esc_attr( $val( 'edition' ) ) . '" placeholder="' . esc_attr( $e['edition'] ? $e['edition'] : 'e.g. Connect to the Shapers of Defence' ) . '"></div>';
			echo '<div class="tc-q"><label>Standout quote</label><textarea rows="2" name="' . $n . '[quote]" placeholder="A line from the guest that sums up the episode">' . esc_textarea( $val( 'quote' ) ) . '</textarea></div>';
			echo '<div class="tc-q"><label>Headshot (optional)</label><div class="tc-hs"><input type="url" name="' . $n . '[headshot]" value="' . esc_attr( $val( 'headshot' ) ) . '" placeholder="Uses the episode artwork if empty"><button class="button tc-pick">Choose image</button></div></div>';
			echo '</div><div class="tc-row">';
			echo '<label style="font-weight:400"><input type="checkbox" name="' . $n . '[quote_on]" value="1"' . checked( $val( 'quote_on' ), 1, false ) . '> Show quote on homepage</label>';
			echo '<label style="font-weight:400"><input type="checkbox" name="' . $n . '[hide]" value="1"' . checked( $val( 'hide' ), 1, false ) . '> Hide this episode from the homepage</label>';
			echo '</div></div></div>';
		}

		echo '<h2 style="margin-top:28px">Industry editions (navigation dropdown)</h2>';
		echo '<p>One per line: <code>Name | link | #colour</code>. Shown as “Connect to the Shapers of …” in the menu.</p>';
		echo '<textarea name="editions" rows="8" style="width:100%;max-width:780px;font-family:monospace">' . esc_textarea( $o['editions'] ) . '</textarea>';
		echo '<h2 style="margin-top:28px">Feed</h2><table class="form-table"><tr><th>Podcast RSS feed</th><td><input type="url" name="feed" value="' . esc_attr( $o['feed'] ) . '" class="regular-text" style="width:100%;max-width:560px"></td></tr>';
		echo '<tr><th>Spotify show link</th><td><input type="url" name="spotify" value="' . esc_attr( $o['spotify'] ) . '" class="regular-text" style="width:100%;max-width:560px"></td></tr></table>';
		submit_button( 'Save changes' );
		echo '</form></div>';
	}

	public static function save() {
		if ( ! current_user_can( 'edit_pages' ) ) {
			wp_die( 'Not allowed' );
		}
		check_admin_referer( 'techne_connect_save' );
		$o       = self::opts();
		$old_eps = $o['eps'];
		$in      = isset( $_POST['eps'] ) && is_array( $_POST['eps'] ) ? wp_unslash( $_POST['eps'] ) : array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		foreach ( $in as $id => $x ) {
			$id = preg_replace( '/[^a-f0-9]/', '', (string) $id );
			if ( ! $id || ! is_array( $x ) ) {
				continue;
			}
			$row = array(
				'guest'    => sanitize_text_field( isset( $x['guest'] ) ? $x['guest'] : '' ),
				'role'     => sanitize_text_field( isset( $x['role'] ) ? $x['role'] : '' ),
				'edition'  => sanitize_text_field( isset( $x['edition'] ) ? $x['edition'] : '' ),
				'headshot' => esc_url_raw( isset( $x['headshot'] ) ? $x['headshot'] : '' ),
				'quote'    => sanitize_textarea_field( isset( $x['quote'] ) ? $x['quote'] : '' ),
				'quote_on' => empty( $x['quote_on'] ) ? 0 : 1,
				'hide'     => empty( $x['hide'] ) ? 0 : 1,
			);
			if ( array_filter( $row ) ) {
				$old_eps[ $id ] = $row;
			} else {
				unset( $old_eps[ $id ] );
			}
		}
		$o['eps']      = $old_eps;
		$o['editions'] = sanitize_textarea_field( isset( $_POST['editions'] ) ? wp_unslash( $_POST['editions'] ) : '' );
		$feed          = esc_url_raw( isset( $_POST['feed'] ) ? wp_unslash( $_POST['feed'] ) : '' );
		$feed_changed  = $feed && $feed !== $o['feed'];
		$o['feed']     = $feed ? $feed : self::DEF_FEED;
		$sp            = esc_url_raw( isset( $_POST['spotify'] ) ? wp_unslash( $_POST['spotify'] ) : '' );
		$o['spotify']  = $sp ? $sp : self::SPOTIFY;
		update_option( self::OPT, $o, false );
		if ( $feed_changed ) {
			delete_transient( self::CACHE );
		}
		wp_safe_redirect( admin_url( 'admin.php?page=techne-connect&saved=1' ) );
		exit;
	}

	public static function refresh() {
		if ( ! current_user_can( 'edit_pages' ) ) {
			wp_die( 'Not allowed' );
		}
		check_admin_referer( 'techne_connect_refresh' );
		self::fetch( true );
		wp_safe_redirect( admin_url( 'admin.php?page=techne-connect&refreshed=1' ) );
		exit;
	}
}

Techne_Connect::init();
