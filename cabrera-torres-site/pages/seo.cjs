// SEO project (Dec 2026): 28 keyword pages (practice areas, Gwinnett cities, Spanish, Georgia law guides).
// Copy lives in seo/content/<n>-<slug>.json (shape in seo/CONTENT-SPEC.md); this file turns each into a page in
// the site design: hero + MDAF badge, article with a sticky call card, results, FAQ (FAQPage schema), related
// pages, and the contact form. Pages deploy as noindex until the client approves them (SEO_PUBLISH=1 lifts it).
const fs = require('fs');
const path = require('path');
const L = require('../lib.cjs');
const P = require('../parts.cjs');
const { results: RESULTS } = require('../content.json');
const PLAN = require('../seo/page-plan.json');
const { C, px, box, gap, auto, container, band, stack, eyebrow, heading, text, button } = L;

const DIR = path.join(__dirname, '..', 'seo', 'content');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Labels for "related" links: the plan's keyword (title-cased) for new pages, page names for existing ones.
const EXISTING = {
  '/': 'Home', '/practice-areas/': 'Cases We Handle', '/case-results/': 'Case Results', '/meet-jennifer/': 'Meet Jennifer',
  '/contact/': 'Contact Us', '/faq/': 'Personal Injury FAQ', '/our-approach/': 'Our Approach', '/testimonials/': 'Testimonials',
  '/truck-accidents-different/': 'Why Truck Accident Cases Are Different',
  '/first-7-days/': 'What to Do in the First 7 Days After a Crash', '/what-is-my-case-worth/': 'What Is My Injury Case Worth?',
  '/fell-in-a-store/': 'I Fell in a Store. Do I Have a Case?', '/georgia-dog-bite-law/': 'Georgia’s Dog Bite Law, Explained', '/contingency-fees/': 'How Contingency Fees Work',
  '/es/': 'Inicio', '/es/contacto/': 'Contacto', '/es/casos-que-manejamos/': 'Casos que manejamos', '/es/resultados/': 'Resultados',
  '/es/conozca-a-jennifer/': 'Conozca a Jennifer', '/es/preguntas-frecuentes/': 'Preguntas frecuentes',
};
const planPages = () => (PLAN.groups || []).flatMap((g) => g.pages);
const cap = (s) => s.replace(/(^|[\s/-])([a-z])/g, (a, b, c) => b + c.toUpperCase()).replace(/\bGa\b/, 'GA').replace(/\bAnd\b/g, 'and');
function labelFor(url, lang) {
  if (EXISTING[url]) return EXISTING[url];
  const own = fs.existsSync(DIR) && fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))).find((c) => c.url === url);
  if (own && own.eyebrow) return own.eyebrow;
  const pg = planPages().find((p) => p.url === url);
  if (pg) return lang === 'es' ? pg.kw.charAt(0).toUpperCase() + pg.kw.slice(1) : cap(pg.kw);
  return url.replace(/^\/|\/$/g, '').split('/').pop().replace(/-/g, ' ');
}

const T = {
  en: {
    callCard: 'Free case review', callText: 'Talk with Jennifer about what happened. We answer calls 24/7, and home visits are available.',
    callBtn: 'Request a free review', lang: 'Se habla español', results: 'Recent results', resultsNote: 'Prior results do not guarantee a similar outcome.',
    faq: 'Frequently asked questions', related: 'Related pages', addr: 'Office',
    fee: 'Attorney fees are contingent on recovery; case expenses are addressed separately under our written fee agreement.',
    disclaimer: 'This page is general information, not legal advice. Reading it does not create an attorney-client relationship.',
  },
  es: {
    callCard: 'Evaluación gratuita', callText: 'Hable con Jennifer sobre lo que pasó. Contestamos llamadas las 24 horas, y podemos visitarle en su casa.',
    callBtn: 'Solicitar evaluación gratuita', lang: 'Hablamos español', results: 'Resultados recientes', resultsNote: 'Los resultados anteriores no garantizan un resultado similar.',
    faq: 'Preguntas frecuentes', related: 'Páginas relacionadas', addr: 'Oficina',
    fee: 'Los honorarios del abogado dependen de que obtengamos una compensación; los gastos del caso se manejan por separado según nuestro acuerdo de honorarios por escrito.',
    disclaimer: 'Esta página es información general, no asesoría legal. Leerla no crea una relación abogado-cliente.',
  },
};

