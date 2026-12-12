// Deploys the Cabrera-Torres Law Firm site to WordPress through the Elementor editor (so Elementor validates
// the data and regenerates CSS). Usage:
//   WP_URL=... STATE=playwright-state.json PREP=prep.json node deploy.cjs [chrome] [menu] [<page-or-post-slug> ...] [pages] [posts] [seo] [unassign:<id>,<id>]
// "chrome" = header + footer templates, "menu" = rebuild the main menu from the pages, "seo" = Yoast fields for the
// selected pages/posts (all when none selected). No args = everything.
const { chromium } = require('playwright');
const fs = require('fs');
const L = require('./lib.cjs');

const SITE = process.env.WP_URL;
if (!SITE) throw new Error('Set WP_URL');
const prep = JSON.parse(fs.readFileSync(process.env.PREP, 'utf8'));
const md = (f) => {
  const x = prep.media[f];
  if (!x || !x.id) throw new Error(`Missing media ${f}`);
  return { id: x.id, url: x.source_url, alt: '', source: 'library' };
};
const media = {
  logo: md('cabrera-torres-law-firm-logo-rose.webp'), emblem: md('cabrera-torres-law-firm-monogram-rose.webp'), pattern: md('cabrera-torres-law-art-deco-pattern-seamless.png'),
  jennifer: md('jennifer-cabrera-torres-personal-injury-attorney-norcross-ga.webp'),
  area_mva: md('car-accident-lawyer-norcross-ga.webp'), area_dog: md('dog-bite-lawyer-georgia.webp'), area_fall: md('slip-and-fall-lawyer-georgia.webp'),
  post_car: md('what-to-do-after-a-car-crash-georgia.webp'), post_dog: md('georgia-dog-bite-law-explained.webp'), post_fall: md('store-slip-and-fall-premises-liability.webp'),
  jenDesk: md('jennifer-cabrera-torres-attorney-office-portrait.webp'), jenDeskCut: md('jennifer-cabrera-torres-attorney-desk-cutout.webp'), jenCreamCut: md('jennifer-cabrera-torres-cream-dress-cutout.webp'), jenArms: md('jennifer-cabrera-torres-attorney-black-dress.webp'),
  jenSuit: md('jennifer-cabrera-torres-cabrera-torres-law-founder.webp'), jenDress: md('jennifer-cabrera-torres-managing-partner.webp'),
  // homepage-v2
  logoDark: md('cabrera-torres-law-firm-logo-dark.webp'), logoLight: md('cabrera-torres-law-firm-logo-light.webp'),
  // PageSpeed: a 482px logo (2x of its 241px slot) and the 768px hero background for tablet/phone.
  logoLight482: md('cabrera-torres-law-firm-logo-light-482.webp'),
  heroJenNatural: md('jennifer-cabrera-torres-cream-dress-natural-hero.webp'), jenHeadshot: md('jennifer-cabrera-torres-headshot.webp'),
  // Jen's association / award emblems (Nov 12)
  awardStateBar: md('cabrera-torres-state-bar-of-georgia.webp'), awardGtla: md('cabrera-torres-georgia-trial-lawyers-association-member-2024.webp'),
  awardBestGeorgia: md('cabrera-torres-best-of-georgia-2024-honorable-mention.webp'), awardBestGwinnett: md('cabrera-torres-best-of-gwinnett-2023.webp'),
  awardNtlTop40: md('cabrera-torres-national-trial-lawyers-top-40-under-40.webp'), awardMdaf: md('cabrera-torres-million-dollar-advocates-forum.webp'), // Jen: the most important one // Jen (Nov 7): "less AI" hero photo
  officeMd: (() => { const o = md('cabrera-torres-law-firm-office-norcross-ga.webp'); return { ...o, url: o.url.replace(/\.webp$/, '-768x334.webp') }; })(),
  office: md('cabrera-torres-law-firm-office-norcross-ga.webp'), heroJen: md('jennifer-cabrera-torres-personal-injury-lawyer-hero.webp'),
  storyJen: md('jennifer-cabrera-torres-attorney-story-portrait.webp'), heroJenReal: md('jennifer-cabrera-torres-cream-dress-hero-portrait.webp'), jenDeskPortrait: md('jennifer-cabrera-torres-attorney-desk-portrait.webp'), // heroJenReal = Jen's own retouched version (Markup)
  jenTealCut: md('jennifer-cabrera-torres-attorney-teal-suit-cutout.webp'), jenTealClean: md('jennifer-cabrera-torres-teal-suit-portrait-cutout.webp'),
  // Jen's Markup photos (Nov 1)
  jenArms2: md('jennifer-cabrera-torres-arms-crossed-portrait.webp'), jenDeskWide: md('jennifer-cabrera-torres-attorney-desk-portrait-wide.webp'), jenSeated: md('jennifer-cabrera-torres-seated-portrait.webp'),
  jenApproach: md('jennifer-cabrera-torres-our-approach-portrait.webp'), jenContact: md('jennifer-cabrera-torres-contact-portrait.webp'), jenTealPractice: md('jennifer-cabrera-torres-teal-suit-practice-cutout.webp'), jenProfileCut: md('jennifer-cabrera-torres-cream-dress-profile-cutout.webp'), jenIvoryCut: md('jennifer-cabrera-torres-ivory-dress-testimonials-cutout.webp'), jenProfile: md('jennifer-cabrera-torres-attorney-cream-dress-profile.webp'), jenStudio: md('jennifer-cabrera-torres-founder-studio-portrait.webp'), jenWindow: md('jennifer-cabrera-torres-attorney-office-window.webp'), litJen: md('jennifer-cabrera-torres-trial-attorney-georgia.webp'),
};
// Fail loudly on an unknown media key: Elementor would otherwise save an empty image and show its placeholder.
const m = new Proxy(media, {
  get(t, k) {
    if (typeof k === 'string' && !(k in t) && !['then', 'toJSON', 'constructor'].includes(k)) throw new Error(`Unknown media key: ${k}`);
    return t[k];
  },
});

