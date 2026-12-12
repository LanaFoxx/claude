// Home page: built straight from Home.dc.html (high fidelity).
const L = require('../lib.cjs');
const { C, SERIF, URL, TEL, REVIEW, px, cs, box, gap, container, widget, band, stack, row, grid, card, ruled, eyebrow, heading, H1, H2, H3,
  rule, text, button, btn, framed, circle, sectionHead, dateGroup, titledCard, redBanner, quoteBand, testimonialCarousel } = L;

function hero(m) {
  const slides = [m.firstTee, m.sunset, m.pitching, m.clubhouse].map((x) => ({ id: x.id, url: x.url }));
  return container({
    content_width: 'boxed', boxed_width: px(1152), flex_direction: 'column', flex_justify_content: 'center',
    min_height: cs('clamp(400px, 40vw, 560px)'), padding: box(56, 24, 56, 24),
    background_background: 'slideshow', background_slideshow_gallery: slides, background_slideshow_loop: 'yes',
    background_slideshow_slide_duration: 6000, background_slideshow_slide_transition: 'fade', background_slideshow_transition_duration: 1600,
    background_slideshow_background_size: 'cover', background_slideshow_background_position: 'center center',
    background_slideshow_ken_burns: 'yes', background_slideshow_ken_burns_zoom_direction: 'in', background_color: C.green,
    css_classes: 'sg-hero',
  }, [stack([
    eyebrow('Windham, New York · Since 1981', { color: C.white, size: 16, mb: 14 }),
    H1('Golf schools that teach <strong style="font-weight:700">rhythm and tempo.</strong>', { settings: { custom_css: 'selector .elementor-heading-title { text-wrap: balance; }' } }),
    heading('Its brilliance is its simplicity.', 'p', 'clamp(21px, 2.2vw, 26px)', { family: SERIF, weight: 500, style: 'italic', color: C.white, ls: 0, lh: 1.4, margin: box(14, 0, 28, 0) }),
    row([
      button('Call to Book', TEL, 'red', { big: true }),
      button('Location & Rates', URL.windham, 'white', { big: true }),
    ], { gap: 12 }),
  ], { maxW: 620 })], false);
}

function teaching(m) {
  return band([
    eyebrow('rhythm and tempo', { align: 'center' }),
    H2('The Teaching Method', { align: 'center' }),
    rule(),
    text('It is hard not to love the teaching method. Its brilliance is its simplicity, which in turn breeds confidence in players and allows them their best game on the golf course. During school all phases of the long and short game are included in your instruction.', { align: 'center', maxW: 600, settings: { _flex_align_self: 'center' } }),
    btn('The Teaching Method', URL.teaching, { align: 'center' }),
    grid([m.teach1, m.teach2, m.teach3].map((x) => framed(x, '1', { size: 'full' })), { cols: 'repeat(3, minmax(0, 1fr))', colsT: 'repeat(3, minmax(0, 1fr))', colsM: 'repeat(3, minmax(0, 1fr))', gap: 24, settings: { ...L.rgap('grid_gaps', 24, 18, 10), margin: box(40, 0, 0, 0), margin_mobile: box(28, 0, 0, 0), width: px(660), width_tablet: px(600), width_mobile: px(100, '%') } }),
  ], { bg: C.grey, topo: 'fade', align: 'center', pad: ['clamp(56px, 7vw, 96px)', 'clamp(56px, 7vw, 96px)'] });
}

