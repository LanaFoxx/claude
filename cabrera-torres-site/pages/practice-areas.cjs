// Practice areas: five areas, how a claim works, who pays / what you can recover.
const L = require('../lib.cjs');
const P = require('../parts.cjs');
const { areasFull, process: edu, heroes } = require('../content.json');
const { C, px, box, container, band, stack, grid, eyebrow, heading, H2, H3, text } = L;

// Each area gets its own full-width band, alternating ivory and espresso-mid (v3 section rhythm).
// Jen: the stock photos were "the pictures from before". Like the homepage, each area now leads with its line icon.
const AREA_STYLE = {
  mva: { bg: C.ivory, icon: 'car' },
  truck: { bg: C.espMid, dark: true, icon: 'truck' }, // Jen: "trucking accidents is a category of its own"
  dog: { bg: C.ivory, icon: 'dog' },
  fall: { bg: C.espMid, dark: true, icon: 'fall' },
  cat: { bg: C.ivory, icon: 'commitment' },
};
const areaCopy = (a, dark, icon, key) => stack([
  P.svg(P.ICON[icon], 60, dark ? C.rose : C.wood),
  heading(a.name, 'h2', [40, 34, 30], dark ? C.ivory : C.ink, 'center', { lh: 1.14, settings: { _margin: box(6, 0, 0, 0) } }),
  text(a.desc, { size: 17, color: dark ? C.ivory : C.inkSoft, align: 'center', settings: { _margin: box(0, 0, 10, 0) } }),
  P.plusList(a.items, { size: 16, dark, color: dark ? C.ivory : C.inkSoft, width: 620 }),
  ...(AREA_PAGE[key] ? [L.button(`Learn more about ${a.name.toLowerCase()}  →`, AREA_PAGE[key], 'underline', { align: 'center', dark, settings: { _margin: box(10, 0, 0, 0) } })] : []),
], { gap: 14, align: 'center' });
// SEO project: each area links to its own page; a directory band links every new page (top cases first).
const ESL = process.env.SITE_LANG === 'es';
const AREA_PAGE = ESL
  ? { mva: '/car-accident-lawyer/', truck: '/truck-accident-lawyer/', fall: '/slip-and-fall-lawyer/' } // mapped to /es/ pages by the translator
  : { mva: '/car-accident-lawyer/', truck: '/truck-accident-lawyer/', fall: '/slip-and-fall-lawyer/', dog: '/dog-bite-lawyer/', cat: '/catastrophic-injury-lawyer/' };