const PAGE_SLUGS = ['home', 'about', 'our-approach', 'meet-jennifer', 'practice-areas', 'case-results', 'testimonials', 'faq', 'blog', 'contact'];
// SITE_LANG=es builds the Spanish site: the same pages translated (i18n/), as children of the /es/ page.
const ESL = process.env.SITE_LANG === 'es';
const I = require('./i18n/translate.cjs');
const EN_PAGES = PAGE_SLUGS.map((s) => require(`./pages/${s}.cjs`));
const PAGES = !ESL ? EN_PAGES : EN_PAGES.filter((d) => I.PAGES[d.slug]).map((d) => ({
  ...d, enSlug: d.slug, slug: I.PAGES[d.slug].slug, title: I.PAGES[d.slug].title, seo: I.PAGES[d.slug].seo, child: d.slug !== 'home',
  build: (m) => I.translate(d.build(m)),
}));
const POSTS = ESL ? [] : require('./posts.cjs');
// Meta ad landing pages + thank-you page (English only, Elementor Canvas, noindex).
if (!ESL) PAGES.push(...require('./pages/lp.cjs').pages);
// SEO keyword pages (seo/content/*.json), noindex until the client approves them (SEO_PUBLISH=1 to index).
PAGES.push(...require('./pages/seo.cjs').load(ESL ? 'es' : 'en').map((d) => (ESL ? { ...d, build: (m) => I.translate(d.build(m)) } : d)));
// Main menu order (labels from homepage-v2). A leading "/" means a custom link instead of a page.
const MENU = ESL ? I.MENU : [['About', 'about'], ['Cases We Handle', 'practice-areas', [['Truck & 18-Wheeler Accidents', '/truck-accident-lawyer/'], ['Car Accidents', '/car-accident-lawyer/'], ['Slip & Fall', '/slip-and-fall-lawyer/'], ['Wrongful Death', '/wrongful-death-lawyer/'], ['Gwinnett County', '/gwinnett-county-personal-injury-lawyer/'], ['All Cases We Handle', '/practice-areas/']]], ['Results', 'case-results'], ['Our Approach', 'our-approach'], ['Testimonials', 'testimonials'], ['Contact', 'contact']];

const args = process.argv.slice(2);
const selected = (def) => args.includes(def.slug) || (def.enSlug && args.includes(def.enSlug)) || args.includes(def.type === 'post' ? 'posts' : 'pages');
const anyDocs = [...PAGES, ...POSTS].some(selected);
const want = (key) => args.length === 0 || args.includes(key);
const wantDoc = (def) => args.length === 0 || selected(def) || (args.includes('seo') && !anyDocs);
const restNonce = () => window.wpApiSettings?.nonce || window.elementorCommon?.config?.rest?.nonce;