function facts() {
  const fact = (big, small, first) => container({
    content_width: 'full', flex_direction: 'column', padding: box(22, 12, 22, 12), flex_gap: gap(0),
    ...(first ? {} : { border_border: 'solid', border_width: box(0, 0, 0, 1), border_color: 'rgba(255,255,255,0.35)' }),
  }, [
    heading(big, 'p', 21, { color: C.white, align: 'center', ls: 0, lh: 1.5 }),
    text(small, { color: C.white, size: 15, align: 'center', pSpace: 0, lh: 1.6 }),
  ]);
  return [
    band([
      heading('Improve your game in a 1, 2 or 3-day golf school at our Windham, New York location.', 'p', 'clamp(20px, 2.2vw, 24px)',
        { align: 'center', ls: 0, lh: 1.35, settings: { _element_width: 'initial', _element_custom_width: px(680), _element_custom_width_mobile: px(100, '%'), _flex_align_self: 'center', custom_css: 'selector .elementor-heading-title { text-wrap: pretty; }' } }),
    ], { pad: ['clamp(40px, 5vw, 56px)', 'clamp(28px, 4vw, 40px)'], align: 'center' }),
    container({
      content_width: 'boxed', boxed_width: px(1200), padding: box(0), background_background: 'classic', background_color: C.slate,
    }, [grid([
      fact('Since 1981', 'Windham, New York', true), fact('1, 2 or 3 days', 'School hours 9am to 3pm'),
      fact('5 hours', 'of instruction daily'), fact('4-5 students', 'to each Golf Professional'),
    ], { min: 170, gap: 0 })], false),
  ];
}

function resort(m) {
  return band([row([
    ruled([
      eyebrow('Windham Golf Club, Windham NY'),
      H2('The Resort Location', { small: true }),
      text('Our home is the newly renovated and spectacular Windham Golf Club just 2 1/2 hours north of Manhattan and 1 1/4 hours southwest of Albany.'),
      btn('Windham Golf Club', URL.windham),
    ], { flex: '1 1 320px', settings: { custom_css: 'selector { flex: 1 1 320px; max-width: 520px; min-width: 0; }' } }),
    circle(m.clubhouse, 380),
  ], { justify: 'center', settings: L.rgap('flex_gap', 96, 56, 32) })],
  { pad: ['clamp(56px, 7vw, 104px)', '0px'] });
}

function westPoint(m) {
  return band([row([
    stack([framed(m.westPoint, '4/3', { shadowA: '.14', caption: 'Golf School Professional Susan Stafford with the United States Military Academy Physical Education Instructors.' })],
      { settings: { custom_css: 'selector { flex: 0 1 480px; min-width: 0; }' } }),
    ruled([
      eyebrow('United States Military Academy'),
      H2('West Point', { small: true }),
      text('"It was an honor to have been chosen to work with the golf instructors from the United States Military Academy at West Point. As golf professionals, we had fun working with already talented golfers to improve not only their individual games but also their teaching skills and techniques through the exchange of ideas and golf teaching tips. I\'m sure the cadets will benefit from our experience with their instructors."'),
      heading('Susan Stafford, Golf Professional', 'p', 16, { ls: 0, lh: 1.6, margin: box(14, 0, 0, 0) }),
    ], { settings: { custom_css: 'selector { flex: 1 1 320px; max-width: 520px; min-width: 0; }' } }),
  ], { justify: 'center', settings: { flex_wrap: 'wrap-reverse', ...L.rgap('flex_gap', 96, 56, 32) } })],
  { pad: ['clamp(48px, 6vw, 88px)', 'clamp(56px, 7vw, 104px)'] });
}

function schools(m) {
  const tile = (media, label, body, btnLabel, url, pos = 'center center') => stack([
    container({
      content_width: 'full', flex_direction: 'column', flex_justify_content: 'flex-end', padding: box(0),
      background_background: 'classic', background_image: media, background_position: pos, background_size: 'cover', background_color: C.green,
      html_tag: 'a', link: L.link(url), custom_css: 'selector { aspect-ratio: 4 / 3; }',
    }, [heading(label, 'h3', 18, { color: C.white, ls: 0.06, lh: 1.3, settings: {
      _padding: box(44, 16, 16, 16), _background_background: 'gradient', _background_color: 'rgba(9,32,24,0)', _background_color_b: 'rgba(9,32,24,0.85)',
      _background_gradient_type: 'linear', _background_gradient_angle: { unit: 'deg', size: 180 } } })]),
    text(body, { align: 'center', margin: box(16, 12, 0, 12), settings: { custom_css: 'selector { text-wrap: pretty; }' } }),
    btn(btnLabel, url, { align: 'center' }),
  ], { align: 'stretch' });
  return band([
    ...sectionHead('choose your school', 'Our Schools'),
    grid([
      tile(m.pitching, '1, 2 and 3-Day Schools', 'Improve your swing, learn new shots and apply them on the golf course.', 'The School Day', URL.day),
      tile(m.women, "Women's Schools", 'The Roland Stafford Teaching Method is particularly successful with women.', "Women's Schools", URL.women, 'center 35%'),
      tile(m.parentClass, 'Parent/Child Schools', 'Have fun, spend quality time and play golf with your children at the Windham Golf Club.', 'Parent/Child', URL.parent),
    ], { min: 260, gap: 28, colsT: 'repeat(3, minmax(0, 1fr))', colsM: '1fr', settings: L.rgap('grid_gaps', 28, 20, 14) }),
  ], { align: 'center' });
}

