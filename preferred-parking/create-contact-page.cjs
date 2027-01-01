// Builds the Contact Us page (/contact-us/) around the HubSpot form Stephanie built.
// The banner is cloned from the FAQ page so it matches the other interior pages.
//   STATE=... FAQ_JSON=faq-1129.json node create-contact-page.cjs
const { chromium } = require('playwright'); const fs = require('fs');
const SITE = 'https://public.preferredparking.com';
const RED = '#B91A1B';
const HUBSPOT = `<script src="https://js.hsforms.net/forms/embed/52240717.js" defer></script>
<div class="hs-form-frame" data-region="na1" data-form-id="1d58dfc2-2f0d-4a99-a77a-4fd8e8422c7d" data-portal-id="52240717"></div>`;

const id = () => Math.random().toString(16).slice(2, 9);
const px = (size) => ({ unit: 'px', size, sizes: [] });
const box = (t, r, b, l) => ({ unit: 'px', top: String(t), right: String(r), bottom: String(b), left: String(l), isLinked: false });
const gap = (n) => ({ unit: 'px', size: n, column: String(n), row: String(n) });
const widget = (widgetType, settings) => ({ id: id(), elType: 'widget', widgetType, settings, elements: [] });
const container = (settings, elements) => ({ id: id(), elType: 'container', isInner: false, settings, elements });
const reId = (e) => ({ ...e, id: id(), elements: (e.elements || []).map(reId) });

function banner(faqTop) {
  const b = reId(JSON.parse(JSON.stringify(faqTop)));
  const heads = [];
  (function walk(e) { if (e.widgetType === 'heading') heads.push(e); (e.elements || []).forEach(walk); })(b);
  heads[0].settings.title = 'Contact';
  heads[1].settings.title = 'Us';
  return b;
}

const contactItem = (icon, text, url) => ({ _id: id(), text, selected_icon: { value: icon, library: icon.startsWith('far') ? 'fa-regular' : 'fa-solid' }, link: { url, is_external: '', nofollow: '' } });

