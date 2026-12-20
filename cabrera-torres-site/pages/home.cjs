// Home page: Espresso v3 handoff (dark hero, practice areas, results band, story, approach pillars,
// litigation banner, testimonials, consultation band). Where the handoff conflicts with Jen's Markup notes,
// her notes win: her untouched hero photo, her real case results, her desk photo and her own story text.
const L = require('../lib.cjs');
const P = require('../parts.cjs');
const { C, px, box, gap, auto, container, band, stack, row, grid, eyebrow, heading, H3, text, button, image, URL } = L;

/* -------------------------------------------------------------- helpers */
const RULE = (w, color = C.rose) => `<span style="display:inline-block;width:${w}px;height:1px;background:${color};vertical-align:middle"></span>`;
const SP = (w) => `<span style="display:inline-block;width:${w}px"></span>`;
// "[text] ——" (left sections) and "—— [text] ——" (centered sections).
const kicker = (t, color = C.ivory, o = {}) => eyebrow(`${t}${SP(18)}${RULE(56)}`, color, o.align || 'left', { size: 13, weight: o.weight || 500, ls: 0.32, alignM: o.alignM, settings: o.settings });
const centerLabel = (t, color = C.wood, tag = 'p') => eyebrow(`${RULE(60, color === C.ivory ? C.rose : C.wood)}${SP(22)}${t}${SP(22)}${RULE(60, color === C.ivory ? C.rose : C.wood)}`, color, 'center', {
  tag, size: 13, weight: 700, ls: 0.34,
  settings: { custom_css: '@media (max-width: 560px) { selector span[style*="height:1px"] { width: 24px !important; } }' },
});
const { svg, ICON, PILLARS, LIT } = P;
// Columns divided by 1px hairlines (none on the first; reset when the grid wraps to 2 or 1 columns).
const DIVIDERS = (color) => `selector { border-left: 1px solid ${color}; }
selector:first-child { border-left: 0; }
@media (max-width: 1024px) { selector:nth-child(odd) { border-left: 0; } }
@media (max-width: 767px) { selector { border-left: 0; } }`;

