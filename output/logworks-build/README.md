# Logworks restyle build

Generates the Logworks Elementor header, footer and page drafts from the Top Notch Painting design (exported from the live painting site).

- `header.py`, `footer.py`, `loghomes.py` write `header.json`, `footer.json`, `loghomes.json` (Elementor element data).
- On topnotch-logworks.com these are saved to: header template 461, footer template 462, draft page 460 (Log Homes).
- The header and footer only apply to the new draft pages (theme builder conditions limited to those page IDs).
- Code Snippet 6 renders only the new draft pages with the Hello Elementor theme; the live pages keep the current theme.
- New menu: "New design main (draft)" (not assigned to any menu location).

Go-live plan: once the client approves, copy each draft into the live page or service post at the same URL, switch the theme to Hello Elementor, widen the header/footer conditions to the entire site, and remove the preview snippet.
