// Resources: article cards. Three posts now 301 to the matching case pages (Angel, Dec 18), so their cards are left out.
const MOVED = ['truck-accidents-different', 'georgia-dog-bite-law', 'fell-in-a-store'];
const L = require('../lib.cjs');
const P = require('../parts.cjs');
const { articles, heroes } = require('../content.json');
const { C, band, grid } = L;

module.exports = {
  slug: 'blog', title: 'Resources',
  seo: {
    title: 'Legal Resources After an Accident | Cabrera Torres Law Firm',
    description: 'Plain-language guides on what to do after a car crash, what your injury case is worth and how contingency fees work, from a Norcross injury firm.',
    focus: 'Georgia accident legal resources',
  },
  build: (m) => [
    P.pageHero(m, heroes.blog),
    band(C.ivory, [
      grid(articles.filter((a) => !MOVED.includes(a.slug)).map((a) => P.blogCard(m, a, { meta: true })), { cols: [3, 2, 1], gap: 32, rowGap: 40, align: 'start' }),
    ], { pad: [96, 104], width: 1320 }),
    P.ctaBand(),
  ],
};