// 2027 dates, shared with the Women's and Parent/Child pages
const WOMEN_MIDWEEK = [['May-June', '31-2'], ['June', '14-16'], ['July', '12-14'], ['Aug', '2-4'], ['Sept', '13-15']];
const WOMEN_WEEKEND = [['June', '5-6'], ['June', '19-20'], ['July', '10-11'], ['Aug', '7-8'], ['Sept', '11-12']];
const PARENT_WEEKENDS = [['June', '12-13'], ['July', '24-25'], ['Aug', '7-8']];

function packages(m) {
  const offer = (big, body, last, size = 34) => container({
    container_type: 'grid', content_width: 'full', padding: box(18, 0, 18, 0),
    grid_columns_grid: cs('96px minmax(0, 1fr)'), grid_columns_grid_tablet: cs('96px minmax(0, 1fr)'), grid_columns_grid_mobile: cs('76px minmax(0, 1fr)'),
    grid_rows_grid: cs('auto'), grid_gaps: gap(20), grid_align_items: 'center',
    ...(last ? {} : { border_border: 'solid', border_width: box(0, 0, 1, 0), border_color: C.border }),
  }, [
    heading(big, 'p', size, { color: C.red, ls: 0, lh: 1.1, sizeM: Math.min(size, 28) }),
    text(body, { lh: 1.6, pSpace: 0 }),
  ]);
  return band([
    ...sectionHead('dates and savings', 'Upcoming Packages 2027'),
    row([
      titledCard("Women's Schools", [
        dateGroup('3-Day Midweek', 'Mon, Tue, Wed', WOMEN_MIDWEEK),
        dateGroup('2-Day Weekend', 'Sat and Sun', WOMEN_WEEKEND, true),
        btn("Women's Schools", URL.women, { margin: box(0) , settings: { custom_css: 'selector { margin-top: auto; } selector .elementor-button { white-space: nowrap; }' } }),
      ], { settings: { custom_css: 'selector { flex: 3 1 420px; min-width: 0; }' } }),
      titledCard('Parent/Child Specials', [
        dateGroup('2-Day Weekends', 'Sat and Sun', PARENT_WEEKENDS, true),
        redBanner('Child comes for 1/2 price'),
        btn('Parent/Child', URL.parent, { margin: box(0), settings: { custom_css: 'selector { margin-top: auto; } selector .elementor-button { white-space: nowrap; }' } }),
      ], { settings: { custom_css: 'selector { flex: 2 1 300px; min-width: 0; }' } }),
    ], { align: 'stretch', settings: { custom_css: '@media (max-width: 1079px) { selector { flex-direction: column; } }', ...L.rgap('flex_gap', 28, 20, 14) } }),
    // Special pricing incentives
    container({
      container_type: 'grid', content_width: 'full', padding: box(0),
      grid_columns_grid: cs('repeat(auto-fit, minmax(300px, 1fr))'), grid_columns_grid_tablet: cs('repeat(auto-fit, minmax(300px, 1fr))'), grid_columns_grid_mobile: cs('1fr'),
      grid_rows_grid: cs('auto'), grid_gaps: gap(0), grid_align_items: 'stretch',
      background_background: 'classic', background_color: C.white, ...L.shadow(),
      margin: box(28, 0, 0, 0), margin_tablet: box(20, 0, 0, 0), margin_mobile: box(14, 0, 0, 0),
    }, [
      container({
        content_width: 'full', padding: box(0), background_background: 'classic', background_image: m.foursome,
        background_position: 'center 30%', background_size: 'cover', background_repeat: 'no-repeat',
        custom_css: 'selector { min-height: clamp(280px, 36vw, 440px); }', _attributes: 'role|img\naria-label|Four golf school students standing together on the course at Windham',
      }),
      container({
        content_width: 'full', flex_direction: 'column', flex_justify_content: 'center', flex_align_items: 'flex-start', flex_gap: gap(0),
        padding: box(0), custom_css: 'selector { padding: clamp(28px, 4vw, 52px); }',
      }, [
        eyebrow('ways to save', { size: 18 }),
        H3('Special Pricing Incentives', { size: 'clamp(24px, 2.6vw, 30px)', lh: 1.25, margin: box(4, 0, 0, 0) }),
        rule('left', { margin: box(20, 0, 8, 0) }),
        stack([
          offer('Free', `<strong style="color:${C.green}">Foursome Savings</strong> Bring your own foursome and the fourth comes FREE. Savings of $748 for a 2-day school.`),
          offer('3%', 'Pay by cash or check and save 3% off entire package.'),
          offer('Sweet Shot', `<strong style="color:${C.green}">"Sweet Shot"</strong> Frequent golfer reward program for returning students.`, true, 22),
        ], { settings: { width: px(100, '%') } }),
        row([btn('Rates', URL.specials, { margin: box(0) }), btn('Frequent Golfer Discounts', URL.sweet, { margin: box(0) })], { settings: { margin: box(16, 0, 0, 0) } }),
      ]),
    ]),
  ], { bg: C.grey, topo: true });
}

