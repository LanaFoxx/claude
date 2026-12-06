// Deploys the Stafford Golf site through the Elementor editor (so Elementor validates the data and
// regenerates CSS). Usage:
//   WP_URL=... STATE=state.json PREP=prep.json node deploy.cjs [kit] [chrome] [page-slug ...]
// "kit" = Site Settings (colors, fonts, breakpoints, custom CSS); "chrome" = header + footer templates.
// No args = everything.
const { chromium } = require('playwright');
const fs = require('fs');
const L = require('./lib.cjs');

const SITE = process.env.WP_URL || 'https://staging165.dreamweb.digital';
const prep = JSON.parse(fs.readFileSync(process.env.PREP, 'utf8'));
const md = (slug) => {
  const x = prep.media[slug];
  if (!x) throw new Error(`Missing media ${slug}`);
  return { id: x.id, url: x.url, alt: x.alt, source: 'library' };
};
const m = {
  logo: md('stafford-golf-school-logo'), firstTee: md('windham-golf-club-first-tee'), sunset: md('windham-golf-club-clubhouse-sunset'),
  pitching: md('golf-school-pitching-range'), clubhouse: md('windham-golf-club-clubhouse'),
  teach1: md('teaching-method-grip'), teach2: md('teaching-method-posture'), teach3: md('teaching-method-lesson'),
  westPoint: md('west-point-instructors-susan-stafford'), women: md('womens-golf-school-class'), women2: md('womens-golf-school-class-2'),
  foursome: md('foursome-special-golf-school'), watercolor: md('roland-stafford-watercolor-golf-bag'), demo: md('driving-range-demonstration'),
  classHarvey: md('golf-school-class-harvey'), classKeith: md('golf-school-class-keith-joe-tommy-tom'), classRon: md('golf-school-class-ron-al-pat-jim-tom'),
  playing: md('playing-lesson-on-course'), autumn: md('windham-golf-club-autumn-green'), panorama: md('windham-golf-club-panorama'),
  windhamLogo: md('windham-mountain-club-the-course-logo'), pga: md('pga-professional-logo'),
  rolandPortrait: md('roland-stafford-portrait'), rolandSwing: md('roland-stafford-golf-swing'),
  parentClass: md('parent-child-golf-class'), parentFamily: md('parent-child-golf-family'), susanProfile: md('susan-stafford-profile'),
  proRon: md('golf-pro-ron-milenko'), proColin: md('golf-pro-colin-fraser'), proHarvey: md('golf-pro-harvey-bostic'), panoramaWide: md('windham-golf-club-panorama-wide'), classAnn: md('golf-school-class-ann-barbara-diane-jennie'),
  courseSign: md('windham-golf-club-the-course-sign'), ninthHole: md('windham-golf-club-scenic-9th-hole'), womenBeth: md('womens-golf-school-class-beth-karin-patricia-sue'),
  sunsetBright: md('windham-golf-club-clubhouse-sunset-bright'), sandTrap: md('parent-child-golf-school-sand-trap-lesson'),
};
const menus = { main: String(prep.menus['Main Menu']), mobile: String(prep.menus['Mobile Menu']), schools: String(prep.menus['Schools Menu']), footer: String(prep.menus['Footer Menu']) };

const SLUGS = ['home', 'teaching-method', 'windham-golf-club', 'golf-school-day', 'womens-golf-schools', 'parent-child-golf-school', 'golf-professionals', 'roland-stafford', 'sweet-shot', 'contact'];
const args = process.argv.slice(2);
const want = (key) => args.length === 0 || args.includes(key);

async function findOrCreateTemplate(p, type, title) {
  await p.goto(`${SITE}/wp-admin/edit.php?post_type=elementor_library&tabs_group=theme&elementor_library_type=${type}`, { waitUntil: 'domcontentloaded' });
  const existing = await p.evaluate(async (title) => {
    const r = await fetch('/wp-json/wp/v2/elementor_library?per_page=100&status=any&search=' + encodeURIComponent(title) + '&_fields=id,title', { headers: { 'X-WP-Nonce': wpApiSettings.nonce } });
    return (await r.json()).find((t) => t.title.rendered === title)?.id;
  }, title);
  if (existing) return existing;
  const nonce = (await p.content()).match(/name="action" value="elementor_new_post">\s*<input type="hidden" name="_wpnonce" value="([0-9a-f]+)"/)[1];
  await p.goto(`${SITE}/wp-admin/edit.php?action=elementor_new_post&post_type=elementor_library&template_type=${type}&post_data%5Bpost_title%5D=${encodeURIComponent(title)}&_wpnonce=${nonce}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  return Number(new URL(p.url()).searchParams.get('post'));
}

async function openEditor(p, postId) {
  await p.goto(`${SITE}/wp-admin/post.php?post=${postId}&action=elementor`, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.elementor && window.$e && elementor.documents?.getCurrent?.()?.container, null, { timeout: 180000 });
  await p.waitForTimeout(2500);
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

async function saveKit(p, settings) {
  return p.evaluate(async (settings) => {
    const kitId = elementor.config.kit_id;
    await $e.run('panel/global/open');
    const kit = elementor.documents.get(kitId);
    $e.run('document/elements/settings', { container: kit.container, settings, options: { external: true } });
    await $e.run('document/save/update', { document: kit, force: true });
    return kitId;
  }, settings);
}

async function setConditions(p, postId, conditions) {
  const wanted = conditions.map((c) => [c.type, c.name, c.sub_name, c.sub_id].filter(Boolean).join('/'));
  const current = await p.evaluate(async (id) => (await (await fetch(`/wp-json/wp/v2/elementor_library/${id}?context=edit&_fields=meta`, { headers: { 'X-WP-Nonce': elementorCommon.config.rest?.nonce || window.wpApiSettings?.nonce } })).json()).meta?._elementor_conditions || [], postId);
  if (JSON.stringify(current) === JSON.stringify(wanted)) return 'already set';
  return p.evaluate((conditions) => new Promise((resolve, reject) => {
    elementorCommon.ajax.addRequest('pro_theme_builder_save_conditions', { data: { conditions }, success: () => resolve('ok'), error: (e) => reject(new Error(JSON.stringify(e))) }, true);
  }), conditions);
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ storageState: process.env.STATE, viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(180000); p.setDefaultNavigationTimeout(180000);
  p.on('dialog', (d) => d.accept());
  await p.goto(`${SITE}/wp-admin/`, { waitUntil: 'domcontentloaded' });

  if (want('kit')) {
    await openEditor(p, prep.pages.home);
    console.log('kit', await saveKit(p, L.kitSettings(m)));
  }
  if (want('chrome')) {
    const entireSite = [{ type: 'include', name: 'general', sub_name: '', sub_id: '' }];
    for (const [type, title, els] of [['header', 'Stafford Header', L.header(m, menus)], ['footer', 'Stafford Footer', L.footer(menus)]]) {
      const tid = await findOrCreateTemplate(p, type, title);
      await openEditor(p, tid);
      console.log(type, tid, 'elements:', await replaceContent(p, els), '| conditions:', await setConditions(p, tid, entireSite));
    }
  }
  for (const slug of SLUGS) {
    if (!want(slug)) continue;
    const def = require(`./pages/${slug}.cjs`);
    const pid = prep.pages[slug];
    await openEditor(p, pid);
    console.log(slug, pid, 'elements:', await replaceContent(p, def.build(m), L.pageSettings));
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
