// Shared building blocks for the Roland Stafford Golf School Elementor build.
// Everything is native Elementor containers + widgets (no HTML widgets), so every text, link,
// image, price and date stays editable in the Elementor panel.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const C = {
  green: '#0c3f30', greenDark: '#082c21', hill: '#1d6a50', red: '#b3261e', redHover: '#8f1d17',
  redOnDark: '#e2574c', pink: '#f0b4ae', body: '#33423b', grey: '#f3f4f1', border: '#e3e6e2',
  borderStrong: '#c9d1cc', white: '#ffffff', slate: '#4a6274', slateLine: 'rgba(255,255,255,0.3)',
};
const SANS = 'Lato', SERIF = 'Cormorant Garamond';
const PHONE = '800-447-8894', TEL = 'tel:8004478894', EMAIL = 'golfpro@staffordgolf.com';
const ADDRESS = 'Windham Golf Club, 36 South Street, Windham, NY 12496';
const REVIEW = 'https://g.page/r/Cc6yBif68DqVEAE/review';
const URL = {
  home: '/', teaching: '/teaching-method/', windham: '/windham-golf-club/', rates: '/windham-golf-club/#rates',
  specials: '/windham-golf-club/#special-pricing', lodging: '/windham-golf-club/#accommodations',
  directions: '/windham-golf-club/#directions', day: '/golf-school-day/', women: '/womens-golf-schools/',
  parent: '/parent-child-golf-school/', pros: '/golf-professionals/', roland: '/roland-stafford/', sweet: '/sweet-shot/', contact: '/contact/',
};
const SHADOW = { horizontal: 0, vertical: 10, blur: 30, spread: 0, color: 'rgba(12,63,48,0.1)' };

function id() { return crypto.randomBytes(4).toString('hex').slice(0, 7); }
const px = (size, unit = 'px') => ({ unit, size, sizes: [] });
const cs = (v) => ({ unit: 'custom', size: v, sizes: [] }); // clamp(), auto, etc.
const sz = (v) => (typeof v === 'number' ? px(v) : cs(v));
const box = (t, r = t, b = t, l = r, unit = 'px') => ({ unit, top: String(t), right: String(r), bottom: String(b), left: String(l), isLinked: false });
const gap = (n, r = n) => ({ unit: 'px', size: n, column: String(n), row: String(r), isLinked: n === r });
const link = (url) => ({ url, is_external: /^https?:/.test(url) ? 'on' : '', nofollow: '' });
const shadow = (s = SHADOW) => ({ box_shadow_box_shadow_type: 'yes', box_shadow_box_shadow: s });

// Typography. size: number (px) or CSS string such as 'clamp(26px, 3.2vw, 38px)'.
function typo(prefix, family, size, weight, o = {}) {
  const s = { [`${prefix}_typography`]: 'custom', [`${prefix}_font_family`]: family, [`${prefix}_font_weight`]: String(weight) };
  if (size !== undefined) s[`${prefix}_font_size`] = sz(size);
  if (o.sizeM !== undefined) s[`${prefix}_font_size_mobile`] = sz(o.sizeM);
  if (o.lh) s[`${prefix}_line_height`] = px(o.lh, 'em');
  if (o.ls !== undefined) s[`${prefix}_letter_spacing`] = px(o.ls, 'em');
  if (o.style) s[`${prefix}_font_style`] = o.style;
  return s;
}

const container = (settings, elements = [], isInner = true) => ({ id: id(), elType: 'container', isInner, settings, elements });
const widget = (widgetType, settings) => ({ id: id(), elType: 'widget', widgetType, settings, elements: [] });
const hideOn = (...devs) => Object.fromEntries(devs.map((d) => [`hide_${d}`, `hidden-${d}`]));

