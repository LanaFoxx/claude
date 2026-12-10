// Brightside site: Elementor element trees for the header template, footer template and the pages
// (Home, About, Take Action + petition page, Contact). Editable content (headings, copy, buttons, images, icons, social links) uses native
// widgets; HTML widgets hold only the stage/global CSS+JS, glint grids, the hero arc badge and
// controls, the marquee, the clip play buttons and the Solidarity Tech embeds (as the handoff specifies).
// Styling lives in assets/bs-site.css (classes below), scoped to #bs-header / #bs-home / #bs-footer.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const id = () => crypto.randomBytes(4).toString('hex').slice(0, 7);
const box0 = { unit: 'px', top: '0', right: '0', bottom: '0', left: '0', isLinked: true };
const gap0 = { unit: 'px', size: 0, column: '0', row: '0', isLinked: true };
const link = (url) => ({ url, is_external: /^https?:/.test(url) ? 'on' : '', nofollow: '' });

const icon = (name) => fs.readFileSync(path.join(__dirname, 'assets/icons', `${name}.svg`), 'utf8')
  .replace('<svg ', '<svg aria-hidden="true" focusable="false" ');

const SOCIAL = [
  { key: 'facebook-f', label: 'Brightside on Facebook', url: 'https://www.facebook.com/brightside.now', color: '' },
  { key: 'instagram', label: 'Brightside on Instagram', url: 'https://www.instagram.com/brightside.now', color: 'orange' },
  { key: 'tiktok', label: 'Brightside on TikTok', url: 'https://www.tiktok.com/@brightside.now', color: 'purple' },
  { key: 'bluesky', label: 'Brightside on Bluesky', url: 'https://bsky.app/profile/brightside.now', color: 'white' },
];
const URL = { about: '/about/', action: '/take-action/', petition: '/take-action/tell-congress-stop-the-war-on-wind/', template: '/take-action/petition-template/', contact: '/contact/' };
const NAV = [['About', URL.about], ['Take Action', URL.action], ['Contact', URL.contact]];
// Solidarity Tech's default host for the Brightside org. brightside.now itself is now WordPress, so forms
// must not load from it. Swap to a custom subdomain (e.g. act.brightside.now) once one is set up.
const EMBED = 'https://brightsidenow.solidarity.tech';
const PRIVACY = '/privacy-policy/';
const SMS = 'By submitting this form, you agree to receive occasional text messages from Fossil Free Media at the phone number provided. Message frequency varies. Message and data rates may apply. Reply STOP to unsubscribe.';
// The featured petition (client-supplied copy; body from brightside.now/tell-congress-stop-the-war-on-wind).
const PETITION = {
  title: 'Stop the war on wind',
  summary: 'Tell Congress to stop the Trump Administration’s attacks on offshore wind, and to build cheap clean electricity for everyone!',
  embed: 'tell-congress-stop-the-war-on-wind',
  image: 'brightside-petition-war-on-wind.webp',
  share: 'https://brightside.now/take-action/tell-congress-stop-the-war-on-wind/',
};

/* ------------------------------------------------------------------ element helpers */
function con(cls, elements = [], o = {}) {
  return {
    id: id(), elType: 'container', isInner: o.inner !== false, elements,
    settings: {
      content_width: 'full', flex_direction: o.dir || 'column', padding: box0, flex_gap: gap0,
      css_classes: cls,
      ...(o.id ? { _element_id: o.id } : {}),
      ...(o.tag ? { html_tag: o.tag } : {}),
      ...(o.settings || {}),
    },
  };
}
const widget = (widgetType, settings) => ({ id: id(), elType: 'widget', widgetType, settings, elements: [] });
const heading = (title, tag, cls, o = {}) => widget('heading', { title, header_size: tag, _css_classes: cls || '', ...(o.link ? { link: link(o.link) } : {}) });
const text = (html, cls = '') => widget('text-editor', { editor: /^\s*</.test(html) ? html : `<p>${html}</p>`, _css_classes: cls });
const html = (code, cls = '') => widget('html', { html: code, _css_classes: cls });
const anchor = (name) => widget('menu-anchor', { anchor: name });
const svgIcon = (m) => ({ value: { id: m.id, url: m.url }, library: 'svg' });
function button(label, url, cls, o = {}) {
  return widget('button', {
    text: label, link: link(url), _css_classes: cls,
    ...(o.icon ? { selected_icon: svgIcon(o.icon), icon_align: o.iconAlign || 'left' } : {}),
    ...(o.settings || {}),
  });
}
function image(m, cls, o = {}) {
  return widget('image', {
    image: { id: m.id, url: m.url, alt: '', source: 'library' }, image_size: o.size || 'full', _css_classes: cls,
    ...(o.link ? { link_to: 'custom', link: link(o.link) } : {}),
  });
}
const chip = (m, color) => widget('icon', { selected_icon: svgIcon(m), _css_classes: `bs-chip${color ? ` bs-chip--${color}` : ''}` });

