<?php
/*
 * TECHNE News Hub: daily news run (Claude).
 * Settings: wp-admin → News Hub Auto. Weekdays 07:33 UK time, one Message Batch per run
 * (one request per sector + one for new TECHNE Connect episodes), polled every 5 minutes.
 * New stories are written as ordinary posts in the News Hub format (see FORMAT.md).
 */
if (!defined('ABSPATH')) return;
if (defined('TNH_AUTO_LOADED')) return;
define('TNH_AUTO_LOADED', '1.0.0');

const TNH_OPT = 'tnh_auto_settings';
const TNH_STATE = 'tnh_auto_state';
const TNH_LOG = 'tnh_auto_log';
const TNH_CAP = 'edit_others_posts';
const TNH_API = 'https://api.anthropic.com/v1/';
const TNH_FEED = 'https://feeds.acast.com/public/shows/68b93be0093397eb056e68da';

function tnh_sectors() {
    return [
        'space'      => ['Space', 9, 'space industry, launch, satellites, in-orbit services, space start-ups'],
        'defence'    => ['Defence', 10, 'defence technology, dual-use start-ups, defence contracts and investment'],
        'robotics'   => ['Robotics', 11, 'robotics and AI: industrial and humanoid robots, autonomy, embodied AI'],
        'healthtech' => ['Health Tech', 12, 'HealthTech and medtech: medical devices, digital health, diagnostics'],
        'materials'  => ['Critical Materials', 13, 'critical minerals, rare earths, batteries, clean energy supply chain'],
        'mobility'   => ['Advanced Mobility', 14, 'aerospace, eVTOL, autonomous vehicles, rail and maritime innovation'],
    ];
}
function tnh_types() {
    return ['industry' => ['Industry News', 15], 'funding' => ['Funding', 16], 'leaders' => ['Leaders', 17],
            'startups' => ['Start-ups', 18], 'episode' => ['Podcasts', 19]];
}
function tnh_pillars() {
    return ['Connect To Orbit', 'Connect To Defence Innovation', 'Connect To Energy', 'Connect To Robotics',
            'Connect To Health Tech', 'Connect To Flight', 'Connect To Venture Capital', 'Connect To Visionaries', 'Connect Live'];
}
/* Category / tag ids are looked up by name so the same code works after the move to the live site. */
function tnh_term_id($tax, $name, $fallback) {
    static $c = [];
    $k = $tax . '|' . $name;
    if (!isset($c[$k])) {
        $t = get_term_by('name', $name, $tax);
        $c[$k] = $t ? (int) $t->term_id : (int) $fallback;
    }
    return $c[$k];
}
function tnh_hub_cat() { return tnh_term_id('category', 'News Hub', 8); }

function tnh_default_rules() {
    return "Positive news only: funding, contract wins, launches, milestones, facilities opening, record results, hiring growth. Skip failures, layoffs, accidents, lawsuits and political rows.\n"
        . "Look for news from roughly the last 3 days.\n"
        . "Prefer UK and European stories, then global. Use reputable trade press (for example Payload, SpaceNews, Tech.eu, Energy-Storage.news, The Robot Report, FlightGlobal, EU-Startups, Sifted, MedCity News).\n"
        . "Open every article before writing about it.\n"
        . "TECHNE brand voice: inspiring, insightful, confident. UK English. No hype, cliches, hedging or em dashes. Write \"TECHNE\" in capitals.\n"
        . "Paraphrase. Use at most one short quote per source. Only state facts the sources support.\n"
        . "The final paragraph may give a short TECHNE view on what the story means for engineering talent, with no invented figures.\n"
        . "Flag reported but unconfirmed stories in both the title and the text.";
}
function tnh_settings() {
    $d = ['api_key' => '', 'model' => 'claude-opus-5-5', 'effort' => 'high', 'enabled' => 1, 'status' => 'publish',
          'per_sector' => 2, 'keep' => 60, 'email' => '', 'rules' => tnh_default_rules(), 'episodes' => 1];
    $s = get_option(TNH_OPT, []);
    return array_merge($d, is_array($s) ? $s : []);
}
function tnh_log($msg, $level = 'info') {
    $l = get_option(TNH_LOG, []);
    if (!is_array($l)) $l = [];
    array_unshift($l, ['t' => time(), 'level' => $level, 'msg' => wp_strip_all_tags($msg)]);
    update_option(TNH_LOG, array_slice($l, 0, 40), false);
}
function tnh_mail($subject, $body) {
    $s = tnh_settings();
    $to = $s['email'] ? $s['email'] : get_option('admin_email');
    if ($to) wp_mail($to, '[TECHNE News Hub] ' . $subject, $body);
}
function tnh_london() { return new DateTimeZone('Europe/London'); }

/* ---------- schedule: weekdays 07:33 Europe/London ---------- */
function tnh_next_run_ts($from = null) {
    $tz = tnh_london();
    $now = new DateTime('@' . ($from ?: time()));
    $now->setTimezone($tz);
    $d = clone $now;
    $d->setTime(7, 33, 0);
    if ($d <= $now) $d->modify('+1 day');
    while ((int) $d->format('N') >= 6) $d->modify('+1 day');
    return $d->getTimestamp();
}
function tnh_ensure_schedule() {
    if (!wp_next_scheduled('tnh_auto_run')) wp_schedule_single_event(tnh_next_run_ts(), 'tnh_auto_run');
    $st = get_option(TNH_STATE, []);
    if (!empty($st['batch_id']) && !wp_next_scheduled('tnh_auto_poll')) wp_schedule_single_event(time() + 300, 'tnh_auto_poll');
}
add_action('init', 'tnh_ensure_schedule');
add_action('tnh_auto_run', function () {
    wp_clear_scheduled_hook('tnh_auto_run');
    wp_schedule_single_event(tnh_next_run_ts(time() + 60), 'tnh_auto_run');
    $s = tnh_settings();
    if (empty($s['enabled'])) return;
    $d = new DateTime('now', tnh_london());
    if ((int) $d->format('N') >= 6) return;
    tnh_start_run('schedule');
});
add_action('tnh_auto_poll', 'tnh_poll');