async function ensurePage(p, def) {
  // Spanish pages live under the /es/ page; look them up by slug *and* parent so they never collide with English ones.
  const parent = ESL ? (def.child ? await esHomeId(p) : 0) : undefined;
  return p.evaluate(async ([def, parent, nonceFn]) => {
    const h = { 'X-WP-Nonce': eval(`(${nonceFn})`)(), 'Content-Type': 'application/json' };
    const pq = parent === null ? '' : `&parent=${parent}`;
    const ex = await (await fetch(`/wp-json/wp/v2/pages?slug=${def.slug}${pq}&status=publish,draft,private&_fields=id,link`, { headers: h })).json();
    if (ex.length) return ex[0];
    const body = { title: def.title, slug: def.slug, status: 'publish', template: def.template || 'elementor_header_footer', ...(parent ? { parent } : {}) };
    const r = await fetch('/wp-json/wp/v2/pages', { method: 'POST', headers: h, body: JSON.stringify(body) });
    const j = await r.json();
    if (!j.id) throw new Error(`Creating page ${def.slug} failed: ${JSON.stringify(j).slice(0, 200)}`);
    return { id: j.id, link: j.link };
  }, [{ slug: def.slug, title: def.title, template: def.template }, parent === undefined ? null : parent, restNonce.toString()]);
}
let esHome;
async function esHomeId(p) {
  if (!esHome) esHome = (await ensurePage(p, PAGES.find((d) => d.enSlug === 'home'))).id;
  return esHome;
}
// The Spanish menu is its own WordPress menu, found (or created) by name.
async function esMenuId(p) {
  return p.evaluate(async (nonceFn) => {
    const h = { 'X-WP-Nonce': eval(`(${nonceFn})`)(), 'Content-Type': 'application/json' };
    const all = await (await fetch('/wp-json/wp/v2/menus?per_page=100&_fields=id,name', { headers: h })).json();
    const hit = all.find((x) => x.name === 'Main Menu ES');
    if (hit) return hit.id;
    const j = await (await fetch('/wp-json/wp/v2/menus', { method: 'POST', headers: h, body: JSON.stringify({ name: 'Main Menu ES' }) })).json();
    if (!j.id) throw new Error('Creating the Spanish menu failed: ' + JSON.stringify(j).slice(0, 200));
    return j.id;
  }, restNonce.toString());
}

async function ensurePost(p, def, featured) {
  return p.evaluate(async ([def, featured, nonceFn]) => {
    const h = { 'X-WP-Nonce': eval(`(${nonceFn})`)(), 'Content-Type': 'application/json' };
    // Fetch all categories: a search for a name with "&" ("Slip & fall") returns nothing on some hosts.
    const cats = await (await fetch('/wp-json/wp/v2/categories?per_page=100&_fields=id,name', { headers: h })).json();
    // WordPress returns names HTML-encoded ("Slip &amp; fall"), so decode before comparing.
    const decode = (t) => { const el = document.createElement('textarea'); el.innerHTML = t; return el.value; };
    let cat = cats.find((c) => decode(c.name).toLowerCase() === def.category.toLowerCase())?.id;
    if (!cat) {
      const made = await (await fetch('/wp-json/wp/v2/categories', { method: 'POST', headers: h, body: JSON.stringify({ name: def.category }) })).json();
      cat = made.id || made.data?.term_id; // term_exists error still carries the existing id
    }
    const body = { title: def.title, slug: def.slug, status: 'publish', excerpt: def.excerpt, categories: [cat], featured_media: featured, template: 'elementor_header_footer' };
    const ex = await (await fetch(`/wp-json/wp/v2/posts?slug=${def.slug}&status=publish,draft,private&_fields=id`, { headers: h })).json();
    const r = await fetch(`/wp-json/wp/v2/posts${ex.length ? '/' + ex[0].id : ''}`, { method: 'POST', headers: h, body: JSON.stringify(body) });
    const j = await r.json();
    if (!j.id) throw new Error(`Saving post ${def.slug} failed: ${JSON.stringify(j).slice(0, 200)}`);
    return { id: j.id, link: j.link };
  }, [{ slug: def.slug, title: def.title, excerpt: def.excerpt, category: def.category }, featured, restNonce.toString()]);
}

