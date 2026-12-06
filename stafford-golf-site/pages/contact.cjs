// Contact
const L = require('../lib.cjs');
const { C, SANS, URL, TEL, PHONE, EMAIL, ADDRESS, px, box, gap, widget, band, stack, row, card, ruled, eyebrow, heading, H2, H3, text, button, btn, pageHero, split, typo, id } = L;

function form() {
  const f = (custom_id, field_type, field_label, required, width = '100', extra = {}) => ({ _id: id(), custom_id, field_type, field_label, placeholder: '', required: required ? 'true' : '', width, width_tablet: width, width_mobile: '100', ...extra });
  return widget('form', {
    form_name: 'Contact',
    form_fields: [
      f('name', 'text', 'Name', true, '50'), f('email', 'email', 'Email', true, '50'),
      f('phone', 'tel', 'Phone', false, '50'), f('dates', 'text', 'Dates you are interested in', false, '50'),
      f('message', 'textarea', 'Message', true, '100', { rows: 5 }),
    ],
    show_labels: 'true', mark_required: 'true', input_size: 'md', button_text: 'Send message', button_size: 'md', button_width: '100',
    submit_actions: ['email'], email_to: 'golfpro@staffordgolf.com', email_subject: 'New message from the Stafford Golf website', email_from_name: 'Roland Stafford Golf School website',
    success_message: 'Thank you. We will get back to you soon. To book right away, call 800-447-8894.',
    column_gap: px(16), row_gap: px(18), label_spacing: px(6),
    label_color: C.green, ...typo('label_typography', SANS, 14, 700, { lh: 1.4 }),
    field_text_color: C.body, field_background_color: C.white, field_border_color: L.C.borderStrong, field_border_width: box(1), field_border_radius: box(0),
    ...typo('field_typography', SANS, 16, 400, { lh: 1.5 }),
    button_background_color: C.red, button_text_color: C.white, button_background_hover_color: C.redHover, button_hover_color: C.white,
    button_border_radius: box(0), ...typo('button_typography', SANS, 15, 700, { lh: 1.2, ls: 0.03 }), button_text_padding: box(14, 24, 14, 24),
    custom_css: 'selector .elementor-field-group .elementor-field { padding: 11px 14px; min-height: 46px; }',
  });
}

module.exports = {
  slug: 'contact', title: 'Contact',
  build: (m) => [
    pageHero(null, 'Roland Stafford Golf School', 'Contact <strong style="font-weight:700">us</strong>', 'Call to book your school, or send us a message.', { minH: 'clamp(260px, 24vw, 340px)' }),
    band([split(
      ruled([
        eyebrow('there is no online booking'),
        H2('Call to book', { small: true }),
        heading(PHONE, 'p', 'clamp(32px, 4vw, 44px)', { ls: 0, lh: 1.2, link: TEL, settings: { custom_css: `selector a:hover { color: ${C.red}; }` } }),
        text(`<p><strong style="color:${C.green}">Email:</strong> <a href="mailto:${EMAIL}">${EMAIL}</a></p><p><strong style="color:${C.green}">School location:</strong> ${ADDRESS}</p><p><strong style="color:${C.green}">School hours:</strong> 9am to 3pm</p><p><strong style="color:${C.green}">Windham Golf Club Pro Shop:</strong> <a href="tel:5187349910">518-734-9910</a></p>`, { pSpace: 10, margin: box(16, 0, 0, 0) }),
        row([btn('Location & Rates', URL.rates, { margin: box(0) }), btn('Directions', URL.directions, { margin: box(0) })], { settings: { margin: box(24, 0, 0, 0) } }),
      ]),
      card([H3('Send us a message', { margin: box(0, 0, 20, 0) }), form()], { pad: box(32, 32, 32, 32), settings: { padding_mobile: box(24, 20, 24, 20) } }),
      { a: '1 1 360px', b: '1 1 460px', align: 'flex-start' },
    )], { bg: C.grey, topo: true }),
  ],
};
