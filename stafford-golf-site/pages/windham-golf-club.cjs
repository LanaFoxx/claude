// Windham Golf Club: location, rates, special pricing, lodging, restaurants, directions
const L = require('../lib.cjs');
const { C, URL, TEL, ADDRESS, px, cs, box, gap, container, widget, band, stack, row, grid, card, ruled, eyebrow, heading, H2, H3,
  text, button, btn, framed, image, circle, list, pageHero, sectionHead, titledCard, split, offer, note } = L;

const RATES = [
  ['1 day weekend', 'arrival Saturday', '$424', '$381'],
  ['2 day weekend', 'arrival Saturday', '$748', '$673'],
  ['1 day midweek', 'arrival Monday', '$424', '$381'],
  ['2 day midweek', 'arrival Monday', '$748', '$673'],
  ['3 day midweek', 'arrival Monday', '$1170', '$1053'],
];
const INCLUDES = ['5 hours of instruction daily', '4-5 students to each Golf Professional', 'Greens fees during and after class', 'On-course instruction', 'Club storage and cleaning', 'Video analysis', 'Rules and etiquette clinic', 'Equipment fitting'];
const TAKE_HOME = ['A monogrammed Imperial cap', 'Logoed Bag Tag', 'Tee, ball markers, divot repair kit', 'Review sheet', 'A new or improved golf swing'];

function ratesTable() {
  const cols = 'minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1fr)';
  const r = (cells, head, last) => container({
    container_type: 'grid', content_width: 'full', padding: box(head ? 14 : 16, 24, head ? 14 : 16, 24), padding_mobile: box(14, 14, 14, 14),
    grid_columns_grid: cs(cols), grid_columns_grid_tablet: cs(cols), grid_columns_grid_mobile: cs(cols),
    grid_rows_grid: cs('auto'), grid_gaps: gap(16), grid_gaps_mobile: gap(10), grid_align_items: 'center',
    ...(head ? { background_background: 'classic', background_color: C.green } : {}),
    ...(last || head ? {} : { border_border: 'solid', border_width: box(0, 0, 1, 0), border_color: C.border }),
  }, cells);
  const th = (t) => heading(t, 'p', 15, { color: C.white, ls: 0, lh: 1.35, sizeM: 13 });
  return card([
    r([th('Golf School'), th('May 15 - Sept 1'), th('Reduced Fall Rates<br>Sept 2 - Oct 11')], true),
    ...RATES.map(([pkg, arr, a, b], i) => r([
      text(`<strong style="color:${C.green}">${pkg}</strong><br><span style="font-size:14px">(${arr})</span>`, { lh: 1.45, pSpace: 0, sizeM: 14 }),
      heading(a, 'p', 22, { ls: 0, lh: 1.2, sizeM: 18 }),
      heading(b, 'p', 22, { ls: 0, lh: 1.2, sizeM: 18, color: C.red }),
    ], false, i === RATES.length - 1)),
  ]);
}

const property = (name, body, url) => card([H3(name, { size: 21, margin: box(0, 0, 10, 0), ...(url ? { link: url } : {}) }), text(body), ...(url ? [btn('Visit website', url, { margin: box(16, 0, 0, 0) })] : [])], { pad: box(28, 28, 28, 28), settings: { padding_mobile: box(24, 22, 24, 22), custom_css: 'selector { border-top: 3px solid #b3261e; }' } });

