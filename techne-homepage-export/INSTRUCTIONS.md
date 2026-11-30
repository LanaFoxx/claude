# TECHNE homepage — design handoff

**Files in this folder**

| File | What it is |
|---|---|
| `techne-homepage.html` | The current homepage. One self-contained page: open it in a browser to see it working. Images, video and logos load from the staging site. |
| `INSTRUCTIONS.md` | This brief. |
| `techne-connect-plugin.php` | Reference only. The WordPress plugin that feeds the podcast section. You don't need it for design work. |

Live staging version: https://staging164.dreamweb.digital/

---

## 1. The brief in one paragraph

TECHNE is a deep-tech talent firm: defence, space, robotics, advanced mobility, health tech and critical materials. The homepage has to position them as a **frontrunner** with a **next-generation, deep-tech feel**. The client wants it to be recognisably TECHNE: dark, teal, glowing, technical, but not over-glowy or busy, and not conventional. They want **motion that develops as you scroll**. They also want the **TECHNE Connect podcast** to have real impact, because many visitors arrive for the podcast and may not even know it is one.

## 2. Brand language (taken from TECHNE's own pitch deck, brochure and client landing pages)

**Colour**
- Brand teal `#94D6D8`. Use it for accents, the second line of headlines, buttons and glows.
- Backgrounds: near-black teal `#03090A`, deep teal `#051214`, panel teal `#0A1D20`.
- Text: white, with muted body copy at `rgba(255,255,255,.78–.85)`.
- Sector colours: Defence `#D98A8A`, Space `#A295DD`, Robotics `#FF9D6A`, Advanced Mobility `#62B86F`, Health Tech `#2BB8CA`, Critical Materials `#E8C27A`.

**Type**
- Brand fonts are **Gotham** (body and kickers) and **Gotham Condensed** (headlines). The web licence files aren't supplied yet, so the page uses **Montserrat** and **Barlow Condensed** as stand-ins.
- Headline pattern (from the deck): a light, uppercase, teal **kicker** line, then a **condensed bold uppercase** headline. The first line is white and the second line is teal, e.g. "THE SHAPERS / **OF DEEP TECH**", "ENTER / **YOUR HUB**".
- No monospace fonts.

**Motifs**
- Glowing teal hairlines with **diamond end caps**.
- **Glass panels**: 14px radius, a 1px teal border at about 40% opacity, a soft teal outer glow, and a dark teal gradient fill.
- **Round headshots** with a soft rim glow.
- A **dotted soundwave** strip.
- A **circular play button with a dotted ring**.
- A faint **blueprint/circuit line texture** in the backgrounds.
- **Slanted image strips**, as on the deck cover.

**Restraint**
- The client said the first version was too glowy and busy, and the next one went too flat.
- Aim for the middle: glows are soft, motion is slow and purposeful, and there's plenty of black space.

## 3. Page structure (top to bottom)

1. **Entry screen.** The client supplied this one, so keep the design. It plays once per visit:
   - "WHY BUILD **NEXT GENERATION TECH** WITH ~~OLD GENERATION~~ RECRUITMENT?"
   - a crossfading photo background and a "NEXT GENERATION LOADING…" 0–100% bar
   - then it fades out into the homepage. It has a SKIP button.
   - On phones the headline breaks into four fixed lines: WHY BUILD / NEXT GENERATION TECH / WITH OLD GENERATION / RECRUITMENT?
2. **Sticky header.**
   - The logo, then: Industry Hubs · **TECHNE Connect** · Our Solutions · About Us · BOOK A CALL.
   - TECHNE Connect is a teal outlined pill with a pulsing dot. On hover it opens a dropdown: on the left, the industry editions ("Connect to the Shapers of" Defence / Space / Robotics…); on the right, the newest episode with a play button.
   - The header turns to frosted glass after scrolling.
   - On mobile: a hamburger opens a full-screen menu with the newest-episode card and edition chips. There is no Book a Call button in the mobile header.
3. **Hero.**
   - Full-screen looping video.
   - A **thin border frame** around the video, which the client requested. Its top edge sits on the vertical centre of the logo and menu, and **breaks around the logo and the menu** so no line runs behind them. Teal corner brackets, a glowing accent line with a diamond on the bottom edge.
   - Headline: kicker "THE HOME OF", then a huge condensed teal "DEEP TECH". A line draws between them, then the words emerge from it.
   - Tagline: "We don't just headhunt. **We engineer engagement.**"
   - "POWERED BY TECHNE" mark bottom-right.
   - A **single row of logo tiles** along the bottom of the hero. The tiles **flip in place**, cycling client logos, client logos, **VC Partners**, and repeat. A label on the left flips with them: "INDUSTRY CLIENTS" / "VC PARTNERS".
