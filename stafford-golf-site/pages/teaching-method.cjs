// Teaching Method (combines the old Teaching Method, Short Game, Video Lessons and Golf Tips pages)
const L = require('../lib.cjs');
const { C, SERIF, URL, TEL, px, box, band, stack, row, grid, card, ruled, eyebrow, heading, H2, H3, text, button, btn, framed, image, pageHero, sectionHead, split } = L;

// Video lessons (from the old video.html page), embedded with Elementor's Video widget
const VIDEOS = [
  ['yr-pyc8u41U', 'The Grip', 'Hold the club correctly to reach your potential.'],
  ['ajVv2Mm5ou4', 'Levels', 'Set up level horizontally and vertically.'],
  ['4CDcWimBzQk', 'Connection', 'Keep your elbows in front of the center, the same distance from the center and the same distance apart throughout the swing.'],
  ['cCvTnY44zeQ', 'Tempo', 'All things being equal, you have to have a smooth and rhythmic tempo.'],
  ['E7hRanLnnzU', 'Flop Shot', 'Short game'],
  ['rzz_oj38NKY', 'Bunker Shots', 'Short game'],
  ['Wg5redATJDw', 'Chip Shot', 'Short game'],
  ['Ez4sei62VQg', 'Putting', 'Short game'],
  ['tRXYNxL3kQ8', '5 Iron Chip Shot', 'Short game'],
];
const video = ([yt, title, body]) => stack([
  L.widget('video', { video_type: 'youtube', youtube_url: `https://www.youtube.com/watch?v=${yt}`, yt_privacy: 'yes', lazy_load: 'yes', rel: '', modestbranding: 'yes', aspect_ratio: '169',
    custom_css: 'selector .elementor-wrapper { box-shadow: 0 10px 30px rgba(12,63,48,.1); }' }),
  H3(title, { size: 19, margin: box(14, 0, 4, 0) }),
  text(body, { size: 15, lh: 1.6, pSpace: 0 }),
]);

const element = (n, title, html) => card([
  heading(n, 'p', 44, { color: C.red, ls: 0, lh: 1, family: SERIF, weight: 500, style: 'italic' }),
  H3(title, { margin: box(10, 0, 12, 0) }),
  text(html),
], { pad: box(32, 30, 32, 30), settings: { padding_mobile: box(26, 22, 26, 22), custom_css: 'selector { border-top: 3px solid #b3261e; }' } });

