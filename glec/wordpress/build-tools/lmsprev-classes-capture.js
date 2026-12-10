// Snapshot the redesigned Moodle pages from the local review copy into a static, click-through preview.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const OUT = path.join(__dirname, 'lmsprev-classes');
const BASE = 'http://localhost:8080';
const PAGES = [
  { file: 'class-commercial.html', user: 'demo.student', url: '/lms/course/view.php?id=95', label: 'HLG-DD-C-OL Commercial Design' },
  { file: 'class-ca-ol.html', user: 'demo.student', url: '/lms/course/view.php?id=90', label: 'CA-OL Conditioned Air Exam Prep' },
  { file: 'class-ca-tabs.html', user: 'demo.student', url: '/lms/course/view.php?id=86', label: 'CA-TABs for the CA Reference Books' },
  { file: 'class-sos-app.html', user: 'demo.student', url: '/lms/course/view.php?id=16', label: 'SOS-APP Application Overview' },
  { file: 'class-mold-ceu.html', user: 'demo.student', url: '/lms/course/view.php?id=100', label: 'EPA-MOLD-CEU (2025)' },
  { file: 'class-code-2024-ceu.html', user: 'demo.student', url: '/lms/course/view.php?id=105', label: '2024-CODE-CHANGES-CEU (2025)' },
  { file: 'class-code-2021-ceu.html', user: 'demo.student', url: '/lms/course/view.php?id=104', label: '2021-CODE-CHANGES-CEU (2025)' },
  { file: 'class-code-2018-ceu.html', user: 'demo.student', url: '/lms/course/view.php?id=103', label: '2018-CODE-CHANGES-CEU (2025)' },
  { file: 'class-helix-ceu.html', user: 'demo.student', url: '/lms/course/view.php?id=101', label: 'HELIX-SIZING-CEU (2025)' },
  { file: 'class-flex-duct-ceu.html', user: 'demo.student', url: '/lms/course/view.php?id=102', label: 'FLEX-DUCT-CEU (2025)' },
];
const KNOWN = { '/lms/course/view.php?id=81': 'license-class.html', '/lms/course/view.php?id=99': 'index.html' };
const assetMap = new Map();
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

async function fetchAsset(req, url) {
  if (assetMap.has(url)) return assetMap.get(url);
  const r = await req.get(url).catch(() => null);
  if (!r || !r.ok()) { assetMap.set(url, ''); return ''; }
  const buf = await r.body();
  const ct = (r.headers()['content-type'] || '').split(';')[0];
  const ext = (url.match(/\.(woff2?|ttf|svg|png|jpe?g|gif|webp)(\?|$)/i) || [])[1] ||
    ({ 'font/woff2': 'woff2', 'font/woff': 'woff', 'image/svg+xml': 'svg', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'application/font-woff': 'woff', 'application/x-font-ttf': 'ttf' }[ct] || 'bin');
  const name = 'assets/' + crypto.createHash('md5').update(url).digest('hex').slice(0, 12) + '.' + ext.toLowerCase();
  fs.writeFileSync(path.join(OUT, name), buf);
  assetMap.set(url, name); return name;
}