4. **Industry Hubs.**
   - Kicker "INDUSTRY HUBS", headline ENTER / **YOUR HUB**.
   - Six **slanted** photo panels, each with a sector-coloured glowing bottom bar.
   - On hover a panel expands, showing its purpose line and "ENTER HUB →"; the others narrow.
   - The Defence photo is positioned so the drone sits in the centre.
   - On mobile the panels become a stacked list.
5. **TECHNE Connect (the podcast).** This is the most important section, and it has to make it obvious that it's a podcast.
   - Kicker plus a "THE PODCAST · NEW EPISODES WEEKLY" badge. Headline THE SHAPERS / **OF DEEP TECH**. A paragraph explaining what it is.
   - Buttons: "PLAY THE LATEST EPISODE" and "LISTEN ON SPOTIFY".
   - A large **circular play disc** showing the newest guest, with a dotted spinning ring. A live soundwave animates behind it and reacts to the mouse.
   - **INSPIRE / ELEVATE / CONNECT**, in three columns.
   - A **glass stats panel** that counts up: 10K+ listeners · 150+ expert guests · 70+ university partnerships · 100K+ engineering professionals. These figures still need the client's confirmation.
   - **LATEST EPISODES** heading with a dotted soundwave strip.
   - A **player bar** that plays the real episode audio on the page, with a progress waveform you can click to jump ahead.
   - **Four glowing guest cards**: round headshot, edition, name, role and date. Clicking one plays that episode.
   - A **rotating band**: "STANDOUT QUOTE" when the team has added one, otherwise "IN CONVERSATION" with a short line about the guest.
   - A scrolling row of **past guests** with round headshots.
6. **Footer.** Logo, then links to Industry Hubs, TECHNE Connect, LinkedIn, Spotify and the email address.

## 4. Motion (keep slow, purposeful, and off for reduced-motion users)
- **Scroll-linked:**
  - the hero video slowly zooms and the headline drifts up and fades as you leave the hero
  - a **section progress rail** on the right fills as you scroll, with diamond markers and clickable section labels on hover; desktop only
- **On reveal:**
  - kicker lines draw and headlines rise from behind a mask
  - hub panels slide in one after another, and cards and text rise into place
  - soundwave bars grow outward from the centre, and the stats count up
- **Ambient:** the logo tiles flip, the quote band rotates, the play ring spins, and the "live" dots pulse.

## 5. Things that must keep working (developer notes)
- **Podcast data is live.** The plugin reads TECHNE's Acast feed and serves it at `/wp-json/techne/v1/connect`. That gives the editions list, and episodes with guest, role, edition, artwork, audio, summary and an optional quote.
  - In this file the data is a saved snapshot in `<script id="tc-data">`.
  - Any redesign should render from that data, not from hard-coded episodes.
  - Element IDs the scripts use: `tc-np*`, `tc-rec`, `tc-spot*`, `tc-disc*`, `tc-nav-eds`, `tc-nav-ep`, `tc-menu-ep`, `tc-menu-eds`.
- **The quote rotator** shows any episode that has a "Standout quote" switched on in the WordPress admin, under TECHNE Connect. If none are switched on, it falls back to guest summaries.
- **Build constraint.** The site is WordPress + Elementor, and the page is five Elementor HTML widgets: Header, Hero, Industry Hubs, TECHNE Connect, Footer. All CSS is scoped under the `.tcx` class prefix. Keep a structure that can be split back into those blocks.
- **Responsive.** Desktop is the main design. Tablet breakpoint at 899px, phone at 599px. No sideways scrolling at 360px.

## 6. Open questions with the client
1. Which stats to use: the brochure's (10K+ listeners, 150+ guests…) or the old website's (500K+ downloads, 200+ guests)?
2. Official edition names. Katie says "Connect to the Shapers of Defence / Robotics / Space…", but the podcast feed uses Connect to Orbit / Visionaries / Energy / Health Tech / Flight.
3. Links for each edition. They currently all go to the Spotify show.
4. Gotham web font files.
5. Names for two unnamed VC logos.
6. Pages the homepage links to that don't exist yet: the six hubs, Our Solutions, About Us, and a dedicated TECHNE Connect page.

## 7. Ideas we've floated to push it further
- Hub panels that react to the mouse.
- A full TECHNE Connect page with episodes filterable by edition.
- A live "now hiring in Defence / Space…" ticker.
- An interactive version of the deck's "6-week process" timeline that lights up as you scroll.
- An "Ask a Shaper" or newsletter sign-up next to the podcast player.
