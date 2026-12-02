// Golf School Day: 1, 2 and 3-day schools
const L = require('../lib.cjs');
const { C, URL, TEL, box, band, stack, row, grid, ruled, eyebrow, H2, text, button, btn, framed, pageHero, sectionHead, titledCard, split } = L;

module.exports = {
  slug: 'golf-school-day', title: 'Golf School Day',
  build: (m) => [
    pageHero(m.pitching, '1, 2 and 3-day golf schools', 'The <strong style="font-weight:700">School Day</strong>', 'Improve your swing, learn new shots and apply them on the golf course.',
      { buttons: [button('Call to Book', TEL, 'red', { big: true }), button('Location & Rates', URL.rates, 'white', { big: true })] }),
    band([split(
      ruled([
        eyebrow('9:00 am to 3:00 pm'),
        H2('A day at the golf school', { small: true }),
        text('We offer 1, 2 and 3-day golf schools. Lessons typically run from 9:00 am to 3:00 pm with an hour break for lunch around noon. During class, the rules and etiquette of golf are explained along with the golf equipment best for you. Golf course play with cart and resort facilities to include The Club House restaurant can be enjoyed after school.'),
        text('Small classes of no more than five students to each golf professional assures personalized attention and comprehensive instruction. A lesson plan is developed for each class and the same instructor stays with his or her own class to ensure continuity and to follow the progress of the student for the duration of the course.', { margin: box(16, 0, 0, 0) }),
      ]),
      framed(m.playing, '4/3', { caption: 'Playing lessons are an important part of our program, even for beginners.' }),
      { a: '1 1 420px', b: '0 1 480px' },
    )]),
    band([
      eyebrow('seeing is believing', { align: 'center' }),
      H2('Video analysis and playing lessons', { align: 'center' }),
      L.rule(),
      text('Seeing is believing and video is an essential learning tool used to analyze all parts of your swing. Your instructor will evaluate your swing and show you exactly the areas that need improvement. Practice drills may be used to help speed up the process of improving. After the video, analysis and some practice, we will work with you to apply what you have learned in the practice areas on the golf course. Playing lessons are an important part of our program, even for beginners.', { align: 'center', maxW: 760, settings: { _flex_align_self: 'center' } }),
    ], { bg: C.grey, topo: 'fade', align: 'center' }),
    band([
      ...sectionHead('choose your school', '1, 2 and 3-Day Golf Schools'),
      grid([
        titledCard('1-Day Golf School', [text('Midweeks are Mondays from 9 to 3 with an hour break for lunch around noon and Weekends are Saturday from 9 to 3 with an hour break for lunch. This package includes the same 5 hours of instruction with all areas of the game covered as our 2-day school, with green fees and cart during and after on the day of instruction so you may play after class as well.')]),
        titledCard('2-Day Golf School', [text('Arrive on Friday for instruction on Saturday and Sunday or arrive on Sunday for instruction on Monday and Tuesday. During your two days, you will learn what all good swings have in common. Video analysis will show you exactly where your swing errors are and your golf professional will work with you to correct them. All areas of the game are covered in the practice areas to include irons, woods and hybrids; the short game to include putting, chipping and pitching; playing lessons to include one afternoon for beginners and both days for the more advanced classes. Play after class, carts and green fees are included.')]),
        titledCard('3-Day Golf School', [text('In three days you will learn what all good swings have in common. Video analysis will show you exactly where your problems are and your golf professional will work with you to correct them. All areas of the game are covered in the practice areas to include irons, woods and hybrids; the short game to include putting, chipping, bunkers and pitching; playing lessons to include two or three sessions on the golf course depending on class ability. The 3-day school gives you more playing time to apply your changes on the golf course. Play golf after class, carts and green fees are included.')]),
      ], { min: 300, gap: 28, colsT: '1fr', colsM: '1fr', settings: L.rgap('grid_gaps', 28, 20, 16) }),
      row([btn('Golf School Rates', URL.rates, { margin: box(0) }), btn('Upcoming Women\'s Schools', URL.women, { margin: box(0) })], { justify: 'center', settings: { margin: box(36, 0, 0, 0) } }),
    ], { bg: C.grey, topo: true }),
    band([
      eyebrow('the Roland Stafford Teaching Method', { align: 'center' }),
      H2('Learn the method before you arrive', { align: 'center' }),
      text('Read about the teaching method right from your computer on our website. Join us at our resort destination in Windham NY offering great instruction using the Roland Stafford Teaching Method.', { align: 'center', maxW: 640, margin: box(16, 0, 0, 0), settings: { _flex_align_self: 'center' } }),
      btn('The Teaching Method', URL.teaching, { align: 'center', margin: box(24, 0, 0, 0) }),
    ], { align: 'center' }),
  ],
};