// Rebuild the main menu as page links (so WordPress marks the current page and links follow slug changes).
async function rebuildMenu(p, menuId, pageIds) {
  return p.evaluate(async ([menuId, items, nonceFn]) => {
    const h = { 'X-WP-Nonce': eval(`(${nonceFn})`)(), 'Content-Type': 'application/json' };
    const old = await (await fetch(`/wp-json/wp/v2/menu-items?menus=${menuId}&per_page=100&_fields=id`, { headers: h })).json();
    for (const it of old) await fetch(`/wp-json/wp/v2/menu-items/${it.id}?force=true`, { method: 'DELETE', headers: h });
    const out = [];
    let order = 0;
    for (const [title, id, kids] of items) {
      const item = typeof id === 'string' ? { type: 'custom', url: id } : { type: 'post_type', object: 'page', object_id: id };
      const r = await (await fetch('/wp-json/wp/v2/menu-items', { method: 'POST', headers: h, body: JSON.stringify({ title, menus: menuId, menu_order: ++order, status: 'publish', ...item }) })).json();
      out.push(r.url);
      // Dropdown items (custom links) under this one.
      for (const [kt, ku] of kids || []) {
        const k = await (await fetch('/wp-json/wp/v2/menu-items', { method: 'POST', headers: h, body: JSON.stringify({ title: kt, menus: menuId, menu_order: ++order, parent: r.id, status: 'publish', type: 'custom', url: location.origin + ku }) })).json();
        out.push('  ' + k.url);
      }
    }
    return out;
  }, [menuId, pageIds, restNonce.toString()]);
}

