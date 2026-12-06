// Sweet Shot: Frequent Golfer Reward Program
const L = require('../lib.cjs');
const { C, SERIF, URL, TEL, REVIEW, px, box, band, stack, row, grid, ruled, eyebrow, heading, H2, text, button, btn, framed, pageHero, titledCard, split, offer, note, sectionHead } = L;

module.exports = {
  slug: 'sweet-shot', title: 'Sweet Shot',
  build: (m) => [
    pageHero(m.classKeith, 'Frequent Golfer Reward Program', '"Sweet Shot" <strong style="font-weight:700">frequent golfer discounts</strong>', 'Returning students receive a golf discount.', { pos: 'center 35%' }),
    band([split(
      ruled([
        eyebrow('continue on the right road'),
        H2('Come see us again!', { small: true }),
        text('We know the road to mastering the golf game is never ending. The Frequent Golfer Reward Program "Sweet Shot" is our golf school discount incentive for repeat students to continue their quest for better golf. All of us at the Roland Stafford Golf School not only want to see you again but sincerely believe we have the simplest and best golf-teaching program available.'),
        text('For instance, if you have attended any of our school locations at any time, your 2nd enrollment would entitle you to a $30 discount in a 3-day school or a $20 discount in a 2-day school. As a 5-time attendee, you would receive a $75 discount in a 3-day school or a $50 discount in a 2-day school.', { margin: box(16, 0, 0, 0) }),
        row([button('Call to Book', TEL, 'red'), btn('Golf School Rates', URL.rates, { margin: box(0) })], { settings: { margin: box(24, 0, 0, 0) } }),
      ]),
      titledCard('Frequent Golfer Reward Program', [
        text('Attendance recognition is retroactive from April 27, 1990.', { pSpace: 0 }),
        stack([
          offer('$10', '2 time attendees receive a $10 a day discount'),
          offer('$15', '3 time attendees receive a $15 a day discount'),
          offer('$20', '4 time attendees receive a $20 a day discount'),
          offer('$25', '5 time attendees receive a $25 a day discount', true),
        ]),
        text('After the fifth attendance the student will continue to receive a $25 per day discount.', { pSpace: 0 }),
      ]),
      { a: '1 1 420px', b: '1 1 380px', align: 'flex-start' },
    )]),
    band([
      note('Special Packages may not be combined with any other discount including the Frequent Golfer "Sweet Shot" Program. Sweet Shot members will receive attendance recognition. This offer is non-transferable and is subject to availability. This program may be cancelled at any time without notice and any rewards not redeemed by date of cancellation will be forfeited.', { align: 'center', maxW: 820, settings: { _flex_align_self: 'center' } }),
    ], { bg: C.grey, pad: ['40px', '40px'], align: 'center' }),
    band([
      ...sectionHead('class pictures', 'Our Returning Golfers'),
      grid([
        framed(m.classHarvey, '4/3', { caption: 'Golf Professional Harvey Bostic with Les, Harold, Barry and Nate.' }),
        framed(m.classRon, '4/3', { caption: 'Ron, Al, Pat, Jim and Tom.' }),
        framed(m.classAnn, '4/3', { pos: 'center 62%', caption: 'Ann, Barbara, Diane and Jennie.' }),
      ], { min: 280, gap: 28, colsT: 'repeat(3, minmax(0, 1fr))', colsM: '1fr', settings: L.rgap('grid_gaps', 28, 20, 16) }),
    ]),
    band([
      L.ruled([L.testimonial('"I have attended Golf School twice over the last 5 years, most recently this past June! I learned so much and thoroughly enjoyed the 3 days of lessons. Sue is the ultimate professional and I look forward to golf school again next summer!!"', 'Diane Kletz', '', { size: 'clamp(18px, 2vw, 21px)' })], { maxW: 760, settings: { _flex_align_self: 'center' } }),
    ], { align: 'center', pad: ['0px', 'clamp(56px, 7vw, 96px)'] }),
    band([
      eyebrow('been to the school?', { align: 'center' }),
      H2('Tell other golfers about it', { align: 'center' }),
      text('Your review helps other golfers find the Roland Stafford Golf School.', { align: 'center', margin: box(12, 0, 0, 0) }),
      row([button('Leave us a Google review', REVIEW, 'red')], { justify: 'center', settings: { margin: box(24, 0, 0, 0) } }),
    ], { bg: C.grey, topo: 'fade', align: 'center' }),
  ],
};