function content() {
  const left = container({
    content_width: 'full', flex_direction: 'column', width: { unit: '%', size: 38 }, width_tablet: { unit: '%', size: 100 },
    flex_gap: gap(22), padding: box(10, 0, 0, 0),
  }, [
    widget('heading', {
      title: `Let's Talk <span style="color:${RED}">Parking</span>`, header_size: 'h2',
      typography_typography: 'custom', typography_font_family: 'Bebas Neue', typography_font_weight: '500',
      typography_font_size: px(64), typography_font_size_tablet: px(54), typography_font_size_mobile: px(46),
      typography_line_height: { unit: 'em', size: 1, sizes: [] }, title_color: '#111111',
    }),
    widget('text-editor', {
      editor: '<p>Your parking asset should work as hard as you do. Tell us a little about your property and our team will reach out to schedule a 15-minute consultation on how Preferred Parking Service can improve operations, increase revenue, and maximize your property\'s potential.</p>',
      text_color: '#444444', typography_typography: 'custom', typography_font_size: px(17), typography_line_height: { unit: 'em', size: 1.65, sizes: [] },
    }),
    container({ content_width: 'full', flex_direction: 'row', flex_gap: gap(16), padding: box(6, 0, 6, 0) }, [
      ['Since 1961', 'Family-owned experience'], ['240+', 'Locations across the Southeast'],
    ].map(([big, small]) => container({
      content_width: 'full', flex_direction: 'column', flex_gap: gap(2), width: { unit: '%', size: 50 },
      background_background: 'classic', background_color: '#FFFFFF', border_radius: box(12, 12, 12, 12), padding: box(18, 18, 18, 18),
      border_border: 'solid', border_width: box(0, 0, 0, 4), border_color: RED,
    }, [
      widget('heading', { title: big, header_size: 'div', title_color: '#111111', typography_typography: 'custom', typography_font_family: 'Bebas Neue', typography_font_weight: '500', typography_font_size: px(36), typography_line_height: { unit: 'em', size: 1, sizes: [] } }),
      widget('text-editor', { editor: `<p>${small}</p>`, text_color: '#555555', typography_typography: 'custom', typography_font_size: px(14), typography_line_height: { unit: 'em', size: 1.4, sizes: [] } }),
    ]))),
    widget('heading', { title: 'Prefer to call or email?', header_size: 'h3', title_color: '#111111', typography_typography: 'custom', typography_font_family: 'Bebas Neue', typography_font_weight: '500', typography_font_size: px(30), _margin: box(8, 0, 0, 0) }),
    widget('icon-list', {
      icon_list: [
        contactItem('fas fa-phone-alt', 'National: (800) 313-7275', 'tel:+18003137275'),
        contactItem('fas fa-phone-alt', 'Charlotte: (704) 375-6014', 'tel:+17043756014'),
        contactItem('far fa-envelope', 'info@preferredparking.com', 'mailto:info@preferredparking.com'),
      ],
      space_between: px(14), icon_color: RED, icon_size: px(18), text_color: '#222222', text_color_hover: RED,
      icon_typography_typography: 'custom', icon_typography_font_size: px(17), icon_typography_font_weight: '500', text_indent: px(10),
    }),
  ]);
  const right = container({
    content_width: 'full', flex_direction: 'column', width: { unit: '%', size: 62 }, width_tablet: { unit: '%', size: 100 },
    background_background: 'classic', background_color: '#FFFFFF', border_radius: box(18, 18, 18, 18),
    box_shadow_box_shadow_type: 'yes', box_shadow_box_shadow: { horizontal: 0, vertical: 18, blur: 50, spread: 0, color: 'rgba(0,0,0,0.10)' },
    border_border: 'solid', border_width: box(6, 0, 0, 0), border_color: RED,
    padding: box(34, 36, 30, 36), padding_mobile: box(22, 14, 18, 14),
  }, [widget('html', { html: HUBSPOT })]);
  return container({
    content_width: 'boxed', boxed_width: px(1240), flex_direction: 'row', flex_direction_tablet: 'column', flex_align_items: 'flex-start',
    flex_gap: gap(56), background_background: 'classic', background_color: '#F4F4F4',
    padding: box(90, 40, 100, 40), padding_tablet: box(70, 30, 80, 30), padding_mobile: box(50, 16, 60, 16),
  }, [left, right]);
}

(async () => {
  const faq = JSON.parse(fs.readFileSync(process.env.FAQ_JSON, 'utf8'));
  const elements = [banner(faq.els[0]), content()];
  const b = await chromium.launch(); const ctx = await b.newContext({ storageState: process.env.STATE, viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
  p.on('dialog', (d) => d.accept());
  await p.goto(`${SITE}/wp-admin/`, { waitUntil: 'domcontentloaded' });
  const page = await p.evaluate(async () => {
    const h = { 'X-WP-Nonce': wpApiSettings.nonce, 'Content-Type': 'application/json' };
    const ex = await (await fetch('/wp-json/wp/v2/pages?slug=contact-us&status=publish,draft,private&_fields=id,link,status', { headers: h })).json();
    if (ex.length) return ex[0];
    const j = await (await fetch('/wp-json/wp/v2/pages', { method: 'POST', headers: h, body: JSON.stringify({ title: 'Contact Us', slug: 'contact-us', status: 'publish' }) })).json();
    return { id: j.id, link: j.link, status: j.status };
  });
  console.log('page', page);
  await p.goto(`${SITE}/wp-admin/post.php?post=${page.id}&action=elementor`, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.elementor && window.$e && elementor.documents?.getCurrent?.()?.container, null, { timeout: 180000 });
  await p.waitForTimeout(3000);
  console.log('saved', await p.evaluate(async (els) => {
    const doc = elementor.documents.getCurrent();
    $e.run('document/elements/settings', { container: doc.container, settings: { hide_title: 'yes', template: 'default' }, options: { external: true } });
    $e.run('document/elements/empty', { force: true });
    els.forEach((model, at) => $e.run('document/elements/create', { container: doc.container, model, options: { at, edit: false } }));
    await $e.run('document/save/publish');
    return doc.container.children.length;
  }, elements));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