function glints() {
  const p = 'M12 0C12 7.5 16.5 12 24 12C16.5 12 12 16.5 12 24C12 16.5 7.5 12 0 12C7.5 12 12 7.5 12 0Z';
  return Array.from({ length: 16 }, (_, i) => `<span><svg viewBox="0 0 24 24" style="animation-delay:${(((i >> 2) + (i % 4)) * 0.09).toFixed(2)}s"><path d="${p}"/></svg></span>`).join('');
}
const reveal = (i = 0) => ` bs-reveal${i ? ` bs-d${i}` : ''}`;

/* ------------------------------------------------------------------ shared pieces */
function socials(m, cls = '', colored = false) {
  return con(`bs-socials ${cls}`, SOCIAL.map((s) => button(s.label, s.url, `bs-social${colored && s.color ? ` bs-social--${s.color}` : ''}`, {
    icon: m[`bs-icon-${s.key}.svg`], settings: { link: { url: s.url, is_external: 'on', nofollow: '' } },
  })), { dir: 'row' });
}

function joinCard(m, anchorId, campaign, first, o = {}) {
  const src = `${EMBED}/${o.path || 'join'}/embed?breakout=true&utm_source=website&utm_medium=embed&utm_campaign=${campaign}`;
  return con('bs-join', [
    heading(o.title || 'Join the Brightside', 'h3', 'bs-join__h'),
    text(o.copy || 'Sign up here to join us:', 'bs-join__copy'),
    html(`<iframe data-st-embed src="${src}" allow="payment *" title="${o.frameTitle || 'Join Brightside'}"${first ? '' : ' loading="lazy"'} style="width:100%;border:none;min-height:520px;"></iframe>${first ? `\n<script src="${EMBED}/embed/v1.js" async></script>` : ''}`, 'bs-join__embed'),
    text(`<p>By joining you agree to our <a href="${PRIVACY}">Privacy Policy</a>. <span>(draft, for client approval)</span></p><p class="bs-sms">${SMS}</p>`, 'bs-join__legal'),
  ], { id: anchorId });
}

/* ------------------------------------------------------------------ header template */
function header(m) {
  const css = fs.readFileSync(path.join(__dirname, 'assets/bs-site.css'), 'utf8');
  const js = fs.readFileSync(path.join(__dirname, 'assets/bs-site.js'), 'utf8');
  const global = `<style id="bs-site-css">${css}</style>
<div class="bs-stage" aria-hidden="true"><div class="bs-stage__glow bs-stage__glow--a"></div><div class="bs-stage__glow bs-stage__glow--b"></div><canvas></canvas></div>
<a class="bs-skip" href="#bs-home">Skip to content</a>
<script id="bs-site-js">${js}</script>`;
  const menuBtn = `<button type="button" class="bs-menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="bs-menu">${icon('bars')}</button>`;
  const menu = `<div id="bs-menu" class="bs-menu" role="dialog" aria-modal="true" aria-label="Menu" hidden>
  <button type="button" class="bs-menu__close" aria-label="Close menu">${icon('xmark')}</button>
  <nav aria-label="Menu">${NAV.map(([t, u]) => `<a href="${u}">${t}</a>`).join('')}</nav>
  <div class="bs-menu__socials">${SOCIAL.map((s) => `<a href="${s.url}" target="_blank" rel="noopener" aria-label="${s.label}"><span>${icon(s.key)}</span></a>`).join('')}</div>
  <div class="bs-menu__foot"><p>Welcome to the clean energy majority.</p><a class="bs-menu__join" href="/#join-hero">Join</a></div>
</div>`;
  // The stage and the menu dialog must not sit inside #bs-header: its backdrop-filter would make
  // the pill their containing block. They live in a zero-height sibling container instead.
  return [con('bs-global-wrap', [html(global + menu, 'bs-global')], { inner: false }), con('', [
    image(m['brightside-logo-primary-yellow.png'], 'bs-logo', { link: '/' }),
    con('bs-nav', NAV.map(([t, u]) => heading(t, 'div', 'bs-nav-link', { link: u })), { dir: 'row', tag: 'nav' }),
    socials(m),
    con('bs-hdr-right', [button('Join', '/#join-hero', 'bs-btn bs-hdr-join'), html(menuBtn, 'bs-menu-html')], { dir: 'row' }),
  ], { id: 'bs-header', dir: 'row', inner: false })];
}