const para = (s, o = {}) => text(esc(s), { color: o.color || C.inkSoft, size: o.size || 17, lh: 1.75, settings: o.settings });
// Native Icon List widgets (editable in the Elementor panel), not hand-written list markup.
const bullets = (items) => P.plusList(items.map(esc), { cols: 1, size: 17, rowGap: 10, color: C.inkSoft });

// One real photo per page (library alt text is used): topical photos where the library has one, otherwise
// Jennifer or the office. Keyed by page number in the plan.
const IMG = {
  1: 'post_car', 2: 'litJen', 3: 'jenArms2', 4: 'jenDeskWide', 5: 'jenContact', 6: 'jenApproach', 7: 'area_mva', 8: 'jenDesk',
  9: 'jenDeskWide', 10: 'area_fall', 11: 'post_dog', 12: 'jenApproach', 13: 'jenContact', 14: 'office', 15: 'jenArms2', 16: 'litJen',
  17: 'office', 18: 'jenDesk', 19: 'jenContact', 20: 'post_fall', 21: 'area_mva', 22: 'post_car', 23: 'litJen', 24: 'area_fall',
  25: 'post_car', 26: 'jenDeskWide', 27: 'jenApproach', 28: 'jenArms2',
};
const figure = (m, pg) => L.image(m[IMG[pg.n] || 'office'], {
  size: 'large',
  settings: { _margin: box(14, 0, 10, 0), custom_css: 'selector img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; object-position: center 30%; }' },
});

function article(pg, m) {
  const kids = (pg.intro || []).slice(1).map((s) => para(s));
  for (const [i, s] of (pg.sections || []).entries()) {
    if (i === 1 && m) kids.push(figure(m, pg));
    kids.push(heading(esc(s.h2), 'h2', [34, 30, 26], C.ink, 'left', { lh: 1.2, settings: { _margin: box(28, 0, 0, 0) } }));
    (s.paragraphs || []).forEach((x) => kids.push(para(x)));
    if (s.bullets && s.bullets.length) kids.push(bullets(s.bullets));
    for (const sub of s.subsections || []) {
      kids.push(heading(esc(sub.h3), 'h3', [22, 21, 20], C.ink, 'left', { lh: 1.3, settings: { _margin: box(10, 0, 0, 0) } }));
      (sub.paragraphs || []).forEach((x) => kids.push(para(x)));
    }
  }
  return stack(kids, { gap: 18 });
}

function callCard(m, t) {
  return container({
    content_width: 'full', flex_direction: 'column', flex_gap: gap(16), padding: box(34, 30, 34, 30),
    background_background: 'classic', background_color: C.wood, border_border: 'solid', border_width: box(1), border_color: C.darkLine,
    position: 'sticky', custom_css: 'selector { position: sticky; top: 110px; } @media (max-width: 1024px) { selector { position: static; } }',
  }, [
    L.image(m.jenHeadshot, { settings: { _element_width: 'initial', _element_custom_width: px(96), custom_css: 'selector img { width: 96px; height: 96px; object-fit: cover; border-radius: 50%; display: block; }' }, align: 'left' }),
    heading(t.callCard, 'p', [24, 24, 22], C.ivory, 'left', { lh: 1.2, weight: 600 }),
    text(esc(t.callText), { color: C.ivory, size: 15, lh: 1.65 }),
    heading(L.PHONE, 'p', [30, 30, 28], C.rose, 'left', { weight: 600, lh: 1.1, ls: 0, link: L.TEL }),
    button(t.callBtn, '#contact-form', 'gold', { pad: box(16, 22, 16, 22), size: 13 }),
    text(t.lang, { color: C.rose, size: 13, lh: 1.4, weight: 600, ls: 0.1 }),
  ]);
}

