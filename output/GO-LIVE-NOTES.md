# Top Notch Painting go-live (Dec 11, 2026)

The new design was rebuilt directly on www.topnotch-painting.com (no file transfer). The host's PHP lacks the zip extension, so the Elementor kit import couldn't run; each page and template was recreated through the WordPress and Elementor APIs.

## Backups taken before any change
- All-in-One WP Migration .wpress (Dec 9) and UpdraftPlus sets (Dec 9 and Dec 11), stored on the live server.
- Content snapshot of the old site: `output/live-site-snapshot-2026-12-04/`.

## What's live
- Theme: Hello Elementor (old theme "top-notch" is still installed, inactive).
- 19 new pages, header (797) and footer (798) set to Entire Site, front page = 821.
- Main Menu (7) and Mobile Menu (8).
- Old pages kept: city pages (Aspen, Vail, Eagle, Gypsum, Telluride, Painting Contractors) and the blog. Code Snippet 7 styles them for the new header.
- Old pages moved to draft: Home (8), Interior (230), Gallery (27), Contact (25), Testimonials (398), Chinking Sealing (19), Rot Mitigation (17), Log Home Refinishing (15), Financing-old (21), Exterior-old (13), Interior-old (11), and the two dead "Real Work" pages (553, 559).
- 301 redirects (Redirection plugin), query strings passed through:
  /chinking-sealing/, /rot-mitigation/, /log-home-refinishing/, /gallery/, /contact/, /testimonials/, /interior/, /home/.
- Forms (homepage, Request an Estimate, For Builders) email info@topnotch-logworks.com, from noreply@topnotch-painting.com, with reply-to set to the visitor's email.
- Footer email changed to info@topnotch-logworks.com (the address the old site used).
- Site title "Top Notch Painting", Yoast titles "Top Notch Painting | Page", site icon = round logo.

## Workarounds to remove later
- Code Snippet 5 "mbstring compatibility for Elementor": delete once the host enables PHP mbstring.
- Two photos (tn-accent-wall.jpg, tn-stairwell.jpg) are blocked by the Sucuri firewall on upload. Temporary substitutes are on Our Work, Interior Painting and Commercial & HOA.

## Still open
- Elementor Pro license: Connect & Activate under Elementor > License.
- Host: enable PHP mbstring and zip.
- Sucuri: purge its cache after edits (it caches pages for up to an hour).
- robots.txt (a physical file on the server) lists about 15 random-name sitemaps that 404, likely left over from an old hack. Dave should replace it with a clean one. The Wordfence malware scan on Dec 11 came back clean.
- Change the Tela-TopNotchPainting password (it was emailed in plain text).
- Clean up the migration plugins (All-in-One, WPvivid) and the backups once the client signs off.
