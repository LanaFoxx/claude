<?php
/**
 * Plugin Name: PTA To-dos
 * Description: Project checklists for site admins, split into Michael and Melissa. Shown at the top of the Dashboard, under the "To-dos" menu, and as an installable phone app at /todo-app/.
 * Version: 1.5.1
 * Author: Pacific Tax Academy
 * Requires PHP: 7.4
 */

defined('ABSPATH') || exit;

final class PTA_Admin_Todos {

    const VERSION = '1.5.1';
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
        add_action('admin_init', [__CLASS__, 'sweep_files']);
        add_filter('screen_options_show_screen', [__CLASS__, 'no_dashboard_screen_options'], 10, 2);
        remove_action('welcome_panel', 'wp_welcome_panel');
    }

    /* ---------------- storage ---------------- */

    /** Starter projects (data/plan.json), created once on first load. */
    private static function seed(): array {
        $data = ['projects' => [], 'tasks' => []];
        $plan = json_decode((string) file_get_contents(__DIR__ . '/data/plan.json'), true);
        $n = 0;
        foreach ((array) $plan as $owner => $projects) {
            foreach ((array) $projects as $proj) {
                $pid = self::new_id();
                $data['projects'][] = ['id' => $pid, 'owner' => self::clean_owner($owner), 'title' => (string) $proj[0], 'created_at' => self::stamp(), 'order' => count($data['projects']), 'section' => self::clean_section($proj[2] ?? ''), 'when' => (string) ($proj[3] ?? '')];
                foreach ((array) $proj[1] as $item) {
                    [$text, $due] = is_array($item) ? [$item[0], $item[1] ?? ''] : [$item, ''];
                    $data['tasks'][] = ['id' => self::new_id(), 'project' => $pid, 'text' => (string) $text, 'due' => self::clean_date($due), 'done' => false, 'done_at' => '', 'created_at' => self::stamp($n++), 'created_by' => 0];
                }
            }
        }
        return $data;
    }

    /** ISO time with microseconds, so items made in the same second keep their order. */
    private static function stamp(int $offset_us = 0): string {
        $t = microtime(true) + $offset_us / 1e6;
        return gmdate('Y-m-d\\TH:i:s', (int) $t) . sprintf('.%06d', ($t - floor($t)) * 1e6) . '+00:00';
    }

    private static function next_order(array $d): int {
        $max = -1;
        foreach ($d['projects'] as $p) {
            $max = max($max, (int) ($p['order'] ?? 0));
        }
        return $max + 1;
    }

    private static function data(): array {
        $data = get_option(self::OPTION, null);
        if (!is_array($data) || !isset($data['projects'])) {
            $data = self::seed();
            update_option(self::OPTION, $data, false);
        }
        $data['projects'] = array_values((array) $data['projects']);
        $data['tasks'] = array_values((array) $data['tasks']);
        $data['files'] = array_values((array) ($data['files'] ?? []));
        return $data;
    }

    private static function save(array $data): void {
        update_option(self::OPTION, [
            'projects' => array_values($data['projects']),
            'tasks' => array_values($data['tasks']),
            'files' => array_values((array) ($data['files'] ?? [])),
        ], false);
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
        return ['id' => (string) $p['id'], 'owner' => (string) $p['owner'], 'title' => (string) $p['title'], 'created_at' => (string) ($p['created_at'] ?? ''), 'order' => (int) ($p['order'] ?? 0), 'section' => (string) ($p['section'] ?? ''), 'when' => (string) ($p['when'] ?? '')];
    }

    /** Card groups below the main list. '' is the main list. */
    private static function clean_section($s): string {
        return in_array((string) $s, ['applications'], true) ? (string) $s : '';
    }

    /* ---------------- REST API ---------------- */

    private static function public_file(array $f): array {
        return [
            'id' => (string) $f['id'], 'project' => (string) $f['project'], 'name' => (string) $f['name'],
            'size' => (int) $f['size'], 'ext' => (string) $f['ext'], 'created_at' => (string) $f['created_at'], 'order' => (int) ($f['order'] ?? 0),
            'url' => home_url(self::APP_PATH . '/file/' . $f['id']),
        ];
    }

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
        register_rest_route(self::NS, '/projects/(?P<id>[a-z0-9]+)/files', [['methods' => 'POST', 'permission_callback' => $perm, 'callback' => [__CLASS__, 'rest_file_upload']]]);
        register_rest_route(self::NS, '/files/(?P<id>[a-z0-9]+)', [
            ['methods' => 'PATCH,POST', 'permission_callback' => $perm, 'callback' => [__CLASS__, 'rest_file_update']],
            ['methods' => 'DELETE', 'permission_callback' => $perm, 'callback' => [__CLASS__, 'rest_file_delete']],
        ]);
    }

    public static function rest_data(): WP_REST_Response {
        $d = self::data();
        return new WP_REST_Response([
            'projects' => array_map([__CLASS__, 'public_project'], $d['projects']),
            'tasks' => array_map([__CLASS__, 'public_task'], $d['tasks']),
            'files' => array_map([__CLASS__, 'public_file'], $d['files']),
        ]);
    }

    public static function rest_project_create(WP_REST_Request $req) {
        $title = self::clean_text($req->get_param('title'), 120);
        if ($title === '') {
            return new WP_Error('pta_todo_empty', 'Give the project a name.', ['status' => 400]);
        }
        $d = self::data();
        $p = ['id' => self::new_id(), 'owner' => self::clean_owner($req->get_param('owner')), 'title' => $title, 'created_at' => self::stamp(), 'order' => self::next_order($d)];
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
            if ($req->has_param('order')) {
                $p['order'] = (int) $req->get_param('order');
            }
            if ($req->has_param('when')) {
                $p['when'] = self::clean_text($req->get_param('when'), 120);
            }
            if ($req->has_param('section')) {
                $p['section'] = self::clean_section($req->get_param('section'));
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
        foreach ($d['files'] as $f) {
            if ($f['project'] === $id) {
                self::remove_stored($f);
            }
        }
        $d['files'] = array_filter($d['files'], static fn($f) => $f['project'] !== $id);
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
        $t = ['id' => self::new_id(), 'project' => $project, 'text' => $text, 'due' => self::clean_date($req->get_param('due')), 'done' => false, 'done_at' => '', 'created_at' => self::stamp(), 'created_by' => get_current_user_id()];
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
                $t['done_at'] = $done ? self::stamp() : '';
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

    /* ---------------- files ---------------- */

    /** Types people attach to print: documents, spreadsheets and pictures. Nothing that runs in a browser. */
    private static function allowed_mimes(): array {
        return [
            'pdf' => 'application/pdf',
            'jpg|jpeg' => 'image/jpeg', 'png' => 'image/png', 'gif' => 'image/gif', 'webp' => 'image/webp', 'heic' => 'image/heic',
            'doc' => 'application/msword', 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'xls' => 'application/vnd.ms-excel', 'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'ppt' => 'application/vnd.ms-powerpoint', 'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'csv' => 'text/csv', 'txt' => 'text/plain', 'md' => 'text/plain', 'rtf' => 'application/rtf', 'zip' => 'application/zip',
        ];
    }

    private static function max_upload(): int {
        return (int) min(wp_max_upload_size(), 25 * MB_IN_BYTES);
    }

    /** Private folder outside the Media Library. Files are only served through the logged-in download route. */
    private static function file_dir(): string {
        $dir = trailingslashit(wp_upload_dir(null, false)['basedir']) . 'pta-todos-private';
        if (!is_dir($dir)) {
            wp_mkdir_p($dir);
        }
        if (!file_exists($dir . '/.htaccess')) {
            file_put_contents($dir . '/.htaccess', "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
        }
        if (!file_exists($dir . '/index.php')) {
            file_put_contents($dir . '/index.php', "<?php // Silence.\n");
        }
        return $dir;
    }

    private static function remove_stored(array $f): void {
        $path = self::file_dir() . '/' . basename((string) $f['stored']);
        if (is_file($path)) {
            wp_delete_file($path);
        }
    }

    public static function rest_file_upload(WP_REST_Request $req) {
        $project = (string) $req['id'];
        $d = self::data();
        if (!self::project_exists($d, $project)) {
            return new WP_Error('pta_todo_missing', 'That project no longer exists.', ['status' => 404]);
        }
        $file = $req->get_file_params()['file'] ?? null;
        if (!$file || !empty($file['error']) || empty($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) {
            $too_big = $file && in_array((int) ($file['error'] ?? 0), [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true);
            return new WP_Error('pta_todo_upload', $too_big ? 'That file is too big.' : 'The upload did not come through. Try again.', ['status' => 400]);
        }
        if ((int) $file['size'] > self::max_upload()) {
            return new WP_Error('pta_todo_upload', 'That file is too big. The limit is ' . size_format(self::max_upload()) . '.', ['status' => 400]);
        }
        $check = wp_check_filetype_and_ext($file['tmp_name'], $file['name'], self::allowed_mimes());
        if (empty($check['ext']) || empty($check['type'])) {
            return new WP_Error('pta_todo_type', 'That type of file can\'t be attached. Use a PDF, Word, Excel, image or text file.', ['status' => 400]);
        }
        $id = self::new_id();
        $stored = $id . '-' . strtolower(wp_generate_password(24, false, false)) . '.bin';
        if (!@move_uploaded_file($file['tmp_name'], self::file_dir() . '/' . $stored)) {
            return new WP_Error('pta_todo_upload', 'The file could not be saved on the server.', ['status' => 500]);
        }
        $name = self::clean_text(wp_basename((string) $file['name']), 180);
        $f = [
            'id' => $id, 'project' => $project, 'name' => $name !== '' ? $name : 'file.' . $check['ext'],
            'ext' => strtolower((string) $check['ext']), 'type' => (string) $check['type'], 'size' => (int) $file['size'],
            'stored' => $stored, 'created_at' => self::stamp(), 'created_by' => get_current_user_id(),
        ];
        $d = self::data(); // re-read in case the list changed during the upload
        $max = 0;
        foreach ($d['files'] as $x) {
            if ($x['project'] === $project) {
                $max = max($max, (int) ($x['order'] ?? 0));
            }
        }
        $f['order'] = $max + 1;
        $d['files'][] = $f;
        self::save($d);
        return new WP_REST_Response(self::public_file($f), 201);
    }

    /** Once per version: delete stored files that no card points to any more. */
    public static function sweep_files(): void {
        if (!current_user_can(self::CAP) || get_option('pta_admin_todos_swept') === self::VERSION) {
            return;
        }
        $keep = array_map(static fn($f) => basename((string) $f['stored']), self::data()['files']);
        foreach ((array) glob(self::file_dir() . '/*.bin') as $path) {
            if (!in_array(basename($path), $keep, true)) {
                wp_delete_file($path);
            }
        }
        update_option('pta_admin_todos_swept', self::VERSION, false);
    }

    /** Rename (the extension is kept) or reorder a file. */
    public static function rest_file_update(WP_REST_Request $req) {
        $d = self::data();
        foreach ($d['files'] as &$f) {
            if ($f['id'] !== (string) $req['id']) {
                continue;
            }
            if ($req->has_param('name')) {
                $name = self::clean_text(wp_basename((string) $req->get_param('name')), 180);
                $name = preg_replace('/\.' . preg_quote($f['ext'], '/') . '$/i', '', $name);
                if ($name === '') {
                    return new WP_Error('pta_todo_empty', 'Give the file a name.', ['status' => 400]);
                }
                $f['name'] = $name . '.' . $f['ext'];
            }
            if ($req->has_param('order')) {
                $f['order'] = (int) $req->get_param('order');
            }
            $out = self::public_file($f);
            unset($f);
            self::save($d);
            return new WP_REST_Response($out);
        }
        unset($f);
        return new WP_Error('pta_todo_missing', 'That file is already gone.', ['status' => 404]);
    }

    public static function rest_file_delete(WP_REST_Request $req) {
        $d = self::data();
        foreach ($d['files'] as $i => $f) {
            if ($f['id'] === (string) $req['id']) {
                self::remove_stored($f);
                unset($d['files'][$i]);
                self::save($d);
                return new WP_REST_Response(['deleted' => $f['id']]);
            }
        }
        return new WP_Error('pta_todo_missing', 'That file is already gone.', ['status' => 404]);
    }

    /** /todo-app/file/{id}: opens in the browser (PDFs, pictures) or downloads with ?download=1. */
    private static function serve_file(string $id): void {
        if (!is_user_logged_in()) {
            wp_safe_redirect(wp_login_url(home_url(self::APP_PATH . '/file/' . $id)));
            exit;
        }
        if (!current_user_can(self::CAP)) {
            wp_die('You do not have access to this file.', 403);
        }
        foreach (self::data()['files'] as $f) {
            if ($f['id'] !== $id) {
                continue;
            }
            $path = self::file_dir() . '/' . basename((string) $f['stored']);
            if (!is_file($path)) {
                break;
            }
            $text = in_array($f['ext'], ['txt', 'md', 'csv'], true);
            $inline = empty($_GET['download']) && ($text || in_array($f['ext'], ['pdf', 'jpg', 'jpeg', 'png', 'gif', 'webp'], true));
            $ascii = preg_replace('/[^A-Za-z0-9._ -]/', '_', (string) $f['name']);
            while (ob_get_level()) {
                ob_end_clean();
            }
            nocache_headers();
            header('Content-Type: ' . ($text ? 'text/plain; charset=utf-8' : $f['type']));
            header('Content-Length: ' . filesize($path));
            header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment') . '; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode((string) $f['name']));
            header('X-Content-Type-Options: nosniff');
            header('X-Robots-Tag: noindex, nofollow');
            readfile($path);
            exit;
        }
        status_header(404);
        nocache_headers();
        wp_die('That file is no longer attached.', 'File not found', ['response' => 404]);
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
            'maxUpload' => self::max_upload(),
            'icon' => self::icon_url('icon-192.png'),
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
        // Lets a phone install the To-dos app straight from the Dashboard.
        if (current_user_can(self::CAP)) {
            echo '<link rel="manifest" href="' . esc_url(home_url(self::APP_PATH . '/manifest.webmanifest')) . '">'
                . '<link rel="apple-touch-icon" href="' . esc_url(self::icon_url('apple-touch-icon.png')) . '">'
                . '<meta name="theme-color" content="#04243F">';
        }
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
        } elseif (preg_match('#^' . preg_quote(self::APP_PATH, '#') . '/file/([a-z0-9]+)$#', $path, $m)) {
            self::serve_file($m[1]);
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
            . "self.addEventListener('fetch',function(e){var r=e.request;if(r.method!=='GET')return;var u=new URL(r.url);if(u.pathname.indexOf('/wp-json/')===0||u.pathname.indexOf('/todo-app/file/')===0)return;\n"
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
  if (/[?&]install=1/.test(location.search)) {
    btn.classList.add('is-attention');
    if (ios) { sheet.hidden = false; }
  }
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
