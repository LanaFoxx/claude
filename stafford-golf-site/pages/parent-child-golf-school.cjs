// Parent/Child Golf Schools
const L = require('../lib.cjs');
const H = require('./home.cjs');
const { C, URL, TEL, px, box, band, stack, row, grid, framed, ruled, eyebrow, heading, H2, text, button, btn, pageHero, titledCard, dateGroup, redBanner, split, offer, note, quoteBand } = L;

module.exports = {
  slug: 'parent-child-golf-school', title: 'Parent/Child Schools',
  build: (m) => [
    pageHero(m.sandTrap, 'parent and child, ages 10 to 18', 'Parent/Child <strong style="font-weight:700">Golf Schools</strong>', 'Have fun, spend quality time and play golf with your children.',
      { buttons: [button('Call to Book', TEL, 'red', { big: true }), button('2027 Dates', '#specials', 'white', { big: true })] }),
    band([split(
      ruled([
        eyebrow('Windham Golf Club'),
        H2('Golf for the whole family', { small: true }),
        text('Have fun, spend quality time and play golf with your children at the Windham Golf Club. Parents, aunts, and uncles accompanying a child between the ages of 10 and 18 will receive a reduced package price.'),
        text('This is such a great way for children to learn the fundamentals of golfing techniques, etiquette, the rules of golf and golf course management. The Golf Professionals are selected not only on their knowledge of the game but also for their patience and communication skills. All the golf you can play coupled with great instruction and outstanding accommodations are yours at the Roland Stafford Golf School.', { margin: box(16, 0, 0, 0) }),
        text('Resorts offer different amenities, breakfasts and room types so check them out to find what best suits your needs on our <a href="/windham-golf-club/#accommodations">Windham Golf Club page</a>. In addition, a great and varied selection of restaurants including The Clubhouse on property are located throughout the town of Windham.', { margin: box(16, 0, 0, 0) }),
      ]),
      titledCard('2027 Parent/Child Specials', [
        dateGroup('2-Day Weekends', 'Lessons Saturday and Sunday', H.PARENT_WEEKENDS, true),
        redBanner('Child comes for 1/2 price'),
        stack([
          heading('Golf School Rates', 'h3', 18, { ls: 0, lh: 1.4 }),
          offer('$1092', '2 Day Weekend Golf School, rate for 2. You save $364.', true, { w: 110, size: 30, sizeM: 24, wM: 90 }),
          note('Rates and dates are subject to availability and change without notice.'),
        ]),
        button('Call to Book', TEL, 'red'),
      ], { settings: { custom_css: 'selector { scroll-margin-top: 96px; }', _element_id: 'specials' } }),
      { a: '1 1 420px', b: '1 1 380px', align: 'flex-start' },
    )]),
    band([
      ...L.sectionHead('class pictures', 'Our Parent/Child Classes'),
      grid([
        framed(m.parentClass, '1', { caption: 'A Parent/Child class on the practice green at Windham Golf Club.' }),
        framed(m.parentFamily, '1', { pos: 'center 40%', caption: 'Harvey, Alissa, Ross, Ehan and Dylan.' }),
      ], { min: 300, gap: 28, colsM: '1fr', settings: { ...L.rgap('grid_gaps', 28, 20, 16), width: px(860), width_tablet: px(100, '%'), _flex_align_self: 'center' } }),
    ], { bg: C.grey, topo: true, align: 'center' }),
    quoteBand('"Just wanted to let you know what a great time my son Eric and I had at the golf school last week. After 31 years of playing the game I learned more from Colin in 2 days than ever before."', 'John and Eric Rostern, Holtsville, New York'),
    band([split(
      ruled([
        eyebrow('need directions?'),
        H2('Getting to Windham', { small: true }),
        text('Directions from NYC to Windham Country Club: NYS Thruway (RT 87) North to Exit 21 - Catskill NY. After toll gate, turn left, travel approximately 500 yards and turn right on Route 23 (don\'t go under overpass). Travel 30 miles West which takes you up the mountain into Windham. Before entering the town of Windham there is a road sign for RT 296 and Hunter Mountain, turn left over bridge. The first right, 1/4 mile, is South Street; you will see Windham Country Club.'),
        text('Pro Shop <a href="tel:5187349910">518-734-9910</a>', { margin: box(12, 0, 0, 0) }),
      ]),
      ruled([
        eyebrow('leave the driving for the tee'),
        H2('Travel by bus', { small: true }),
        text('Travel by Trailways Bus from NYC Port Authority. Buses leave daily 8:30 AM and 6 PM for Windham NY. Return home on the 3:45 PM bus. Ask your driver to drop you off at the Windham Country Store, Main Street by the Post Office. Call for bus information <a href="tel:8008588555">800.858.8555</a>.'),
        btn('Directions and map', URL.directions),
      ]),
      { align: 'flex-start', gap: 64 },
    )], { bg: C.grey, topo: true }),
  ],
};
