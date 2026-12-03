// One-time setup of a blank WordPress install for the Brightside build:
// Elementor (wordpress.org) + Hello Elementor theme, pretty permalinks, site title/tagline,
// Elementor SVG uploads, sample content removed, search engines discouraged (staging).
//   WP_URL=... STATE=state.json node tools/setup-site.cjs
const { chromium } = require('playwright');
const SITE = process.env.WP_URL;

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ storageState: process.env.STATE });
  const p = await ctx.newPage();
  p.setDefaultTimeout(180000);
  p.on('dialog', (d) => d.accept());

  // Theme: Hello Elementor (wp.updates ajax, same call the Themes screen makes)
  await p.goto(`${SITE}/wp-admin/theme-install.php?search=hello-elementor`, { waitUntil: 'load' });
  console.log('theme install:', await p.evaluate(async () => {
    const fd = new FormData();
    fd.append('action', 'install-theme'); fd.append('slug', 'hello-elementor'); fd.append('_ajax_nonce', wp.updates.ajaxNonce);
    const j = await (await fetch(ajaxurl, { method: 'POST', body: fd })).json();
    return j.success ? 'installed' : JSON.stringify(j.data).slice(0, 160);
  }));
  await p.goto(`${SITE}/wp-admin/themes.php`, { waitUntil: 'load' });
  const act = await p.evaluate(() => document.querySelector('.theme[data-slug="hello-elementor"] a.activate')?.getAttribute('href'));
  if (act) { await p.goto(new URL(act, `${SITE}/wp-admin/`).href, { waitUntil: 'load' }); }
  console.log('theme active:', await p.evaluate(async () => (await (await fetch('/wp-json/wp/v2/themes?status=active', { headers: { 'X-WP-Nonce': await (await fetch('/wp-admin/admin-ajax.php?action=rest-nonce')).text() } })).json()).map((t) => t.stylesheet).join()));

  // Plugin: Elementor (REST installs from wordpress.org and activates)
  console.log('elementor:', await p.evaluate(async () => {
    const h = { 'X-WP-Nonce': await (await fetch('/wp-admin/admin-ajax.php?action=rest-nonce')).text(), 'Content-Type': 'application/json' };
    const ex = await (await fetch('/wp-json/wp/v2/plugins/elementor/elementor', { headers: h })).json();
    if (ex.plugin) {
      if (ex.status === 'active') return 'already active';
      return (await (await fetch('/wp-json/wp/v2/plugins/elementor/elementor', { method: 'POST', headers: h, body: JSON.stringify({ status: 'active' }) })).json()).status;
    }
    const j = await (await fetch('/wp-json/wp/v2/plugins', { method: 'POST', headers: h, body: JSON.stringify({ slug: 'elementor', status: 'active' }) })).json();
    return j.status || JSON.stringify(j).slice(0, 200);
  }));

  // Permalinks: /%postname%/
  await p.goto(`${SITE}/wp-admin/options-permalink.php`, { waitUntil: 'load' });
  await p.evaluate(() => { const r = document.querySelector('input[name="selection"][value="/%postname%/"]'); r.checked = true; r.click(); document.querySelector('#permalink_structure').value = '/%postname%/'; });
  await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.click('#submit')]);
  console.log('permalinks:', await p.evaluate(() => document.querySelector('#permalink_structure')?.value));

  // Site settings, sample content, search visibility
  console.log('settings:', await p.evaluate(async () => {
    const h = { 'X-WP-Nonce': await (await fetch('/wp-admin/admin-ajax.php?action=rest-nonce')).text(), 'Content-Type': 'application/json' };
    const out = [];
    const s = await (await fetch('/wp-json/wp/v2/settings', { method: 'POST', headers: h, body: JSON.stringify({ title: 'Brightside', description: 'The Movement for People Who Love Clean Energy' }) })).json();
    out.push(s.title);
    for (const [t, id] of [['pages', 2], ['posts', 1], ['pages', 3]]) {
      const r = await fetch(`/wp-json/wp/v2/${t}/${id}?force=true`, { method: 'DELETE', headers: h });
      out.push(`${t}/${id}:${r.status}`);
    }
    return out.join(' ');
  }));
  await p.goto(`${SITE}/wp-admin/options-reading.php`, { waitUntil: 'load' });
  await p.evaluate(() => { document.querySelector('#blog_public').checked = true; });
  await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.click('#submit')]);
  console.log('discourage search engines:', await p.isChecked('#blog_public'));

  // Elementor: allow SVG uploads (needed for the FA6 icon SVGs)
  await p.goto(`${SITE}/wp-admin/admin.php?page=elementor-settings`, { waitUntil: 'load' });
  const sel = await p.$('select[name="elementor_unfiltered_files_upload"]');
  if (sel) {
    // The field sits in a hidden settings tab; set it and submit the form directly.
    await Promise.all([p.waitForNavigation({ waitUntil: 'load' }), p.evaluate(() => {
      const el = document.querySelector('select[name="elementor_unfiltered_files_upload"]');
      el.value = '1'; HTMLFormElement.prototype.submit.call(el.form); // the form has a field named "submit"
    })]);
  }
  await p.goto(`${SITE}/wp-admin/admin.php?page=elementor-settings`, { waitUntil: 'load' });
  console.log('svg uploads:', await p.evaluate(() => document.querySelector('select[name="elementor_unfiltered_files_upload"]')?.value ?? 'setting not found'));
  await ctx.storageState({ path: process.env.STATE });
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