module.exports = {
  slug: 'windham-golf-club', title: 'Windham Golf Club',
  RATES, INCLUDES, TAKE_HOME,
  build: (m) => [
    pageHero(m.sunsetBright, 'Windham, New York · "Town in the Sky"', 'Windham <strong style="font-weight:700">Golf Club</strong>', 'Our home in the Northern Catskill Mountains.',
      { light: true, pos: 'center 72%', buttons: [button('Call to Book', TEL, 'red', { big: true }), button('Golf School Rates', '#rates', 'white', { big: true })] }),
    band([split(
      ruled([
        eyebrow('entering our 45th year'),
        H2('The Resort Location', { small: true }),
        text('The Roland Stafford Golf School is entering its 45th year in the Northern Catskill Mountain Region of New York State, Windham, New York, also known as "Town in the Sky." Our home is the newly renovated and spectacular Windham Golf Club just 2 1/2 hours north of Manhattan and 1 1/4 hours southwest of Albany.'),
        text('Windham Golf Club dates back to 1928 and Golf Digest rates this Par 72, 6014 yard, with 3 1/2 Stars and a "must" play. The course is scenic, challenging, and demanding of all your shots. Improve your swing, your around-the-green shots and your putting on the specifically designed practice areas. Then take your game to this beautifully manicured 18-hole golf course. Three sets of tees allow players of all abilities to enjoy their round of golf.', { margin: box(16, 0, 0, 0) }),
      ]),
      circle(m.clubhouse, 400),
      { a: '1 1 420px', b: '0 1 400px' },
    )]),
    band([split(
      stack([
        framed(m.autumn, '16/9', { size: 'full', caption: 'Autumn on the course at Windham Golf Club.' }),
        framed(m.ninthHole, '16/9', { size: 'full', settings: { _margin: box(24, 0, 0, 0) }, caption: 'The scenic 9th hole.' }),
      ]),
      ruled([
        eyebrow('your home base'),
        H2('The Clubhouse', { small: true }),
        text('Newly renovated, The Clubhouse offers a luxurious and comfortable space for relaxation and socializing after a round of golf. This is your home base, featuring an expansive retail shop, locker rooms and dining. The 20-foot wide deck overlooking the golf course is a great choice for lunch.'),
        H3('The Golf School facilities', { size: 20, margin: box(24, 0, 8, 0) }),
        text('The Golf School facilities are on the driving range with a schoolroom. Here we have an opening presentation of the golf teaching method with video. There is also a covered area on the driving range in case of rain. In addition to our regularly scheduled classes, we also have Women\'s Schools, conducted by Susan Stafford. Plus, Parent/Child Specials with pricing incentives.'),
        row([btn("Women's Schools", URL.women, { margin: box(0) }), btn('Parent/Child', URL.parent, { margin: box(0) })], { settings: { margin: box(20, 0, 0, 0) } }),
      ]),
      { reverse: true },
    )], { bg: C.grey, topo: true }),
    band([
      ...sectionHead('2027 rates per person', 'Golf School Rates'),
      ratesTable(),
      stack([
        note('*Gratuities not included for Golf Instructors. Recommended is $25 per day per person.'),
        note('Special packages cannot be combined with any other discount including the Frequent Golfer "Sweet Shot" Program. "Sweet Shot" members will receive attendance recognition.'),
        note('*Rates and dates are subject to availability and change without notice.'),
      ], { settings: { margin: box(20, 0, 0, 0) } }),
      grid([
        titledCard('Package rates include', [list(INCLUDES)], { titleSize: 21 }),
        titledCard('Students take home', [list(TAKE_HOME)], { titleSize: 21 }),
      ], { min: 300, gap: 28, settings: { ...L.rgap('grid_gaps', 28, 20, 16), margin: box(40, 0, 0, 0) } }),
    ], { anchor: 'rates' }),
    // Special pricing incentives (home page "Rates" button lands here)
    band([container({
      container_type: 'grid', content_width: 'full', padding: box(0),
      grid_columns_grid: cs('repeat(auto-fit, minmax(300px, 1fr))'), grid_columns_grid_tablet: cs('repeat(auto-fit, minmax(300px, 1fr))'), grid_columns_grid_mobile: cs('1fr'),
      grid_rows_grid: cs('auto'), grid_gaps: gap(0), grid_align_items: 'stretch', background_background: 'classic', background_color: C.white, ...L.shadow(),
    }, [
      container({ content_width: 'full', padding: box(0), background_background: 'classic', background_image: m.foursome, background_position: 'center 30%', background_size: 'cover', background_repeat: 'no-repeat',
        custom_css: 'selector { min-height: clamp(280px, 36vw, 460px); }', _attributes: 'role|img\naria-label|Two young couples, Anne, Sean, Shannon and Nicholas, on the course at Windham' }),
      container({ content_width: 'full', flex_direction: 'column', flex_justify_content: 'center', flex_align_items: 'flex-start', padding: box(0), custom_css: 'selector { padding: clamp(28px, 4vw, 52px); }' }, [
        eyebrow('special pricing incentives', { size: 18 }),
        H3('Foursome, One Free', { size: 'clamp(24px, 2.6vw, 30px)', lh: 1.25, margin: box(4, 0, 16, 0) }),
        text('Save hundreds when you bring your own foursome, because the fourth is FREE. This has been a very popular incentive to improve your game with friends and family. Based on our golf rates you can save from $424 to $1170 for your package. Example, a foursome would save $748 for a two day school saving each person $187. Repeat students will receive attendance recognition in our "Sweet Shot" program, which will count towards another visit.'),
        stack([offer('3%', 'Pay by cash or check and save 3% off entire package.'), offer('Sweet Shot', `<strong style="color:${C.green}">"Sweet Shot"</strong> Frequent golfer reward program for returning students.`, true, { size: 22, sizeM: 20 })], { settings: { width: px(100, '%') } }),
        row([button('Call to Book', TEL, 'red'), btn('Sweet Shot Discounts', URL.sweet, { margin: box(0) })], { settings: { margin: box(8, 0, 0, 0) } }),
      ]),
    ])], { bg: C.grey, topo: true, anchor: 'special-pricing' }),
    band([
      ...sectionHead('where to stay', 'Outstanding Properties and Restaurants'),
      text('Listed prices above are for the Golf School only. However, we do suggest a choice of outstanding properties for accommodations, overlooking and conveniently located to The Windham Golf Club. In addition, you can try <a href="https://www.airbnb.com/windham-ny/stays" target="_blank" rel="noopener">Airbnb</a> for rental condominiums or houses locally.', { align: 'center', maxW: 760, settings: { _flex_align_self: 'center', _margin: box(0, 0, 40, 0) } }),
      grid([
        property('The Outpost', 'The Outpost is a premier mountain resort less than one mile from the Windham Golf Club. Open year round, the Outpost allows us to begin our golfing season earlier than ever. The fully outfitted condominiums give you the comforts of a home away from home. The Outpost rooms offer a refreshed take on Alpine hospitality with thoughtfully designed accommodations. Included in their amenities is a swimming pool, fitness center and game room.', 'https://www.windhammountainclub.com/stay/'),
        property('Wylder Windham', 'Windham, located in the Great Northern Catskills, is a place that families and friends have quietly escaped to for generations in pursuit of natural beauty and outdoor adventures. That\'s exactly what you will find at Wylder Windham, with seven different lodging experiences. This family-friendly, all-season resort is filled with endless opportunities for relaxation and fun. Their restaurant Babblers is open for breakfast, lunch or dinner and delicious snacks in between.', 'https://wylderhotels.com/windham/'),
        property('Hotel Vienna', 'An Alpine Styled Chalet with the ambiance of a bed and breakfast. This property is located within walking distance of the Country Club, the Alpine shops and restaurant. Rooms are spacious with mountain views from their private balconies and many with Jacuzzis. The breakfast room is always open for beverages and a continental breakfast awaits you in the morning. The heated indoor pool and Jacuzzi with an expansive outdoor deck is a perfect way to relax after a day of golf.', 'https://thehotelvienna.com/'),
        property('Albergo Allegria', 'Treat yourself to a stay at the Albergo Allegria, an 1892 Victorian Mansion with a AAA 4 Diamond "Exceptional" Award rating. The property is adjacent to the Country Club and within walking distance of the Alpine shops and restaurant. The attention to detail in every one of its 21 rooms is evident from the smaller cozy rooms to the carriage house suites. All have beautifully kept modern amenities and for those who want to indulge, suites have whirlpool tubs for two, gas fireplaces and plush bath robes. A gourmet breakfast is available at an additional price.', 'https://albergousa.com/'),
        property('Eastwind Hotel', 'Rooms and cabins are available at the Eastwind Hotel. Decked out in a stylish blend of Scandinavian design, vintage pieces, and modern finishes, the guest rooms invite travelers to settle in then venture out to explore local restaurants, shops and natural abundance.', 'https://www.eastwindhotels.com/windham'),
        property('Restaurants', 'There are excellent restaurants in Windham to meet your dining and entertainment needs. Authentic French, Swiss, Irish, Italian, Mexican and American cuisines offer mouthwatering selections. The Club House is conveniently located at the Windham Golf Club and a great choice for lunch. Recommended restaurants for dining are Mill Rock, Prominence, Chicken Run, Tap House and Grill, Brandy Wine, Matilda. Please check with restaurants for hours and reservations.'),
      ], { min: 320, gap: 28, settings: L.rgap('grid_gaps', 28, 20, 16) }),
    ], { bg: C.grey, topo: true, anchor: 'accommodations' }),
    band([split(
      ruled([
        eyebrow('need directions?'),
        H2('Getting to Windham', { small: true }),
        H3('Directions from NYC', { size: 18, margin: box(0, 0, 6, 0) }),
        text('Take the NYS Thruway (RT 87) North to Exit 21 - Catskill NY, about 2 1/2 hours depending on traffic. Turn left after toll gate and travel approximately 500 yards, turn right on Route 23. Travel 30 miles west, up the mountain, into Windham. Before you reach the town of Windham turn left onto Rt. 296. Travel 1/4 mile, turn right onto South St. to Windham Country Club, 36 South St.'),
        H3('Directions from Albany', { size: 18, margin: box(20, 0, 6, 0) }),
        text('Take the NYS Thruway (RT 87) South to Exit 21 - Catskill NY, about 45 minutes. Then follow the directions same as above from toll gate.'),
        H3('Leave the driving for the tee', { size: 18, margin: box(20, 0, 6, 0) }),
        text('Travel by Trailways Bus from NYC Port Authority. Buses leave daily 8:30 AM and 6 PM for Windham NY. Return home on the 3:45 PM bus. Ask your driver to drop you off at the Windham Country Store, Main Street by the Post Office. Call for bus information <a href="tel:8008588555">800.858.8555</a>.'),
        text('Pro Shop: <a href="tel:5187349910">518.734.9910</a>', { margin: box(16, 0, 0, 0) }),
      ]),
      stack([
        widget('google_maps', { address: ADDRESS, zoom: { unit: 'px', size: 14, sizes: [] }, height: px(420), height_mobile: px(320), prevent_scroll: 'yes', custom_css: 'selector iframe { box-shadow: 0 10px 30px rgba(12,63,48,.1); }' }),
        framed(m.courseSign, '1', { size: 'full', settings: { _margin: box(32, 0, 0, 0) }, caption: 'The Course at Windham Mountain Club.' }),
      ]),
      { a: '1 1 380px', b: '1 1 420px', align: 'flex-start' },
    )], { anchor: 'directions' }),
  ],
};