(async () => {
  const b = await chromium.launch();
  const contexts = {};
  for (const u of ['demo.student']) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(BASE + '/lms/login/index.php'); await p.fill('#username', u); await p.fill('#password', 'DemoStudent#2026');
    await Promise.all([p.waitForNavigation(), p.click('#loginbtn')]);
    contexts[u] = { ctx, p };
  }
  const urlToFile = {};
  for (const pg of PAGES) urlToFile[pg.url] = pg.file; Object.assign(urlToFile, KNOWN);

  for (const pg of PAGES) {
    const { ctx, p } = contexts[pg.user];
    await p.goto(BASE + pg.url, { waitUntil: 'networkidle' });
    await p.evaluate(() => {
      const v = document.querySelector('.gp-content .videofile');
      if (v) v.outerHTML = '<div class="gp-still"><img src="assets/lesson-still.jpg" alt="Module 8 lesson video"><button type="button" class="gp-still__play" aria-label="Play video (preview: shows what happens when a video ends)"><svg width="34" height="34" viewBox="0 0 24 24" fill="#fff"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z"/></svg></button></div>';
      document.querySelectorAll('.gc-defaultcontent').forEach(e => e.remove());
    });
    const data = await p.evaluate(() => ({
      css: [...document.querySelectorAll('link[rel="stylesheet"]')].map(l => l.href),
      html: document.documentElement.outerHTML,
    }));
    // Inline CSS, downloading every url(...) it references (fonts, icons).
    let css = '';
    for (const href of data.css) {
      const r = await ctx.request.get(href); if (!r.ok()) continue;
      let t = await r.text();
      const urls = [...new Set([...t.matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map(m => m[2]).filter(u => !u.startsWith('data:')))];
      for (const u of urls) {
        const abs = new URL(u, href).href;
        if (!abs.startsWith(BASE)) continue;
        const local = await fetchAsset(ctx.request, abs);
        if (local) t = t.split(u).join(local);
      }
      css += '\n' + t;
    }
    let html = data.html;
    // Strip scripts, external stylesheets, preload hints.
    html = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<link[^>]+rel="(stylesheet|preload|shortcut icon|icon)"[^>]*>/gi, '').replace(/<noscript>[\s\S]*?<\/noscript>/gi, '');
    // Replace the video player with the real lesson still and a play button that triggers the "Up next" screen.
    // Images in the HTML.
    for (const m of [...html.matchAll(/(src|poster)="([^"]+)"/g)]) {
      const abs = m[2].replace(/&amp;/g, '&');
      if (!abs.startsWith(BASE) || abs.includes('lesson-still')) continue;
      const local = await fetchAsset(ctx.request, abs);
      html = html.split(m[2]).join(local || '');
    }
    // Links: captured pages point at each other; everything else is inert in the preview.
    html = html.replace(/href="([^"]*)"/g, (all, h) => {
      const u = h.replace(/&amp;/g, '&').replace(BASE, '');
      if (urlToFile[u]) return `href="${urlToFile[u]}"`;
      if (/mod\/videofile\/view\.php\?id=1657/.test(u)) return 'href="lesson.html"';
      if (/^#/.test(h)) return all;
      if (/^mailto:|^tel:/.test(h)) return all;
      if (/\/my\/?$/.test(u)) return 'href="overview.html"';
      return 'href="#" data-preview-link';
    });
    // Preview banner + small helpers.
    const nav = '<a href="overview.html">My courses</a><a href="index.html">Class in progress</a><a href="lesson.html">Video lesson with playlist</a><a href="complete.html">Class complete, certificate ready</a><a href="classes.html" aria-current="page">All classes</a>';
    const banner = `<div class="lp-banner" role="note"><b>Design preview</b><span>New GLEC course area, shown with a sample student. Videos and buttons are not live in this preview.</span><nav aria-label="Preview pages">${nav}</nav></div>`;
    html = html.replace(/<body([^>]*)>/, `<body$1>${banner}`);
    const extraCss = fs.readFileSync(path.join(__dirname, 'lmsprev-extra.css'), 'utf8');
    html = html.replace('</head>', `<style>${css}\n${extraCss}</style></head>`);
    html = html.replace('</body>', `<script>${fs.readFileSync(path.join(__dirname, 'lmsprev-extra.js'), 'utf8')}</script></body>`);
    html = html.replace(/<title>[^<]*<\/title>/, `<title>GLEC course area preview: ${pg.label}</title>`);
    fs.writeFileSync(path.join(OUT, pg.file), '<!DOCTYPE html>\n' + html.replace(/^<!DOCTYPE html>/i, ''));
    console.log(pg.file, Math.round(html.length / 1024) + 'KB');
  }
  await b.close();
  console.log('assets', assetMap.size);
})();