function resultsBand(pg, t) {
  const rs = (pg.results || []).map((a) => RESULTS.find((r) => r.amount === a)).filter(Boolean);
  if (!rs.length) return [];
  return [band(C.nearBlack, [
    eyebrow(t.results, C.ivory, 'center', { size: 13, weight: 600, ls: 0.32, settings: { _margin: box(0, 0, 28, 0) } }),
    container({
      content_width: 'full', container_type: 'grid', grid_columns_grid: { unit: 'custom', size: `repeat(${Math.min(rs.length, 3)}, minmax(0,1fr))` },
      grid_columns_grid_tablet: px(1, 'fr'), grid_columns_grid_mobile: px(1, 'fr'), grid_rows_grid: auto, grid_rows_grid_tablet: auto, grid_rows_grid_mobile: auto, grid_gaps: gap(20), padding: box(0),
    }, rs.map((r) => P.resultNote(r))),
    text(t.resultsNote, { color: C.rose, size: 13, align: 'center', settings: { _margin: box(22, 0, 0, 0) } }),
  ], { pad: [80, 80], width: 1240 })];
}

function relatedBand(pg, t) {
  if (!pg.related || !pg.related.length) return [];
  return [band(C.light, [
    heading(t.related, 'h2', [28, 26, 24], C.ink, 'left', { lh: 1.2, settings: { _margin: box(0, 0, 20, 0) } }),
    L.iconList(pg.related.map((u) => [esc(labelFor(u, pg.lang)), u]), {
      inline: true, icon: 'fas fa-arrow-right', iconSize: 11, indent: 8, iconColor: C.wood, color: C.ink, hover: C.espMid, size: 16, weight: 500, space: 28, lh: 1.6,
      settings: { custom_css: 'selector .elementor-icon-list-items { row-gap: 14px; }' },
    }),
  ], { pad: [64, 52], width: 1240, settings: { border_border: 'solid', border_width: box(1, 0, 0, 0), border_color: C.hair } })];
}

// City pages (Angel, Dec 18): "Cases we handle in <City>" linking every case-type page, so each city page passes
// links to the case types; case-type pages link back to the Gwinnett hub through their related links (see load()).
const CITY = { 15: 'Lawrenceville', 16: 'Duluth', 17: 'Lilburn', 18: 'Peachtree Corners', 19: 'Snellville', 20: 'Buford', 21: 'Norcross' };
const CASE_TYPES = [
  ['Car Accidents', '/car-accident-lawyer/'], ['Truck & 18-Wheeler Accidents', '/truck-accident-lawyer/'],
  ['Motorcycle Accidents', '/motorcycle-accident-lawyer/'], ['Pedestrian Accidents', '/pedestrian-accident-lawyer/'],
  ['Bicycle Accidents', '/bicycle-accident-lawyer/'], ['Uber & Lyft Accidents', '/uber-lyft-accident-lawyer/'],
  ['Hit-and-Run Accidents', '/hit-and-run-accident-lawyer/'], ['Drunk Driving Accidents', '/drunk-driving-accident-lawyer/'],
  ['Uninsured Motorist Claims', '/uninsured-motorist-claims/'], ['Slip & Fall', '/slip-and-fall-lawyer/'],
  ['Dog Bites', '/dog-bite-lawyer/'], ['Wrongful Death', '/wrongful-death-lawyer/'], ['Catastrophic Injuries', '/catastrophic-injury-lawyer/'],
];
const HUB = '/gwinnett-county-personal-injury-lawyer/';
function cityCasesBand(pg) {
  const city = CITY[pg.n];
  if (!city) return [];
  return [band(C.ivory, [
    heading(`Cases We Handle in ${city}`, 'h2', [28, 26, 24], C.ink, 'left', { lh: 1.2, settings: { _margin: box(0, 0, 20, 0) } }),
    L.iconList(CASE_TYPES, {
      inline: true, icon: 'fas fa-arrow-right', iconSize: 11, indent: 8, iconColor: C.wood, color: C.ink, hover: C.espMid, size: 16, weight: 500, space: 28, lh: 1.6,
      settings: { custom_css: 'selector .elementor-icon-list-items { row-gap: 14px; }' },
    }),
  ], { pad: [64, 52], width: 1240, settings: { border_border: 'solid', border_width: box(1, 0, 0, 0), border_color: C.hair } })];
}