/* ---------------------------------------------------------------- layout */
// Full-width page section; content boxed at 1200px (1152 + 24px gutters).
function band(children, o = {}) {
  const pad = o.pad || ['clamp(56px, 7vw, 104px)', 'clamp(56px, 7vw, 104px)'];
  return container({
    content_width: 'boxed', boxed_width: px(o.width || 1152), flex_direction: 'column',
    flex_gap: gap(o.gap ?? 0), padding: box(0, 24, 0, 24),
    custom_css: `selector { padding-top: ${pad[0]}; padding-bottom: ${pad[1]}; }${o.css ? '\n' + o.css : ''}`,
    background_background: 'classic', background_color: o.bg || C.white,
    ...(o.align ? { flex_align_items: o.align } : {}),
    ...(o.topo ? { css_classes: o.topo === 'fade' ? 'sg-topo sg-topo-fade' : 'sg-topo' } : {}),
    ...(o.anchor ? { _element_id: o.anchor } : {}),
    ...(o.settings || {}),
  }, children, false);
}
const stack = (children, o = {}) => container({
  content_width: 'full', flex_direction: 'column', padding: box(0), flex_gap: gap(o.gap ?? 0),
  ...(o.align ? { flex_align_items: o.align } : {}),
  ...(o.justify ? { flex_justify_content: o.justify } : {}),
  ...(o.maxW ? { width: px(o.maxW), width_tablet: px(100, '%'), width_mobile: px(100, '%') } : {}),
  ...(o.settings || {}),
}, children);
const row = (children, o = {}) => container({
  content_width: 'full', flex_direction: 'row', flex_wrap: 'wrap', padding: box(0),
  flex_gap: gap(o.gap ?? 12, o.rowGap ?? o.gap ?? 12), flex_align_items: o.align || 'center',
  ...(o.justify ? { flex_justify_content: o.justify } : {}),
  ...(o.settings || {}),
}, children);
// CSS grid that wraps by itself: repeat(auto-fit, minmax(min, 1fr)) like the design.
function grid(children, o = {}) {
  const cols = o.cols || `repeat(auto-fit, minmax(${o.min || 260}px, 1fr))`;
  return container({
    container_type: 'grid', content_width: 'full', padding: box(0),
    grid_columns_grid: cs(cols), grid_columns_grid_tablet: cs(o.colsT || cols), grid_columns_grid_mobile: cs(o.colsM || o.colsT || cols),
    grid_rows_grid: cs('auto'), grid_rows_grid_tablet: cs('auto'), grid_rows_grid_mobile: cs('auto'),
    grid_auto_flow: 'row', grid_gaps: gap(o.gap ?? 24, o.rowGap ?? o.gap ?? 24),
    ...(o.gapM !== undefined ? { grid_gaps_mobile: gap(o.gapM) } : {}),
    grid_align_items: o.align || 'stretch',
    ...(o.settings || {}),
  }, children);
}
// White card with the soft green shadow
const card = (children, o = {}) => container({
  content_width: 'full', flex_direction: 'column', padding: o.pad || box(0), flex_gap: gap(o.gap ?? 0),
  background_background: 'classic', background_color: C.white, ...shadow(), ...(o.settings || {}),
}, children);
// Text block with the 2px red left rule
const ruled = (children, o = {}) => container({
  content_width: 'full', flex_direction: 'column', flex_gap: gap(o.gap ?? 0), padding: box(0, 0, 0, 24),
  border_border: 'solid', border_width: box(0, 0, 0, 2), border_color: C.red,
  ...(o.maxW ? { width: px(o.maxW), width_tablet: px(100, '%'), width_mobile: px(100, '%') } : {}),
  ...(o.flex ? { _flex_size: 'custom', _flex_grow: 1, _flex_shrink: 1, custom_css: `selector { flex: ${o.flex}; min-width: 0; }` } : {}),
  ...(o.settings || {}),
}, children);

/* --------------------------------------------------------------- widgets */
const eyebrow = (t, o = {}) => widget('heading', {
  title: t, header_size: o.tag || 'p', title_color: o.color || C.green, align: o.align || 'left',
  ...typo('typography', SERIF, o.size || 17, 500, { lh: 1.4, ls: 0.03, style: 'italic' }),
  ...(o.mb !== undefined ? { _margin: box(0, 0, o.mb, 0) } : {}),
});
function heading(t, tag, size, o = {}) {
  return widget('heading', {
    title: t, header_size: tag, title_color: o.color || C.green, align: o.align || 'left',
    ...typo('typography', o.family || SANS, size, o.weight || 700, { lh: o.lh || 1.25, ls: o.ls ?? 0.07, style: o.style, sizeM: o.sizeM }),
    ...(o.margin ? { _margin: o.margin } : {}),
    ...(o.link ? { link: link(o.link) } : {}),
    ...(o.settings || {}),
  });
}
const H1 = (t, o = {}) => heading(t, 'h1', 'clamp(30px, 4.4vw, 54px)', { weight: 300, lh: 1.2, ls: 0.05, color: C.white, ...o });
const H2 = (t, o = {}) => heading(t, 'h2', o.small ? 'clamp(24px, 2.8vw, 34px)' : 'clamp(26px, 3.2vw, 38px)', { margin: box(o.small ? 6 : 8, 0, o.mb ?? (o.small ? 16 : 0), 0), ...o });
const H3 = (t, o = {}) => heading(t, 'h3', o.size || 22, { ls: 0, lh: 1.3, ...o });
const rule = (align = 'center', o = {}) => widget('divider', {
  style: 'solid', weight: px(2), color: C.red, width: px(44), align, gap: px(0),
  _margin: o.margin || box(22, 0, 22, 0),
});

function text(html, o = {}) {
  const body = /^\s*</.test(html) ? html : `<p>${html}</p>`;
  return widget('text-editor', {
    editor: body, align: o.align || 'left', paragraph_spacing: px(o.pSpace ?? 16),
    text_color: o.color || C.body,
    ...typo('typography', o.family || SANS, o.size || 16, o.weight || 400, { lh: o.lh || 1.85, style: o.style, sizeM: o.sizeM }),
    ...(o.maxW ? { _element_width: 'initial', _element_custom_width: px(o.maxW), _element_custom_width_tablet: px(100, '%'), _element_custom_width_mobile: px(100, '%') } : {}),
    ...(o.margin ? { _margin: o.margin } : {}),
    ...(o.settings || {}),
  });
}

