// Women's Golf Schools
const L = require('../lib.cjs');
const H = require('./home.cjs');
const W = require('./windham-golf-club.cjs');
const { C, SERIF, URL, TEL, px, box, band, stack, row, grid, card, ruled, eyebrow, heading, H2, H3, text, button, btn, framed, list, pageHero, sectionHead,
  titledCard, dateGroup, split, note, testimonial } = L;

const price = (t) => heading(t, 'p', 21, { color: C.red, ls: 0, lh: 1.3 });

module.exports = {
  slug: 'womens-golf-schools', title: "Women's Schools",
  build: (m) => [
    pageHero(m.women, "conducted by Susan Stafford", "Women's <strong style=\"font-weight:700\">Golf Schools</strong>", 'The Roland Stafford Teaching Method is particularly successful with women.',
      { pos: 'center 30%', buttons: [button('Call to Book', TEL, 'red', { big: true }), button('2027 Dates', '#dates', 'white', { big: true })] }),
    band([split(
      ruled([
        eyebrow('a letter from Susan'),
        H2('Dear Women,', { small: true }),
        text('<p>Learning to play golf has been one of the greatest joys of my life. It has opened doors for new friendships, created travel opportunities and has kept me physically and mentally fit. Because of its perplexity, golf is a personal challenge. I set attainable goals, and when reached, they build my confidence and self-esteem.</p><p>The Roland Stafford Teaching Method is particularly successful with women. The arms and body work together to generate the power needed in the golf swing. This movement applies to women of all sizes and athletic ability and is the key to hitting the ball farther. We\'ll show you how to reach your potential with positive thoughts rather than restrictive thoughts such as "keeping your head down" or "keeping your left arm straight".</p><p>As the popularity of golf continues to rise, we at the Roland Stafford Golf Schools have a sensible approach to this challenging game with lots of mental spin and a good clean focus on fun versus fury.</p><p>In a special effort to encourage more women to participate in the game of golf we have set aside the following dates at our Windham location to make your learning experience the best ever. Three days will give us plenty of time for play on the golf course.</p>'),
        text('Sincerely,<br>Susan Stafford', { family: SERIF, style: 'italic', size: 22, lh: 1.4, color: C.green, margin: box(16, 0, 0, 0) }),
      ]),
      framed(m.women2, '4/3', { caption: "Joyce, Jenny, Ellis, Abby and Arlene at a Women's School." }),
      { a: '1 1 440px', b: '0 1 480px' },
    )]),
    band([
      ...sectionHead('dates and prices', "2027 Women's Golf Schools"),
      row([
        titledCard('3-Day Midweek', [dateGroup('Classes', 'Monday, Tuesday and Wednesday', H.WOMEN_MIDWEEK), price('$1095 per person')], { settings: { custom_css: 'selector { flex: 1 1 380px; min-width: 0; }' } }),
        titledCard('2-Day Weekend', [dateGroup('Classes', 'Saturday and Sunday', H.WOMEN_WEEKEND, true), price('$728 per person')], { settings: { custom_css: 'selector { flex: 1 1 380px; min-width: 0; }' } }),
      ], { align: 'stretch', settings: { custom_css: '@media (max-width: 1079px) { selector { flex-direction: column; } }', ...L.rgap('flex_gap', 28, 20, 16) } }),
      row([btn('See Windham Golf Club for additional prices', URL.rates, { margin: box(0) }), button('Call to Book', TEL, 'red')], { justify: 'center', settings: { margin: box(32, 0, 0, 0) } }),
    ], { bg: C.grey, topo: true, anchor: 'dates' }),
    band([
      grid([
        titledCard('Resort rates include', [list(['5 hours of instruction daily', '4-5 students to each Golf Professional', 'Greens fees during and after class', 'Golf cart during and after class', 'On-course instruction', 'Video analysis', 'Rules and etiquette clinic', 'Equipment fitting']), note('*Gratuities not included for golf instructors.')], { titleSize: 21 }),
        titledCard('Students take home', [list(['A monogrammed Imperial cap', 'Bag tag', 'Tees, markers and divot repair kit', 'Review sheet', 'A new or improved golf swing'])], { titleSize: 21 }),
      ], { min: 300, gap: 28, settings: L.rgap('grid_gaps', 28, 20, 16) }),
      L.split(
        ruled([
          eyebrow('your school day'),
          H2('Schedule', { small: true }),
          text('<p>Our daily schedule starts at 9:00AM with an introduction on your first day of class by Susan Stafford. Classes are arranged with a maximum of 5 students to each Golf Professional. Instruction takes place on our beautifully maintained practice areas, allowing all students the opportunity to work on all areas of their game.</p><p>We talk about equipment and can fit you for golf clubs best suited for your game. A clinic on the Rules of Golf and Etiquette will eliminate your fears of intimidation on the golf course. Both the two-day and the three-day schools include playing lessons. School instruction ends at 3:00PM, but the course is open to dark.</p>'),
        ]),
        ruled([
          eyebrow('after class'),
          H2('Restaurants', { small: true }),
          text('There are excellent restaurants in Windham to meet your dining and entertainment needs. Authentic French, Swiss, Irish, Italian, Mexican and American cuisines offer mouthwatering selections. The Golf Club restaurant is a great choice for lunch. Other recommended restaurants for dinner are Mill Rock, Prominence, Chicken Run and Brandy Wine.'),
          H3('The Windham Spa', { size: 20, margin: box(24, 0, 8, 0) }),
          text('It is just possible you will want a massage after a day of golf. The Windham Spa is beautifully appointed with private rooms for the perfect massage of your choice. The proprietress is Antonia Schreiber and a believer of practicing time honored traditions of health and wellness. Swedish, deep tissue, sports, Thai yoga and hot stone massages are all available. Visit <a href="https://www.thewindhamspa.com" target="_blank" rel="noopener">thewindhamspa.com</a> for all the information and additional services. Call in advance for an appointment: <a href="tel:5187349617">518-734-9617</a>.'),
        ]),
        { align: 'flex-start', gap: 64 },
      ),
    ], { gap: 64 }),
    band([
      L.split(
        ruled([
          eyebrow('where to stay'),
          H2('Accommodations', { small: true }),
          text('Four of the best accommodations in Windham have been selected as a suggestion. These resorts are located either on, adjacent to or around the corner from the golf course and Country Club. <a href="https://www.airbnb.com/windham-ny/stays" target="_blank" rel="noopener">Airbnb</a> is another source for looking for accommodations.'),
          list(['The Outpost', 'Eastwind', 'Hotel Vienna', 'Wylder Windham', 'Albergo Allegria'], { icon: 'fas fa-circle', settings: { icon_size: px(6), _margin: box(16, 0, 0, 0) } }),
          btn('Lodging details', URL.lodging),
        ]),
        ruled([
          eyebrow("women's golf sources"),
          H2('LPGA Amateur Golf Association', { small: true }),
          text('A not-for-profit organization formed in 1991 to provide opportunities for women to learn, play, and enjoy the game of golf for business and for life.'),
          btn('lpgaamateurs.com', 'https://www.lpgaamateurs.com'),
        ]),
        { align: 'flex-start', gap: 64 },
      ),
    ], { bg: C.grey, topo: true }),
    band([
      ...sectionHead('class pictures', "Our Women's Classes"),
      grid([
        framed(m.women, '1', { pos: 'center 30%', caption: "Nancy, Barbara, Sue, Cindy and Jennie." }),
        framed(m.womenBeth, '1', { caption: 'Beth, Karin, Patricia and Sue.' }),
      ], { min: 300, gap: 28, settings: L.rgap('grid_gaps', 28, 20, 16) }),
    ]),
    band([
      H2('From Our Students', { align: 'center', ls: 0, settings: { typography_font_size: L.cs('clamp(24px, 2.8vw, 32px)'), _margin: box(0, 0, 36, 0) } }),
      grid([
        ruled([testimonial('"Dear Susan, I can\'t thank you enough again for the tremendous confidence you gave me to continue with my game. I had no idea this would be so much fun, let alone that I would come away with such a change in my swing and attitude! You are the best; expect a lot of my friends to be visiting soon!"', 'Nancy Carroll', 'Pennsylvania')]),
        ruled([testimonial('"I learned so much and know much better what to do. Susan, you were exactly what I needed. Thanks again for a great learning weekend for a very tough game that I love."', 'Barbara Abrams', 'New York, New York')]),
      ], { min: 320, gap: 48, settings: L.rgap('grid_gaps', 48, 32, 28) }),
    ], { bg: C.grey, topo: 'fade' }),
  ],
};