/* ------------------------------------------------------------------ hero */
const HERO_SCRIM = 'linear-gradient(90deg,rgba(28,19,16,.97) 0%,rgba(28,19,16,.9) 34%,rgba(28,19,16,.55) 60%,rgba(28,19,16,.3) 100%),linear-gradient(180deg,rgba(28,19,16,.35),rgba(28,19,16,0) 30%,rgba(28,19,16,.55) 100%)';
const hero = (m) => container({
  content_width: 'boxed', boxed_width: px(1320), container_type: 'grid',
  grid_columns_grid: { unit: 'custom', size: 'minmax(0,1.05fr) minmax(0,.95fr)' }, grid_columns_grid_tablet: px(1, 'fr'), grid_columns_grid_mobile: px(1, 'fr'),
  grid_rows_grid: auto, grid_rows_grid_tablet: auto, grid_rows_grid_mobile: auto,
  grid_gaps: gap(32, 0), grid_align_items: 'end', min_height: px(700), min_height_tablet: px(0), min_height_mobile: px(0),
  padding: box(0, 40, 0, 40), padding_tablet: box(0, 32, 0, 32), padding_mobile: box(0, 24, 0, 24),
  background_background: 'classic', background_color: C.heroBlack, background_image: m.office,
  background_image_tablet: m.officeMd, background_image_mobile: m.officeMd, // 28KB instead of 78KB under the dark overlay
  css_classes: 'e-no-lazyload', // LCP image: paint it as soon as it loads, not after Elementor's lazy-load script
  background_position: 'initial', background_xpos: px(72, '%'), background_ypos: px(50, '%'), background_size: 'cover', background_repeat: 'no-repeat',
  overflow: 'hidden',
  custom_css: `selector { position: relative; }
selector::before { content: ""; position: absolute; inset: 0; background: ${HERO_SCRIM}; pointer-events: none; z-index: 0; }
selector > .e-con-inner { position: relative; z-index: 1; }
@media (max-width: 1024px) { selector::before { background: rgba(28,19,16,.88); } }
@media (max-width: 767px) { selector { background-image: none !important; } }`, // phones: the photo was ~invisible under the overlay; the headline becomes the LCP
}, [
  stack([
    // SEO (Dec 15, Angel's scan): the H1 names the service and city; the tagline keeps its look as a paragraph.
    eyebrow(`Personal Injury Lawyer in Norcross, GA<span style="display:inline-block;width:18px"></span><span style="display:inline-block;width:56px;height:1px;background:${C.rose};vertical-align:middle"></span>`, C.ivory, 'left', { tag: 'h1', size: 13, weight: 500, ls: 0.32, alignM: 'center', settings: { align_tablet: 'center', custom_css: '@media (max-width: 1024px) { selector span { display: none !important; } }' } }),
    heading("There's Strength in Your Story.<br>And Purpose Behind Ours.", 'p', [64, 52, 42], C.ivory, 'left', { lh: 1.06, alignM: 'center', settings: { align_tablet: 'center' } }),
    text('At Cabrera Torres Law Firm, we represent people who have been injured and whose lives have changed unexpectedly. We fight for your rights with resilience, compassion, and a deep commitment to helping you move forward.', {
      color: C.ivory, size: 18, lh: 1.7, maxW: 540, alignM: 'center', settings: { align_tablet: 'center', _margin: box(12, 0, 0, 0) },
    }),
    P.mdafBadge(m, { center: true, settings: { margin: box(10, 0, 0, 0) } }), // Jen: her most important distinction, up top (clear of the floating language pill)
    row([
      button('Free Consultation  →', URL.contact, 'gold'),
      text(`Hablamos Español <span style="color:${C.rose};margin:0 10px">|</span> No fee unless we win`, {
        color: C.ivory, size: 13, weight: 500, ls: 0.22, transform: 'uppercase', lh: 1.4, alignM: 'center',
        settings: { _element_width: 'auto', _padding: box(0, 0, 0, 20), _border_border: 'solid', _border_width: box(0, 0, 0, 1), _border_width_mobile: box(0), _padding_mobile: box(0), _border_color: 'rgba(196,160,141,0.6)' },
      }),
    ], { gap: 28, rowGap: 20, settings: { margin: box(28, 0, 0, 0), flex_justify_content_tablet: 'center', flex_justify_content_mobile: 'center' } }),
  ], { gap: 18, align: 'flex-start', settings: { padding: box(100, 0, 100, 0), padding_tablet: box(80, 0, 40, 0), padding_mobile: box(64, 0, 32, 0), flex_align_items_tablet: 'center', flex_align_items_mobile: 'center' } }),
  container({
    content_width: 'full', flex_direction: 'column', flex_justify_content: 'flex-end', flex_align_items: 'flex-start', flex_align_items_tablet: 'center', flex_align_items_mobile: 'center',
    padding: box(40, 0, 0, 0), padding_tablet: box(0), padding_mobile: box(0), min_height: px(600), min_height_tablet: px(0), min_height_mobile: px(0),
  }, [
    // Jen (Nov 7): this photo looks less retouched ("less AI") than the earlier hero portrait.
    image(m.heroJenNatural, {
      size: 'large', // 538x1024 (50KB): enough for its 300-330px slot at 1.75x
      align: 'left', settings: {
        align_tablet: 'center', align_mobile: 'center',
        custom_css: 'selector img { display: block; width: auto; max-width: 100%; height: 620px; max-height: 620px; object-fit: contain; object-position: bottom; filter: drop-shadow(0 30px 50px rgba(0,0,0,.55)); }\n@media (max-width: 1024px) { selector img { height: auto; max-height: none; max-width: 300px; width: 100%; } }',
      },
    }),
  ]),
], false);

