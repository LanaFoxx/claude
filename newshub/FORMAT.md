# TECHNE News Hub: story format (WordPress, staging164)

Every News Hub item is an ordinary WordPress **post**. The News Hub page (`/news-hub/`, page 581) and the
story template (Theme Builder single 582) read posts only, so a human editor (Posts → Add New) and a future
automated run (WP REST API) create stories in exactly the same way. Nothing else needs changing for a content
update: no page edits, no template edits, no script edits.

The page script reads the posts from
`GET /wp-json/wp/v2/posts?categories[terms]=8&categories[include_children]=1&per_page=100&orderby=date&order=desc&_fields=id,slug,date,modified,link,title,excerpt,content,class_list&_=<timestamp>`
with `cache: 'no-store'` (newest first, no caching) and rebuilds the client's Prompt 2 shape in the browser as
`window.TECHNE_STORIES = { updated, stories: [...] }`.

## Field mapping (client Prompt 2 → WordPress)

| Prompt 2 field | WordPress | Notes |
|---|---|---|
| `id` | post **slug** | short kebab-case, unique. Old `#id` links on /news-hub/ redirect to the story page |
| `type` | tag **Podcasts** (id 19) = `episode`; any other type tag = `news` | |
| `sector` | **one child category of News Hub** | Space 9, Defence 10, Robotics 11, Health Tech 12, Critical Materials 13, Advanced Mobility 14. Do not tick the parent "News Hub" (8) on its own |
| `category` | **one tag** | Industry News 15 (`industry`), Funding 16 (`funding`), Leaders 17 (`leaders`), Start-ups 18 (`startups`), Podcasts 19 (`episode`) |
| `date` | post **date** | publication date; sort key. Use a time of day to order stories within one day |
| `title` | post **title** | TECHNE's own headline, UK English, "TECHNE" in capitals |
| `summary` | post **excerpt** | one sentence. Always fill it, otherwise WordPress makes one from the body |
| `company`, `person`, `role` | **facts list** (first block of the content) | see below |
| `pillar` | facts list line `Pillar:` | episodes only; the label (e.g. `Connect To Orbit`) or the key (`space`, `vis`, …) |
| `logo` | facts list line `Logo:` | optional; only TECHNE-owned or licensed logo URLs |
| *(extra)* location | facts list line `Location: Place (lat, lon)` | puts the pin on the globe. Without it the script guesses from the text |
| `blog` | paragraphs in the content | 2–3 short paragraphs, 120–180 words. Optional `## heading` → Heading block, `> quote` → Quote block |
| `sources` | a heading **Sources** followed by a list of links | link text = `Publication: article title`, link = article URL |
| `related` | a heading **Related** followed by a list of links to other story URLs | slugs are read from the links; links to deleted stories are ignored |
| episode "Listen now" | a Buttons block with one button "Listen now →" linking to the episode page | episodes only |

## Content layout (post_content, block markup)

```html
<!-- wp:list {"className":"nh-facts"} -->
<ul class="wp-block-list nh-facts"><!-- wp:list-item --><li>Company: Energy Vault</li><!-- /wp:list-item --><!-- wp:list-item --><li>Person: Akshay Ladwa</li><!-- /wp:list-item --><!-- wp:list-item --><li>Role: Chief Development and Operations Officer</li><!-- /wp:list-item --><!-- wp:list-item --><li>Location: Narrabri, Australia (-30.3, 149.8)</li><!-- /wp:list-item --></ul>
<!-- /wp:list -->

<!-- wp:paragraph {"className":"nh-lead"} -->
<p class="nh-lead">First paragraph (what happened).</p>
<!-- /wp:paragraph -->

<!-- wp:heading -->
<h2 class="wp-block-heading">The detail</h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>Second paragraph.</p>
<!-- /wp:paragraph -->

<!-- wp:heading -->
<h2 class="wp-block-heading">Why it matters</h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p>For TECHNE, … (optional short TECHNE view, no invented figures).</p>
<!-- /wp:paragraph -->

<!-- wp:heading {"level":3} -->
<h3 class="wp-block-heading">Sources</h3>
<!-- /wp:heading -->

<!-- wp:list {"ordered":true,"className":"nh-sources"} -->
<ol class="wp-block-list nh-sources"><!-- wp:list-item --><li><a href="https://…" target="_blank" rel="noopener">Energy-Storage.news: Energy Vault gets AEMO connection approval …</a></li><!-- /wp:list-item --></ol>
<!-- /wp:list -->

<!-- wp:heading {"level":3} -->
<h3 class="wp-block-heading">Related</h3>
<!-- /wp:heading -->

<!-- wp:list {"className":"nh-related"} -->
<ul class="wp-block-list nh-related"><!-- wp:list-item --><li><a href="https://staging164.dreamweb.digital/merus-power-tornio-bess/">Merus Power lifts guidance …</a></li><!-- /wp:list-item --></ul>
<!-- /wp:list -->
```