module.exports = {
  slug: 'teaching-method', title: 'Teaching Method',
  build: (m) => [
    pageHero(null, 'rhythm and tempo', 'The Roland Stafford <strong style="font-weight:700">Teaching Method</strong>', 'Its brilliance is its simplicity.',
      { buttons: [button('Call to Book', TEL, 'red', { big: true }), button('Watch the Video Lessons', '#video-lessons', 'white', { big: true })] }),
    band([split(
      ruled([
        eyebrow('"Its brilliance is its simplicity"'),
        H2('A simple method for a perplexing game', { small: true }),
        text('The Roland Stafford teaching method was created by the school\'s namesake Roland Stafford, to simplify the learning process of this perplexing game. Roland was able to reduce the golf swing into just four basic elements in which all swing errors can be classified. The brilliance of its simplicity makes it easy for students to understand, which in turn breeds confidence and allows them their best game on the golf course. Proven and demonstrated over time, this method works for golfers at all levels of abilities.'),
        text('As an educator with a Master\'s Degree in Music Education, Roland\'s musical talents and golf abilities together culminated in his success as a player, and evolved into his golf instruction methodology that has been benefiting students of the game for over 44 years. As you might assume, rhythm and tempo are critical elements of his teaching methodology.', { margin: box(16, 0, 0, 0) }),
      ]),
      framed(m.demo, '3/2', { size: 'full', caption: 'A Roland Stafford Golf Professional demonstrating on the driving range.' }),
      { a: '1 1 420px', b: '0 1 420px' },
    )]),
    band([
      ...sectionHead('the four basic elements', 'The Four Elements of the Swing'),
      grid([
        element('First', 'The grip', '<p>You must have the proper grip if you are to reach your potential.</p><p><strong>Left Hand:</strong> The club should be placed across the bottom of the fingers. When you close your fingers and thumb on the club, make sure the bottom of your index finger and thumb is pointing at your right eye. You will notice when you close your fingers on the club that the club moves slightly across the palm.</p><p><strong>Right Hand:</strong> The club should be placed in the fingers of the right hand. Make sure the heel of the right hand covers the thumb of the left. Try not to hold the club too tightly.</p>'),
        element('Second', 'Stay level', 'The head, shoulders, hips and knees should be as level as possible at address and throughout the swing. The ball being on the ground and your right hand being lower on the club automatically tilts your shoulders. Do not exaggerate this tilt. The hands are positioned over the ball at address.'),
        element('Third', 'Connection', 'The feeling is the arms and body working together: connection. The elbows stay together and in front of your body throughout the swing. About waist high in the backswing the right arm will hinge. If you keep your elbows together through the hitting area, the left arm will rotate, the right arm will extend and cross the left producing the crossover. This is the power.'),
        element('Fourth', 'Tempo', 'Tempo: "a characteristic rate of activity". For our purposes, tempo is the length of time it takes to make a swing from start to finish. Speed is how fast the club swings. You must have a smooth, rhythmic tempo to get the most out of your swing. Not fast, not slow, but smooth and rhythmic. Try to swing all your clubs with the same tempo. The speed of the club is dictated by the length of the club and should not be your concern. The same tempo is your concern.'),
      ], { min: 420, gap: 28, colsM: '1fr', settings: L.rgap('grid_gaps', 28, 20, 16) }),
    ], { bg: C.grey, topo: true }),
    band([
      ...sectionHead('free on-line golf instruction', 'Video Lessons'),
      text('Roland broke the golf swing down into 4 fundamentals: grip, levels, connection and tempo. *Note your upper torso is referred to as your center. To lower your score the short game also requires good mechanics and some specialty shots. Here\'s just a few.', { align: 'center', maxW: 720, settings: { _flex_align_self: 'center', _margin: box(0, 0, 36, 0) } }),
      grid(VIDEOS.map(video), { min: 300, gap: 28, colsT: 'repeat(2, minmax(0, 1fr))', colsM: '1fr', align: 'start', settings: L.rgap('grid_gaps', 28, 20, 24) }),
    ], { anchor: 'video-lessons' }),
    band([
      split(
        ruled([
          eyebrow('for left-handed golfers'),
          H2('A Note To Left-Handers', { small: true }),
          text('Although we illustrate for right-handers does not mean we have forgotten about you. We know you are used to mirroring everything you read and understand that it is impractical to describe everything both ways. We do want to point out that if you are a naturally left-handed person, you should play golf left-handed.'),
        ]),
        grid([m.teach1, m.teach2, m.teach3].map((x) => framed(x, '1', { size: 'full' })), { cols: 'repeat(3, minmax(0, 1fr))', gap: 14 }),
        { a: '1 1 360px', b: '1 1 420px' },
      ),
    ], { bg: C.grey, topo: true }),
    band([
      eyebrow('see it for yourself', { align: 'center' }),
      H2('Learn the method at our Windham golf school', { align: 'center' }),
      text('Our experienced Golf Professionals have the communication skills and the knowledge to present this method clearly and simply to you. We apply lots of personal attention and work within the parameters of each individual for all levels of abilities.', { align: 'center', maxW: 640, margin: box(16, 0, 0, 0), settings: { _flex_align_self: 'center' } }),
      row([button('Call to Book', TEL, 'red'), button('The School Day', URL.day, 'outline'), button('Location & Rates', URL.rates, 'outline')], { justify: 'center', settings: { margin: box(24, 0, 0, 0) } }),
    ], { align: 'center' }),
  ],
};
