// Golf Professionals
const L = require('../lib.cjs');
const { C, SERIF, URL, TEL, px, box, band, stack, row, grid, card, ruled, eyebrow, heading, H2, H3, text, button, btn, image, framed, pageHero, split, testimonial } = L;

const quote = (q, n, p) => container2([testimonial(q, n, p, { size: 16 })]);
function container2(children) {
  return L.container({ content_width: 'full', flex_direction: 'column', padding: box(18, 0, 0, 20), margin: box(20, 0, 0, 0),
    border_border: 'solid', border_width: box(0, 0, 0, 2), border_color: C.red }, children);
}
// Instructor card: green bar with round headshot, name and role; bio and testimonial below.
const pro = (name, role, bio, extra = [], photo) => L.card([
  L.container({
    content_width: 'full', flex_direction: 'row', flex_wrap: 'nowrap', flex_align_items: 'center', flex_gap: L.gap(16), padding: box(18, 26, 18, 26),
    padding_mobile: box(16, 20, 16, 20), background_background: 'classic', background_color: C.green,
  }, [
    ...(photo ? [image(photo, { size: 'full', settings: { _element_width: 'initial', _element_custom_width: px(76), _flex_size: 'none' },
      css: 'selector img { width: 76px; height: 76px; object-fit: cover; object-position: center 20%; border-radius: 50%; border: 2px solid #fff; display: block; }' })] : []),
    stack([H3(name, { color: C.white, size: 22 }), eyebrow(role, { color: C.white, size: 16 })]),
  ]),
  L.container({ content_width: 'full', flex_direction: 'column', padding: box(24, 26, 28, 26), padding_mobile: box(22, 20, 24, 20), custom_css: 'selector { flex: 1; }' }, [text(bio), ...extra]),
]);

module.exports = {
  slug: 'golf-professionals', title: 'Golf Professionals',
  build: (m) => {
    const proCard = (name, role, bio, extra, photo) => pro(name, role, bio, extra, photo);
    return [
      pageHero(m.westPoint, 'our instructors', 'Golf Professionals <strong style="font-weight:700">make the difference.</strong>', null, { pos: 'center 35%' }),
      band([
        text('The Golf Professionals at the Roland Stafford Golf School are selected not only on their playing and shot making ability but also on their communication skills, experienced eye and compassion. The emphasis has always been on quality golf instruction.',
          { align: 'center', size: 'clamp(18px, 2vw, 21px)', lh: 1.65, maxW: 820, settings: { _flex_align_self: 'center' } }),
        L.rule(),
        ruled([
          eyebrow('founded 45 years ago'),
          text('Roland and Susan Stafford established the school 45 years ago with a clear focus and goal. "We knew we could create a pre-eminent school wrapped around the Roland Stafford Teaching Method. Roland had his Master\'s in Education before he became a Golf Professional. He has created a unique approach unduplicated by anyone. Golf critics and experts alike say we have achieved our goal."', { margin: box(6, 0, 0, 0) }),
          btn('About Roland Stafford', URL.roland),
        ], { maxW: 820, settings: { _flex_align_self: 'center', align_self: 'center' } }),
      ], { align: 'center' }),
      band([split(
        image(m.susanProfile, { size: 'full', css: 'selector img { width: 100%; max-width: 210px; aspect-ratio: 232 / 298; object-fit: cover; background: #fff; padding: 8px; box-shadow: 0 10px 30px rgba(12,63,48,.14); display: block; margin: 0 auto; }' }),
        ruled([
          eyebrow('Golf Professional'),
          H2('Susan Stafford', { small: true }),
          text('Susan Stafford turned Golf Professional at age 31 under the mentorship of her late husband, Roland. She is an accomplished golfer having played on the Mini Tour and graduating from the PGA business school in 1987. Susan\'s success as a golf professional is second only to her entrepreneurial instinct. The Roland Stafford Golf School owes its longevity and continuous high quality standards to her leadership and vision. She is acknowledged as a respected business innovator in the area of golf school management and quality golf education delivery systems.'),
          L.container({ content_width: 'full', padding: box(18, 0, 0, 0) }, [testimonial('"Thank you for your outstanding ability to analyze my golf swing, your encouragement, and unfailing positive cheer!"', 'Kathleen Fernald', 'Yorktown Heights, NY', { size: 16 })]),
        ]),
        { a: '0 1 230px', b: '1 1 420px', reverse: true },
      )], { bg: C.grey, topo: true }),
      band([
        ...L.sectionHead('the teaching staff', 'Our Golf Professionals'),
        grid([
          proCard('Ron Milenko', 'Golf Professional', 'Before turning Golf Professional, Ron was a certified teaching Tennis Professional for 25 years. He earned his graduate degree from the University of Pittsburgh in Exercise Physiology and worked as a teacher of health and physical education in the Montgomery County public school district of Maryland until retirement in 2010. Now he is an avid worker and studier on the game of golf with the needed time to play and practice. His teaching skills are unsurpassed, his demeanor is one of patience and attentiveness, and students recognize the sincerity in his efforts to make them better golfers, which he does.',
            [quote('"My instructor, Ron, was incredibly helpful and patient. It really was an all-encompassing experience as we did everything from drills on the practice green and driving range to on-course instruction."', 'Eric Lau', 'New York, NY')], m.proRon),
          proCard('Colin Fraser', 'Golf Professional since 1991', 'Colin turned Golf Professional in 1991 but not until after several achievements as a junior player in Scotland, his native land. Colin won the Scottish Junior Championship (under 16) twice, Scottish Champion (under 18), represented Scotland in Home and European International Championships, represented Great Britain and Ireland in European Championships, and was the Scottish Stroke Play Champion. Roland recognized his talents immediately as a golfer and a teacher. His charm and sincerity are refreshing and his heritage evident with that Scottish burr. Padraig Harrington says his real star was Colin Fraser of the Roland Stafford Golf Schools.',
            [quote('"Just wanted to let you know what a great time my son Eric and I had at the golf school last week. After 31 years of playing the game I learned more from Colin in 2 days than ever before."', 'John and Eric Rostern', 'Holtsville, NY')], m.proColin),
          proCard('Harvey Bostic', 'PGA Life Member', 'Harvey started his golfing career early in life following in his father\'s footsteps, Harvey Bostic, Sr., PGA Professional. His playing career included NJCAA Finals Nashville, TN and first place Legends Division and PGA Sectional events. Harvey has been the Head Professional at Cypress Links GC Jupiter, FL and Lazy Swan Golf Village, Saugerties, NY. He has also served as a teaching Pro for the Canyon Club in Armonk, NY and several locations for the Roland Stafford Golf Schools. In addition to golf, Harvey studied Human Development (psychology) at the SUNY Empire College of New York and is a licensed mental health therapist.',
            [image(m.pga, { size: 'full', align: 'left', settings: { _margin: box(16, 0, 0, 0) }, css: 'selector img { width: 54px; }' }),
              quote('"Happy Holidays to you! Our time with you and Harvey was a highlight of our 2020!!! All the best to you in 2021."', 'Dan Anglin', 'Vienna, VA')], m.proHarvey),
        ], { min: 320, gap: 28, colsT: '1fr', colsM: '1fr', settings: L.rgap('grid_gaps', 28, 20, 16) }),
      ]),
      L.quoteBand('"Roland had the good fortune of being in the arena with the best players in the world. Obviously, this experience is invaluable in teaching the game of golf. I hope his ideas are passed on to as many golfers as possible at all levels of play."', 'Gary Player, PGA Tour'),
    ];
  },
};