/* ------------------------------------------------------------------ footer template */
function footer(m) {
  const ld = {
    '@context': 'https://schema.org', '@type': 'Organization', name: 'Brightside', url: 'https://brightside.now',
    parentOrganization: { '@type': 'Organization', name: 'Fossil Free Media' }, sameAs: SOCIAL.map((s) => s.url),
  };
  return [con('', [
    con('bs-foot1', [
      image(m['brightside-logo-centered-gradient-orange-purple.png'], 'bs-foot-logo'),
      con('bs-foot-cta', [
        heading('Welcome to the clean energy majority.', 'p', 'bs-h3'),
        button('Join', '/#join-hero', 'bs-btn'),
      ]),
    ]),
    con('bs-foot2', [
      con('bs-fnav', [...NAV, ['Privacy Policy', PRIVACY]].map(([t, u]) => heading(t, 'div', 'bs-flink', { link: u })), { dir: 'row', tag: 'nav' }),
      socials(m, 'bs-socials--lg', true),
    ], { dir: 'row' }),
    text('<p><span>© 2026 Fossil Free Media</span><span>Brightside is a project of Fossil Free Media <em>(wording to confirm)</em></span></p>', 'bs-foot3'),
    html(`<script type="application/ld+json">${JSON.stringify(ld)}</script>`, 'bs-ld'),
  ], { id: 'bs-footer', inner: false })];
}