/* -------------------------------------------------------- practice areas */
const AREAS = [
  { name: 'Car Accidents', desc: 'Help after serious collisions involving cars, motorcycles, and rideshares.', icon: 'car', href: '/car-accident-lawyer/' },
  { name: 'Truck Accidents', desc: 'Holding trucking companies accountable for life-changing injuries.', icon: 'truck', href: '/truck-accident-lawyer/' },
  { name: 'Slip & Fall', desc: 'Property owners must keep premises safe. We hold them accountable when they don’t.', icon: 'fall', href: '/slip-and-fall-lawyer/' },
  { name: 'Dog Bites', desc: 'Advocating for victims of dog attacks and the care they need to move forward.', icon: 'dog', href: process.env.SITE_LANG === 'es' ? `${URL.practice}#dog` : '/dog-bite-lawyer/' },
];
const practice = () => band(C.ivory, [
  centerLabel('Cases We Handle'),
  heading('Focused on Your Recovery.', 'h2', [44, 38, 32], C.ink, 'center', { lh: 1.15, settings: { _margin: box(22, 0, 0, 0) } }),
  grid(AREAS.map((a) => container({
    content_width: 'full', flex_direction: 'column', flex_align_items: 'center', flex_gap: gap(18),
    padding: box(8, 28, 0, 28), padding_mobile: box(0, 8, 0, 8), custom_css: DIVIDERS('rgba(74,54,47,0.18)'),
  }, [
    svg(ICON[a.icon], 60),
    H3(a.name, C.ink, [18, 18, 18], { align: 'center', ls: 0.1, lh: 1.3 }),
    text(a.desc, { color: C.inkSoft, size: 16, lh: 1.7, align: 'center', settings: { _flex_size: 'grow', custom_css: 'selector { max-width: 260px; }' } }),
    button('Learn more  →', a.href, 'underline', { align: 'center' }),
  ])), { cols: [4, 2, 1], gap: 0, rowGap: 56, settings: { margin: box(64, 0, 0, 0), margin_mobile: box(40, 0, 0, 0) } }),
], { pad: [96, 100], width: 1320, anchor: 'practice' });

/* ---------------------------------------------------------- results band */
// Jen (Markup): her actual results, not the handoff's example figures. A mix of case types so it isn't only car wrecks.
const RESULTS = ['$1.2M', '$500K', '$275K', '$230K'].map((a) => require('../content.json').results.find((r) => r.amount === a)).map((r) => [r.amount, r.type]);
const results = () => band(C.espMid, [
  grid(RESULTS.map(([amt, type]) => stack([
    heading(amt, 'p', [42, 38, 34], C.ivory, 'center', { lh: 1 }),
    eyebrow(type, C.ivory, 'center', { size: 13, ls: 0.22 }),
  ], { gap: 12, settings: { padding: box(6, 16, 6, 16), padding_mobile: box(6, 8, 18, 8), custom_css: DIVIDERS(C.roseLine) } })), { cols: [4, 2, 1], gap: 0, rowGap: 28, settings: { custom_css: 'selector { max-width: 1100px; margin-left: auto; margin-right: auto; }' } }),
], { pad: [56, 56], width: 1320, anchor: 'results', settings: { border_border: 'solid', border_width: box(1, 0, 0, 0), border_color: 'rgba(196,160,141,0.2)' } });