// Buttons. variant: 'outline' (default link), 'red' (filled), 'white' (hero outline), 'pill'
function button(label, url, variant = 'outline', o = {}) {
  const big = o.big;
  const s = {
    text: label, link: link(url), align: o.align || 'left', ...(o.alignM ? { align_mobile: o.alignM } : {}),
    ...typo('typography', SANS, 15, 700, { lh: 1.2, ls: 0.03 }),
    border_radius: box(0), text_padding: big ? box(14, 28, 14, 28) : box(12, 24, 12, 24),
    border_border: 'solid', border_width: box(1),
    custom_css: 'selector .elementor-button { white-space: nowrap; transition: background .15s, color .15s, border-color .15s; }',
  };
  if (variant === 'outline') Object.assign(s, {
    button_text_color: C.red, background_background: 'classic', background_color: 'rgba(0,0,0,0)', border_color: C.red,
    hover_color: C.white, button_background_hover_background: 'classic', button_background_hover_color: C.red, button_hover_border_color: C.red,
  });
  if (variant === 'red') Object.assign(s, {
    button_text_color: C.white, background_background: 'classic', background_color: C.red, border_color: C.red,
    hover_color: C.white, button_background_hover_background: 'classic', button_background_hover_color: C.redHover, button_hover_border_color: C.redHover,
  });
  if (variant === 'white') Object.assign(s, {
    button_text_color: C.white, background_background: 'classic', background_color: 'rgba(0,0,0,0)', border_color: C.white,
    hover_color: C.green, button_background_hover_background: 'classic', button_background_hover_color: C.white, button_hover_border_color: C.white,
  });
  if (variant === 'pill') Object.assign(s, {
    button_text_color: C.white, background_background: 'classic', background_color: C.red, border_border: 'none',
    hover_color: C.green, button_background_hover_background: 'classic', button_background_hover_color: C.white,
    border_radius: box(999), text_padding: box(16, 34, 16, 34),
  });
  if (o.margin) s._margin = o.margin;
  return widget('button', { ...s, ...(o.settings || {}) });
}
const btn = (label, url, o = {}) => button(label, url, 'outline', { margin: box(16, 0, 0, 0), ...o });

function image(media, o = {}) {
  return widget('image', {
    image: media, image_size: o.size || 'large', align: o.align || 'center',
    ...(o.width ? { width: sz(o.width) } : {}),
    ...(o.css ? { custom_css: o.css } : {}),
    ...(o.caption ? { caption_source: 'custom', caption: o.caption, caption_color: C.body, ...typo('caption_typography', SANS, 14, 400, { lh: 1.6 }), caption_space: px(14) } : {}),
    ...(o.link ? { link_to: 'custom', link: link(o.link) } : {}),
    ...(o.settings || {}),
  });
}
// Photo in a white 8px frame with the card shadow, cropped to an aspect ratio.
const framed = (media, ratio = '4/3', o = {}) => image(media, {
  ...o, css: `selector img { width: 100%; aspect-ratio: ${ratio}; object-fit: cover; object-position: ${o.pos || 'center'}; background: #fff; padding: 8px; box-shadow: 0 10px 30px rgba(12,63,48,${o.shadowA || '.1'}); display: block; }`,
});
// Circular photo with the 1px green ring and 12px gap.
const circle = (media, maxW = 380) => image(media, {
  settings: { _element_width: 'initial', _element_custom_width: px(maxW), _element_custom_width_mobile: px(100, '%') },
  css: `selector { flex: 0 1 ${maxW}px; max-width: ${maxW}px; }
selector img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 50%; border: 1px solid ${C.green}; padding: 12px; display: block; }`,
});

const fa = (value) => ({ value, library: value.startsWith('far') ? 'fa-regular' : 'fa-solid' });
// Icon list. items: [text] or [[text, url]]
function list(items, o = {}) {
  return widget('icon-list', {
    view: o.inline ? 'inline' : 'traditional',
    icon_list: items.map((it) => {
      const [t, u] = Array.isArray(it) ? it : [it];
      return { _id: id(), text: t, selected_icon: o.icon === false ? { value: '', library: '' } : fa(o.icon || 'fas fa-check'), ...(u ? { link: link(u) } : {}) };
    }),
    space_between: px(o.space ?? 8), icon_size: px(o.icon === false ? 0 : 12), text_indent: px(o.icon === false ? 0 : 12),
    icon_color: o.iconColor || C.red, text_color: o.color || C.body, text_color_hover: o.hover || o.color || C.body,
    ...typo('icon_typography', SANS, o.size || 16, o.weight || 400, { lh: 1.6 }),
    ...(o.settings || {}),
  });
}

/* ------------------------------------------------------------ components */
// Section heading: eyebrow + h2 (+ red rule) centred
const sectionHead = (eb, title, o = {}) => [
  eyebrow(eb, { align: o.align || 'center' }),
  H2(title, { align: o.align || 'center', mb: 0 }),
  ...(o.rule ? [rule(o.align || 'center')] : [widget('spacer', { space: cs('clamp(28px, 4vw, 48px)') })]),
];

