// Uploads the Founders Grotesk WOFF2 files through the WordPress Font Library (REST), which accepts
// font files on hosts where the media library and Elementor's Custom Fonts refuse them. Files land in
// /wp-content/uploads/fonts/, which bs-site.css references.
//   WP_URL=... STATE=state.json FONTS=dir node tools/fonts.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const FACES = [
  ['Founders Grotesk X-Condensed', 'founders-grotesk-x-condensed', '700', 'FoundersGroteskX-Condensed-Bold'],
  ['Founders Grotesk', 'founders-grotesk', '300', 'FoundersGrotesk-Light'],
  ['Founders Grotesk', 'founders-grotesk', '400', 'FoundersGrotesk-Regular'],
  ['Founders Grotesk', 'founders-grotesk', '700', 'FoundersGrotesk-Bold'],
];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ storageState: process.env.STATE });
  const p = await ctx.newPage();
  await p.goto(`${process.env.WP_URL}/wp-admin/`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  for (const [name, slug, weight, file] of FACES) {
    const data = fs.readFileSync(`${process.env.FONTS}/${file}.woff2`).toString('base64');
    const r = await p.evaluate(async ([name, slug, weight, file, data]) => {
      const h = { 'X-WP-Nonce': await (await fetch('/wp-admin/admin-ajax.php?action=rest-nonce')).text() };
      let fam = (await (await fetch(`/wp-json/wp/v2/font-families?slug=${slug}`, { headers: h })).json())[0];
      if (!fam) {
        const fd = new FormData();
        fd.append('font_family_settings', JSON.stringify({ name, slug, fontFamily: `"${name}", sans-serif` }));
        fam = await (await fetch('/wp-json/wp/v2/font-families', { method: 'POST', headers: h, body: fd })).json();
        if (!fam.id) return 'family error ' + JSON.stringify(fam).slice(0, 160);
      }
      // The faces listing is not reliably scoped to the family, so match on parent + weight.
      const faces = await (await fetch(`/wp-json/wp/v2/font-families/${fam.id}/font-faces?per_page=100`, { headers: h })).json();
      const have = faces.find((f) => f.parent === fam.id && f.font_face_settings.fontWeight === weight);
      if (have) return `exists ${have.font_face_settings.src}`;
      const fd = new FormData();
      fd.append('font_face_settings', JSON.stringify({ fontFamily: `"${name}"`, fontWeight: weight, fontStyle: 'normal', src: 'file-0' }));
      fd.append('file-0', new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'font/woff2' }), `${file}.woff2`);
      const j = await (await fetch(`/wp-json/wp/v2/font-families/${fam.id}/font-faces`, { method: 'POST', headers: h, body: fd })).json();
      return j.id ? `uploaded ${j.font_face_settings.src}` : 'face error ' + JSON.stringify(j).slice(0, 160);
    }, [name, slug, weight, file, data]);
    console.log(file, r);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