/* ---------- Claude API (raw HTTP: a snippet cannot load the Composer SDK) ---------- */
function tnh_api($method, $path, $body = null, $timeout = 60) {
    $s = tnh_settings();
    if (!$s['api_key']) return new WP_Error('tnh_nokey', 'No Anthropic API key saved.');
    $args = ['method' => $method, 'timeout' => $timeout, 'headers' => [
        'x-api-key' => $s['api_key'], 'anthropic-version' => '2026-10-21', 'content-type' => 'application/json']];
    if ($body !== null) $args['body'] = wp_json_encode($body);
    $url = preg_match('#^https://#', $path) ? $path : TNH_API . $path;
    $r = wp_remote_request($url, $args);
    if (is_wp_error($r)) return $r;
    $code = wp_remote_retrieve_response_code($r);
    $raw = wp_remote_retrieve_body($r);
    if ($code < 200 || $code >= 300) {
        $j = json_decode($raw, true);
        $m = isset($j['error']['message']) ? $j['error']['message'] : substr($raw, 0, 300);
        return new WP_Error('tnh_http', "Anthropic API $code: $m");
    }
    return $raw;
}

/* ---------- current stories ---------- */
function tnh_hub_posts($status = ['publish']) {
    $ids = array_values(array_merge([tnh_hub_cat()], array_map(function ($x) { return tnh_term_id('category', $x[0], $x[1]); }, tnh_sectors())));
    return get_posts(['post_type' => 'post', 'post_status' => $status, 'numberposts' => 300, 'orderby' => 'date',
                      'order' => 'DESC', 'category__in' => $ids, 'suppress_filters' => true]);
}
function tnh_post_type_key($p) {
    foreach (tnh_types() as $k => $t) if (has_tag(tnh_term_id('post_tag', $t[0], $t[1]), $p)) return $k;
    return 'industry';
}
function tnh_post_sector_key($p) {
    foreach (tnh_sectors() as $k => $x) if (has_category(tnh_term_id('category', $x[0], $x[1]), $p)) return $k;
    return '';
}
function tnh_source_urls($content) {
    preg_match_all('#href="(https?://[^"]+)"#', $content, $m);
    return array_map('tnh_norm_url', $m[1]);
}
function tnh_norm_url($u) {
    $u = strtolower(html_entity_decode($u));
    $u = preg_replace('#^https?://(www\.)?#', '', $u);
    $u = preg_replace('#[?\#].*$#', '', $u);
    return rtrim($u, '/');
}