// Inner-page hero: photo with the home page's dark gradient, eyebrow, h1, lede.
function pageHero(media, eb, titleHtml, lede, o = {}) {
  return container({
    content_width: 'boxed', boxed_width: px(1152), flex_direction: 'column', flex_justify_content: 'center',
    min_height: cs(o.minH || 'clamp(320px, 30vw, 440px)'), padding: box(56, 24, 56, 24),
    background_background: 'classic', background_color: C.green,
    ...(media ? { background_image: media, background_position: o.pos || 'center center', background_size: 'cover', background_repeat: 'no-repeat' } : {}),
    css_classes: media ? (o.light ? 'sg-hero sg-hero-light' : 'sg-hero') : 'sg-hero sg-hero-plain',
  }, [stack([
    eyebrow(eb, { color: C.white, size: 16, mb: 14 }),
    H1(titleHtml),
    ...(lede ? [text(lede, { color: C.white, family: SERIF, style: 'italic', size: 'clamp(19px, 2vw, 24px)', lh: 1.45, margin: box(14, 0, 0, 0), pSpace: 0 })] : []),
    ...(o.buttons ? [row(o.buttons, { settings: { margin: box(28, 0, 0, 0) } })] : []),
  ], { maxW: 680 })], false);
}

// Calendar date tile: month strip (red midweek, green weekend) + days
const dateTile = (month, days, weekend = false) => container({
  content_width: 'full', flex_direction: 'column', padding: box(0), flex_gap: gap(0),
  border_border: 'solid', border_width: box(1), border_color: C.borderStrong, background_background: 'classic', background_color: C.white,
}, [
  heading(month, 'p', 13, { color: C.white, align: 'center', ls: 0, lh: 1.6, settings: { _background_background: 'classic', _background_color: weekend ? C.green : C.red, _padding: box(2, 0, 2, 0) } }),
  heading(days, 'p', 'clamp(18px, 2vw, 22px)', { align: 'center', ls: 0, lh: 1.4, settings: { _padding: box(10, 0, 10, 0), custom_css: 'selector .elementor-heading-title { white-space: nowrap; }' } }),
]);
// "3-Day Midweek  Mon, Tue, Wed" label row + tiles
const dateGroup = (label, note, tiles, weekend = false, extra = []) => stack([
  row([
    heading(label, 'p', 16, { ls: 0, lh: 1.5, settings: { _element_width: 'auto' } }),
    heading(note, 'p', 18, { family: SERIF, weight: 500, style: 'italic', color: C.body, ls: 0, lh: 1.5, settings: { _element_width: 'auto' } }),
  ], { gap: 12, rowGap: 0, align: 'baseline' }),
  grid(tiles.map(([m, d]) => dateTile(m, d, weekend)), { cols: 'repeat(auto-fit, minmax(84px, 1fr))', gap: 10, settings: { margin: box(10, 0, 0, 0) } }),
  ...extra,
]);
// Card with the green title bar
const titledCard = (title, children, o = {}) => card([
  H3(title, { color: C.white, size: o.titleSize || 24, settings: { _background_background: 'classic', _background_color: C.green, _padding: box(18, 26, 18, 26) } }),
  container({ content_width: 'full', flex_direction: 'column', flex_gap: gap(o.gap ?? 20), padding: box(26, 26, 26, 26), padding_mobile: box(22, 20, 22, 20), custom_css: 'selector { flex: 1; }' }, children),
], { settings: o.settings || {} });
const redBanner = (t) => heading(t, 'p', 21, { color: C.white, align: 'center', ls: 0, lh: 1.3, settings: { _background_background: 'classic', _background_color: C.red, _padding: box(20, 20, 20, 20) } });

// Blue-gray quote band (Gary Player style). Was red; Susan asked for blue-gray, smaller, italic (Markup #7).
function quoteBand(quote, name, o = {}) {
  return container({
    content_width: 'boxed', boxed_width: px(1052), flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(28, 0),
    padding: box(0, 24, 0, 24), background_background: 'classic', background_color: C.slate,
    custom_css: 'selector { padding-top: clamp(48px, 7vw, 88px); padding-bottom: clamp(48px, 7vw, 88px); }',
  }, [
    heading('“', 'p', 'clamp(110px, 16vw, 210px)', { family: SERIF, weight: 500, style: 'italic', color: C.white, ls: 0, lh: 0.78,
      settings: { _element_width: 'auto', custom_css: 'selector { height: clamp(54px, 8vw, 120px); flex: none; }', _attributes: 'aria-hidden|true' } }),
    stack([
      text(quote, { color: C.white, size: o.size || 'clamp(19px, 2.1vw, 24px)', lh: 1.6, pSpace: 0, style: 'italic' }),
      heading(name, 'p', 16, { color: C.white, ls: 0, lh: 1.5, settings: { _margin: box(28, 0, 0, 0), _padding: box(20, 0, 0, 0), _border_border: 'solid', _border_width: box(1, 0, 0, 0), _border_color: 'rgba(255,255,255,0.45)' } }),
    ], { settings: { custom_css: 'selector { flex: 1 1 420px; min-width: 0; }' } }),
  ], false);
}