/* --------------------------------------------------------------- my story */
// Jen (Markup): a brief introduction here; the full story lives on the Meet Jennifer page.
const STORY = [
  'Three days after graduating from college, I lost my father. Years later, I finished my law school final exams at 40 weeks pregnant and welcomed my first child the next day.',
  'Those experiences shaped my determination and compassion—the same qualities I bring to representing people whose lives have been changed by an injury. At Cabrera Torres Law Firm, I combine personal injury litigation experience with a commitment to making sure you feel heard, prepared, and supported.',
];
const STORY_MASK = 'linear-gradient(180deg, transparent 0, #000 16%, #000 90%, transparent 100%), linear-gradient(90deg, transparent 0, #000 10%, #000 90%, transparent 100%)';
const story = (m) => container({
  content_width: 'boxed', boxed_width: px(1400), container_type: 'grid',
  grid_columns_grid: { unit: 'custom', size: 'minmax(0,.95fr) minmax(0,1.05fr)' }, grid_columns_grid_tablet: px(1, 'fr'), grid_columns_grid_mobile: px(1, 'fr'),
  grid_rows_grid: auto, grid_rows_grid_tablet: auto, grid_rows_grid_mobile: auto, grid_gaps: gap(0), grid_align_items: 'stretch',
  padding: box(0), background_background: 'classic', background_color: C.nearBlack, overflow: 'hidden', _element_id: 'story',
}, [
  // Jen (Markup): her desk portrait. Its dark studio backdrop blends into the near-black section; shown at or
  // below its native size so it stays sharp, edges feathered into the background.
  // Jen (Markup): "the picture needs to be pushed up": centered vertically beside the text, not sitting on the bottom.
  container({ content_width: 'full', flex_direction: 'column', flex_justify_content: 'center', flex_align_items: 'center', padding: box(104, 24, 104, 48), padding_tablet: box(56, 24, 0, 24), padding_mobile: box(40, 24, 0, 24) }, [
    image(m.jenDeskPortrait, { settings: { custom_css: `selector img { display: block; width: auto; max-width: 100%; height: 600px; max-height: 600px; object-fit: contain; -webkit-mask-image: ${STORY_MASK}; -webkit-mask-composite: source-in; mask-image: ${STORY_MASK}; mask-composite: intersect; }\n@media (max-width: 1024px) { selector img { height: auto; max-height: none; width: 100%; max-width: 480px; aspect-ratio: 640 / 744; } }` } }), // aspect-ratio: no layout shift when it lazy-loads
  ]),
  stack([
    kicker('The Story Behind the Firm'),
    heading(`Resilience Is Personal.<br><span style="color:${C.rose};font-size:.68em;white-space:nowrap">So Is My Commitment to&nbsp;You.</span>`, 'h2', [44, 38, 32], C.ivory, 'left', { lh: 1.12, settings: { _margin: box(8, 0, 0, 0), custom_css: '@media (max-width: 420px) { selector span { white-space: normal !important; } }' } }),
    stack(STORY.map((p) => text(p, { color: C.ivory, size: 17, lh: 1.75 })), { gap: 18, settings: { margin: box(14, 0, 0, 0) } }),
    button('Meet Jennifer  →', URL.jennifer, 'outlineDark', { settings: { _margin: box(22, 0, 0, 0) } }),
  ], { gap: 16, align: 'flex-start', justify: 'center', settings: { padding: box(104, 56, 104, 72), padding_tablet: box(56, 32, 80, 32), padding_mobile: box(48, 24, 64, 24), custom_css: 'selector > * { max-width: 600px; }' } }),
], false);

/* ------------------------------------------------------------ our approach */
const approach = () => band(C.ivory, [
  grid(PILLARS.map(([t, d, ic]) => container({
    content_width: 'full', flex_direction: 'column', flex_align_items: 'flex-start', flex_gap: gap(16),
    padding: box(4, 28, 4, 28), padding_mobile: box(0, 0, 8, 0), custom_css: DIVIDERS('rgba(74,54,47,0.18)'),
  }, [
    svg(ICON[ic], 48),
    stack([
      H3(t, C.ink, [16, 16, 16], { ls: 0.1, lh: 1.3 }),
      text(d, { color: C.inkSoft, size: 15, lh: 1.65 }),
    ], { gap: 8 }),
  ])), { cols: [4, 2, 1], gap: 0, rowGap: 32 }),
], { pad: [72, 72], width: 1320, anchor: 'approach' });

/* ------------------------------------------------------------- litigation */
const litigation = (m) => container({
  content_width: 'full', flex_direction: 'row', flex_justify_content: 'flex-end', flex_align_items: 'center',
  min_height: px(600), padding: box(64, 0, 64, 0), padding_tablet: box(96, 32, 96, 32), padding_mobile: box(80, 24, 80, 24),
  background_background: 'classic', background_color: C.lit, background_image: m.litJen,
  background_position: 'center left', background_size: 'cover', background_repeat: 'no-repeat',
  background_overlay_background: 'classic', background_overlay_color: C.lit, background_overlay_opacity: px(0), background_overlay_opacity_tablet: px(0.82), background_overlay_opacity_mobile: px(0.82),
  css_classes: 'e-no-lazyload', // Elementor's lazy background loading left this banner black
  // Handoff: image at 118% width, shifted left 6%, so Jennifer sits further left; dimmed behind centered copy ≤1150px.
  custom_css: 'selector { aspect-ratio: 3 / 1; background-size: 118% auto !important; background-position: -6vw 50% !important; }\n@media (max-width: 1150px) { selector { aspect-ratio: auto; background-size: cover !important; background-position: 20% 50% !important; } }',
}, [
  container({ content_width: 'full', flex_direction: 'column', padding: box(0, 6, 0, 0, 'vw'), padding_tablet: box(0), padding_mobile: box(0), width: px(50, '%'), width_tablet: px(100, '%'), width_mobile: px(100, '%'), z_index: 1 }, [
    stack([
      kicker('Litigation Experience'),
      heading('Prepared for Trial.<br>From the First Call.', 'h2', [44, 38, 32], C.ivory, 'left', { lh: 1.12, settings: { _margin: box(8, 0, 0, 0) } }),
      text("Insurance companies know which firms are willing to go to court. We prepare every case as if it will be tried, so when it's time to negotiate, you negotiate from a position of strength.", { color: C.ivory, size: 17, lh: 1.75 }),
      grid(LIT.map(([t, d]) => stack([
        eyebrow(t, C.rose, 'left', { size: 13, weight: 700, ls: 0.2 }),
        text(d, { color: C.ivory, size: 15, lh: 1.6 }),
      ], { gap: 8, settings: { padding: box(16, 0, 0, 0), border_border: 'solid', border_width: box(1, 0, 0, 0), border_color: C.rose } })), { cols: [3, 3, 1], gap: 24, settings: { margin: box(22, 0, 0, 0) } }),
    ], { gap: 18, maxW: 580 }),
  ]),
], false);