/* ---------- prompts ---------- */
function tnh_item_schema_text($episode = false) {
    $types = $episode ? '"episode"' : '"industry" | "funding" | "leaders" | "startups"';
    return "Return your answer as one JSON array (it may be empty) inside a ```json code block, and nothing after it. Each element:\n"
        . "{\n"
        . "  \"slug\": short kebab-case id, unique, e.g. \"oxa-series-c\",\n"
        . "  \"category\": $types,\n"
        . "  \"date\": \"YYYY-MM-DD\" publication date of the news,\n"
        . "  \"title\": TECHNE's own headline, max 90 characters,\n"
        . "  \"summary\": one sentence, max 200 characters,\n"
        . "  \"company\": main company name, or \"\",\n"
        . "  \"person\": named person, or \"\" (never invent one),\n"
        . "  \"role\": that person's role, or \"\",\n"
        . "  \"location\": {\"place\": \"City, Country\", \"lat\": number, \"lon\": number} for where the news happened (company HQ if no better place), or null,\n"
        . ($episode ? "  \"pillar\": one of " . wp_json_encode(tnh_pillars()) . ",\n  \"sector\": one of " . wp_json_encode(array_keys(tnh_sectors())) . ",\n" : '')
        . "  \"blog\": array of 2 or 3 short paragraphs, 120 to 180 words in total, plain text,\n"
        . "  \"sources\": [{\"name\": \"Publication: article title\", \"url\": \"https://...\"}] the articles you opened" . ($episode ? " (for episodes: the episode link given to you)" : '') . ",\n"
        . "  \"related\": up to 3 slugs from the existing stories list that are genuinely related, or [],\n"
        . "  \"unconfirmed\": true if the story is reported but not confirmed, else false\n"
        . "}";
}
function tnh_existing_list($posts, $limit = 70) {
    $out = [];
    foreach (array_slice($posts, 0, $limit) as $p) {
        $out[] = '- ' . $p->post_name . ' | ' . get_the_date('Y-m-d', $p) . ' | ' . tnh_post_sector_key($p) . ' | ' . tnh_post_type_key($p) . ' | ' . html_entity_decode(get_the_title($p));
    }
    return implode("\n", $out);
}
function tnh_system_prompt() {
    $s = tnh_settings();
    return "You write the daily News Hub for TECHNE, a UK talent partner for deep-tech engineering (space, defence, robotics, health tech, critical materials, advanced mobility). "
        . "You find genuine, recent, positive industry news with web search, open each article with web fetch before writing about it, and write short stories for engineers and founders.\n\n"
        . "Rules:\n" . trim($s['rules']) . "\n\nNever copy images. Never invent facts, people, quotes or figures. If you find nothing that meets the bar, return an empty array.";
}
function tnh_tools() {
    return [['type' => 'web_search_20260318', 'name' => 'web_search', 'max_uses' => 10],
            ['type' => 'web_fetch_20260318', 'name' => 'web_fetch', 'max_uses' => 12]];
}
function tnh_params($messages, $tools = true) {
    $s = tnh_settings();
    $p = ['model' => $s['model'], 'max_tokens' => 16000, 'system' => tnh_system_prompt(),
          'thinking' => ['type' => 'adaptive'], 'output_config' => ['effort' => $s['effort']], 'messages' => $messages];
    if ($tools) $p['tools'] = tnh_tools();
    return $p;
}
function tnh_sector_request($key, $posts, $leaders_done) {
    $s = tnh_settings();
    $x = tnh_sectors()[$key];
    $today = (new DateTime('now', tnh_london()))->format('l j F Y');
    $n = max(1, min(3, (int) $s['per_sector']));
    $msg = "Today is $today (UK). Sector: {$x[0]} ({$x[2]}).\n\n"
        . "Find up to $n strong, positive stories for this sector from roughly the last 3 days. Across the whole run TECHNE covers four filters: industry news, funding, leaders (a named leader, appointment or leadership milestone) and start-ups, so pick the filter that fits each story best."
        . ($leaders_done ? '' : " This sector has had no \"leaders\" story in the last 7 days, so include one if a good one exists.")
        . "\n\nSkip anything already covered (same company and same event) in the existing stories below.\n\nExisting stories (slug | date | sector | filter | headline):\n"
        . tnh_existing_list($posts) . "\n\n" . tnh_item_schema_text(false);
    return tnh_params([['role' => 'user', 'content' => $msg]]);
}
function tnh_new_feed_episodes() {
    $r = wp_remote_get(TNH_FEED, ['timeout' => 30]);
    if (is_wp_error($r) || wp_remote_retrieve_response_code($r) != 200) return new WP_Error('tnh_feed', 'Could not read the Acast feed.');
    libxml_use_internal_errors(true);
    $x = simplexml_load_string(wp_remote_retrieve_body($r), 'SimpleXMLElement', LIBXML_NOCDATA);
    if (!$x || !isset($x->channel->item)) return new WP_Error('tnh_feed', 'The Acast feed could not be parsed.');
    $st = get_option(TNH_STATE, []);
    $seen = isset($st['episodes_seen']) ? (array) $st['episodes_seen'] : [];
    $out = [];
    foreach ($x->channel->item as $it) {
        $guid = (string) $it->guid;
        $ts = strtotime((string) $it->pubDate);
        if (!$guid || in_array($guid, $seen, true) || !$ts || $ts < time() - 14 * DAY_IN_SECONDS) continue;
        $out[] = ['guid' => $guid, 'title' => trim((string) $it->title), 'date' => gmdate('Y-m-d', $ts),
                  'link' => trim((string) $it->link), 'text' => trim(wp_strip_all_tags((string) $it->description))];
    }
    return array_slice($out, 0, 5);
}
function tnh_episode_request($eps, $posts) {
    $list = [];
    foreach ($eps as $e) $list[] = "Episode: {$e['title']}\nPublished: {$e['date']}\nLink: {$e['link']}\nDescription: " . mb_substr($e['text'], 0, 2500);
    $msg = "New TECHNE Connect podcast episodes from the show's feed are below. For each one that is not already in the existing stories list, write one News Hub item of category \"episode\". "
        . "Use only what the episode description says; never invent guests, roles or quotes. Set the pillar from the episode title and the closest sector. "
        . "Use the episode link as the only source, named \"TECHNE Connect: <episode title>\". No web search is needed.\n\n"
        . implode("\n\n", $list) . "\n\nExisting stories (slug | date | sector | filter | headline):\n" . tnh_existing_list($posts) . "\n\n" . tnh_item_schema_text(true);
    return tnh_params([['role' => 'user', 'content' => $msg]], false);
}

/* ---------- run: submit one batch ---------- */
function tnh_start_run($why = 'manual') {
    $st = get_option(TNH_STATE, []);
    if (!empty($st['batch_id']) && time() - (int) $st['started'] < DAY_IN_SECONDS) {
        tnh_log('A run is already in progress (' . $st['batch_id'] . ').', 'warn');
        return false;
    }
    $s = tnh_settings();
    if (!$s['api_key']) { tnh_log('Run skipped: no Anthropic API key saved.', 'warn'); return false; }
    $posts = tnh_hub_posts();
    $leaders = [];
    foreach ($posts as $p) if (strtotime($p->post_date_gmt . ' UTC') > time() - 7 * DAY_IN_SECONDS && tnh_post_type_key($p) === 'leaders') $leaders[tnh_post_sector_key($p)] = 1;
    $reqs = [];
    foreach (array_keys(tnh_sectors()) as $k) $reqs[] = ['custom_id' => 'sector-' . $k, 'params' => tnh_sector_request($k, $posts, !empty($leaders[$k]))];
    $eps = [];
    if (!empty($s['episodes'])) {
        $eps = tnh_new_feed_episodes();
        if (is_wp_error($eps)) { tnh_log($eps->get_error_message(), 'warn'); $eps = []; }
        if ($eps) $reqs[] = ['custom_id' => 'episodes', 'params' => tnh_episode_request($eps, $posts)];
    }
    $r = tnh_api('POST', 'messages/batches', ['requests' => $reqs]);
    if (is_wp_error($r)) {
        tnh_log('Run failed to start: ' . $r->get_error_message(), 'error');
        tnh_mail('Daily run failed to start', "The News Hub run could not start.\n\n" . $r->get_error_message() . "\n\nNothing on the site was changed.");
        return false;
    }
    $j = json_decode($r, true);
    $st['batch_id'] = $j['id'];
    $st['started'] = time();
    $st['why'] = $why;
    $st['pending_eps'] = wp_list_pluck($eps, 'guid');
    $st['round'] = 1;
    update_option(TNH_STATE, $st, false);
    wp_clear_scheduled_hook('tnh_auto_poll');
    wp_schedule_single_event(time() + 300, 'tnh_auto_poll');
    tnh_log('Run started (' . $why . '): ' . count($reqs) . ' searches sent, batch ' . $j['id'] . '.');
    return true;
}