function contactBand(pg, t) {
  return band(C.ivory, [container({
    content_width: 'full', container_type: 'grid', grid_columns_grid: { unit: 'custom', size: 'minmax(0,.9fr) minmax(0,1.1fr)' },
    grid_columns_grid_tablet: px(1, 'fr'), grid_columns_grid_mobile: px(1, 'fr'), grid_rows_grid: auto, grid_rows_grid_tablet: auto, grid_rows_grid_mobile: auto,
    grid_gaps: gap(56, 40), padding: box(0),
  }, [
    stack([
      heading(esc(pg.ctaHeading), 'h2', [38, 34, 30], C.ink, 'left', { lh: 1.15 }),
      para(pg.ctaText),
      P.phoneDetail(30),
      P.detail(t.addr, text(L.ADDRESS, { color: C.ink, size: 16, lh: 1.6 })),
      text(esc(t.fee), { size: 13, lh: 1.6, color: C.inkMuted }),
      text(esc(t.disclaimer), { size: 13, lh: 1.6, color: C.inkMuted }),
    ], { gap: 20 }),
    P.contactForm(4),
  ])], { pad: [96, 104], width: 1240, anchor: 'contact-form' });
}

function build(pg) {
  return (m) => {
    const t = T[pg.lang] || T.en;
    return [
      P.pageHero(m, { kicker: esc(pg.eyebrow), title1: esc(pg.h1), intro: esc((pg.intro || [])[0] || '') }, { badge: true, sizes: [50, 42, 34], maxW: 900 }),
      band(C.ivory, [container({
        content_width: 'full', container_type: 'grid', grid_columns_grid: { unit: 'custom', size: 'minmax(0,1fr) 340px' },
        grid_columns_grid_tablet: px(1, 'fr'), grid_columns_grid_mobile: px(1, 'fr'), grid_rows_grid: auto, grid_rows_grid_tablet: auto, grid_rows_grid_mobile: auto,
        grid_gaps: gap(64, 48), grid_align_items: 'start', padding: box(0),
      }, [container({ content_width: 'full', padding: box(0), width: px(100, '%'), max_width: px(780) }, [article(pg, m)]), callCard(m, t)])], { pad: [88, 96], width: 1240, settings: { overflow: '' } }), // overflow visible so the call card can stick
      ...resultsBand(pg, t),
      band(C.light, [
        heading(t.faq, 'h2', [36, 32, 28], C.ink, 'left', { lh: 1.2, settings: { _margin: box(0, 0, 26, 0) } }),
        P.faqAccordion(pg.faqs || [], { sizes: [19, 19, 17], aSize: 16 }),
      ], { pad: [88, 88], width: 900 }),
      ...cityCasesBand(pg),
      ...relatedBand(pg, t),
      contactBand(pg, t),
    ];
  };
}

// lang: 'en' -> English pages at /<slug>/; 'es' -> Spanish pages as children of /es/.
function load(lang) {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')))
    .filter((pg) => (pg.lang || 'en') === lang)
    .map((pg) => {
      // Blog posts that now 301 to a case page are dropped from related links; case-type pages link to the hub.
      const moved = ['/truck-accidents-different/', '/georgia-dog-bite-law/', '/fell-in-a-store/'];
      pg = { ...pg, related: (pg.related || []).filter((u) => !moved.includes(u)) };
      if (pg.n >= 1 && pg.n <= 13 && !pg.related.includes(HUB)) pg.related = [HUB, ...pg.related];
      const slug = pg.url.replace(/^\/(es\/)?|\/$/g, '');
      return {
        slug, title: pg.h1, seoPage: true, child: lang === 'es', noTranslate: false,
        seo: { title: pg.seoTitle, description: pg.metaDescription, focus: pg.focusKeyword, noindex: process.env.SEO_PUBLISH !== '1' },
        build: build(pg),
      };
    });
}

module.exports = { load, build, labelFor };