// One testimonial as a block (inner pages): quote + name · place
const testimonial = (q, name, place, o = {}) => stack([
  text(q, { size: o.size || 'clamp(17px, 1.8vw, 19px)', lh: 1.65, pSpace: 0, align: o.align || 'left' }),
  ...(name ? [text(`<strong style="color:${C.green}">${name}</strong>${place ? ' · ' + place : ''}`, { margin: box(12, 0, 0, 0), pSpace: 0, align: o.align || 'left' })] : []),
], { settings: o.settings || {} });

// Testimonials carousel: one at a time, round arrows either side, no autoplay.
function testimonialCarousel(items, o = {}) {
  return widget('testimonial-carousel', {
    skin: 'default', layout: 'image_inline', alignment: 'center', slides_per_view: '1', slides_to_scroll: '1',
    slides: items.map(([q, n, p]) => ({ _id: id(), content: q, name: n, title: p, image: { url: '', id: '' } })),
    show_arrows: 'yes', pagination: '', autoplay: '', loop: 'yes', speed: 500, space_between: px(0),
    content_color: C.body, ...typo('content_typography', SANS, 'clamp(18px, 2vw, 21px)', 400, { lh: 1.6 }),
    name_color: C.green, ...typo('name_typography', SANS, 16, 700, { lh: 1.5 }),
    title_color: C.body, ...typo('title_typography', SANS, 16, 400, { lh: 1.5 }),
    arrows_size: px(18), arrows_color: C.green,
    custom_css: `selector .swiper-slide { padding: 0 72px; box-sizing: border-box; }
selector .elementor-testimonial__content { max-width: 720px; margin: 0 auto; }
selector .elementor-testimonial__text { min-height: ${o.minH || 102}px; text-wrap: pretty; }
selector .elementor-testimonial__footer { margin-top: 16px; justify-content: center; }
selector .elementor-testimonial__cite { flex-direction: row; gap: 6px; }
selector .elementor-testimonial__cite .elementor-testimonial__title { font-style: normal; }
selector .elementor-testimonial__cite .elementor-testimonial__title::before { content: "· " !important; }
selector .elementor-swiper-button { width: 44px; height: 44px; border-radius: 50%; border: 1px solid ${C.green}; background: #fff; color: ${C.green}; display: flex; align-items: center; justify-content: center; transition: background .15s, color .15s; }
selector .elementor-swiper-button svg { fill: currentColor; }
selector .elementor-swiper-button:hover { background: ${C.green}; color: #fff; }
selector .elementor-swiper-button-prev { left: 0; } selector .elementor-swiper-button-next { right: 0; }
selector .elementor-swiper-button { top: 50%; transform: translateY(-50%); margin: 0; }
@media (max-width: 767px) { selector .swiper-slide { padding: 0 54px; } selector .elementor-testimonial__text { min-height: 0; } selector .elementor-testimonial__cite { flex-direction: column; gap: 0; } selector .elementor-testimonial__cite .elementor-testimonial__title::before { content: none !important; } }`,
  });
}