/* ---------- poll and publish ---------- */
function tnh_poll() {
    $st = get_option(TNH_STATE, []);
    if (empty($st['batch_id'])) return;
    $r = tnh_api('GET', 'messages/batches/' . rawurlencode($st['batch_id']));
    if (is_wp_error($r)) { tnh_log('Check failed: ' . $r->get_error_message(), 'warn'); wp_schedule_single_event(time() + 300, 'tnh_auto_poll'); return; }
    $b = json_decode($r, true);
    if (($b['processing_status'] ?? '') !== 'ended') {
        if (time() - (int) $st['started'] > 20 * HOUR_IN_SECONDS) {
            tnh_api('POST', 'messages/batches/' . rawurlencode($st['batch_id']) . '/cancel');
            tnh_finish($st, [], ['The run took too long and was cancelled.']);
            return;
        }
        wp_schedule_single_event(time() + 300, 'tnh_auto_poll');
        return;
    }
    $raw = tnh_api('GET', $b['results_url'], null, 120);
    if (is_wp_error($raw)) { tnh_log('Could not read results: ' . $raw->get_error_message(), 'warn'); wp_schedule_single_event(time() + 300, 'tnh_auto_poll'); return; }
    $items = isset($st['items']) ? $st['items'] : [];
    $errors = isset($st['errors']) ? $st['errors'] : [];
    $continue = [];
    foreach (preg_split('/\r?\n/', trim($raw)) as $line) {
        $row = json_decode($line, true);
        if (!$row) continue;
        $id = $row['custom_id'];
        if (($row['result']['type'] ?? '') !== 'succeeded') { $errors[] = "$id: " . ($row['result']['type'] ?? 'unknown') . ' ' . wp_json_encode($row['result']['error'] ?? ''); continue; }
        $m = $row['result']['message'];
        if ($m['stop_reason'] === 'refusal') { $errors[] = "$id: declined by the model"; continue; }
        if ($m['stop_reason'] === 'pause_turn' && (int) $st['round'] < 4) {
            $continue[$id] = $m;
            continue;
        }
        $txt = '';
        foreach ($m['content'] as $blk) if ($blk['type'] === 'text') $txt .= $blk['text'];
        $parsed = tnh_parse_items($txt);
        if ($parsed === null) { $errors[] = "$id: no valid JSON in the answer (" . $m['stop_reason'] . ')'; continue; }
        foreach ($parsed as $it) { $it['_from'] = $id; $items[] = $it; }
    }
    if ($continue) {
        /* server-side tool loop paused: resend each conversation with the paused answer appended */
        $old = isset($st['params']) ? $st['params'] : [];
        $reqs = [];
        $posts = tnh_hub_posts();
        foreach ($continue as $id => $m) {
            $p = isset($old[$id]) ? $old[$id] : ($id === 'episodes' ? null : tnh_sector_request(substr($id, 7), $posts, true));
            if (!$p) continue;
            $p['messages'][] = ['role' => 'assistant', 'content' => $m['content']];
            if (!empty($m['container']['id'])) $p['container'] = $m['container']['id'];
            $reqs[] = ['custom_id' => $id, 'params' => $p];
            $old[$id] = $p;
        }
        $r = tnh_api('POST', 'messages/batches', ['requests' => $reqs]);
        if (!is_wp_error($r)) {
            $j = json_decode($r, true);
            $st['batch_id'] = $j['id'];
            $st['round'] = (int) $st['round'] + 1;
            $st['items'] = $items;
            $st['errors'] = $errors;
            $st['params'] = $old;
            update_option(TNH_STATE, $st, false);
            wp_schedule_single_event(time() + 300, 'tnh_auto_poll');
            return;
        }
        $errors[] = 'Could not continue paused searches: ' . $r->get_error_message();
    }
    tnh_finish($st, $items, $errors);
}
function tnh_parse_items($txt) {
    if (preg_match_all('/```(?:json)?\s*(\[.*?\])\s*```/s', $txt, $m)) $json = end($m[1]);
    else { $a = strpos($txt, '['); $b = strrpos($txt, ']'); if ($a === false || $b === false) return null; $json = substr($txt, $a, $b - $a + 1); }
    $d = json_decode($json, true);
    return is_array($d) ? $d : null;
}
function tnh_clean($t) {
    $t = preg_replace('/\s*\x{2014}\s*/u', ', ', (string) $t);
    $t = str_replace("\u{2013}", '-', $t);
    $t = preg_replace('/\bTechne\b/', 'TECHNE', $t);
    return trim(wp_strip_all_tags($t));
}
function tnh_validate($it, $from, $seen_slugs, $seen_urls) {
    $sec = tnh_sectors();
    $types = tnh_types();
    $ep = ($from === 'episodes');
    $sector = $ep ? ($it['sector'] ?? '') : substr($from, 7);
    $cat = $ep ? 'episode' : ($it['category'] ?? '');
    if (!isset($sec[$sector])) return 'unknown sector';
    if (!isset($types[$cat]) || ($ep xor $cat === 'episode')) return 'unknown filter';
    foreach (['title', 'summary'] as $f) if (empty($it[$f]) || !is_string($it[$f])) return "missing $f";
    if (empty($it['blog']) || !is_array($it['blog'])) return 'missing text';
    $src = [];
    foreach ((array) ($it['sources'] ?? []) as $s) if (!empty($s['url']) && preg_match('#^https://#', $s['url'])) $src[] = $s;
    if (!$src) return 'no https source';
    foreach ($src as $s) if (in_array(tnh_norm_url($s['url']), $seen_urls, true)) return 'source already used by another story';
    $slug = sanitize_title($it['slug'] ?? $it['title']);
    if (!$slug || in_array($slug, $seen_slugs, true) || get_page_by_path($slug, OBJECT, 'post')) return 'slug already exists';
    $d = DateTime::createFromFormat('Y-m-d', (string) ($it['date'] ?? ''), tnh_london());
    $today = new DateTime('now', tnh_london());
    if (!$d || $d > $today) $d = $today;
    if (!$ep && $d < (clone $today)->modify('-10 days')) return 'too old';
    return ['sector' => $sector, 'cat' => $cat, 'slug' => $slug, 'sources' => $src, 'date' => $d->format('Y-m-d')];
}
function tnh_li($items, $cls, $ordered = false) {
    $attrs = $ordered ? ['ordered' => true, 'className' => $cls] : ['className' => $cls];
    $tag = $ordered ? 'ol' : 'ul';
    $li = '';
    foreach ($items as $x) $li .= "<!-- wp:list-item -->\n<li>$x</li>\n<!-- /wp:list-item -->";
    return '<!-- wp:list ' . wp_json_encode($attrs) . " -->\n<$tag class=\"wp-block-list $cls\">$li</$tag>\n<!-- /wp:list -->";
}
function tnh_h($t, $lvl = 2) {
    $a = $lvl == 2 ? '' : ' {"level":' . $lvl . '}';
    return "<!-- wp:heading$a -->\n<h$lvl class=\"wp-block-heading\">" . esc_html($t) . "</h$lvl>\n<!-- /wp:heading -->";
}
function tnh_p($t, $cls = '') {
    $a = $cls ? ' {"className":"' . $cls . '"}' : '';
    $c = $cls ? ' class="' . $cls . '"' : '';
    return "<!-- wp:paragraph$a -->\n<p$c>" . esc_html($t) . "</p>\n<!-- /wp:paragraph -->";
}
function tnh_body($it, $v) {
    $out = [];
    $f = [];
    foreach (['company' => 'Company', 'person' => 'Person', 'role' => 'Role'] as $k => $lab) if (!empty($it[$k])) $f[] = $lab . ': ' . esc_html(tnh_clean($it[$k]));
    $loc = $it['location'] ?? null;
    if (is_array($loc) && !empty($loc['place']) && is_numeric($loc['lat'] ?? null) && is_numeric($loc['lon'] ?? null)
        && abs($loc['lat']) <= 90 && abs($loc['lon']) <= 180) {
        $f[] = 'Location: ' . esc_html(tnh_clean($loc['place'])) . ' (' . round($loc['lat'], 2) . ', ' . round($loc['lon'], 2) . ')';
    }
    if ($v['cat'] === 'episode' && !empty($it['pillar']) && in_array($it['pillar'], tnh_pillars(), true)) $f[] = 'Pillar: ' . esc_html($it['pillar']);
    if ($f) $out[] = tnh_li($f, 'nh-facts');
    $paras = array_values(array_filter(array_map('tnh_clean', $it['blog'])));
    $n = count($paras);
    foreach ($paras as $i => $p) {
        if ($v['cat'] !== 'episode' && $n >= 3) {
            if ($i == 1) $out[] = tnh_h('The detail');
            if ($i == $n - 1) $out[] = tnh_h('Why it matters');
        }
        $out[] = tnh_p($p, $i == 0 ? 'nh-lead' : '');
    }
    if ($v['cat'] === 'episode') {
        $u = esc_url($v['sources'][0]['url']);
        $out[] = "<!-- wp:buttons {\"className\":\"nh-listen\"} -->\n<div class=\"wp-block-buttons nh-listen\"><!-- wp:button -->\n<div class=\"wp-block-button\"><a class=\"wp-block-button__link wp-element-button\" href=\"$u\" target=\"_blank\" rel=\"noopener\">Listen now →</a></div>\n<!-- /wp:button --></div>\n<!-- /wp:buttons -->";
    }
    $out[] = tnh_h('Sources', 3);
    $out[] = tnh_li(array_map(function ($s) { return '<a href="' . esc_url($s['url']) . '" target="_blank" rel="noopener">' . esc_html(tnh_clean($s['name'] ?? $s['url'])) . '</a>'; }, $v['sources']), 'nh-sources', true);
    $rel = [];
    foreach (array_slice((array) ($it['related'] ?? []), 0, 3) as $slug) {
        $rp = get_page_by_path(sanitize_title($slug), OBJECT, 'post');
        if ($rp && $rp->post_status === 'publish') $rel[] = '<a href="' . esc_url(get_permalink($rp)) . '">' . esc_html(get_the_title($rp)) . '</a>';
    }
    if ($rel) { $out[] = tnh_h('Related', 3); $out[] = tnh_li($rel, 'nh-related'); }
    return implode("\n\n", $out);
}
function tnh_finish($st, $items, $errors) {
    $s = tnh_settings();
    $posts = tnh_hub_posts(['publish', 'draft', 'future', 'pending']);
    $seen_slugs = [];
    $seen_urls = [];
    foreach ($posts as $p) { $seen_slugs[] = $p->post_name; $seen_urls = array_merge($seen_urls, tnh_source_urls($p->post_content)); }
    $added = [];
    $skipped = [];
    $minute = 0;
    foreach ($items as $it) {
        $from = $it['_from'];
        $v = tnh_validate($it, $from, $seen_slugs, $seen_urls);
        if (is_string($v)) { $skipped[] = $from . ': "' . tnh_clean($it['title'] ?? '?') . '" (' . $v . ')'; continue; }
        $title = tnh_clean($it['title']);
        if (!empty($it['unconfirmed']) && stripos($title, 'reported') === false) $title = 'Reported: ' . $title;
        $sec = tnh_sectors()[$v['sector']];
        $typ = tnh_types()[$v['cat']];
        $time = $v['date'] === (new DateTime('now', tnh_london()))->format('Y-m-d') ? (new DateTime('now', tnh_london()))->modify('-' . $minute . ' minutes')->format('H:i:s') : sprintf('%02d:%02d:00', 17, 59 - min($minute, 59));
        $minute++;
        $pid = wp_insert_post(['post_type' => 'post', 'post_status' => $s['status'] === 'draft' ? 'draft' : 'publish',
            'post_title' => $title, 'post_name' => $v['slug'], 'post_excerpt' => tnh_clean($it['summary']),
            'post_content' => tnh_body($it, $v), 'post_date' => $v['date'] . ' ' . $time,
            'post_category' => [tnh_term_id('category', $sec[0], $sec[1])], 'tags_input' => [tnh_term_id('post_tag', $typ[0], $typ[1])],
            'post_author' => (int) ($s['author'] ?? 0), 'comment_status' => 'closed', 'ping_status' => 'closed', 'meta_input' => ['_tnh_auto' => gmdate('c')]], true);
        if (is_wp_error($pid)) { $errors[] = 'Could not save "' . $title . '": ' . $pid->get_error_message(); continue; }
        wp_set_post_tags($pid, [tnh_term_id('post_tag', $typ[0], $typ[1])], false);
        $seen_slugs[] = $v['slug'];
        foreach ($v['sources'] as $x) $seen_urls[] = tnh_norm_url($x['url']);
        $added[] = $sec[0] . ' | ' . $typ[0] . ' | ' . $title . ' | ' . ($v['sources'][0]['name'] ?? $v['sources'][0]['url']) . ' | ' . get_permalink($pid);
    }
    $drafted = $added ? tnh_prune((int) $s['keep']) : 0;
    if ($added) tnh_purge();
    $guids = isset($st['pending_eps']) ? (array) $st['pending_eps'] : [];
    $new = ['episodes_seen' => array_slice(array_values(array_unique(array_merge($guids, isset($st['episodes_seen']) ? (array) $st['episodes_seen'] : []))), 0, 200),
            'last' => ['t' => time(), 'added' => $added, 'skipped' => $skipped, 'errors' => $errors, 'drafted' => $drafted]];
    update_option(TNH_STATE, $new, false);
    wp_clear_scheduled_hook('tnh_auto_poll');
    $msg = $added ? count($added) . ' new ' . ($s['status'] === 'draft' ? 'draft ' : '') . 'stories' : 'Nothing new and positive found, nothing changed';
    tnh_log($msg . ($drafted ? ", $drafted older stories moved to Drafts" : '') . ($errors ? '. Problems: ' . implode('; ', $errors) : '') . '.', $errors ? 'warn' : 'info');
    if ($added) tnh_mail(count($added) . ' new News Hub stories', "Added today:\n\n" . implode("\n", $added) . ($drafted ? "\n\n$drafted older stories were moved to Drafts (restore any of them from Posts → Drafts)." : '') . ($skipped ? "\n\nSkipped:\n" . implode("\n", $skipped) : '') . ($errors ? "\n\nProblems:\n" . implode("\n", $errors) : ''));
    elseif ($errors) tnh_mail('Daily run had problems', "No stories were added.\n\n" . implode("\n", $errors));
}
function tnh_prune($keep) {
    $keep = max(20, $keep);
    $posts = tnh_hub_posts(['publish']);
    $eps = 0;
    $n = 0;
    $drafted = 0;
    foreach ($posts as $p) {
        $isep = tnh_post_type_key($p) === 'episode';
        $n++;
        if ($isep) $eps++;
        if ($n <= $keep || ($isep && $eps <= 6)) continue;
        wp_update_post(['ID' => $p->ID, 'post_status' => 'draft']);
        $drafted++;
    }
    return $drafted;
}
function tnh_purge() {
    if (class_exists('\Elementor\Plugin') && isset(\Elementor\Plugin::$instance->files_manager)) \Elementor\Plugin::$instance->files_manager->clear_cache();
    if (function_exists('sg_cachepress_purge_everything')) sg_cachepress_purge_everything();
    do_action('sg_cachepress_purge_everything');
}