Episodes add, after the paragraphs:

```html
<!-- wp:buttons {"className":"nh-listen"} -->
<div class="wp-block-buttons nh-listen"><!-- wp:button -->
<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="https://podscan.fm/…" target="_blank" rel="noopener">Listen now →</a></div>
<!-- /wp:button --></div>
<!-- /wp:buttons -->
```

Parsing is by text, not by class names, so it survives hand editing:
- facts: any list item whose text starts with `Company:`, `Person:`, `Role:`, `Location:`, `Pillar:` or `Logo:`
  (case-insensitive). Leave a line out when there is no value (e.g. no named person).
- sources / related: the first list after a heading whose text is exactly `Sources` / starts with `Related`.
- the class names (`nh-facts`, `nh-lead`, `nh-sources`, `nh-related`, `nh-listen`) only help styling; the story
  script adds `nh-facts` itself when an editor's list lacks it.

## REST call for one new story (automation, Prompt 3)

```
POST /wp-json/wp/v2/posts            (Basic auth: application password of a user who can publish posts)
{
  "title": "…", "slug": "<id>", "status": "publish",
  "date": "2026-12-18T07:40:00",
  "excerpt": "<summary, one sentence>",
  "categories": [<sector category id>],
  "tags": [<type tag id>],
  "content": "<block markup as above>",
  "comment_status": "closed", "ping_status": "closed"
}
```

Update an existing story with `POST /wp-json/wp/v2/posts/<id>` (same body). Find one by id with
`GET /wp-json/wp/v2/posts?slug=<id>&status=publish,draft`.

## Update rules (from Prompt 2, applied to WordPress)

1. Read the current list with the GET above; skip any story whose slug already exists or that covers the same event.
2. Create the new posts (one REST call each). "updated" is derived automatically from the newest `modified`.
3. Keep the newest 60 stories by date, and always keep at least the 6 most recent episodes: move older posts to
   **Draft** (`POST /wp-json/wp/v2/posts/<id> {"status":"draft"}`) rather than deleting, so they can be restored
   (this is the rollback). The Loop Grid shows up to 100 posts.
4. Related links to drafted posts are ignored by the page; remove them from the Related list on the next edit.
5. Validate before publishing: title, slug, excerpt, exactly one sector category, exactly one type tag, at least one
   source with an https URL, facts list as the first block.
6. Never edit page 581, templates 580/582 or the Custom Code snippets during a content update.
7. Clear caches after a run: `DELETE /wp-json/elementor/v1/cache` and `PUT /wp-json/siteground-optimizer/v1/purge-cache`
   (the page script itself always reads fresh data; this only refreshes the server-rendered card grid/carousel).

`build/nh/importposts.py` (`body()` and `facts()`) produces exactly this markup from a Prompt 2 item and can be
reused by the automation.

## Editor instructions (Posts → Add New)

1. **Title**: TECHNE's headline.
2. **Body**, in this order:
   - a **List** block with one line each: `Company: …`, `Person: …`, `Role: …`, optionally `Location: City, Country`
     (add `(lat, lon)` at the end for an exact globe pin, e.g. `Location: Bristol, UK (51.45, -2.59)`). Episodes add
     `Pillar: Connect To Orbit`.
   - 2–3 **Paragraph** blocks (headings "The detail" / "Why it matters" are optional).
   - Episodes only: a **Buttons** block, text `Listen now →`, linked to the episode page.
   - a **Heading** `Sources`, then a **List**; each line is a link, text `Publication: article title`.
   - optional **Heading** `Related`, then a **List** of links to other News Hub stories.
3. **Excerpt** (sidebar → Post → Excerpt): the one-sentence summary. Required.
4. **Categories**: tick exactly one sector under News Hub (Space, Defence, Robotics, Health Tech, Critical Materials,
   Advanced Mobility).
5. **Tags**: exactly one of Industry News, Funding, Leaders, Start-ups, Podcasts.
6. **Slug** (URL): short kebab-case id. **Publish date** sets the order.
7. Publish. The story appears on /news-hub/ (grid, carousel, globe, ticker, live feed, filters, search) and gets its
   own page from the News Hub story template. No featured image is needed; never use images copied from other sites.

Tip: duplicate an existing story's blocks (⋮ → Copy all blocks) and overwrite the text.

## Settings that live in the script (Elementor → Custom Code → "News Hub: app script")

`MAILCHIMP.action` (embedded-form action URL; empty = "Preview only", nothing is sent), `MAILCHIMP.honeypot`,
`MAILCHIMP.sectorField` (sector → interest-group field), `MAILCHIMP.popupAfterSeconds` (0 = button only),
`CONFIG.logos` / `CONFIG.logoBase` (optional company logos at `<logoBase><company-slug>.png`).