/* --------------------------------------------------------------- header */
function header(m, menus) {
  const navCommon = {
    align_items: 'center', pointer: 'none',
    ...typo('menu_typography', SANS, 15, 700, { lh: 1.2, ls: 0.03 }),
    color_menu_item: C.white, color_menu_item_hover: C.pink, color_menu_item_active: C.pink,
    padding_horizontal_menu_item: px(0), padding_vertical_menu_item: px(13), menu_space_between: px(30),
  };
  return [
    container({
      content_width: 'boxed', boxed_width: px(1152), flex_direction: 'row', flex_wrap: 'nowrap',
      flex_justify_content: 'space-between', flex_align_items: 'center', flex_gap: gap(20), flex_gap_mobile: gap(10),
      padding: box(10, 24, 10, 24), padding_mobile: box(10, 16, 10, 16),
      background_background: 'classic', background_color: C.green,
      sticky: 'top', sticky_on: ['desktop', 'laptop', 'tablet', 'mobile'], z_index: 50, css_classes: 'sg-header',
    }, [
      container({
        content_width: 'full', width: cs('auto'), width_laptop: cs('auto'), width_tablet: cs('auto'), width_mobile: cs('auto'), _flex_size: 'none',
        flex_direction: 'row', flex_align_items: 'center', flex_gap: gap(12), padding: box(0), html_tag: 'a', link: link('/'),
      }, [
        image(m.logo, { size: 'full', settings: { _element_width: 'initial', _element_custom_width: px(52), _flex_size: 'none' },
          css: 'selector img { width: 52px; height: 52px; background: #fff; border-radius: 50%; padding: 7px; object-fit: contain; display: block; }' }),
        heading('Roland Stafford<br>Golf School', 'p', 14, { color: C.white, ls: 0.03, lh: 1.3, settings: { _element_width: 'auto' } }),
      ]),
      widget('nav-menu', {
        menu: menus.main, layout: 'horizontal', ...navCommon, dropdown: 'none', _flex_size: 'none',
        ...hideOn('laptop', 'tablet', 'mobile'),
      }),
      container({
        content_width: 'full', width: cs('auto'), width_laptop: cs('auto'), width_tablet: cs('auto'), width_mobile: cs('auto'), _flex_size: 'none',
        flex_direction: 'row', flex_align_items: 'center', flex_gap: gap(10), padding: box(0),
      }, [
        button(PHONE, TEL, 'red', { settings: {
          typography_letter_spacing: px(0.08, 'em'), typography_font_size: px(14), text_padding: box(13, 18, 13, 18), border_border: 'none',
          hover_color: C.green, button_background_hover_color: C.white,
        } }),
        widget('nav-menu', {
          menu: menus.mobile, layout: 'dropdown', toggle: 'burger', toggle_align: 'right', full_width: 'stretch',
          toggle_color: C.white, toggle_color_hover: C.pink, toggle_background_color: 'rgba(0,0,0,0)', toggle_size: px(26),
          toggle_border_width: px(0), toggle_border_radius: px(0),
          ...typo('dropdown_typography', SANS, 13, 700, { lh: 1.2, ls: 0.03 }),
          color_dropdown_item: C.white, background_color_dropdown_item: C.green,
          color_dropdown_item_hover: C.pink, background_color_dropdown_item_hover: C.green,
          color_dropdown_item_active: C.pink, background_color_dropdown_item_active: C.green,
          padding_horizontal_dropdown_item: px(24), padding_vertical_dropdown_item: px(16),
          dropdown_divider_border: 'solid', dropdown_divider_color: 'rgba(255,255,255,0.18)', dropdown_divider_width: px(1),
          dropdown_top_distance: px(14),
          ...hideOn('desktop'),
          custom_css: 'selector .elementor-menu-toggle { width: 44px; height: 44px; }\nselector nav.elementor-nav-menu--dropdown { padding-bottom: 12px; background: ' + C.green + '; }',
        }),
      ]),
    ], false),
    // Schools strip (desktop only)
    container({
      content_width: 'full', flex_direction: 'row', flex_justify_content: 'center', padding: box(0),
      background_background: 'classic', background_color: C.white, border_border: 'solid', border_width: box(0, 0, 1, 0), border_color: C.border,
      ...hideOn('laptop', 'tablet', 'mobile'),
    }, [widget('nav-menu', {
      menu: menus.schools, layout: 'horizontal', align_items: 'center', dropdown: 'none', pointer: 'underline', animation_line: 'none',
      ...typo('menu_typography', SANS, 14, 700, { lh: 1.2, ls: 0.04 }),
      color_menu_item: C.green, color_menu_item_hover: C.green, color_menu_item_active: C.green,
      pointer_color_menu_item_hover: C.red, pointer_color_menu_item_active: C.red, pointer_width: px(2),
      padding_horizontal_menu_item: px(0), padding_vertical_menu_item: px(17), menu_space_between: cs('clamp(24px, 5vw, 72px)'),
      custom_css: 'selector .elementor-nav-menu--main .elementor-item:after { bottom: 0; }',
    })]),
  ];
}

/* ----------------------------------------------------- contact band + footer */
function contactBand() {
  const chip = (label, url) => button(label, url || '', 'outline', { settings: {
    typography_font_size: px(16), typography_font_weight: '400', typography_letter_spacing: px(0, 'em'), typography_line_height: px(1.6, 'em'),
    button_text_color: C.white, border_color: 'rgba(255,255,255,0.4)', border_radius: box(22), text_padding: box(7, 20, 7, 20),
    hover_color: url ? C.green : C.white, button_background_hover_color: url ? C.white : 'rgba(0,0,0,0)', button_hover_border_color: 'rgba(255,255,255,0.4)',
    custom_css: `selector .elementor-button { white-space: normal; text-wrap: balance; text-align: center; ${url ? '' : 'cursor: default;'} }`,
  } });
  return [
    // Hills + golf pin (drawn with CSS, see kit custom CSS .sg-hills)
    container({ content_width: 'full', padding: box(0), background_background: 'classic', background_color: C.white, css_classes: 'sg-hills-wrap' },
      [container({ content_width: 'full', padding: box(0), css_classes: 'sg-hills', _attributes: 'aria-hidden|true' })]),
    container({
      content_width: 'boxed', boxed_width: px(1152), flex_direction: 'column', flex_align_items: 'center', flex_gap: gap(0),
      padding: box(24, 24, 0, 24), background_background: 'classic', background_color: C.green,
      custom_css: 'selector { padding-bottom: clamp(48px, 6vw, 72px); }',
    }, [
      heading('Call to book your school', 'h2', 24, { family: SERIF, weight: 500, style: 'italic', color: C.white, align: 'center', ls: 0, lh: 1.4 }),
      heading(PHONE, 'p', 'clamp(40px, 6vw, 68px)', { color: C.white, align: 'center', ls: 0, lh: 1.2, link: TEL,
        settings: { _margin: box(2, 0, 16, 0), custom_css: `selector .elementor-heading-title { white-space: nowrap; } selector a:hover { color: ${C.pink}; }` } }),
      row([chip(EMAIL, `mailto:${EMAIL}`), chip(ADDRESS), chip('School Hours are 9am to 3pm')], { gap: 12, justify: 'center' }),
      button('Contact us', URL.contact, 'pill', { align: 'center', margin: box(26, 0, 0, 0) }),
    ], false),
  ];
}