/* ---------- settings screen ---------- */
add_action('admin_menu', function () {
    add_menu_page('News Hub Auto', 'News Hub Auto', TNH_CAP, 'tnh-auto', 'tnh_page', 'dashicons-rss', 6);
});
add_action('admin_post_tnh_save', function () {
    if (!current_user_can(TNH_CAP) || !check_admin_referer('tnh_save')) wp_die('Not allowed');
    $s = tnh_settings();
    $in = wp_unslash($_POST);
    if (!empty($in['api_key']) && strpos($in['api_key'], '•') === false) $s['api_key'] = trim(sanitize_text_field($in['api_key']));
    if (!empty($in['clear_key'])) $s['api_key'] = '';
    $s['enabled'] = empty($in['enabled']) ? 0 : 1;
    $s['episodes'] = empty($in['episodes']) ? 0 : 1;
    $s['status'] = ($in['status'] ?? '') === 'draft' ? 'draft' : 'publish';
    $s['model'] = preg_match('/^claude-[a-z0-9-]+$/', $in['model'] ?? '') ? $in['model'] : 'claude-opus-5-5';
    $s['effort'] = in_array($in['effort'] ?? '', ['low', 'medium', 'high', 'xhigh', 'max'], true) ? $in['effort'] : 'high';
    $s['per_sector'] = max(1, min(3, (int) ($in['per_sector'] ?? 2)));
    $s['keep'] = max(20, min(100, (int) ($in['keep'] ?? 60)));
    $s['email'] = sanitize_email($in['email'] ?? '');
    $s['author'] = get_current_user_id();
    $s['rules'] = trim(sanitize_textarea_field($in['rules'] ?? '')) ?: tnh_default_rules();
    update_option(TNH_OPT, $s, false);
    $note = 'saved';
    if (!empty($in['run_now'])) $note = tnh_start_run('manual') ? 'started' : 'notstarted';
    if (!empty($in['test'])) {
        $r = tnh_api('GET', 'models/' . rawurlencode($s['model']));
        $note = is_wp_error($r) ? 'testfail' : 'testok';
        if (is_wp_error($r)) tnh_log('Connection test failed: ' . $r->get_error_message(), 'warn');
    }
    if (!empty($in['check'])) { tnh_poll(); $note = 'checked'; }
    wp_safe_redirect(admin_url('admin.php?page=tnh-auto&tnh=' . $note));
    exit;
});
function tnh_page() {
    if (!current_user_can(TNH_CAP)) return;
    $s = tnh_settings();
    $st = get_option(TNH_STATE, []);
    $log = get_option(TNH_LOG, []);
    $tz = tnh_london();
    $fmt = function ($ts) use ($tz) { $d = new DateTime('@' . $ts); $d->setTimezone($tz); return $d->format('D j M Y, H:i') . ' UK'; };
    $notes = ['saved' => 'Settings saved.', 'started' => 'Run started. Results usually arrive within 15 to 60 minutes; this page shows them when done.',
              'notstarted' => 'The run did not start. See the log below.', 'testok' => 'Connection works: the API key and model are valid.',
              'testfail' => 'Connection failed. See the log below.', 'checked' => 'Checked for results.'];
    $masked = $s['api_key'] ? substr($s['api_key'], 0, 7) . str_repeat('•', 12) . substr($s['api_key'], -4) : '';
    ?>
    <div class="wrap tnh-wrap">
      <h1>News Hub Auto</h1>
      <p style="max-width:760px">Every weekday at <strong>07:33 UK time</strong> this searches each sector for new, positive news with Claude, writes TECHNE stories in the News Hub format and adds them as posts in the News Hub category. New TECHNE Connect episodes are picked up from the podcast feed. Only the newest stories stay live; older ones move to <em>Posts → Drafts</em>, so nothing is deleted. You can edit or unpublish any story from <em>Posts</em> as usual.</p>
      <?php if (isset($_GET['tnh'], $notes[$_GET['tnh']])) echo '<div class="notice notice-info"><p>' . esc_html($notes[$_GET['tnh']]) . '</p></div>'; ?>
      <div class="tnh-status">
        <p><strong>Status:</strong>
        <?php
        if (!$s['api_key']) echo '<span style="color:#b32d2e">Waiting for an Anthropic API key.</span>';
        elseif (!$s['enabled']) echo 'Paused (daily run switched off).';
        elseif (!empty($st['batch_id'])) echo 'Running since ' . esc_html($fmt($st['started'])) . '.';
        else echo 'Ready.';
        ?></p>
        <p><strong>Next scheduled run:</strong> <?php $n = wp_next_scheduled('tnh_auto_run'); echo $n ? esc_html($fmt($n)) : 'not scheduled'; ?></p>
        <?php if (!empty($st['last'])) { $l = $st['last']; ?>
          <p><strong>Last run:</strong> <?php echo esc_html($fmt($l['t'])); ?>: <?php echo count($l['added']); ?> added<?php echo $l['drafted'] ? ', ' . (int) $l['drafted'] . ' moved to Drafts' : ''; ?>.</p>
          <?php if ($l['added']) { echo '<ul style="list-style:disc;margin-left:20px">'; foreach ($l['added'] as $a) echo '<li>' . esc_html($a) . '</li>'; echo '</ul>'; } ?>
        <?php } ?>
      </div>
      <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
        <input type="hidden" name="action" value="tnh_save"><?php wp_nonce_field('tnh_save'); ?>
        <table class="form-table" role="presentation">
          <tr><th><label for="tnh-key">Anthropic API key</label></th><td>
            <input id="tnh-key" name="api_key" type="password" class="regular-text" autocomplete="off" placeholder="sk-ant-..." value="<?php echo esc_attr($masked); ?>">
            <?php if ($s['api_key']) echo '<label style="margin-left:10px"><input type="checkbox" name="clear_key" value="1"> Remove key</label>'; ?>
            <p class="description">Create one at console.anthropic.com → API Keys (billing on TECHNE's Anthropic account). Paste it here and save.</p></td></tr>
          <tr><th>Daily run</th><td><label><input type="checkbox" name="enabled" value="1" <?php checked($s['enabled']); ?>> Run every weekday at 07:33 UK time</label></td></tr>
          <tr><th>New stories</th><td><select name="status"><option value="publish" <?php selected($s['status'], 'publish'); ?>>Publish straight away</option><option value="draft" <?php selected($s['status'], 'draft'); ?>>Save as drafts for review</option></select></td></tr>
          <tr><th>Stories per sector</th><td><input name="per_sector" type="number" min="1" max="3" value="<?php echo (int) $s['per_sector']; ?>" class="small-text"> per run (6 sectors)</td></tr>
          <tr><th>Stories kept live</th><td><input name="keep" type="number" min="20" max="100" value="<?php echo (int) $s['keep']; ?>" class="small-text"> newest (the 6 latest episodes are always kept)</td></tr>
          <tr><th>Podcast episodes</th><td><label><input type="checkbox" name="episodes" value="1" <?php checked($s['episodes']); ?>> Add new TECHNE Connect episodes from the podcast feed</label></td></tr>
          <tr><th><label for="tnh-email">Run summary email</label></th><td><input id="tnh-email" name="email" type="email" class="regular-text" value="<?php echo esc_attr($s['email']); ?>" placeholder="<?php echo esc_attr(get_option('admin_email')); ?>"><p class="description">Gets the list of stories added after each run, and an alert if a run fails.</p></td></tr>
          <tr><th><label for="tnh-rules">Search and writing rules</label></th><td><textarea id="tnh-rules" name="rules" rows="11" class="large-text"><?php echo esc_textarea($s['rules']); ?></textarea><p class="description">Plain English instructions for Claude. Clear the box and save to restore the defaults.</p></td></tr>
          <tr><th>Model</th><td><input name="model" class="regular-text" value="<?php echo esc_attr($s['model']); ?>"> &nbsp; Effort <select name="effort"><?php foreach (['low', 'medium', 'high', 'xhigh', 'max'] as $e) echo '<option ' . selected($s['effort'], $e, false) . '>' . $e . '</option>'; ?></select></td></tr>
        </table>
        <p class="submit">
          <button class="button button-primary" name="save" value="1">Save settings</button>
          <button class="button" name="test" value="1">Save and test connection</button>
          <button class="button" name="run_now" value="1" <?php disabled(!$s['api_key'] || !empty($st['batch_id'])); ?>>Save and run now</button>
          <?php if (!empty($st['batch_id'])) echo '<button class="button" name="check" value="1">Check for results</button>'; ?>
        </p>
      </form>
      <h2>Log</h2>
      <table class="widefat striped" style="max-width:1000px"><tbody>
      <?php if (!$log) echo '<tr><td>No runs yet.</td></tr>';
      foreach ($log as $l) echo '<tr><td style="width:190px">' . esc_html($fmt($l['t'])) . '</td><td' . ($l['level'] === 'error' ? ' style="color:#b32d2e"' : '') . '>' . esc_html($l['msg']) . '</td></tr>'; ?>
      </tbody></table>
    </div>
    <?php
}

/* ---------- "Run now" button and the News Hub card on the TECHNE control room (Dashboard) ---------- */
add_action('admin_post_tnh_run', function () {
    if (!current_user_can(TNH_CAP) || !check_admin_referer('tnh_run')) wp_die('Not allowed');
    $ok = tnh_start_run('manual');
    $back = wp_get_referer() ?: admin_url('admin.php?page=tnh-auto');
    wp_safe_redirect(add_query_arg('tnh', $ok ? 'started' : 'notstarted', $back));
    exit;
});
function tnh_dash_card() {
    $s = tnh_settings();
    $st = get_option(TNH_STATE, []);
    $tz = tnh_london();
    $fmt = function ($ts) use ($tz) { $d = new DateTime('@' . $ts); $d->setTimezone($tz); return $d->format('D j M, H:i'); };
    $live = 0; $drafts = 0;
    foreach (tnh_hub_posts(['publish', 'draft']) as $p) { if ($p->post_status === 'publish') $live++; else $drafts++; }
    $latest = tnh_hub_posts(['publish']);
    $latest = $latest ? $latest[0] : null;
    $last = isset($st['last']) ? $st['last'] : null;
    if (!$s['api_key']) $badge = '<span class="tcd-st off"><i></i>Needs API key</span>';
    elseif (!empty($st['batch_id'])) $badge = '<span class="tcd-st"><i></i>Searching now</span>';
    elseif ($last && $last['errors'] && !$last['added']) $badge = '<span class="tcd-st bad"><i></i>Last run had problems</span>';
    elseif (!$s['enabled']) $badge = '<span class="tcd-st off"><i></i>Paused</span>';
    else $badge = '<span class="tcd-st"><i></i>Running</span>';
    $next = wp_next_scheduled('tnh_auto_run');
    $h = '<section class="tcd-c" aria-labelledby="tcd-news-h"><header class="tcd-h"><h3 id="tcd-news-h">News Hub</h3>' . $badge . '</header>';
    $h .= '<p class="tcd-sub">Claude finds and writes new positive stories for each sector every weekday at 07:33 UK time.</p>';
    $h .= '<dl class="tcd-dl"><div><dt>Last run</dt><dd>' . ($last ? esc_html($fmt($last['t'])) . ' &middot; ' . count($last['added']) . ' new' : 'No runs yet') . '</dd></div>';
    $h .= '<div><dt>Next run</dt><dd>' . ($s['enabled'] && $s['api_key'] && $next ? esc_html($fmt($next)) : ($s['api_key'] ? 'schedule off' : 'after the API key is added')) . '</dd></div></dl>';
    $h .= '<div class="tcd-nums"><div><b>' . ($live + $drafts) . '</b><small>stories</small></div><div><b>' . $live . '</b><small>live</small></div><div><b>' . $drafts . '</b><small>drafts</small></div></div>';
    if ($last && $last['errors']) $h .= '<p class="tcd-warn">' . esc_html(wp_trim_words((string) $last['errors'][0], 18)) . '</p>';
    if ($latest) $h .= '<p class="tcd-sub">Latest: <a href="' . esc_url(get_permalink($latest)) . '" target="_blank" rel="noopener">' . esc_html(get_the_title($latest)) . '</a></p>';
    $h .= '<div class="tcd-row">';
    if ($s['api_key'] && empty($st['batch_id'])) {
        $h .= '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="tnh_run">' . wp_nonce_field('tnh_run', '_wpnonce', true, false)
            . '<button type="submit" class="tcd-b pri">Run now</button></form>';
    }
    $h .= '<a class="tcd-b" href="' . esc_url(admin_url('admin.php?page=tnh-auto')) . '">Settings</a>';
    $h .= '<a class="tcd-b" href="' . esc_url(admin_url('edit.php?category_name=news-hub')) . '">All stories</a></div></section>';
    return $h;
}
add_action('load-index.php', function () {
    if (!current_user_can(TNH_CAP)) return;
    ob_start(function ($html) {
        if (strpos($html, 'id="tcd-news-h"') === false) return $html;
        $html = preg_replace('#<section class="tcd-c" aria-labelledby="tcd-news-h">.*?</section>#s', tnh_dash_card(), $html, 1);
        if (strpos($html, 'Stories on the news page') === false) {
            $qa = '<a class="tcd-qa-i" href="' . esc_url(admin_url('edit.php?category_name=news-hub')) . '"><span class="dashicons dashicons-megaphone" aria-hidden="true"></span><b>News Hub</b><small>Stories on the news page</small></a>';
            $html = preg_replace('#(<a class="tcd-qa-i" href="[^"]*upload\.php")#', $qa . '$1', $html, 1);
        }
        return $html;
    });
}, 0);