/* ------------------------------------------------------------------ homepage */
function home(m) {
  const hero = con('bs-hero', [
    con('bs-hero__screen', [
      image(m['brightside-hero-poster.webp'], 'bs-hero__poster'),
      // Elementor Video widget (self-hosted) so the client can swap the file; bs-site.js starts it
      // muted/looping unless the visitor prefers reduced motion or has data saver on.
      widget('video', {
        video_type: 'hosted', hosted_url: { id: m['brightside-hero-timelapse.mp4'].id, url: m['brightside-hero-timelapse.mp4'].url },
        autoplay: '', play_on_mobile: 'yes', mute: 'yes', loop: 'yes', controls: '', download_button: '', preload: 'metadata',
        _css_classes: 'bs-hero__video',
      }),
      html(`<div aria-hidden="true">
<div class="bs-hero__scrim"></div>
<div class="bs-glints bs-hero__glints">${glints()}</div>
<div class="bs-arc"><svg viewBox="0 0 200 200"><defs><path id="bs-arc-path" d="M100,100 m-86,0 a86,86 0 1,1 172,0 a86,86 0 1,1 -172,0"/></defs><text><textPath href="#bs-arc-path" textLength="536" lengthAdjust="spacing">WELCOME TO THE CLEAN ENERGY MAJORITY · </textPath></text></svg><img src="${m['brightside-badge-big-smile-orange.png'].url}" alt="" width="108" height="108"></div>
</div>`, 'bs-hero__deco'),
      con('bs-hero__stack', [
        heading('<span class="bs-h1__display">We are the <span class="bs-y">Brightside.</span></span><span class="bs-h1__lead">We fight for clean energy to build a brighter future.</span>', 'h1', 'bs-hero__h1'),
        button('Join Brightside', '#join-hero', 'bs-btn', { settings: { hide_desktop: 'hidden-desktop' } }),
        html(`<div class="bs-hero__controls"><button type="button" class="bs-pause" aria-pressed="false" aria-label="Pause background video"><span class="bs-i-pause">${icon('pause')}</span><span class="bs-i-play">${icon('play')}</span></button><span class="bs-scroll" aria-hidden="true"><span>Scroll</span>${icon('arrow-down')}</span></div>`, 'bs-hero__ctl'),
      ]),
    ], { settings: { min_height: { unit: 'px', size: 0 } } }),
    con('bs-hero__join', [joinCard(m, 'join-hero', 'home-hero', true)]),
  ], { tag: 'section', settings: { _title: 'H1 Hero' } });

  const majority = con(`bs-panel bs-majority${reveal()}`, [
    con('bs-textcol', [
      heading('Despite what you might have read, there is something that can unite Americans: clean energy.', 'h2', 'bs-h2-long'),
      text('<p>An overwhelming majority supports more clean power, right now. Power from the wind and the sun means lower bills, cleaner air, and a brighter future — but the wealthy and well-connected are standing in the way, forcing us to pay more for their polluting energy.</p><p>Brightside is here to change that. Because when everyone realizes that everyone else is thinking the same thing, we\'re not just a majority — we\'re a movement.</p>'),
      heading('The future is bright.', 'p', 'bs-h3 bs-signoff'),
    ]),
    con('bs-sticker', [
      image(m['brightside-photo-5.webp'], 'bs-photo bs-pos-55'),
      image(m['brightside-badge-thumb-black.png'], 'bs-badge bs-badge--r5'),
      html(`<div class="bs-glints" aria-hidden="true">${glints()}</div>`, 'bs-sticker-glints'),
    ]),
  ], { id: 'about', tag: 'section' });

  const mcard = (ic, color, h, p, i) => con(`bs-mcard${reveal(i)}`, [chip(m[`bs-icon-${ic}.svg`], color), heading(h, 'h3', 'bs-h3'), text(p)]);
  const movement = con(`bs-panel bs-movement${reveal()}`, [
    heading('We\'re building a movement', 'h2', 'bs-h2'),
    text('Brightside is the movement for people who love clean energy. We work together online to share stories that inspire action for clean energy, and we come together offline to build community and advocate for change.'),
    con('bs-cards2', [
      mcard('share-nodes', '', 'Online', 'Share stories that inspire action for clean energy', 0),
      mcard('people-group', 'orange', 'Offline', 'Build community and advocate for change', 1),
    ]),
  ], { id: 'movement', tag: 'section' });

  const clip = (n, photo, city, i) => con(`bs-clip${reveal(i)}`, [
    image(m[photo], `bs-clip__img bs-clip__p${n}`),
    html('<div class="bs-clip__scrim"></div>', 'bs-clip__ui'),
    heading(city, 'div', 'bs-clip__cap'),
  ], { tag: 'article' });
  const brightsiders = con('bs-bsr', [
    con('bs-bsr__intro', [
      heading('Meet the Brightsiders', 'p', 'bs-eyebrow'),
      heading('The power of us.', 'h3', 'bs-h3'),
    ]),
    con('bs-swipe', [
      clip(1, 'brightside-photo-boise.webp', 'Boise, ID', 0),
      clip(2, 'brightside-photo-2.webp', 'Vienna, VA', 1),
      clip(3, 'brightside-photo-4.webp', 'Yakima, WA', 2),
    ], { dir: 'row' }),
  ], { dir: 'row', settings: { _title: 'Meet the Brightsiders' } });

  const phrase = 'LIVE ON THE BRIGHTSIDE · THE POWER OF US · OWN YOUR POWER · ';
  const marquee = html(`<div class="bs-marquee"><div class="bs-marquee__track" aria-hidden="true"><span>${phrase.repeat(4).trim()}</span><span>${phrase.repeat(4).trim()}</span></div><p class="bs-vh">Live on the Brightside. The power of us. Own your power.</p><button type="button" aria-pressed="false" aria-label="Pause marquee"><span class="bs-i-pause">${icon('pause')}</span><span class="bs-i-play">${icon('play')}</span></button></div>`, 'bs-marquee-w');

  const wcard = (ic, color, h, p, i) => con(`bs-wcard${reveal(i)}`, [chip(m[`bs-icon-${ic}.svg`], color), heading(h, 'h3', 'bs-h3'), text(p)]);
  const wwd = con('bs-wwd', [
    heading('What we do', 'h2', `bs-h2${reveal()}`),
    con('bs-wwd__grid', [
      con('bs-wwd__col', [
        wcard('bullhorn', '', 'Tell our stories', 'Beat disinformation to the punch by telling our stories', 0),
        wcard('landmark', 'purple', 'Pass new policies', 'Pass new policies by adding our voices when decisions are made', 2),
      ]),
      con('bs-wwd__col bs-wwd__col--off', [
        wcard('people-group', 'orange', 'Build community', 'Build community for people who love clean energy', 1),
        wcard('hand-fist', 'white', 'Show up', 'Show up to support clean energy when it\'s under attack', 3),
      ]),
    ]),
    button('More about Brightside', URL.about, 'bs-textlink', { icon: m['bs-icon-arrow-right.svg'] || null, iconAlign: 'right' }),
  ], { tag: 'section', settings: { _title: 'What we do' } });

  const action = con(`bs-panel bs-action${reveal()}`, [
    con('bs-action__left', [
      heading('Take action', 'h2', 'bs-h2'), heading('Don\'t get mad. Get solar.', 'p', 'bs-lead'),
      button('See all actions', URL.action, 'bs-textlink bs-textlink--dark', { icon: m['bs-icon-arrow-right.svg'], iconAlign: 'right' }),
    ]),
    petitionCard(m),
  ], { id: 'take-action', tag: 'section' });

  const join = joinPanel(m, {
    title: 'Ready to join the Brightside?',
    copy: 'Join the movement to save money, end our dependence on dirty energy, and build a brighter future.',
    photo: 'brightside-photo-1.webp', pos: 'bs-pos-30', badge: 'brightside-badge-lightning-black.png', campaign: 'home-footer',
  });

  return [con('', [
    hero,
    con('bs-wrap', [majority, movement, brightsiders, marquee, wwd, action, join]),
  ], { id: 'bs-home', tag: 'main', inner: false })];
}

