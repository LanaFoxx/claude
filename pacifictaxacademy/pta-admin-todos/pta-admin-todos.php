<?php
/**
 * Plugin Name: PTA To-dos
 * Description: Project checklists for site admins, split into Michael and Melissa. Shown at the top of the Dashboard, under the "To-dos" menu, and as an installable phone app at /todo-app/.
 * Version: 1.2.0
 * Author: Pacific Tax Academy
 * Requires PHP: 7.4
 */

defined('ABSPATH') || exit;

final class PTA_Admin_Todos {

    const VERSION = '1.2.0';
    const APP_PATH = '/todo-app';
    const OPTION = 'pta_admin_todos';
    const CAP = 'manage_options';
    const NS = 'pta-todos/v1';

    /** The two lists, in display order. */
    public static function people(): array {
        return apply_filters('pta_todos_people', [
            'michael' => 'Michael',
            'melissa' => 'Melissa',
        ]);
    }

    public static function init(): void {
        add_action('admin_menu', [__CLASS__, 'menu']);
        add_action('admin_enqueue_scripts', [__CLASS__, 'assets']);
        add_action('all_admin_notices', [__CLASS__, 'dashboard_panel']);
        add_action('rest_api_init', [__CLASS__, 'routes']);
        add_action('init', [__CLASS__, 'app_routes'], 20);
        add_filter('auth_cookie_expiration', [__CLASS__, 'app_cookie_life'], 20, 3);
        add_action('login_footer', [__CLASS__, 'login_remember']);
        // The Dashboard shows only the to-do list.
        add_action('wp_dashboard_setup', [__CLASS__, 'clear_dashboard'], PHP_INT_MAX);
        add_action('admin_head-index.php', [__CLASS__, 'dashboard_css']);
        add_filter('screen_options_show_screen', [__CLASS__, 'no_dashboard_screen_options'], 10, 2);
        remove_action('welcome_panel', 'wp_welcome_panel');
    }

    /* ---------------- storage ---------------- */

    /** Starter projects, created once on first load. */
    private static function seed(): array {
        $now = gmdate('c');
        $data = ['projects' => [], 'tasks' => []];
        $add_project = static function (string $owner, string $title, array $items) use (&$data, $now) {
            $pid = strtolower(wp_generate_password(12, false, false));
            $data['projects'][] = ['id' => $pid, 'owner' => $owner, 'title' => $title, 'created_at' => $now, 'order' => count($data['projects'])];
            foreach ($items as $i => $text) {
                $data['tasks'][] = ['id' => strtolower(wp_generate_password(12, false, false)), 'project' => $pid, 'text' => $text, 'due' => '', 'done' => false, 'done_at' => '', 'created_at' => gmdate('c', time() + $i), 'created_by' => 0];
            }
        };
        $add_project('melissa', 'Opening the bank account', [
            'Bring a government photo ID (driver license or passport) for each signer',
            'Bring the EIN confirmation letter from the IRS (CP 575 or 147C)',
            'Bring the Articles of Organization filed with the California Secretary of State',
            'Bring the LLC Operating Agreement',
            'Bring the Statement of Information (Form LLC-12)',
            'Bring proof of the business address (630 1st Ave #100)',
            'Bring the opening deposit',
            'Decide who will sign on the account',
            'Ask about monthly fees, minimum balance and online banking',
            'Set up online banking and order the debit card',
        ]);
        $add_project('melissa', 'General', [
            'Mail the CTEC provider application (once Michael has it put together)',
        ]);
        $add_project('michael', 'CTEC provider application', [
            'Read CTEC policy CP02 (Curriculum Provider Application)',
            'Confirm the physical business address for the application',
            'Confirm the student phone and email (respond within 2 business days)',
            'Attach the Refund Policy to the application',
            'Write the grievance policy, pointing to CTEC\'s provider complaint form',
            'Prepare each course outline: objectives, prerequisites, level, delivery method, hours by category',
            'Check exams: at least 5 questions per credit hour, 70% to pass',
            'Add the voluntary course evaluation (with "hours it took to complete")',
            'Prepare the sample certificate with all required fields and the 50-minute-hour statement',
            'Prepare the CP36 notice for 60-hour completers',
            'Set up 4-year record keeping (grades, start and completion dates)',
            'Give the finished application and provider fee to Melissa to mail',
            'Enter the CTEC course number in Settings → PTA Student Area → Certificates once approved',
            'Apply separately to become an IRS-approved CE provider',
        ]);
        $add_project('michael', 'General', [
            'Connect the new bank account to Stripe for payouts',
        ]);
        return $data;
    }

