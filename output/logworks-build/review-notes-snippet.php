// Review notes: lets the client pin edit notes on the new-design preview pages. Remove at launch.
add_action( 'init', function () {
	register_post_type( 'tn_review_note', array(
		'labels' => array( 'name' => 'Review notes', 'singular_name' => 'Review note', 'menu_name' => 'Review notes' ),
		'public' => false, 'show_ui' => true, 'show_in_menu' => true, 'menu_icon' => 'dashicons-format-chat', 'menu_position' => 3,
		'supports' => array( 'title', 'editor' ), 'capability_type' => 'post', 'map_meta_cap' => true,
	) );
} );
add_action( 'init', function () {
	if ( get_option( 'tn_notes_reset_2' ) === '1' ) { return; }
	foreach ( get_posts( array( 'post_type' => 'tn_review_note', 'post_status' => 'any', 'numberposts' => 50 ) ) as $p ) { wp_delete_post( $p->ID, true ); }
	foreach ( get_posts( array( 'post_type' => 'tn_review_note', 'post_status' => 'trash', 'numberposts' => 50 ) ) as $p ) { wp_delete_post( $p->ID, true ); }
	update_option( 'tn_notes_counter', 0, false ); update_option( 'tn_notes_reset_2', '1', false );
}, 20 );
add_action( 'init', function () {
	if ( get_option( 'tn_notes_done_batch1' ) === '1' ) { return; }
	foreach ( get_posts( array( 'post_type' => 'tn_review_note', 'post_status' => 'private', 'numberposts' => 200, 'date_query' => array( array( 'before' => '2027-01-01 00:00:00' ) ) ) ) as $p ) { update_post_meta( $p->ID, 'tn_done', '1' ); }
	update_option( 'tn_notes_done_batch1', '1', false );
}, 21 );
function tn_notes_token( $page_id ) { return substr( wp_hash( 'tn-review-notes|' . (int) $page_id ), 0, 20 ); }
function tn_notes_pages() { return function_exists( 'tn_new_design_map' ) ? array_values( tn_new_design_map() ) : array(); }
function tn_notes_check( $req ) {
	$pid = (int) $req->get_param( 'page' );
	if ( ! in_array( $pid, tn_notes_pages(), true ) ) { return new WP_Error( 'tn_bad_page', 'Unknown page', array( 'status' => 400 ) ); }
	if ( ! hash_equals( tn_notes_token( $pid ), (string) $req->get_param( 'token' ) ) ) { return new WP_Error( 'tn_bad_token', 'Not allowed', array( 'status' => 403 ) ); }
	return true;
}
function tn_notes_out( $p ) {
	$m = function ( $k ) use ( $p ) { return get_post_meta( $p->ID, $k, true ); };
	return array( 'id' => $p->ID, 'n' => (int) $m( 'tn_num' ), 'text' => $p->post_content, 'name' => $m( 'tn_name' ), 'anchor' => $m( 'tn_anchor' ),
		'fx' => (float) $m( 'tn_fx' ), 'fy' => (float) $m( 'tn_fy' ), 'px' => (float) $m( 'tn_px' ), 'py' => (float) $m( 'tn_py' ),
		'done' => $m( 'tn_done' ) === '1', 'date' => get_the_date( 'M j, g:ia', $p ) );
}
add_action( 'rest_api_init', function () {
	register_rest_route( 'tn-review/v1', '/notes', array(
		array( 'methods' => 'GET', 'permission_callback' => 'tn_notes_check', 'callback' => function ( $req ) {
			$q = get_posts( array( 'post_type' => 'tn_review_note', 'post_status' => 'private', 'numberposts' => 300, 'orderby' => 'date', 'order' => 'ASC',
				'meta_key' => 'tn_page', 'meta_value' => (int) $req->get_param( 'page' ) ) );
			return array_map( 'tn_notes_out', $q );
		} ),
		array( 'methods' => 'POST', 'permission_callback' => 'tn_notes_check', 'callback' => function ( $req ) {
			if ( (string) $req->get_param( 'website' ) !== '' ) { return new WP_Error( 'tn_spam', 'Not saved', array( 'status' => 400 ) ); }
			$text = trim( sanitize_textarea_field( (string) $req->get_param( 'text' ) ) );
			if ( $text === '' || strlen( $text ) > 4000 ) { return new WP_Error( 'tn_text', 'Please type a note (up to 4,000 characters).', array( 'status' => 400 ) ); }
			$ipk = 'tn_notes_rate_' . md5( $_SERVER['REMOTE_ADDR'] ?? '' );
			$c = (int) get_transient( $ipk );
			if ( $c >= 80 ) { return new WP_Error( 'tn_rate', 'Too many notes in a short time. Please try again in an hour.', array( 'status' => 429 ) ); }
			set_transient( $ipk, $c + 1, HOUR_IN_SECONDS );
			$pid = (int) $req->get_param( 'page' );
			$name = sanitize_text_field( mb_substr( (string) $req->get_param( 'name' ), 0, 80 ) );
			$num = (int) get_option( 'tn_notes_counter', 0 ) + 1; update_option( 'tn_notes_counter', $num, false );
			$title = get_the_title( $pid );
			$title = trim( str_replace( '(new design draft)', '', $title ) );
			$id = wp_insert_post( array( 'post_type' => 'tn_review_note', 'post_status' => 'private',
				'post_title' => 'Note ' . $num . ' · ' . $title . ( $name ? ' · ' . $name : '' ), 'post_content' => $text ), true );
			if ( is_wp_error( $id ) ) { return $id; }
			$meta = array( 'tn_page' => $pid, 'tn_num' => $num, 'tn_name' => $name,
				'tn_anchor' => preg_replace( '/[^a-z0-9]/', '', (string) $req->get_param( 'anchor' ) ),
				'tn_fx' => (float) $req->get_param( 'fx' ), 'tn_fy' => (float) $req->get_param( 'fy' ),
				'tn_px' => (float) $req->get_param( 'px' ), 'tn_py' => (float) $req->get_param( 'py' ),
				'tn_where' => sanitize_text_field( mb_substr( (string) $req->get_param( 'where' ), 0, 300 ) ),
				'tn_device' => sanitize_text_field( mb_substr( (string) $req->get_param( 'device' ), 0, 40 ) ),
				'tn_key' => wp_generate_password( 16, false ), 'tn_done' => '0' );
			foreach ( $meta as $k => $v ) { update_post_meta( $id, $k, $v ); }
			$out = tn_notes_out( get_post( $id ) ); $out['key'] = $meta['tn_key'];
			return $out;
		} ),
	) );
	register_rest_route( 'tn-review/v1', '/notes/(?P<id>\d+)', array(
		'methods' => 'DELETE', 'permission_callback' => 'tn_notes_check', 'callback' => function ( $req ) {
			$p = get_post( (int) $req['id'] );
			if ( ! $p || $p->post_type !== 'tn_review_note' || (int) get_post_meta( $p->ID, 'tn_page', true ) !== (int) $req->get_param( 'page' )
				|| ! hash_equals( (string) get_post_meta( $p->ID, 'tn_key', true ), (string) $req->get_param( 'key' ) ) ) {
				return new WP_Error( 'tn_nope', 'Not allowed', array( 'status' => 403 ) );
			}
			wp_trash_post( $p->ID ); return array( 'deleted' => true );
		} ) );
} );
// Admin list: page, note, who, where, link back to the spot.
add_filter( 'manage_tn_review_note_posts_columns', function ( $c ) {
	return array( 'cb' => $c['cb'], 'title' => 'Note', 'tn_text' => 'What to change', 'tn_where' => 'Clicked on', 'tn_view' => 'View', 'date' => 'Date' );
} );
add_action( 'manage_tn_review_note_posts_custom_column', function ( $col, $id ) {
	if ( $col === 'tn_text' ) { echo nl2br( esc_html( get_post_field( 'post_content', $id ) ) ); }
	if ( $col === 'tn_where' ) { echo esc_html( get_post_meta( $id, 'tn_where', true ) ); $d = get_post_meta( $id, 'tn_device', true ); if ( $d ) { echo '<br><small>' . esc_html( $d ) . '</small>'; } }
	if ( $col === 'tn_view' ) {
		$pid = (int) get_post_meta( $id, 'tn_page', true );
		$url = function_exists( 'tn_new_design_preview_url' ) ? tn_new_design_preview_url( $pid ) : get_permalink( $pid );
		echo '<a href="' . esc_url( add_query_arg( 'tn_note', $id, $url ) . '#tn-note-' . $id ) . '" target="_blank">Open on page</a>';
	}
}, 10, 2 );
add_action( 'pre_get_posts', function ( $q ) {
	if ( is_admin() && $q->is_main_query() && $q->get( 'post_type' ) === 'tn_review_note' && ! $q->get( 'post_status' ) ) { $q->set( 'post_status', array( 'private', 'publish', 'draft' ) ); }
} );
// Front end: the "Leave a note" tool, on preview pages only.
add_action( 'wp_footer', function () {
	if ( ! function_exists( 'tn_new_design_request_id' ) || isset( $_GET['elementor-preview'] ) ) { return; }
	$pid = tn_new_design_request_id();
	if ( ! in_array( $pid, tn_notes_pages(), true ) ) { return; }
	$cfg = array( 'page' => $pid, 'token' => tn_notes_token( $pid ), 'api' => esc_url_raw( rest_url( 'tn-review/v1/notes' ) ) );
	?>
<style>
.tn-nb{all:unset;cursor:pointer;background:#14110E;color:#F2ECE3;font:700 13px/1 Manrope,sans-serif;padding:9px 14px;border-radius:999px;display:inline-flex;gap:8px;align-items:center}
.tn-nb:hover{background:#2A1F17}.tn-nb .c{background:#C68B4E;color:#14110E;border-radius:999px;padding:2px 7px;font-size:12px}
body.tn-noting,body.tn-noting *{cursor:crosshair!important}
.tn-nhint{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:100001;background:#14110E;color:#F2ECE3;font:600 14px/1.4 Manrope,sans-serif;padding:12px 18px;border-radius:8px;box-shadow:0 8px 30px rgba(0,0,0,.35);display:flex;gap:14px;align-items:center;max-width:92vw}
.tn-nhint button{all:unset;cursor:pointer!important;color:#D9A66B;font-weight:700;text-decoration:underline}
.tn-pin{position:absolute;z-index:100000;width:30px;height:30px;margin:-34px 0 0 -2px;border-radius:50% 50% 50% 0;background:#C68B4E;color:#14110E;border:2px solid #14110E;font:800 13px/26px Manrope,sans-serif;text-align:center;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.35);transform:rotate(-45deg)}
.tn-pin span{display:inline-block;transform:rotate(45deg)}.tn-pin.done{background:#7d9c7f}.tn-pin.hl{outline:4px solid #F2ECE3}
.tn-pop{position:absolute;z-index:100002;width:300px;max-width:calc(100vw - 24px);background:#F2ECE3;color:#14110E;border-radius:8px;box-shadow:0 14px 40px rgba(0,0,0,.4);padding:16px;font:400 15px/1.5 Manrope,sans-serif;cursor:auto}
.tn-pop *{cursor:auto}.tn-pop b{font-weight:700}.tn-pop small{color:#5B5046;font-size:12px}
.tn-pop textarea,.tn-pop input{box-sizing:border-box;width:100%;border:1px solid #B9AD9E;border-radius:4px;background:#fff;color:#14110E;font:400 15px/1.45 Manrope,sans-serif;padding:9px 10px;margin:8px 0 0}
.tn-pop textarea{min-height:110px;resize:vertical}.tn-pop .row{display:flex;gap:10px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap}
.tn-pop button{cursor:pointer!important;border:0;border-radius:999px;padding:9px 16px;font:700 13px/1 Manrope,sans-serif}
.tn-pop .ok{background:#C68B4E;color:#14110E}.tn-pop .no{background:transparent;color:#14110E;text-decoration:underline}.tn-pop .err{color:#9b2c1f;font-size:13px;margin-top:8px}
.tn-pop .hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
</style>
<script>
(function(){var C=<?php echo wp_json_encode( $cfg ); ?>;var notes=[],noting=false,pop=null,hint=null;
var LS='tn-note-keys',keys={};try{keys=JSON.parse(localStorage.getItem(LS)||'{}')}catch(e){}
function q(u){return C.api+u+(u.indexOf('?')<0?'?':'&')+'page='+C.page+'&token='+encodeURIComponent(C.token)}
function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML}
var bar=document.querySelector('.tn-pv');if(!bar)return;
var btn=document.createElement('button');btn.type='button';btn.className='tn-nb';btn.innerHTML='Leave a note <span class="c" hidden>0</span>';bar.appendChild(btn);
function count(){var c=btn.querySelector('.c');c.textContent=notes.length+(notes.length===1?' note':' notes')+' here';c.hidden=!notes.length}
function anchorOf(el){while(el&&el!==document.body){if(el.dataset&&el.dataset.id&&el.classList.contains('elementor-element'))return el;el=el.parentElement}return null}
function pos(n){var a=n.anchor&&document.querySelector('.elementor-element[data-id="'+n.anchor+'"]');if(a){var r=a.getBoundingClientRect();if(r.width>0&&r.height>0)return[r.left+scrollX+n.fx*r.width,r.top+scrollY+n.fy*r.height]}return[n.px*document.documentElement.scrollWidth,n.py]}
function render(){document.querySelectorAll('.tn-pin').forEach(function(p){p.remove()});notes.forEach(function(n){var p=document.createElement('div');p.className='tn-pin'+(n.done?' done':'');p.id='tn-note-'+n.id;p.title='Note '+n.n;p.innerHTML='<span>'+n.n+'</span>';var xy=pos(n);p.style.left=xy[0]+'px';p.style.top=xy[1]+'px';p.addEventListener('click',function(e){e.stopPropagation();show(n,p)});document.body.appendChild(p)});count()}
function closePop(){if(pop){pop.remove();pop=null}}
function place(el,x,y){document.body.appendChild(el);var w=el.offsetWidth,vw=document.documentElement.clientWidth;el.style.left=Math.max(12+scrollX,Math.min(x+18,scrollX+vw-w-12))+'px';el.style.top=(y+18)+'px'}
function show(n,p){closePop();pop=document.createElement('div');pop.className='tn-pop';pop.addEventListener('click',function(e){e.stopPropagation()});
 pop.innerHTML='<b>Note '+n.n+'</b>'+(n.name?' <small>from '+esc(n.name)+'</small>':'')+' <small>· '+esc(n.date)+'</small>'+(n.done?' <small>· done ✓</small>':'')+'<div style="margin-top:8px;white-space:pre-wrap">'+esc(n.text)+'</div><div class="row">'+(keys[n.id]?'<button class="no del" type="button">Delete note</button>':'')+'<button class="ok" type="button">Close</button></div>';
 pop.querySelector('.ok').onclick=closePop;var d=pop.querySelector('.del');if(d)d.onclick=function(){if(!confirm('Delete note '+n.n+'?'))return;fetch(q('/'+n.id+'?key='+encodeURIComponent(keys[n.id])),{method:'DELETE'}).then(function(r){if(r.ok){notes=notes.filter(function(x){return x.id!==n.id});delete keys[n.id];localStorage.setItem(LS,JSON.stringify(keys));closePop();render()}})};
 var r=p.getBoundingClientRect();place(pop,r.left+scrollX,r.top+scrollY)}
function start(){noting=true;document.body.classList.add('tn-noting');closePop();hint=document.createElement('div');hint.className='tn-nhint';hint.innerHTML='<span>Click the spot you want changed.</span><button type="button">Cancel</button>';hint.querySelector('button').onclick=function(e){e.stopPropagation();stop()};document.body.appendChild(hint)}
function stop(){noting=false;document.body.classList.remove('tn-noting');if(hint){hint.remove();hint=null}}
btn.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();noting?stop():start()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){stop();closePop()}});
document.addEventListener('click',function(e){if(pop&&!pop.contains(e.target)&&!noting){closePop();return}if(!noting||e.target.closest('.tn-nhint,.tn-pop,.tn-pv'))return;e.preventDefault();e.stopPropagation();stop();
 var x=e.pageX,y=e.pageY,a=anchorOf(e.target),fx=0,fy=0,where='';if(a){var r=a.getBoundingClientRect();fx=(e.clientX-r.left)/r.width;fy=(e.clientY-r.top)/r.height}
 var t=(e.target.innerText||e.target.alt||'').trim().replace(/\s+/g,' ');var img=e.target.closest('img')||e.target;var bg=getComputedStyle(img).backgroundImage.match(/([^\/]+\.(jpe?g|png|webp))/i);
 where=(t?'"'+t.slice(0,120)+'"':'')+(e.target.tagName==='IMG'?' image '+(e.target.currentSrc||'').split('/').pop():'')+(bg?' photo '+bg[1]:'');var sec=e.target.closest('.e-parent');var h=sec&&sec.querySelector('h1,h2');if(h)where+=' (section: '+h.innerText.trim().slice(0,60)+')';
 var name='';try{name=localStorage.getItem('tn-note-name')||''}catch(_){}
 closePop();pop=document.createElement('div');pop.className='tn-pop';pop.addEventListener('click',function(ev){ev.stopPropagation()});
 pop.innerHTML='<b>What should change here?</b><textarea placeholder="For example: change this sentence to…, use a different photo, fix this phone number"></textarea><input class="nm" placeholder="Your name (optional)" value="'+esc(name).replace(/"/g,'&quot;')+'"><input class="hp" name="website" tabindex="-1" autocomplete="off"><div class="err" hidden></div><div class="row"><button class="no" type="button">Cancel</button><button class="ok" type="button">Save note</button></div>';
 place(pop,x,y);var ta=pop.querySelector('textarea');ta.focus();pop.querySelector('.no').onclick=closePop;
 pop.querySelector('.ok').onclick=function(){var b=this,txt=ta.value.trim(),nm=pop.querySelector('.nm').value.trim(),er=pop.querySelector('.err');if(!txt){er.textContent='Please type your note first.';er.hidden=false;return}
  b.disabled=true;b.textContent='Saving…';try{localStorage.setItem('tn-note-name',nm)}catch(_){}
  fetch(q(''),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:txt,name:nm,anchor:a?a.dataset.id:'',fx:fx,fy:fy,px:x/document.documentElement.scrollWidth,py:y,where:where,device:innerWidth+'px wide',website:pop.querySelector('.hp').value})})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.message||'Could not save');return j})})
  .then(function(n){keys[n.id]=n.key;try{localStorage.setItem(LS,JSON.stringify(keys))}catch(_){}delete n.key;notes.push(n);closePop();render();var p=document.getElementById('tn-note-'+n.id);if(p){p.classList.add('hl');setTimeout(function(){p.classList.remove('hl')},1500)}})
  .catch(function(err){er.textContent=err.message+'. Please try again.';er.hidden=false;b.disabled=false;b.textContent='Save note'})}
},true);
fetch(q('')).then(function(r){return r.ok?r.json():[]}).then(function(d){notes=d||[];render();var m=location.hash.match(/tn-note-(\d+)/);if(m){var p=document.getElementById('tn-note-'+m[1]);if(p){p.scrollIntoView({block:'center'});p.classList.add('hl')}}});
var t;addEventListener('resize',function(){clearTimeout(t);t=setTimeout(render,200)});addEventListener('load',function(){setTimeout(render,600)});setTimeout(render,2500);
})();
</script>
	<?php
}, 100 );