/* ------------------------------------------------------------------ inner pages */
// Shorter version of the homepage "screen": still photo (no drift, so no pause control needed), scrim,
// glint grid, eyebrow + H1 + lead bottom-left.
function pageHero(m, o) {
  return con(`bs-hero bs-hero--page${o.photo ? '' : ' bs-hero--plain'}`, [
    con('bs-hero__screen', [
      ...(o.photo ? [image(m[o.photo], `bs-hero__poster ${o.pos || ''}`)] : []),
      html(`<div aria-hidden="true">${o.photo ? '<div class="bs-hero__scrim bs-hero__scrim--page"></div>' : ''}<div class="bs-glints bs-hero__glints">${glints()}</div></div>`, 'bs-hero__deco'),
      con('bs-hero__stack', [
        ...(o.back ? [button(o.back[0], o.back[1], 'bs-textlink bs-textlink--back', { icon: m['bs-icon-arrow-right.svg'], iconAlign: 'left' })] : []),
        heading(o.eyebrow, 'p', 'bs-eyebrow bs-hero__eyebrow'),
        heading(o.title, 'h1', 'bs-hero__h1 bs-page-h1'),
        ...(o.lead ? [heading(o.lead, 'p', 'bs-lead bs-hero__lead')] : []),
      ]),
    ], { settings: { min_height: { unit: 'px', size: 0 } } }),
  ], { tag: 'section', settings: { _title: 'Page hero' } });
}

// Orange "Ready to join" split panel: copy + sticker photo on the left, join card on the right.
function joinPanel(m, o) {
  return con(`bs-panel bs-joinpanel${o.tone ? ` bs-joinpanel--${o.tone}` : ''}${reveal()}`, [
    con('bs-joinpanel__left', [
      heading(o.title, 'h2', 'bs-h2'),
      text(o.copy, 'bs-join-copy'),
      text(o.cta || 'Sign up here to join us:', 'bs-join-cta'),
      con('bs-sticker bs-sticker--join', [
        image(m[o.photo], `bs-photo ${o.pos || ''}`),
        image(m[o.badge], 'bs-badge bs-badge--l5'),
        html(`<div class="bs-glints" aria-hidden="true">${glints()}</div>`, 'bs-sticker-glints'),
      ]),
    ]),
    joinCard(m, o.anchor || 'join-footer', o.campaign, o.first || false),
  ], { id: 'join', tag: 'section' });
}

const page = (children) => [con('bs-page', children, { id: 'bs-home', tag: 'main', inner: false })];