    private static function data(): array {
        $data = get_option(self::OPTION, null);
        if (!is_array($data) || !isset($data['projects'])) {
            $data = self::seed();
            update_option(self::OPTION, $data, false);
        }
        $data['projects'] = array_values((array) $data['projects']);
        $data['tasks'] = array_values((array) $data['tasks']);
        return $data;
    }

    private static function save(array $data): void {
        update_option(self::OPTION, ['projects' => array_values($data['projects']), 'tasks' => array_values($data['tasks'])], false);
    }

    private static function new_id(): string {
        return strtolower(wp_generate_password(12, false, false));
    }

    private static function clean_owner($owner): string {
        $owner = sanitize_key((string) $owner);
        return array_key_exists($owner, self::people()) ? $owner : (string) array_key_first(self::people());
    }

    private static function clean_date($date): string {
        $date = sanitize_text_field((string) $date);
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) ? $date : '';
    }

    private static function clean_text($text, int $max): string {
        return mb_substr(trim(sanitize_text_field((string) $text)), 0, $max);
    }

    private static function public_task(array $t): array {
        return [
            'id' => (string) $t['id'], 'project' => (string) $t['project'], 'text' => (string) $t['text'],
            'due' => (string) ($t['due'] ?? ''), 'done' => !empty($t['done']),
            'done_at' => (string) ($t['done_at'] ?? ''), 'created_at' => (string) ($t['created_at'] ?? ''),
        ];
    }

    private static function public_project(array $p): array {
        return ['id' => (string) $p['id'], 'owner' => (string) $p['owner'], 'title' => (string) $p['title'], 'created_at' => (string) ($p['created_at'] ?? ''), 'order' => (int) ($p['order'] ?? 0)];
    }

    /* ---------------- REST API ---------------- */

    public static function routes(): void {
        $perm = static fn() => current_user_can(self::CAP);
        register_rest_route(self::NS, '/data', [['methods' => 'GET', 'permission_callback' => $perm, 'callback' => [__CLASS__, 'rest_data']]]);
        register_rest_route(self::NS, '/projects', [['methods' => 'POST', 'permission_callback' => $perm, 'callback' => [__CLASS__, 'rest_project_create']]]);
        register_rest_route(self::NS, '/projects/(?P<id>[a-z0-9]+)', [
            ['methods' => 'PATCH,POST', 'permission_callback' => $perm, 'callback' => [__CLASS__, 'rest_project_update']],
            ['methods' => 'DELETE', 'permission_callback' => $perm, 'callback' => [__CLASS__, 'rest_project_delete']],
        ]);
        register_rest_route(self::NS, '/tasks', [['methods' => 'POST', 'permission_callback' => $perm, 'callback' => [__CLASS__, 'rest_task_create']]]);
        register_rest_route(self::NS, '/tasks/(?P<id>[a-z0-9]+)', [
            ['methods' => 'PATCH,POST', 'permission_callback' => $perm, 'callback' => [__CLASS__, 'rest_task_update']],
            ['methods' => 'DELETE', 'permission_callback' => $perm, 'callback' => [__CLASS__, 'rest_task_delete']],
        ]);
    }

    public static function rest_data(): WP_REST_Response {
        $d = self::data();
        return new WP_REST_Response([
            'projects' => array_map([__CLASS__, 'public_project'], $d['projects']),
            'tasks' => array_map([__CLASS__, 'public_task'], $d['tasks']),
        ]);
    }

    public static function rest_project_create(WP_REST_Request $req) {
        $title = self::clean_text($req->get_param('title'), 120);
        if ($title === '') {
            return new WP_Error('pta_todo_empty', 'Give the project a name.', ['status' => 400]);
        }
        $d = self::data();
        $p = ['id' => self::new_id(), 'owner' => self::clean_owner($req->get_param('owner')), 'title' => $title, 'created_at' => gmdate('c'), 'order' => count($d['projects'])];
        $d['projects'][] = $p;
        self::save($d);
        return new WP_REST_Response(self::public_project($p), 201);
    }

    public static function rest_project_update(WP_REST_Request $req) {
        $d = self::data();
        foreach ($d['projects'] as &$p) {
            if ($p['id'] !== (string) $req['id']) {
                continue;
            }
            if ($req->has_param('title')) {
                $title = self::clean_text($req->get_param('title'), 120);
                if ($title === '') {
                    return new WP_Error('pta_todo_empty', 'Give the project a name.', ['status' => 400]);
                }
                $p['title'] = $title;
            }
            if ($req->has_param('owner')) {
                $p['owner'] = self::clean_owner($req->get_param('owner'));
            }
            $out = self::public_project($p);
            unset($p);
            self::save($d);
            return new WP_REST_Response($out);
        }
        unset($p);
        return new WP_Error('pta_todo_missing', 'That project no longer exists.', ['status' => 404]);
    }

    public static function rest_project_delete(WP_REST_Request $req) {
        $id = (string) $req['id'];
        $d = self::data();
        $before = count($d['projects']);
        $d['projects'] = array_filter($d['projects'], static fn($p) => $p['id'] !== $id);
        if (count($d['projects']) === $before) {
            return new WP_Error('pta_todo_missing', 'That project no longer exists.', ['status' => 404]);
        }
        $d['tasks'] = array_filter($d['tasks'], static fn($t) => $t['project'] !== $id);
        self::save($d);
        return new WP_REST_Response(['deleted' => $id]);
    }

    private static function project_exists(array $d, string $id): bool {
        foreach ($d['projects'] as $p) {
            if ($p['id'] === $id) {
                return true;
            }
        }
        return false;
    }

    public static function rest_task_create(WP_REST_Request $req) {
        $text = self::clean_text($req->get_param('text'), 500);
        if ($text === '') {
            return new WP_Error('pta_todo_empty', 'Write something first.', ['status' => 400]);
        }
        $d = self::data();
        $project = sanitize_key((string) $req->get_param('project'));
        if (!self::project_exists($d, $project)) {
            return new WP_Error('pta_todo_missing', 'That project no longer exists.', ['status' => 404]);
        }
        $t = ['id' => self::new_id(), 'project' => $project, 'text' => $text, 'due' => self::clean_date($req->get_param('due')), 'done' => false, 'done_at' => '', 'created_at' => gmdate('c'), 'created_by' => get_current_user_id()];
        $d['tasks'][] = $t;
        self::save($d);
        return new WP_REST_Response(self::public_task($t), 201);
    }

    public static function rest_task_update(WP_REST_Request $req) {
        $d = self::data();
        foreach ($d['tasks'] as &$t) {
            if ($t['id'] !== (string) $req['id']) {
                continue;
            }
            if ($req->has_param('text')) {
                $text = self::clean_text($req->get_param('text'), 500);
                if ($text === '') {
                    return new WP_Error('pta_todo_empty', 'A task needs some text.', ['status' => 400]);
                }
                $t['text'] = $text;
            }
            if ($req->has_param('due')) {
                $t['due'] = self::clean_date($req->get_param('due'));
            }
            if ($req->has_param('project')) {
                $project = sanitize_key((string) $req->get_param('project'));
                if (self::project_exists($d, $project)) {
                    $t['project'] = $project;
                }
            }
            if ($req->has_param('done')) {
                $done = rest_sanitize_boolean($req->get_param('done'));
                $t['done'] = $done;
                $t['done_at'] = $done ? gmdate('c') : '';
            }
            $out = self::public_task($t);
            unset($t);
            self::save($d);
            return new WP_REST_Response($out);
        }
        unset($t);
        return new WP_Error('pta_todo_missing', 'That task no longer exists.', ['status' => 404]);
    }

    public static function rest_task_delete(WP_REST_Request $req) {
        $id = (string) $req['id'];
        $d = self::data();
        $before = count($d['tasks']);
        $d['tasks'] = array_filter($d['tasks'], static fn($t) => $t['id'] !== $id);
        if (count($d['tasks']) === $before) {
            return new WP_Error('pta_todo_missing', 'That task no longer exists.', ['status' => 404]);
        }
        self::save($d);
        return new WP_REST_Response(['deleted' => $id]);
    }

    /* ---------------- screens ---------------- */

    public static function menu(): void {
        add_menu_page('To-dos', 'To-dos', self::CAP, 'pta-todos', [__CLASS__, 'page'], 'dashicons-yes-alt', 3);
    }

    private static function is_our_screen(): bool {
        $screen = function_exists('get_current_screen') ? get_current_screen() : null;
        return $screen && in_array($screen->id, ['dashboard', 'toplevel_page_pta-todos'], true);
    }

    public static function assets(): void {
        if (!current_user_can(self::CAP) || !self::is_our_screen()) {
            return;
        }
        $url = plugin_dir_url(__FILE__) . 'assets/';
        wp_enqueue_style('pta-todos', $url . 'todos.css', [], self::VERSION);
        wp_enqueue_script('pta-todos', $url . 'todos.js', [], self::VERSION, true);
        wp_localize_script('pta-todos', 'PTA_TODOS', self::config(false));
    }

    private static function config(bool $in_app): array {
        $me = wp_get_current_user();
        return [
            'api' => esc_url_raw(rest_url(self::NS)),
            'nonce' => wp_create_nonce('wp_rest'),
            'people' => self::people(),
            'me' => strtolower((string) ($me->first_name ?: $me->display_name)),
            'today' => wp_date('Y-m-d'),
            'appUrl' => home_url(self::APP_PATH . '/'),
            'inApp' => $in_app,
        ];
    }

    private static function app(): void {
        echo '<div id="pta-todos" class="pta-todos" aria-live="polite"><div class="pta-todos-loading">Loading to-dos…</div></div>';
    }

    public static function dashboard_panel(): void {
        if (!current_user_can(self::CAP) || !self::is_our_screen()) {
            return;
        }
        $screen = get_current_screen();
        if ($screen->id !== 'dashboard') {
            return;
        }
        echo '<div class="pta-todos-wrap pta-todos-on-dashboard">';
        self::app();
        echo '</div>';
    }

    public static function clear_dashboard(): void {
        global $wp_meta_boxes;
        $wp_meta_boxes['dashboard'] = [];
    }

    public static function dashboard_css(): void {
        // Fallback for widgets that are added after wp_dashboard_setup.
        echo '<style>#dashboard-widgets-wrap,#welcome-panel,.index-php #screen-meta-links,.index-php #screen-meta,.index-php #wpbody-content > .wrap > h1{display:none!important}</style>';
    }

    public static function no_dashboard_screen_options($show, $screen) {
        return ($screen && $screen->id === 'dashboard') ? false : $show;
    }

    public static function page(): void {
        echo '<div class="wrap pta-todos-wrap"><h1 class="screen-reader-text">To-dos</h1>';
        self::app();
        echo '</div>';
    }

    /* ---------------- installable phone app (/todo-app/) ---------------- */

    public static function app_routes(): void {
        $path = untrailingslashit((string) wp_parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH));
        if ($path === self::APP_PATH . '/manifest.webmanifest') {
            self::manifest();
        } elseif ($path === self::APP_PATH . '/sw.js') {
            self::service_worker();
        } elseif ($path === self::APP_PATH) {
            self::app_page();
        }
    }

    /** Stay signed in longer when logging in to the app (the phone app keeps its own login). */
    public static function app_cookie_life($length, $user_id, $remember) {
        $to = isset($_REQUEST['redirect_to']) ? (string) wp_unslash($_REQUEST['redirect_to']) : ''; // phpcs:ignore
        if ($to !== '' && strpos($to, self::APP_PATH) !== false && user_can((int) $user_id, self::CAP)) {
            return 60 * DAY_IN_SECONDS;
        }
        return $length;
    }

    /** Tick "Remember me" when signing in from the app, so the phone stays signed in. */
    public static function login_remember(): void {
        $to = isset($_REQUEST['redirect_to']) ? (string) wp_unslash($_REQUEST['redirect_to']) : ''; // phpcs:ignore
        if ($to !== '' && strpos($to, self::APP_PATH) !== false) {
            echo '<script>(function(){var r=document.getElementById("rememberme");if(r){r.checked=true;}})();</script>';
        }
    }

    private static function icon_url(string $file): string {
        return plugin_dir_url(__FILE__) . 'assets/icons/' . $file;
    }

    private static function manifest(): void {
        nocache_headers();
        header('Content-Type: application/manifest+json; charset=utf-8');
        echo wp_json_encode([
            'id' => self::APP_PATH . '/',
            'name' => 'PTA To-dos',
            'short_name' => 'To-dos',
            'description' => 'Pacific Tax Academy to-do lists for Michael and Melissa.',
            'start_url' => self::APP_PATH . '/',
            'scope' => self::APP_PATH . '/',
            'display' => 'standalone',
            'orientation' => 'portrait',
            'background_color' => '#F3F6F9',
            'theme_color' => '#04243F',
            'icons' => [
                ['src' => self::icon_url('icon-192.png'), 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any'],
                ['src' => self::icon_url('icon-512.png'), 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any'],
                ['src' => self::icon_url('icon-192-maskable.png'), 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'maskable'],
                ['src' => self::icon_url('icon-512-maskable.png'), 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable'],
            ],
        ], JSON_UNESCAPED_SLASHES);
        exit;
    }

    private static function service_worker(): void {
        header('Content-Type: application/javascript; charset=utf-8');
        header('Service-Worker-Allowed: ' . self::APP_PATH . '/');
        header('Cache-Control: no-cache');
        $assets = wp_json_encode([
            plugin_dir_url(__FILE__) . 'assets/todos.css?ver=' . self::VERSION,
            plugin_dir_url(__FILE__) . 'assets/todos.js?ver=' . self::VERSION,
            self::icon_url('icon-192.png'),
        ], JSON_UNESCAPED_SLASHES);
        echo "/* PTA To-dos service worker v" . esc_js(self::VERSION) . " */\n"
            . "var CACHE='pta-todos-" . esc_js(self::VERSION) . "';var ASSETS=" . $assets . ";\n"
            . "self.addEventListener('install',function(e){self.skipWaiting();e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS).catch(function(){});}));});\n"
            . "self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(n){return n.indexOf('pta-todos-')===0&&n!==CACHE;}).map(function(n){return caches.delete(n);}));}).then(function(){return self.clients.claim();}));});\n"
            . "self.addEventListener('fetch',function(e){var r=e.request;if(r.method!=='GET')return;var u=new URL(r.url);if(u.pathname.indexOf('/wp-json/')===0)return;\n"
            . " if(r.mode==='navigate'){e.respondWith(fetch(r).then(function(res){var copy=res.clone();caches.open(CACHE).then(function(c){c.put(r,copy);});return res;}).catch(function(){return caches.match(r).then(function(m){return m||new Response('<!doctype html><meta name=viewport content=\"width=device-width\"><body style=\"font-family:sans-serif;padding:32px;color:#04243F\"><h2>You are offline</h2><p>Your to-dos will load when you are back online.</p>',{headers:{'Content-Type':'text/html'}});});}));return;}\n"
            . " if(ASSETS.some(function(a){return r.url.indexOf(a.split('?')[0])===0;})){e.respondWith(caches.match(r).then(function(m){var net=fetch(r).then(function(res){caches.open(CACHE).then(function(c){c.put(r,res.clone());});return res;}).catch(function(){return m;});return m||net;}));}\n"
            . "});\n";
        exit;
    }

    private static function app_page(): void {
        if (!is_user_logged_in()) {
            wp_safe_redirect(wp_login_url(home_url(self::APP_PATH . '/')));
            exit;
        }
        nocache_headers();
        header('Content-Type: text/html; charset=utf-8');
        $css = plugin_dir_url(__FILE__) . 'assets/todos.css?ver=' . self::VERSION;
        $js = plugin_dir_url(__FILE__) . 'assets/todos.js?ver=' . self::VERSION;
        $allowed = current_user_can(self::CAP);
        ?><!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#04243F">
<meta name="robots" content="noindex, nofollow">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="To-dos">
<title>PTA To-dos</title>
<link rel="manifest" href="<?php echo esc_url(home_url(self::APP_PATH . '/manifest.webmanifest')); ?>">
<link rel="apple-touch-icon" href="<?php echo esc_url(self::icon_url('apple-touch-icon.png')); ?>">
<link rel="icon" href="<?php echo esc_url(self::icon_url('icon-192.png')); ?>">
<link rel="stylesheet" href="<?php echo esc_url($css); ?>">
</head>
<body class="pta-app-body">
<header class="pta-app-bar">
  <div class="pta-app-brand"><img src="<?php echo esc_url(self::icon_url('icon-192.png')); ?>" alt="" width="28" height="28"><span>To-dos</span></div>
  <div class="pta-app-bar-actions">
    <button type="button" class="pta-app-install" id="pta-app-install" hidden>Install app</button>
    <a class="pta-app-link" href="<?php echo esc_url(admin_url()); ?>">WP Admin</a>
  </div>
</header>
<main class="pta-todos-wrap pta-app-main">
<?php if ($allowed) : ?>
  <div id="pta-todos" class="pta-todos" aria-live="polite"><div class="pta-todos-loading">Loading to-dos…</div></div>
<?php else : ?>
  <p class="pta-td-error">This app is for Pacific Tax Academy admins.</p>
<?php endif; ?>
</main>
<div class="pta-app-sheet" id="pta-app-ios" hidden>
  <div class="pta-app-sheet-card">
    <h2>Add To-dos to your Home Screen</h2>
    <ol>
      <li>Tap the <strong>Share</strong> button <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/></svg> in Safari.</li>
      <li>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
    </ol>
    <p>The To-dos icon opens straight to your list.</p>
    <button type="button" class="pta-td-btn pta-td-btn-primary" id="pta-app-ios-close">Got it</button>
  </div>
</div>
<?php if ($allowed) : ?>
<script>window.PTA_TODOS = <?php echo wp_json_encode(self::config(true)); ?>;</script>
<script src="<?php echo esc_url($js); ?>"></script>
<?php endif; ?>
<script>
(function(){
  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('<?php echo esc_js(home_url(self::APP_PATH . '/sw.js')); ?>', {scope: '<?php echo esc_js(self::APP_PATH . '/'); ?>'}).catch(function(){}); }
  var btn = document.getElementById('pta-app-install'), sheet = document.getElementById('pta-app-ios');
  var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) return;
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; btn.hidden = false; });
  window.addEventListener('appinstalled', function () { btn.hidden = true; });
  if (ios) { btn.hidden = false; }
  btn.addEventListener('click', function () {
    if (deferred) { deferred.prompt(); deferred.userChoice.finally(function () { deferred = null; btn.hidden = true; }); return; }
    if (ios) { sheet.hidden = false; }
  });
  document.getElementById('pta-app-ios-close').addEventListener('click', function () { sheet.hidden = true; });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.hidden = true; });
})();
</script>
</body>
</html><?php
        exit;
    }
}

PTA_Admin_Todos::init();
