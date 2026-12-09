// One-time WordPress setup for the Stafford Golf build: uploads the WebP media (with alt text),
// creates the pages, menus and front page, and sets pretty permalinks. Idempotent.
//   WP_URL=... STATE=state.json MEDIA_DIR=dir PREP=prep.json node setup.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SITE = process.env.WP_URL || 'https://staging165.dreamweb.digital';
const MEDIA_DIR = process.env.MEDIA_DIR;

const PAGES = [
  ['home', 'Home'], ['teaching-method', 'Teaching Method'], ['windham-golf-club', 'Windham Golf Club'],
  ['golf-school-day', 'Golf School Day'], ['womens-golf-schools', "Women's Schools"], ['parent-child-golf-school', 'Parent/Child Schools'],
  ['golf-professionals', 'Golf Professionals'], ['roland-stafford', 'Roland Stafford'], ['sweet-shot', 'Sweet Shot'], ['contact', 'Contact'],
];
// [label, page slug | absolute/relative URL]
const MENUS = {
  'Main Menu': [['Teaching Method', 'teaching-method'], ['Windham Golf Club', 'windham-golf-club'], ['Golf Professionals', 'golf-professionals'], ['Sweet Shot', 'sweet-shot'], ['Contact', 'contact']],
  'Mobile Menu': [['Home', 'home'], ['Teaching Method', 'teaching-method'], ['Windham Golf Club', 'windham-golf-club'], ['Golf School Day', 'golf-school-day'], ["Women's Schools", 'womens-golf-schools'], ['Parent/Child', 'parent-child-golf-school'], ['Golf Professionals', 'golf-professionals'], ['Roland Stafford', 'roland-stafford'], ['Sweet Shot', 'sweet-shot'], ['Contact', 'contact']],
  'Schools Menu': [['Golf School Day', 'golf-school-day'], ["Women's Schools", 'womens-golf-schools'], ['Parent/Child Schools', 'parent-child-golf-school'], ['Location & Rates', '/windham-golf-club/#rates']],
  'Footer Menu': [['Teaching Method', 'teaching-method'], ['Roland Stafford', 'roland-stafford'], ['Golf Professionals', 'golf-professionals'], ['Windham Golf Club', 'windham-golf-club'], ['Golf School Day', 'golf-school-day'], ["Women's Schools", 'womens-golf-schools'], ['Parent/Child', 'parent-child-golf-school'], ['Sweet Shot', 'sweet-shot'], ['Contact', 'contact'], ['Facebook', 'https://www.facebook.com/profile.php?id=61574755847427']],
};