function footer(menus) {
  return [
    ...contactBand(),
    container({
      content_width: 'boxed', boxed_width: px(1152), flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(32, 6),
      flex_justify_content: 'space-between', flex_align_items: 'center', padding: box(22, 24, 22, 24),
      background_background: 'classic', background_color: C.greenDark,
    }, [
      text('© 2026 Roland Stafford Golf School · Since 1981', { color: C.white, size: 13, lh: 1.5, pSpace: 0, settings: { _element_width: 'auto', typography_letter_spacing: px(0.03, 'em') } }),
      widget('nav-menu', {
        menu: menus.footer, layout: 'horizontal', dropdown: 'none', pointer: 'none', align_items: 'center',
        ...typo('menu_typography', SANS, 13, 700, { lh: 1.2, ls: 0.03 }),
        color_menu_item: C.white, color_menu_item_hover: C.pink, color_menu_item_active: C.white,
        padding_horizontal_menu_item: px(0), padding_vertical_menu_item: px(15), menu_space_between: px(24),
        custom_css: 'selector .elementor-nav-menu { flex-wrap: wrap; }',
      }),
    ], false),
  ];
}

// Site-wide CSS for the kit (Site Settings > Custom CSS): textures, hills, hero overlay.
function kitCss() {
  const topo = fs.readFileSync(path.join(__dirname, 'topo.css.txt'), 'utf8').trim();
  const hills = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 120' preserveAspectRatio='none'%3E%3Cpath d='M0 70C200 10 400 110 640 50C860 0 1040 80 1200 40V120H0Z' fill='%231d6a50'/%3E%3Cpath d='M0 95C260 40 480 120 760 70C960 35 1100 90 1200 75V120H0Z' fill='%230c3f30'/%3E%3C/svg%3E\")";
  const pin = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='72' viewBox='0 0 36 72'%3E%3Cellipse cx='7' cy='69' rx='7' ry='2.5' fill='%2307261c'/%3E%3Crect x='6' y='0' width='2' height='68' rx='1' fill='%2333423b'/%3E%3Cpath d='M8 2L34 10.5L8 19Z' fill='%23b3261e'/%3E%3C/svg%3E\")";
  return `/* Roland Stafford Golf School: site-wide styles (textures, hills, hero overlay) */
:root { --sg-topo: ${topo}; }
.e-con.sg-topo { background-image: var(--sg-topo); }
.e-con.sg-topo-fade { background-image: radial-gradient(ellipse 620px 300px at 50% 260px, rgba(243,244,241,.96) 0%, rgba(243,244,241,.88) 50%, rgba(243,244,241,0) 100%), var(--sg-topo); }
.e-con.sg-hero { position: relative; overflow: hidden; }
.e-con.sg-hero::before { content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none; display: block !important; opacity: 1 !important;
  background: linear-gradient(180deg, rgba(6,22,16,.82) 0%, rgba(6,22,16,.38) 38%, rgba(6,22,16,.38) 60%, rgba(6,22,16,.86) 100%), linear-gradient(90deg, rgba(6,22,16,.45) 0%, rgba(6,22,16,0) 65%); }
.e-con.sg-hero > .e-con-inner { position: relative; z-index: 2; }
.e-con.sg-hero-light::before { background: linear-gradient(180deg, rgba(6,22,16,.6) 0%, rgba(6,22,16,.18) 40%, rgba(6,22,16,.12) 65%, rgba(6,22,16,.45) 100%), linear-gradient(90deg, rgba(6,22,16,.5) 0%, rgba(6,22,16,0) 60%) !important; }
.e-con.sg-hero > .elementor-background-slideshow { z-index: 0; }
.e-con.sg-hero-plain { background-image: repeating-linear-gradient(115deg, rgba(255,255,255,.022) 0 70px, rgba(0,0,0,.028) 70px 140px); }
.e-con.sg-hero-plain::before { display: none !important; }
.sg-hills-wrap { padding-top: clamp(36px, 5vw, 56px) !important; }
.e-con.sg-hills { position: relative; height: clamp(60px, 9vw, 110px); margin-bottom: -2px; background: ${hills} no-repeat 0 0 / 100% 100%; }
.e-con.sg-hills::after { content: ""; position: absolute; left: 68%; bottom: 66%; width: 36px; height: 72px; background: ${pin} no-repeat 0 0 / 36px 72px; margin-left: -6px; }
[id] { scroll-margin-top: 96px; }
.elementor-widget-text-editor p:last-child { margin-bottom: 0; }
.elementor-widget-text-editor a { color: ${C.green}; text-decoration: underline; text-underline-offset: 3px; }
.elementor-widget-text-editor a:hover { color: ${C.red}; }
@media (prefers-reduced-motion: reduce) { .elementor-ken-burns { animation: none !important; transform: none !important; } }
`;
}