function about(m) {
  const steps = [
    ['bullhorn', '', 'Tell our stories', 'Beat disinformation to the punch by telling our stories'],
    ['people-group', 'orange', 'Build community', 'Build community for people who love clean energy'],
    ['landmark', 'white', 'Pass new policies', 'Pass new policies by adding our voices when decisions are made'],
    ['hand-fist', 'yellow', 'Show up', 'Show up to support clean energy when it\'s under attack'],
  ];
  return page([
    pageHero(m, { photo: 'brightside-about-hero.webp', pos: 'bs-pos-40', eyebrow: 'About Brightside', title: 'A voice for the clean energy majority.', lead: 'We fight for clean energy to build a brighter future.' }),
    con('bs-wrap', [
      con(`bs-panel bs-majority bs-panel--first${reveal()}`, [
        con('bs-textcol', [
          heading('Brightside provides a voice for the majority who love clean energy.', 'h2', 'bs-h2-long'),
          text('<p>When politicians think about energy, they’re usually listening to the dark side: the fossil fuel companies and billionaires who make their money by selling us old ideas and old technology. We believe that when we come together to make the bright side more visible, more active, and more involved, we can make change.</p><p>The future is bright. Clean energy works. It’s more affordable than fossil fuels basically everywhere, and once it’s built it keeps working for decades — no oligarchs, wars, or pollution required.</p><p>But the real hope is us. We are the majority — an overwhelming majority, in fact. At Brightside, we work together online to share stories that inspire and make the case for clean energy — and we come together offline to build community and advocate for change.</p>'),
          heading('Because when everyone realizes that everyone else is thinking the same thing, we’re not just a majority — we’re a movement.', 'p', 'bs-h3 bs-signoff'),
        ]),
        con('bs-sticker', [
          image(m['brightside-photo-2.webp'], 'bs-photo bs-pos-40'),
          image(m['brightside-badge-smiley-location-black.png'], 'bs-badge bs-badge--r5'),
          html(`<div class="bs-glints" aria-hidden="true">${glints()}</div>`, 'bs-sticker-glints'),
        ]),
      ], { id: 'about', tag: 'section' }),
      con(`bs-panel bs-movement bs-steps${reveal()}`, [
        heading('What we do', 'h2', 'bs-h2'),
        con('bs-cards2', steps.map(([ic, color, h, p], i) => con(`bs-mcard${reveal(i)}`, [
          con('bs-step__top', [chip(m[`bs-icon-${ic}.svg`], color), heading(`0${i + 1}`, 'div', 'bs-step__num')], { dir: 'row' }),
          heading(h, 'h3', 'bs-h3'), text(p),
        ]))),
      ], { id: 'what-we-do', tag: 'section' }),
      joinPanel(m, {
        title: 'Join the Brightside',
        copy: 'If you want to join our community and help build clean energy everywhere it’s needed, sign up now:',
        cta: 'Together we’re the clean energy majority.',
        photo: 'brightside-photo-3.webp', pos: 'bs-pos-30', badge: 'brightside-badge-thumb-black.png', campaign: 'about-page', first: true,
      }),
    ]),
  ]);
}

function actionCard(m, o, i) {
  return con(`bs-acard${reveal(i)}`, [
    image(m[o.photo], `bs-acard__img ${o.pos || ''}`),
    con('bs-acard__body', [
      heading(o.eyebrow, 'p', 'bs-eyebrow'),
      heading(o.title, 'h3', 'bs-h3'),
      text(o.copy, 'bs-small'),
      button(o.cta, o.url, 'bs-btn'),
    ]),
  ], { tag: 'article' });
}

function takeAction(m) {
  return page([
    pageHero(m, { photo: 'brightside-photo-1.webp', pos: 'bs-pos-30', eyebrow: 'Take action', title: 'Don’t get mad. Get solar.', lead: 'Add your voice when decisions are made, and show up when clean energy is under attack.' }),
    con('bs-wrap', [
      con(`bs-panel bs-action bs-panel--first${reveal()}`, [
        con('bs-action__left', [heading('Featured action', 'h2', 'bs-h2')]),
        petitionCard(m),
      ], { id: 'featured', tag: 'section' }),
      // "More ways to act" (action card grid, see actionCard) returns once there is more than one action.
      joinPanel(m, {
        title: 'Ready to join the Brightside?',
        copy: 'Join the movement to save money, end our dependence on dirty energy, and build a brighter future.',
        photo: 'brightside-photo-3.webp', pos: 'bs-pos-30', badge: 'brightside-badge-lightning-black.png', campaign: 'take-action', tone: 'white',
      }),
    ]),
  ]);
}

