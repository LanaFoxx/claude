# Logworks restyle build

Generates the Logworks Elementor header, footer and page drafts from the Top Notch Painting design (exported from the live painting site).

- `header.py`, `footer.py`, `loghomes.py` write `header.json`, `footer.json`, `loghomes.json` (Elementor element data).
- On topnotch-logworks.com these are saved to: header template 461, footer template 462, draft page 460 (Log Homes).
- The header and footer only apply to the new draft pages (theme builder conditions limited to those page IDs).
- Code Snippet 6 renders only the new draft pages with the Hello Elementor theme; the live pages keep the current theme.
- New menu: "New design main (draft)" (not assigned to any menu location).

Go-live plan: once the client approves, copy each draft into the live page or service post at the same URL, switch the theme to Hello Elementor, widen the header/footer conditions to the entire site, and remove the preview snippet.

## All pages (Dec 28)

Generators: `services.py` (service pages, helpers in `svc.py`), `about.py` (About, Value Statement, Core Values, Charitable Giving, Careers), `rest.py` (Home, Services, Gallery, Testimonials, Contact). Each writes `<page>.json`, saved to its draft with `save.js ID file.json draft`.

| Page | Draft ID | Live URL it will replace |
|---|---|---|
| Home | 505 | / |
| About Us | 506 | /about-us/ |
| Value Statement | 507 | /about-us/value-statement/ |
| Core Values | 508 | /about-us/core-values/ |
| Charitable Giving Policy | 509 | /about-us/charitable-giving-policy/ |
| Services | 510 | /services/ |
| Log Homes | 460 | /our_services/log-homes/ |
| Log & Timber Accents | 511 | /our_services/log-timber-accents/ |
| Timber Framing | 512 | /our_services/timber-framing/ |
| Log Railing | 513 | /our_services/log-railing/ |
| Log Stairs | 514 | /our_services/log-stairs/ |
| Log Restoration & Maintenance | 515 | /our_services/log-home-restoration/ |
| Log Rot Mitigation | 516 | /log-rot-repair/ |
| Chinking and Sealing | 517 | /our_services/chinking-and-sealing/ |
| Gallery | 518 | /gallery/ |
| Testimonials | 519 | /testimonials/ |
| Career Opportunities | 520 | /career-opportunities/ |
| Contact | 521 | /contact/ |

`preview-snippet.php` is Code Snippet 6. It swaps the theme to Hello Elementor only for these draft IDs and adds the amber "New design preview" bar with a link to the same page on the current site. It also rewrites links so the new menu stays inside the new-design previews. Remove it at launch.

## Review notes tool (Code Snippet 7)

`review-notes-snippet.php` adds a "Leave a note" button to the preview bar on the new-design draft pages. Reviewers click a spot and type a note, with no login. Notes are saved as private "Review notes" in wp-admin (Review notes menu), with the page, the clicked text or photo, the screen width and an "Open on page" link. Requests need a per-page token printed only on preview pages, and are rate limited. Remove the snippet at launch.
