// Roland Stafford: bio and playing record (copy from the old staffordgolf.com/roland.html, per Susan 2026-12-02)
const L = require('../lib.cjs');
const { C, URL, TEL, px, box, band, stack, row, grid, ruled, eyebrow, H2, text, button, btn, image, list, pageHero, sectionHead, titledCard, split, quoteBand } = L;

const PLAYING = [
  'Pennsylvania Open Champion', 'Tri-State PGA Champion, 3 times', 'Tri-State Pro-Pro Champion, 5 times', 'West Penn Open Champion',
  'Grand Bahama International Open Champion', 'U.S. Pro-Am Scratch Champion', 'Winner of numerable regional Open Championships',
  'Cooperstown Seniors Champion', 'PGA Quarter Century Champion, 2 times', 'Qualified for 3 USGA National Opens',
  'Qualified for 5 PGA Championships', 'Qualified for 5 Senior PGA Championships', 'Qualified for 5 British Senior Opens',
  'Qualified for 8 USGA Senior Open Championships', 'Holder of five course records',
];
const PGA = [
  'Member of the PGA Tour and PGA Senior Tour', 'Served on Executive Board in Tri-State PGA Section',
  'Served as Secretary and President of Tri-State PGA Section', 'Served on Teaching Panel at PGA Business School',
  'Voted Teacher of the Year in the PGA\'s Northeast New York Section, 2 times', 'All-time Senior PGA Tour record holder for consecutive eagles',
  'Elected to the PGA Northeast New York Section\'s Hall of Fame, 1999',
];

module.exports = {
  slug: 'roland-stafford', title: 'Roland Stafford',
  build: (m) => [
    pageHero(null, 'founder of the Roland Stafford Golf School', 'Roland <strong style="font-weight:700">Stafford</strong>', 'A multi-talented individual'),
    band([split(
      ruled([
        eyebrow('PGA Tour and Senior PGA Tour'),
        H2('A 50-year playing career', { small: true }),
        text('<p>During his 50-year playing career, Roland Stafford qualified for 26 major golf championships and was a member of both the PGA and Senior PGA Tours. In his PGA sections he served two years as president, was twice voted Teacher of the Year, and in 1999 was elected to the PGA Hall of Fame.</p><p>Roland\'s success as a professional golfer, coupled with his background as an educator and trained musician (he earned his Master\'s Degree in Music Education), combine to create a unique but simple system of golf instruction: The Roland Stafford Teaching Method. From the day Roland and Susan Stafford opened their school in 1981 to today, all instructors have been trained in and remain committed to this Method, which often draws analogies between music and golf to help virtually every student, whatever their level, master the fundamentals of the golf swing and improve their game.</p><p>Just as important as this Method is the spirit of the Roland Stafford Golf School. The emphasis is on learning in a friendly and relaxed atmosphere, establishing personal goals and feeling good about one\'s own achievements.</p>'),
        row([btn('The Teaching Method', URL.teaching, { margin: box(0) }), btn('Golf Professionals', URL.pros, { margin: box(0) })], { settings: { margin: box(24, 0, 0, 0) } }),
      ]),
      stack([
        L.circle(m.rolandPortrait, 260),
      ], { align: 'center' }),
      { a: '1 1 440px', b: '0 1 300px' },
    )]),
    band([
      ...sectionHead('a record of achievement', 'Playing Record'),
      L.container({
        container_type: 'grid', content_width: 'full', padding: box(0),
        grid_columns_grid: L.cs('minmax(0, 260px) minmax(0, 1fr) minmax(0, 1fr)'), grid_columns_grid_tablet: L.cs('minmax(0, 220px) minmax(0, 1fr)'), grid_columns_grid_mobile: L.cs('1fr'),
        grid_rows_grid: L.cs('auto'), grid_gaps: L.gap(28), grid_gaps_tablet: L.gap(20), grid_gaps_mobile: L.gap(16), grid_align_items: 'start',
      }, [
        image(m.rolandSwing, { size: 'full', caption: 'Roland Stafford on the range.',
          css: 'selector img { width: 100%; max-width: 220px; background: #fff; padding: 8px; box-shadow: 0 10px 30px rgba(12,63,48,.1); display: block; margin: 0 auto; }' }),
        titledCard('Playing Record', [list(PLAYING)], { titleSize: 21 }),
        titledCard('PGA Accomplishments', [list(PGA)], { titleSize: 21, settings: { custom_css: '@media (max-width: 1024px) and (min-width: 768px) { selector { grid-column: 1 / -1; } }' } }),
      ]),
    ], { bg: C.grey, topo: true }),
    quoteBand('"Roland had the good fortune of being in the arena with the best players in the world. Obviously, this experience is invaluable in teaching the game of golf. I hope his ideas are passed on to as many golfers as possible at all levels of play."', 'Gary Player, PGA Tour'),
    band([
      eyebrow('learn from his method', { align: 'center' }),
      H2('Join us at the Windham Golf Club', { align: 'center' }),
      row([button('Call to Book', TEL, 'red'), button('Location & Rates', URL.rates, 'outline')], { justify: 'center', settings: { margin: box(24, 0, 0, 0) } }),
    ], { align: 'center' }),
  ],
};