// Template for one petition/action. Duplicate the page in Elementor for each new petition.
function petition(m) {
  return page([
    pageHero(m, { photo: null, eyebrow: 'Petition', title: '[Petition title]', lead: '[ONE-LINE SUMMARY — client to supply]', back: ['All actions', URL.action] }),
    con('bs-wrap', [
      con(`bs-panel bs-sign bs-panel--first${reveal()}`, [
        con('bs-sign__left', [
          heading('Why this matters', 'h2', 'bs-h2'),
          text('<p>[PETITION BODY — client to supply: what we are asking for, who decides, and why it matters to people who love clean energy.]</p><p>[SECOND PARAGRAPH — optional]</p>'),
          con('bs-sign__count', [heading('[#]', 'div', 'bs-stat__num'), heading('[SIGNATURE COUNT] signed', 'div', 'bs-stat__label'), heading('[GOAL — optional]', 'div', 'bs-stat__note')]),
          con('bs-sticker bs-sticker--join', [
            image(m['brightside-photo-1.webp'], 'bs-photo bs-pos-30'),
            image(m['brightside-badge-arrow-black.png'], 'bs-badge bs-badge--l5'),
            html(`<div class="bs-glints" aria-hidden="true">${glints()}</div>`, 'bs-sticker-glints'),
          ]),
        ]),
        con('bs-join', [
          heading('Sign the petition', 'h3', 'bs-join__h'),
          text('Add your name:', 'bs-join__copy'),
          html('<div class="bs-embed-slot" role="note"><strong>Solidarity Tech petition embed goes here.</strong><span>Create the petition in Solidarity Tech, then paste its iframe (the page URL ending in <code>/embed</code>) into this HTML widget. The script tag is only needed once per page.</span></div>', 'bs-join__embed'),
          text(`<p>By signing you agree to our <a href="${PRIVACY}">Privacy Policy</a>. <span>(draft, for client approval)</span></p><p class="bs-sms">${SMS}</p>`, 'bs-join__legal'),
        ], { id: 'sign' }),
      ], { id: 'petition', tag: 'section' }),
      con('bs-share', [
        heading('Spread the word', 'h2', 'bs-h3'),
        text('Share this petition with the people who love clean energy as much as you do.'),
        socials(m, 'bs-socials--lg bs-socials--dark'),
        button('See all actions', URL.action, 'bs-textlink', { icon: m['bs-icon-arrow-right.svg'], iconAlign: 'right' }),
      ], { tag: 'section', settings: { _title: 'Share' } }),
    ]),
  ]);
}

function contact(m) {
  return page([
    pageHero(m, { photo: 'brightside-photo-4.webp', pos: 'bs-pos-40', eyebrow: 'Contact Brightside', title: 'We’d love to hear from you.', lead: 'Brightside is a small team of experienced movement builders, creatives, and communicators.' }),
    con('bs-wrap', [
      con(`bs-panel bs-contact bs-panel--first${reveal()}`, [
        con('bs-contact__left', [
          heading('Get in touch', 'h2', 'bs-h2'),
          text('Brightside is a small team of experienced movement builders, creatives, and communicators. We’d love to hear from you. Use this form to contact our team.'),
          heading('Follow along', 'p', 'bs-eyebrow bs-contact__follow'),
          socials(m, 'bs-socials--lg bs-socials--dark'),
        ]),
        joinCard(m, 'contact-form', 'contact-page', true, { title: 'Contact our team', copy: 'Leave your details and we’ll be in touch:', frameTitle: 'Contact Brightside' }),
      ], { id: 'contact', tag: 'section' }),
    ]),
  ]);
}

// Featured petition card (Home + Take Action). White card on the orange panel.
function petitionCard(m) {
  return con('bs-petition', [
    image(m[PETITION.image], 'bs-petition__img', { link: URL.petition }),
    heading('Featured petition', 'p', 'bs-eyebrow'),
    heading(PETITION.title, 'h3', 'bs-h3'),
    text(PETITION.summary, 'bs-small'),
    button('Sign the petition', URL.petition, 'bs-btn bs-btn--dark'),
  ]);
}