async function findOrCreateTemplate(p, type, title) {
  await p.goto(`${SITE}/wp-admin/edit.php?post_type=elementor_library&tabs_group=theme&elementor_library_type=${type}`, { waitUntil: 'domcontentloaded' });
  const existing = await p.evaluate(async (title) => {
    const r = await fetch('/wp-json/wp/v2/elementor_library?per_page=100&status=any&search=' + encodeURIComponent(title) + '&_fields=id,title', { headers: { 'X-WP-Nonce': wpApiSettings.nonce } });
    return (await r.json()).find((t) => t.title.rendered === title)?.id;
  }, title);
  if (existing) return existing;
  // Same URL Elementor's own "Add New" uses. The form lives in a <script type="text/template">.
  const nonce = (await p.content()).match(/name="action" value="elementor_new_post">\s*<input type="hidden" name="_wpnonce" value="([0-9a-f]+)"/)[1];
  await p.goto(`${SITE}/wp-admin/edit.php?action=elementor_new_post&post_type=elementor_library&template_type=${type}&post_data%5Bpost_title%5D=${encodeURIComponent(title)}&_wpnonce=${nonce}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  return Number(new URL(p.url()).searchParams.get('post'));
}

async function openEditor(p, postId) {
  await p.goto(`${SITE}/wp-admin/post.php?post=${postId}&action=elementor`, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.elementor && window.$e && elementor.documents?.getCurrent?.()?.container, null, { timeout: 180000 });
  await p.waitForTimeout(3000);
}

async function replaceContent(p, elements, pageSettings) {
  return p.evaluate(async ([elements, pageSettings]) => {
    const doc = elementor.documents.getCurrent();
    if (pageSettings) $e.run('document/elements/settings', { container: doc.container, settings: pageSettings, options: { external: true } });
    $e.run('document/elements/empty', { force: true });
    elements.forEach((model, at) => $e.run('document/elements/create', { container: doc.container, model, options: { at, edit: false } }));
    await $e.run('document/save/publish');
    const count = (els) => els.reduce((n, e) => n + 1 + count(e.elements || []), 0);
    return count(doc.container.model.get('elements').toJSON());
  }, [elements, pageSettings]);
}

async function setConditions(p, postId, conditions) {
  // WordPress reports "unchanged" meta as a failed save, so skip when already applied.
  const wanted = conditions.map((c) => [c.type, c.name, c.sub_name, c.sub_id].filter(Boolean).join('/'));
  const current = () => p.evaluate(async (id) => (await (await fetch(`/wp-json/wp/v2/elementor_library/${id}?context=edit&_fields=meta`, { headers: { 'X-WP-Nonce': elementorCommon.config.rest?.nonce || window.wpApiSettings?.nonce } })).json()).meta?._elementor_conditions || [], postId);
  if (JSON.stringify(await current()) === JSON.stringify(wanted)) return 'already set';
  // The save can lose a race with the document publish that just ran, so verify and retry.
  for (let attempt = 1; attempt <= 4; attempt++) {
    await p.waitForTimeout(2500);
    await p.evaluate((conditions) => new Promise((resolve, reject) => {
      elementorCommon.ajax.addRequest('pro_theme_builder_save_conditions', {
        data: { conditions }, success: resolve, error: (e) => reject(new Error(JSON.stringify(e))),
      }, true);
    }), conditions);
    await p.waitForTimeout(1500);
    if (JSON.stringify(await current()) === JSON.stringify(wanted)) return `ok (attempt ${attempt})`;
  }
  throw new Error(`Conditions for ${postId} did not save`);
}

// Yoast's Elementor integration keeps its fields in a hidden #yoast-form and saves them with the document.
async function setYoast(p, seo) {
  return p.evaluate(async (seo) => {
    const form = document.getElementById('yoast-form');
    if (!form) throw new Error('Yoast form not found in the Elementor editor');
    const set = (name, v) => { const el = form.querySelector(`[name="${name}"]`); if (!el) throw new Error(`Missing Yoast field ${name}`); el.value = v; };
    set('yoast_wpseo_title', seo.title);
    set('yoast_wpseo_metadesc', seo.description);
    set('yoast_wpseo_focuskw', seo.focus);
    // Ad landing / thank-you pages stay out of search results (and the sitemap).
    const ni = form.querySelector('[name="yoast_wpseo_meta-robots-noindex"]'); if (ni) ni.value = seo.noindex ? '1' : '0';
    const body = new FormData(form);
    body.set('action', 'wpseo_elementor_save');
    const r = await fetch(window.ajaxurl || '/wp-admin/admin-ajax.php', { method: 'POST', body, credentials: 'same-origin' });
    return `${r.status} ${(await r.text()).slice(0, 120)}`;
  }, seo);
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ storageState: process.env.STATE, viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  p.on('dialog', (d) => d.accept());
  await p.goto(`${SITE}/wp-admin/`, { waitUntil: 'domcontentloaded' });
  const out = {};

  // Take older theme-builder headers/footers off the site (kept as templates, just unassigned).
  const unassign = args.find((a) => a.startsWith('unassign:'));
  if (unassign) {
    for (const tid of unassign.slice(9).split(',').map(Number)) {
      await openEditor(p, tid);
      console.log('unassigned template', tid, await setConditions(p, tid, []));
    }
  }

  if (want('chrome')) {
    const entireSite = [{ type: 'include', name: 'general', sub_name: '', sub_id: '' }];
    let chrome = [['header', 'Cabrera Torres Header', L.header(m, prep.menu.id)], ['footer', 'Cabrera Torres Footer', L.footer(m)]];
    let conds = entireSite;
    if (ESL) {
      // Spanish header/footer: shown on the /es/ page and every page under it (more specific than "entire site").
      const home = await esHomeId(p); const menu = await esMenuId(p);
      conds = [{ type: 'include', name: 'singular', sub_name: 'page', sub_id: String(home) }, { type: 'include', name: 'singular', sub_name: 'child_of', sub_id: String(home) }];
      chrome = [['header', 'Cabrera Torres Header ES', I.translate(L.header(m, menu))], ['footer', 'Cabrera Torres Footer ES', I.translate(L.footer(m))]];
    }
    for (const [type, title, els] of chrome) {
      const tid = await findOrCreateTemplate(p, type, title);
      await openEditor(p, tid);
      console.log(type, tid, 'elements saved:', await replaceContent(p, els), '| conditions:', await setConditions(p, tid, conds));
      out[type] = tid;
    }
  }

  for (const def of [...PAGES, ...POSTS]) {
    if (!wantDoc(def)) continue;
    await p.goto(`${SITE}/wp-admin/`, { waitUntil: 'domcontentloaded' });
    const doc = def.type === 'post' ? await ensurePost(p, def, m[def.imageKey].id) : await ensurePage(p, def);
    await openEditor(p, doc.id);
    if (args.length === 0 || selected(def)) console.log(def.slug, doc.id, 'elements saved:', await replaceContent(p, def.build(m), def.pageSettings || L.pageSettings));
    if (want('seo') && def.seo) console.log(def.slug, 'yoast:', await setYoast(p, def.seo));
    out[def.slug] = doc;
  }

  if (want('menu')) {
    await p.goto(`${SITE}/wp-admin/`, { waitUntil: 'domcontentloaded' });
    const ids = [];
    for (const [label, slug, kids] of MENU) ids.push([label, slug.startsWith('/') ? slug : (await ensurePage(p, PAGES.find((d) => d.slug === slug || d.enSlug === slug))).id, kids]);
    console.log('menu:', (await rebuildMenu(p, ESL ? await esMenuId(p) : prep.menu.id, ids)).join(' '));
  }
  fs.writeFileSync(process.env.PREP.replace('prep.json', ESL ? 'deployed-es.json' : 'deployed.json'), JSON.stringify(out, null, 1));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