const QUOTES = [
  ['"Just wanted to let you know what a great time my son Eric and I had at the golf school last week. After 31 years of playing the game I learned more from Colin in 2 days than ever before."', 'John and Eric Rostern', 'Holtsville, New York'],
  ['"I am delighted to say I managed to hit over 100 yards with my driver a few times… I actually over shot a green once and last Saturday made par for the very first time. We learned so much from you and look forward to coming back."', 'Carol Epstein', 'Ancramdale, New York'],
];

function testimonials() {
  return [
    band([
      H2('From Our Students', { align: 'center', ls: 0, settings: { typography_font_size: cs('clamp(24px, 2.8vw, 32px)'), _margin: box(0, 0, 18, 0) } }),
      testimonialCarousel(QUOTES),
    ], { pad: ['clamp(40px, 5vw, 64px)', 'clamp(32px, 4vw, 48px)'] }),
    container({
      content_width: 'boxed', boxed_width: px(1152), flex_direction: 'row', flex_wrap: 'wrap', flex_justify_content: 'center',
      flex_align_items: 'center', flex_gap: gap(24, 14), padding: box(18, 24, 18, 24),
      background_background: 'classic', background_color: C.white, border_border: 'solid', border_width: box(1, 0, 0, 0), border_color: C.border,
    }, [
      text(`<strong style="color:${C.green}">Been to our golf school?</strong> Tell other golfers about it.`, { pSpace: 0, settings: { _element_width: 'auto' } }),
      row([
        button('Leave us a Google review', REVIEW, 'outline', { settings: { text_padding: box(12, 22, 12, 22) } }),
      ], { gap: 12, settings: { width: cs('auto'), width_mobile: cs('auto') } }),
    ], false),
  ];
}

module.exports = {
  slug: 'home', title: 'Home', seoTitle: 'Golf Schools in Windham, New York | Roland Stafford Golf School',
  WOMEN_MIDWEEK, WOMEN_WEEKEND, PARENT_WEEKENDS, QUOTES,
  build: (m) => [
    hero(m), teaching(m), ...facts(), resort(m), westPoint(m),
    quoteBand('"Roland had the good fortune of being in the arena with the best players in the world. Obviously, this experience is invaluable in teaching the game of golf. I hope his ideas are passed on to as many golfers as possible at all levels of play."', 'Gary Player, PGA Tour'),
    schools(m), packages(m), ...testimonials(),
  ],
};