/* ----------------------------------------------------------- testimonials */
// Jen (Markup): "are these actual google reviews?" -> the handoff quotes were placeholders; use her real Google reviews.
const QUOTES = require('../content.json').reviews.slice(0, 3);
const testimonials = () => band(C.wood, [
  centerLabel('What Our Clients Say', C.ivory, 'h2'),
  grid(QUOTES.map((q) => container({
    content_width: 'full', flex_direction: 'column', flex_gap: gap(20), padding: box(40, 36, 40, 36), padding_mobile: box(32, 26, 32, 26),
    background_background: 'classic', background_color: C.cardDark, border_border: 'solid', border_width: box(1), border_color: C.darkLine,
  }, [
    text('★★★★★', { color: C.rose, size: 26, ls: 0.12, lh: 1 }),
    text(q.text, { color: C.ivory, size: 18, lh: 1.75, settings: { _flex_size: 'grow' } }),
    text(`${RULE(28)}${SP(14)}${q.name} · Google`, { color: C.rose, size: 13, weight: 700, ls: 0.2, transform: 'uppercase', lh: 1.4 }),
  ])), { cols: [3, 1, 1], gap: 28, settings: { margin: box(56, 0, 0, 0), margin_mobile: box(40, 0, 0, 0) } }),
  button('Read more reviews  →', URL.testimonials, 'underline', { dark: true, align: 'center', settings: { _margin: box(44, 0, 0, 0) } }),
], { pad: [96, 100], width: 1320, anchor: 'testimonials' });

/* ------------------------------------------------------- consultation form */
// Angel (Dec 18): short consultation form on the home page, the same form as the case-type pages.
const consult = () => band(C.ivory, [container({
  content_width: 'full', container_type: 'grid', grid_columns_grid: { unit: 'custom', size: 'minmax(0,.9fr) minmax(0,1.1fr)' },
  grid_columns_grid_tablet: px(1, 'fr'), grid_columns_grid_mobile: px(1, 'fr'), grid_rows_grid: auto, grid_rows_grid_tablet: auto, grid_rows_grid_mobile: auto,
  grid_gaps: gap(56, 40), padding: box(0),
}, [
  stack([
    kicker('Free consultation', C.roseDeep),
    heading('Request a Free Case Review', 'h2', [38, 34, 30], C.ink, 'left', { lh: 1.15 }),
    text('Tell us what happened. We respond quickly, keep everything confidential, and you pay nothing unless we recover for you.', { color: C.inkSoft, size: 17, lh: 1.75 }),
    P.phoneDetail(30),
  ], { gap: 20 }),
  P.contactForm(3),
])], { pad: [96, 104], width: 1240, anchor: 'contact-form' });

module.exports = {
  slug: 'home', title: 'Home',
  seo: {
    title: 'Personal Injury Lawyer Norcross GA | Cabrera Torres Law Firm',
    description: 'Injured in Norcross or Gwinnett County? Attorney Jennifer Cabrera-Torres handles car, truck, dog bite and slip and fall cases. Free consultation.',
    focus: 'personal injury lawyer Norcross GA',
  },
  build: (m) => [hero(m), practice(), results(), P.awardsStrip(m), story(m), approach(), litigation(m), testimonials(), consult(), P.ctaBand()],
};
