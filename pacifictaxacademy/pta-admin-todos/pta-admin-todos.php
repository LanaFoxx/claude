<?php
/**
 * Plugin Name: PTA To-dos
 * Description: Project checklists for site admins, split into Michael and Melissa. Shown at the top of the Dashboard and under the "To-dos" menu.
 * Version: 1.0.0
 * Author: Pacific Tax Academy
 * Requires PHP: 7.4
 */

defined('ABSPATH') || exit;

final class PTA_Admin_Todos {

    const VERSION = '1.0.0';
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
            'Bring the San Diego Business Tax Certificate, if issued',
            'Bring proof of the business address (630 1st Ave #100)',
            'Bring the opening deposit',
            'Decide who will sign on the account',
            'Ask about monthly fees, minimum balance and online banking',
            'Set up online banking and order the debit card',
            'Connect the new account to Stripe for payouts',
        ]);
        $add_project('melissa', 'CTEC provider application', [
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
            'Submit the application and pay the provider fee',
            'Enter the CTEC course number in Settings → PTA Student Area → Certificates once approved',
            'Apply separately to become an IRS-approved CE provider',
        ]);
        foreach (array_keys(self::people()) as $owner) {
            $add_project($owner, 'General', []);
        }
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
        $me = wp_get_current_user();
        wp_localize_script('pta-todos', 'PTA_TODOS', [
            'api' => esc_url_raw(rest_url(self::NS)),
            'nonce' => wp_create_nonce('wp_rest'),
            'people' => self::people(),
            'me' => strtolower((string) $me->first_name ?: (string) $me->display_name),
            'today' => wp_date('Y-m-d'),
        ]);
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

    public static function page(): void {
        echo '<div class="wrap pta-todos-wrap"><h1 class="screen-reader-text">To-dos</h1>';
        self::app();
        echo '</div>';
    }
}

PTA_Admin_Todos::init();