// Elementor Site Settings (Default Kit)
const kitSettings = (m) => ({
  system_colors: [
    { _id: 'primary', title: 'Green', color: C.green }, { _id: 'secondary', title: 'Red', color: C.red },
    { _id: 'text', title: 'Body text', color: C.body }, { _id: 'accent', title: 'Red', color: C.red },
  ],
  custom_colors: [
    { _id: 'sggreendk', title: 'Green dark (footer)', color: C.greenDark }, { _id: 'sghill', title: 'Green hill', color: C.hill },
    { _id: 'sgredhov', title: 'Red hover', color: C.redHover }, { _id: 'sgpink', title: 'Pink hover', color: C.pink },
    { _id: 'sggrey', title: 'Grey section', color: C.grey }, { _id: 'sgborder', title: 'Border', color: C.border },
    { _id: 'sgbordst', title: 'Border strong', color: C.borderStrong }, { _id: 'sgslate', title: 'Blue-gray (quote band, facts strip)', color: C.slate }, { _id: 'sgwhite', title: 'White', color: C.white },
  ],
  system_typography: [
    { _id: 'primary', title: 'Headings', typography_typography: 'custom', typography_font_family: SANS, typography_font_weight: '700' },
    { _id: 'secondary', title: 'Eyebrow (serif italic)', typography_typography: 'custom', typography_font_family: SERIF, typography_font_weight: '500', typography_font_style: 'italic' },
    { _id: 'text', title: 'Body', typography_typography: 'custom', typography_font_family: SANS, typography_font_weight: '400' },
    { _id: 'accent', title: 'Buttons', typography_typography: 'custom', typography_font_family: SANS, typography_font_weight: '700' },
  ],
  body_color: C.body, ...typo('body_typography', SANS, 16, 400, { lh: 1.85 }),
  link_normal_color: C.green, link_hover_color: C.red,
  h1_color: C.green, h2_color: C.green, h3_color: C.green, h4_color: C.green, h5_color: C.green, h6_color: C.green,
  ...typo('h1_typography', SANS, undefined, 300), ...typo('h2_typography', SANS, undefined, 700), ...typo('h3_typography', SANS, undefined, 700),
  body_background_background: 'classic', body_background_color: C.white,
  container_width: px(1152), container_padding: box(0), space_between_widgets: gap(0),
  viewport_laptop: 1079, active_breakpoints: ['viewport_mobile', 'viewport_tablet', 'viewport_laptop'],
  site_name: 'Roland Stafford Golf School', site_description: 'Golf schools that teach rhythm and tempo. Windham, New York, since 1981.',
  site_logo: m.logo, site_favicon: m.logo,
  global_image_lightbox: '',
  custom_css: kitCss(),
});

const pageSettings = { hide_title: 'yes', template: 'elementor_header_footer' };

module.exports = {
  C, SANS, SERIF, PHONE, TEL, EMAIL, ADDRESS, REVIEW, URL, SHADOW,
  id, px, cs, sz, box, gap, link, shadow, typo, container, widget, hideOn, fa,
  band, stack, row, grid, card, ruled, eyebrow, heading, H1, H2, H3, rule, text, button, btn, image, framed, circle, list,
  sectionHead, pageHero, dateTile, dateGroup, titledCard, redBanner, quoteBand, testimonial, testimonialCarousel,
  header, footer, contactBand, kitSettings, kitCss, pageSettings,
};

// Responsive gap: desktop / tablet / mobile in px (the design's clamp() gaps, stepped)
module.exports.rgap = (key, d, t, m) => ({ [key]: gap(d), [`${key}_tablet`]: gap(t), [`${key}_mobile`]: gap(m) });

// Two columns that wrap on small screens (each flex 1 1 basis)
module.exports.split = (a, b, o = {}) => row([
  container({ content_width: 'full', flex_direction: 'column', padding: box(0), flex_gap: gap(0), custom_css: `selector { flex: ${o.a || '1 1 320px'}; min-width: 0; }` }, Array.isArray(a) ? a : [a]),
  container({ content_width: 'full', flex_direction: 'column', padding: box(0), flex_gap: gap(0), custom_css: `selector { flex: ${o.b || '1 1 320px'}; min-width: 0; }` }, Array.isArray(b) ? b : [b]),
], { align: o.align || 'center', justify: 'center', settings: { ...(o.reverse ? { flex_wrap: 'wrap-reverse' } : {}), ...module.exports.rgap('flex_gap', o.gap || 80, 48, 32) } });
// "Free | Bring your own foursome..." row: big red figure + text
module.exports.offer = (big, body, last = false, o = {}) => container({
  container_type: 'grid', content_width: 'full', padding: box(18, 0, 18, 0),
  grid_columns_grid: cs(`${o.w || 96}px minmax(0, 1fr)`), grid_columns_grid_tablet: cs(`${o.w || 96}px minmax(0, 1fr)`), grid_columns_grid_mobile: cs(`${o.wM || 76}px minmax(0, 1fr)`),
  grid_rows_grid: cs('auto'), grid_gaps: gap(20), grid_align_items: 'center',
  ...(last ? {} : { border_border: 'solid', border_width: box(0, 0, 1, 0), border_color: C.border }),
}, [heading(big, 'p', o.size || 34, { color: C.red, ls: 0, lh: 1, sizeM: o.sizeM || 28 }), text(body, { lh: 1.6, pSpace: 0 })]);
// Small print
module.exports.note = (html, o = {}) => text(html, { size: 14, lh: 1.7, pSpace: 8, ...o });