// The live petition page. To add another petition, duplicate this page in Elementor (or the hidden
// "petition template" draft), change the copy and image, and paste the new petition's /embed URL.
function petitionWind(m) {
  const src = `${EMBED}/${PETITION.embed}/embed?breakout=true&utm_source=website&utm_medium=embed&utm_campaign=petition-war-on-wind`;
  const enc = encodeURIComponent;
  const shareText = 'Tell Congress: Stop the war on wind!';
  return page([
    pageHero(m, { photo: null, eyebrow: 'Petition', title: PETITION.title, lead: PETITION.summary, back: ['All actions', URL.action] }),
    con('bs-wrap', [
      con(`bs-panel bs-sign bs-panel--first${reveal()}`, [
        con('bs-sign__left', [
          heading('Wind is cheap, clean energy for everyone.', 'h2', 'bs-h2-long'),
          text('<p>Countries with the highest levels of wind generation have the lowest power bills — sometimes even giving electricity away for free.</p><p><strong>But the Trump Administration is leading a corrupt war on wind that is raising energy bills.</strong></p><p>They’ve cancelled wind projects that were under construction, and used $4 billion of taxpayer money in a corporate payout to shut down wind farms that could be making cheap, clean energy. It doesn’t make any sense, and it’s a huge waste of money.</p><p>Congress can stop the war on wind, and deliver cheap clean energy for everyone. Add your name to our petition to tell Congress:</p><ol><li>Guarantee that all under-construction and leased wind projects will be completed.</li><li>Shut down the malicious regulatory attacks on wind.</li><li>Investigate the illegal use of taxpayer funds to pay fossil fuel companies to shut down wind farms.</li></ol>', 'bs-petition-body'),
          con('bs-sticker bs-sticker--join bs-sticker--petition', [
            image(m[PETITION.image], 'bs-photo'),
            html(`<div class="bs-glints" aria-hidden="true">${glints()}</div>`, 'bs-sticker-glints'),
          ]),
        ]),
        con('bs-join', [
          heading('Sign the petition', 'h3', 'bs-join__h'),
          text('Add your name:', 'bs-join__copy'),
          html(`<iframe data-st-embed src="${src}" allow="payment *" title="Sign the petition: Stop the war on wind" style="width:100%;border:none;min-height:520px;"></iframe>\n<script src="${EMBED}/embed/v1.js" async></script>`, 'bs-join__embed'),
          text(`<p>By signing you agree to our <a href="${PRIVACY}">Privacy Policy</a>. <span>(draft, for client approval)</span></p><p class="bs-sms">${SMS}</p>`, 'bs-join__legal'),
        ], { id: 'sign' }),
      ], { id: 'petition', tag: 'section' }),
      con('bs-share', [
        heading('Spread the word', 'h2', 'bs-h3'),
        text('Share this petition with the people who love clean energy as much as you do.'),
        // hrefs default to the launch URL; bs-site.js swaps in the current page URL.
        con('bs-sharebtns', [
          button('Share on Facebook', `https://www.facebook.com/sharer/sharer.php?u=${enc(PETITION.share)}`, 'bs-btn bs-btn--dark bs-btn--sm bs-share-fb'),
          button('Share on Bluesky', `https://bsky.app/intent/compose?text=${enc(`${shareText} ${PETITION.share}`)}`, 'bs-btn bs-btn--dark bs-btn--sm bs-share-bsky'),
          button('Share by email', `mailto:?subject=${enc(shareText)}&body=${enc(`${PETITION.summary} ${PETITION.share}`)}`, 'bs-btn bs-btn--dark bs-btn--sm bs-share-mail'),
        ], { dir: 'row' }),
        button('See all actions', URL.action, 'bs-textlink', { icon: m['bs-icon-arrow-right.svg'], iconAlign: 'right' }),
      ], { tag: 'section', settings: { _title: 'Share' } }),
    ]),
  ]);
}

function privacy(m) {
  const body = fs.readFileSync(path.join(__dirname, 'content/privacy-policy.html'), 'utf8');
  return page([
    pageHero(m, { photo: null, eyebrow: 'Legal', title: 'Privacy Policy' }),
    con('bs-wrap', [
      con('bs-panel bs-prose bs-panel--first', [text(body, 'bs-prose__body')], { id: 'privacy', tag: 'section' }),
    ]),
  ]);
}

module.exports = { header, footer, home, about, takeAction, petition, petitionWind, privacy, contact, URL };
