# Roland Stafford Golf School – Elementor build

Builds the staffordgolf.com redesign (Claude Design handoff, Dec 2026) on the staging site
**https://staging165.dreamweb.digital** as native Elementor content (WordPress 7.1, Hello Elementor,
Elementor + Elementor Pro). No HTML widgets: every heading, paragraph, price, date tile, button, image,
menu, testimonial and form is a normal Elementor widget the client can edit.

## Pages

| Page | Slug | Source copy |
| --- | --- | --- |
| Home (front page) | `/` | Home.dc.html (high fidelity) |
| Teaching Method | `/teaching-method/` | Revised-Teaching-Method |
| Windham Golf Club | `/windham-golf-club/` (anchors `#rates`, `#special-pricing`, `#accommodations`, `#directions`) | Revised Part 1 + Part 2 New York page |
| Golf School Day | `/golf-school-day/` | Revised-School-Day |
| Women's Schools | `/womens-golf-schools/` (`#dates`) | Revised-Women |
| Parent/Child Schools | `/parent-child-golf-school/` (`#specials`) | Revised-Parent-Child |
| Golf Professionals | `/golf-professionals/` | Revised-Golf-Professional-Page |
| Sweet Shot | `/sweet-shot/` | Revised-SweetShot |
| Contact | `/contact/` | Contact details + Elementor Pro form |

Site-wide: **Stafford Header** and **Stafford Footer** Theme Builder templates (Entire Site). The footer
template holds the "Call to book your school" contact band with the hills and golf pin.
Menus: Main Menu (desktop nav), Mobile Menu (all pages, hamburger), Schools Menu (white strip under
the header), Footer Menu.

## Responsive

Breakpoints: mobile ≤767, tablet ≤1024, laptop ≤1079 (added so the full nav shows only from 1080px,
as in the design). Below 1080px the nav becomes the hamburger menu and the schools strip hides.
Grids use `repeat(auto-fit, minmax(...))` like the design; three-card rows go one column (text) or
stay three across (photos) on tablet so nothing is left orphaned. Checked at 1440, 820 and 390px:
no horizontal scroll on any page.

## Files

* `lib.cjs` – tokens, components, header, footer/contact band, Site Settings (kit) incl. custom CSS
  (contour texture, hero overlay, hills + pin). `topo.css.txt` is the contour SVG from the design.
* `pages/*.cjs` – one module per page.
* `setup.cjs` – uploads the WebP media with alt text, creates pages, menus, front page, permalinks.
* `deploy.cjs` – `node deploy.cjs [kit] [chrome] [page-slug ...]` (no args = everything). Opens each
  document in the Elementor editor, replaces its content and publishes. Needs a logged-in Playwright
  storage state (`STATE`) and the `PREP` JSON written by `setup.cjs`.

Once the client starts editing in Elementor, do not redeploy a page from `pages/*.cjs` without
checking for their edits first.

## Open items before launch

* Contact form emails the WordPress admin on staging. Onboarding says inquiries go to
  slpstafford@gmail.com, but on the first call Susan said she does not want her Gmail used for business
  (she prefers golfpro@staffordgolf.com). Confirm the recipient.
* Women's dates: the Women's page document has dates that do not fall on Mon–Wed / Sat–Sun in 2027
  (e.g. "July 13-15", "June 7-8"). Both pages use the home-page document dates, which match the 2027 calendar.
* Drive time from Manhattan (2 1/2 vs 2 hours); foursome savings ($698 vs $424–$1170).
* Teaching Method copy says "for over twenty six years" (home doc says twenty-nine; school is 45 years old).
* "See Movie" video links: no video files or URLs supplied, so they are left out.
* Golf Professionals: client said one pro will be dropped and one added (info not yet supplied).
* No parent-and-child photo; the 1st tee photo stands in. teach-1/2/3, panorama and the driving range
  demo photo are low resolution.
* Facebook URL not supplied, so the footer has no Facebook link yet.
* No SEO plugin yet (meta descriptions, sitemaps); 301 redirects from the old `.html` URLs at launch.