const DIRECTORY = ESL ? [
  ['Guías en español', [['Abogado de accidentes de camión', '/es/abogado-de-accidentes-de-camion/'], ['Abogado de accidentes de auto', '/es/abogado-de-accidentes-de-auto/'], ['Abogado de resbalones y caídas', '/es/abogado-de-resbalones-y-caidas/'], ['Qué hacer después de un accidente', '/es/que-hacer-despues-de-un-accidente/']]],
] : [
  ['Accidents & injuries', [['Truck & 18-Wheeler Accidents', '/truck-accident-lawyer/'], ['Car Accidents', '/car-accident-lawyer/'], ['Slip & Fall', '/slip-and-fall-lawyer/'],
    ['Motorcycle Accidents', '/motorcycle-accident-lawyer/'], ['Pedestrian Accidents', '/pedestrian-accident-lawyer/'], ['Bicycle Accidents', '/bicycle-accident-lawyer/'],
    ['Uber & Lyft Accidents', '/uber-lyft-accident-lawyer/'], ['Hit-and-Run Accidents', '/hit-and-run-accident-lawyer/'], ['Drunk Driving Accidents', '/drunk-driving-accident-lawyer/'],
    ['Uninsured Motorist Claims', '/uninsured-motorist-claims/'], ['Dog Bites', '/dog-bite-lawyer/'], ['Wrongful Death', '/wrongful-death-lawyer/'], ['Catastrophic Injury', '/catastrophic-injury-lawyer/']]],
  ['Where we help', [['Gwinnett County', '/gwinnett-county-personal-injury-lawyer/'], ['Norcross Car Accidents', '/norcross-car-accident-lawyer/'], ['Lawrenceville', '/lawrenceville-personal-injury-lawyer/'],
    ['Duluth', '/duluth-personal-injury-lawyer/'], ['Lilburn', '/lilburn-personal-injury-lawyer/'], ['Peachtree Corners', '/peachtree-corners-personal-injury-lawyer/'],
    ['Snellville', '/snellville-personal-injury-lawyer/'], ['Buford', '/buford-personal-injury-lawyer/']]],
  ['Georgia injury guides', [['Statute of Limitations', '/georgia-statute-of-limitations-personal-injury/'], ['Comparative Negligence (50% Rule)', '/georgia-comparative-negligence/'],
    ['Do I Need a Lawyer?', '/do-i-need-a-lawyer-after-an-accident/'], ['En Español: Accidentes de Auto', '/es/abogado-de-accidentes-de-auto/']]],
];
const directory = () => band(C.light, [
  heading(ESL ? 'Más información' : 'Explore by case type and city', 'h2', [36, 32, 28], C.ink, 'center', { lh: 1.2, settings: { _margin: box(0, 0, 40, 0) } }),
  grid(DIRECTORY.map(([h, items]) => stack([
    H3(h, C.ink, [20, 20, 18], { ls: 0.04 }),
    text(`<p>${items.map(([t, u]) => `<a href="${u}" style="text-decoration:none">${t}&nbsp;→</a>`).join('<br>')}</p>`, { size: 16, lh: 2, color: C.ink, linkColor: C.ink, linkHover: C.espMid }),
  ], { gap: 14 })), { cols: [DIRECTORY.length, 1, 1], gap: 48, align: 'start' }),
], { pad: [88, 88], width: 1240, settings: { border_border: 'solid', border_width: box(1, 0, 0, 0), border_color: C.hair } });

function areaBand(m, a) {
  const st = AREA_STYLE[a.key];
  return band(st.bg, [container({ content_width: 'full', padding: box(0), width: px(820), width_tablet: px(100, '%'), width_mobile: px(100, '%') }, [areaCopy(a, st.dark, st.icon, a.key)])], { pad: [96, 96], width: 1240, anchor: a.key, align: 'center' });
}

module.exports = {
  slug: 'practice-areas', title: 'Cases We Handle', // Jen: one practice area (personal injury), so not "Practice Areas"
  seo: {
    title: 'Personal Injury Cases We Handle | Cabrera Torres Law Firm',
    description: 'Car and truck accidents, dog bites, slip and fall and wrongful death: what Cabrera Torres Law Firm handles and how a Georgia injury claim works.',
    focus: 'car accident lawyer Norcross',
  },
  build: (m) => [
    P.pageHero(m, heroes.practice, { photo: m.jenTealPractice, cutout: true }), // Jen: "add this pic here"
    ...areasFull.map((a) => areaBand(m, a)),
    directory(),
    // Jen: "more generally how a personal injury case works including litigation": claim -> negotiation -> litigation -> trial.
    band(C.nearBlack, [
      eyebrow(edu.kicker, C.ivory, 'center', { weight: 600, ls: 0.34, settings: { _margin: box(0, 0, 18, 0) } }),
      H2(edu.title1, edu.title2, 'dark', 'center', { sizes: [44, 38, 32] }),
      grid(edu.steps.map((s) => P.numberCard(s.n, s.h, s.p, { dark: true, pad: box(32, 28, 32, 28), nGap: 16, pSize: 15 })), { cols: [4, 2, 1], gap: 24, settings: { margin: box(56, 0, 0, 0) } }),
    ], { pad: [100, 100], width: 1320, align: 'center' }),
    band(C.wood, [
      grid([
        stack([H3(edu.whoH, C.ivory, [24, 22, 20], { ls: 0.04 }), text(edu.whoP, { color: C.ivory })], { gap: 12 }),
        stack([H3(edu.recH, C.ivory, [24, 22, 20], { ls: 0.04 }), P.plusList(edu.rec, { size: 16, rowGap: 8, dark: true, color: C.ivory })], { gap: 12 }),
      ], { cols: [2, 1, 1], gap: 48, align: 'start' }),
    ], { pad: [100, 100], width: 1240 }),
    P.ctaBand(),
  ],
};