(async () => {
  const manifest = fs.readFileSync(path.join(MEDIA_DIR, 'manifest.tsv'), 'utf8').trim().split('\n').map((l) => l.split('\t'));
  const b = await chromium.launch();
  const ctx = await b.newContext({ storageState: process.env.STATE });
  const p = await ctx.newPage();
  p.setDefaultTimeout(120000);
  await p.goto(`${SITE}/wp-admin/`, { waitUntil: 'domcontentloaded' });
  const api = (method, url, body) => p.evaluate(async ([method, url, body]) => {
    const r = await fetch(url, { method, headers: { 'X-WP-Nonce': wpApiSettings.nonce, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text();
    try { return JSON.parse(t); } catch { return { status: r.status, text: t.slice(0, 300) }; }
  }, [method, url, body]);

  const prep = { media: {}, pages: {}, menus: {} };

  // Media
  const existing = await api('GET', '/wp-json/wp/v2/media?per_page=100&_fields=id,slug,source_url');
  for (const [file, , , alt] of manifest) {
    const slug = file.replace(/\.webp$/, '');
    let x = existing.find((e) => e.slug === slug);
    if (!x) {
      const b64 = fs.readFileSync(path.join(MEDIA_DIR, file)).toString('base64');
      x = await p.evaluate(async ([file, b64, alt]) => {
        const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const r = await fetch('/wp-json/wp/v2/media', { method: 'POST', headers: { 'X-WP-Nonce': wpApiSettings.nonce, 'Content-Disposition': `attachment; filename="${file}"`, 'Content-Type': 'image/webp' }, body: bin });
        const j = await r.json();
        if (!j.id) return { error: JSON.stringify(j).slice(0, 300) };
        await fetch(`/wp-json/wp/v2/media/${j.id}`, { method: 'POST', headers: { 'X-WP-Nonce': wpApiSettings.nonce, 'Content-Type': 'application/json' }, body: JSON.stringify({ alt_text: alt }) });
        return { id: j.id, slug: j.slug, source_url: j.source_url };
      }, [file, b64, alt]);
      if (x.error) throw new Error(`${file}: ${x.error}`);
      console.log('uploaded', file, x.id);
    }
    prep.media[slug] = { id: x.id, url: x.source_url, alt };
  }

  // Pages
  for (const [slug, title] of PAGES) {
    const ex = await api('GET', `/wp-json/wp/v2/pages?slug=${slug}&status=publish,draft&_fields=id,link`);
    const pg = ex[0] || await api('POST', '/wp-json/wp/v2/pages', { title, slug, status: 'publish', template: 'elementor_header_footer' });
    prep.pages[slug] = pg.id;
  }
  console.log('pages', prep.pages);

  // Settings: site identity, static front page, permalinks
  await api('POST', '/wp-json/wp/v2/settings', {
    title: 'Roland Stafford Golf School', description: 'Golf schools that teach rhythm and tempo. Windham, New York, since 1981.',
    show_on_front: 'page', page_on_front: prep.pages.home, timezone_string: 'America/New_York',
  });
  await p.goto(`${SITE}/wp-admin/options-permalink.php`, { waitUntil: 'domcontentloaded' });
  if (await p.$('input[name="selection"][value="/%postname%/"]')) {
    if (!(await p.isChecked('input[name="selection"][value="/%postname%/"]'))) {
      await p.check('input[name="selection"][value="/%postname%/"]');
      await Promise.all([p.waitForNavigation(), p.click('#submit')]);
      console.log('permalinks set to /%postname%/');
    }
  }
  await p.goto(`${SITE}/wp-admin/`, { waitUntil: 'domcontentloaded' });

  // Menus
  const allMenus = await api('GET', '/wp-json/wp/v2/menus?per_page=100&_fields=id,name');
  for (const [name, items] of Object.entries(MENUS)) {
    let menu = allMenus.find((x) => x.name === name);
    if (!menu) menu = await api('POST', '/wp-json/wp/v2/menus', { name });
    const cur = await api('GET', `/wp-json/wp/v2/menu-items?menus=${menu.id}&per_page=100&_fields=id`);
    for (const it of cur) await api('DELETE', `/wp-json/wp/v2/menu-items/${it.id}?force=true`);
    let order = 1;
    for (const [label, target] of items) {
      const body = prep.pages[target]
        ? { title: label, menus: menu.id, type: 'post_type', object: 'page', object_id: prep.pages[target], status: 'publish', menu_order: order++ }
        : { title: label, menus: menu.id, type: 'custom', url: target, status: 'publish', menu_order: order++, ...(/^https?:/.test(target) ? { target: '_blank' } : {}) };
      let r;
      for (let i = 0; i < 6; i++) { // some hosts intermittently refuse rapid menu writes; retry with a pause
        r = await api('POST', '/wp-json/wp/v2/menu-items', body);
        if (r.id) break;
        await p.waitForTimeout(2000 * (i + 1));
      }
      if (!r.id) throw new Error(`menu item ${label}: ${JSON.stringify(r).slice(0, 200)}`);
    }
    prep.menus[name] = menu.id;
  }
  console.log('menus', prep.menus);

  fs.writeFileSync(process.env.PREP, JSON.stringify(prep, null, 1));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
