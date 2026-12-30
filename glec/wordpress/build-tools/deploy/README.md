# Staging deploy (staging158 only)

Run from a scratch folder (scripts write `state.json` there). The login comes from env vars, never from the repo.

1. `WPU=<user> WPP=<password> node login.js`: logs in, saves the session to state.json.
2. `node up.js theme glec-child.zip` / `node up.js plugin glec-lms-preview.zip`: upload and replace.
   - glec-child.zip: zip `wordpress/glec-child` (folder at the root).
   - glec-lms-preview.zip: folder `glec-lms-preview/` holding `moodle/*.html`, `moodle/glec-lms-preview.php`, `moodle/assets/`.
3. `node el.js <postId> find '[["text"]]'`: lists Elementor widgets containing the text.
   `node el.js <postId> apply '[["old","new"]]'`: replaces the text in every widget setting and publishes.
   Page ids: home 547, contact 545, reference-tabs 652, ceu-classes 664.
