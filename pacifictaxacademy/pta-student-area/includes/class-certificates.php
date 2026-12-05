<?php
/**
 * Completion certificates for the 20-hour CTEC renewal.
 *
 * A certificate is earned when all four renewal courses (FTL, UPD, ETH, CA) for one CE year are
 * complete in Moodle. It is issued once per student and year, never while the CTEC course number
 * for that year is missing, and never while the student's legal name is missing. Records live in
 * the user meta `pta_certificates`; the PDF is made on request from the record.
 *
 * @package PTA_Student_Area
 */

defined('ABSPATH') || exit;

class PTA_SA_Certificates {

    const META = 'pta_certificates';
    const STATUS_META = 'pta_certificate_status';
    const OPTION = 'pta_sa_certificates';
    const CRON = 'pta_sa_certificate_check';
    const HOURS = 20;

    /* ------------------------------------------------------------------
     * Pure logic (unit tested, no WordPress calls).
     * ------------------------------------------------------------------ */

    /** The renewal course codes a certificate needs. */
    public static function required_codes(): array {
        $codes = [];
        foreach (PTA_SA_Catalog::all() as $code => $item) {
            if ($item['group'] === 'renewal') {
                $codes[] = $code;
            }
        }
        return $codes;
    }

    /**
     * Years in which every renewal course is complete, with the latest completion time.
     *
     * @param array $courses Moodle courses: shortname, completed, timecompleted.
     * @return array year => ['complete' => bool, 'done' => string[], 'date' => int (latest completion, Unix)]
     */
    public static function years(array $courses): array {
        $required = self::required_codes();
        $years = [];
        foreach ($courses as $course) {
            $parsed = PTA_SA_Catalog::parse((string) ($course['shortname'] ?? ''));
            if (!$parsed['code'] || !in_array($parsed['code'], $required, true)) {
                continue;
            }
            $year = (int) $parsed['year'];
            $years[$year] = $years[$year] ?? ['complete' => false, 'done' => [], 'date' => 0];
            if (!empty($course['completed'])) {
                $years[$year]['done'][] = $parsed['code'];
                $years[$year]['date'] = max($years[$year]['date'], (int) ($course['timecompleted'] ?? 0));
            }
        }
        foreach ($years as $year => &$info) {
            $info['done'] = array_values(array_unique($info['done']));
            $info['complete'] = !array_diff($required, $info['done']) && $info['date'] > 0;
        }
        unset($info);
        krsort($years);
        return $years;
    }

    /**
     * What to do for each completed year.
     *
     * @param array  $years      Output of years().
     * @param array  $existing   Existing certificate records.
     * @param string $legal_name Student's legal name ('' when missing).
     * @param array  $ctec       year => CTEC course number ('' when missing).
     * @return array year => 'issue' | 'exists' | 'wait_ctec' | 'wait_name'
     */
    public static function decide(array $years, array $existing, string $legal_name, array $ctec): array {
        $have = [];
        foreach ($existing as $cert) {
            $have[(int) ($cert['year'] ?? 0)] = true;
        }
        $out = [];
        foreach ($years as $year => $info) {
            if (empty($info['complete'])) {
                continue;
            }
            if (isset($have[$year])) {
                $out[$year] = 'exists';
            } elseif (trim((string) ($ctec[$year] ?? '')) === '') {
                $out[$year] = 'wait_ctec';
            } elseif (trim($legal_name) === '') {
                $out[$year] = 'wait_name';
            } else {
                $out[$year] = 'issue';
            }
        }
        return $out;
    }

    /** Who may download: the logged-in owner, or a shop manager. Everyone else gets a 404. */
    public static function can_download(int $owner_id, int $current_user_id, bool $is_manager, bool $revoked): bool {
        if ($current_user_id <= 0) {
            return false;
        }
        if ($is_manager) {
            return true;
        }
        return !$revoked && $owner_id > 0 && $owner_id === $current_user_id;
    }

    /* ------------------------------------------------------------------
     * Settings.
     * ------------------------------------------------------------------ */

    public static function settings(): array {
        $saved = get_option(self::OPTION, []);
        $saved = is_array($saved) ? $saved : [];
        return wp_parse_args($saved, [
            'years' => [],
            'admin_name' => 'Melissa Sentak',
            'admin_title' => 'CTEC Administrator',
            'signature_id' => 0,
        ]);
    }

    public static function year_settings(int $year): array {
        $years = self::settings()['years'];
        return wp_parse_args(is_array($years[$year] ?? null) ? $years[$year] : [], ['ctec' => '', 'irs_ftl' => '', 'irs_upd' => '', 'irs_eth' => '']);
    }

    public static function ctec_numbers(): array {
        $out = [];
        foreach ((array) self::settings()['years'] as $year => $row) {
            $out[(int) $year] = trim((string) ($row['ctec'] ?? ''));
        }
        return $out;
    }

    /* ------------------------------------------------------------------
     * Records.
     * ------------------------------------------------------------------ */

    public static function records(int $user_id): array {
        $certs = get_user_meta($user_id, self::META, true);
        return is_array($certs) ? array_values($certs) : [];
    }

    private static function save_records(int $user_id, array $certs): void {
        update_user_meta($user_id, self::META, array_values($certs));
    }

    public static function legal_name(WP_User $user): string {
        return trim(trim((string) $user->first_name) . ' ' . trim((string) $user->last_name));
    }

    public static function download_url(string $id): string {
        return add_query_arg('pta_cert', rawurlencode($id), wc_get_page_permalink('myaccount'));
    }

    /** Records prepared for display: download URL added, revoked ones hidden. */
    public static function for_display(int $user_id): array {
        $out = [];
        foreach (self::records($user_id) as $cert) {
            if (!empty($cert['revoked'])) {
                continue;
            }
            $cert['url'] = self::download_url((string) $cert['id']);
            $out[] = $cert;
        }
        usort($out, static fn($a, $b) => strcmp((string) ($b['date'] ?? ''), (string) ($a['date'] ?? '')));
        return $out;
    }

    /** Messages for the Certificates tab: year => 'wait_ctec' | 'wait_name'. */
    public static function waiting(int $user_id): array {
        $status = get_user_meta($user_id, self::STATUS_META, true);
        return is_array($status) ? $status : [];
    }

    private static function build_record(int $year, int $completed_at, string $name): array {
        $ys = self::year_settings($year);
        return [
            'id' => bin2hex(random_bytes(20)),
            'title' => $year . ' CTEC renewal',
            'year' => $year,
            'date' => wp_date('Y-m-d', $completed_at),
            'ctec_course' => $ys['ctec'],
            'irs_programs' => ['FTL' => $ys['irs_ftl'], 'UPD' => $ys['irs_upd'], 'ETH' => $ys['irs_eth']],
            'hours' => self::HOURS,
            'name' => $name,
            'url' => '',
            'issued_at' => gmdate('c'),
            'revoked' => '',
            'log' => [],
        ];
    }

    /**
     * Check the student's Moodle courses and issue any newly earned certificate.
     * Called whenever the course list is fetched fresh from Moodle, and by the daily cron.
     *
     * @return array year => decision
     */
    public static function maybe_issue(WP_User $user, array $courses): array {
        $years = self::years($courses);
        $existing = self::records($user->ID);
        $decisions = self::decide($years, $existing, self::legal_name($user), self::ctec_numbers());

        $waiting = [];
        foreach ($decisions as $year => $decision) {
            if ($decision === 'wait_ctec' || $decision === 'wait_name') {
                $waiting[$year] = $decision;
                continue;
            }
            if ($decision !== 'issue') {
                continue;
            }
            // Re-read just before writing so two requests at once cannot issue twice.
            $existing = self::records($user->ID);
            foreach ($existing as $cert) {
                if ((int) ($cert['year'] ?? 0) === (int) $year) {
                    continue 2;
                }
            }
            $record = self::build_record((int) $year, (int) $years[$year]['date'], self::legal_name($user));
            $existing[] = $record;
            self::save_records($user->ID, $existing);
            self::email($user, $record);
        }
        update_user_meta($user->ID, self::STATUS_META, $waiting);
        return $decisions;
    }

    private static function email(WP_User $user, array $record): void {
        $url = wc_get_account_endpoint_url('certificates');
        $subject = 'Your ' . $record['year'] . ' CTEC renewal certificate is ready';
        $body = 'Hi ' . ($user->first_name ?: $user->display_name) . ",\n\n"
            . 'Congratulations on finishing your ' . $record['year'] . " CTEC renewal courses. Your certificate of completion is ready to download:\n\n"
            . $url . "\n\n"
            . "Pacific Tax Academy\n" . PTA_SA_Settings::get('phone') . ' · ' . PTA_SA_Settings::get('email');
        wp_mail($user->user_email, $subject, $body);
    }

    /* ------------------------------------------------------------------
     * Hooks.
     * ------------------------------------------------------------------ */

    public static function init(): void {
        add_action('template_redirect', [__CLASS__, 'download'], 1);
        add_action(self::CRON, [__CLASS__, 'cron']);
        if (!wp_next_scheduled(self::CRON)) {
            wp_schedule_event(time() + HOUR_IN_SECONDS, 'daily', self::CRON);
        }
        add_action('woocommerce_save_account_details', [__CLASS__, 'after_profile_save'], 20);
        add_action('woocommerce_order_refunded', [__CLASS__, 'on_refund'], 20, 2);
        add_action('show_user_profile', [__CLASS__, 'user_box']);
        add_action('edit_user_profile', [__CLASS__, 'user_box']);
        add_action('admin_post_pta_cert_reissue', [__CLASS__, 'admin_reissue']);
        add_action('admin_post_pta_cert_issue', [__CLASS__, 'admin_issue']);
        add_action('admin_notices', [__CLASS__, 'admin_notice']);
        add_filter('wp_privacy_personal_data_exporters', [__CLASS__, 'register_exporter']);
    }

    /** Daily backstop: refresh students who have Moodle courses and check for certificates. */
    public static function cron(): void {
        $users = get_users(['meta_key' => 'pta_courses_last', 'fields' => 'ID', 'number' => 500]);
        foreach ($users as $user_id) {
            $user = get_userdata((int) $user_id);
            if ($user) {
                PTA_SA_Student::courses($user, true);
            }
        }
    }

    /** Issue as soon as the student completes their legal name. */
    public static function after_profile_save(int $user_id): void {
        $user = get_userdata($user_id);
        if ($user) {
            PTA_SA_Student::courses($user, true);
        }
    }

    /**
     * A refund granted after issue revokes that year's certificate (the record is kept).
     * The refund calculator never refunds completed courses, so this only happens for
     * exceptions an admin makes with the normal WooCommerce refund.
     */
    public static function on_refund(int $order_id, int $refund_id): void {
        $order = wc_get_order($order_id);
        $refund = wc_get_order($refund_id);
        if (!$order || !$order->get_customer_id()) {
            return;
        }
        $years = [];
        foreach ($order->get_items() as $item) {
            $product = $item->get_product();
            foreach ($product ? PTA_SA_Commerce::courses_for($product) : [] as $code) {
                $parsed = PTA_SA_Catalog::parse($code);
                if ($parsed['code'] && in_array($parsed['code'], self::required_codes(), true)) {
                    $years[(int) $parsed['year']] = true;
                }
            }
        }
        if (!$years) {
            return;
        }
        $user_id = $order->get_customer_id();
        $certs = self::records($user_id);
        $changed = false;
        $when = $refund && $refund->get_date_created() ? $refund->get_date_created()->getTimestamp() : time();
        foreach ($certs as &$cert) {
            if (isset($years[(int) $cert['year']]) && empty($cert['revoked']) && strtotime((string) ($cert['issued_at'] ?? '')) <= $when) {
                $cert['revoked'] = gmdate('c', $when);
                $cert['log'][] = ['at' => gmdate('c'), 'by' => get_current_user_id(), 'what' => 'Revoked: order #' . $order->get_order_number() . ' refunded'];
                $changed = true;
            }
        }
        unset($cert);
        if ($changed) {
            self::save_records($user_id, $certs);
            $order->add_order_note('A certificate issued for this purchase was marked revoked because of this refund. The record is kept.');
        }
    }

    /* ------------------------------------------------------------------
     * Download.
     * ------------------------------------------------------------------ */

    public static function download(): void {
        if (!isset($_GET['pta_cert'])) {
            return;
        }
        $id = sanitize_text_field(wp_unslash($_GET['pta_cert']));
        $current = get_current_user_id();
        $manager = current_user_can('manage_woocommerce');

        // Preview mode sample certificates.
        if (str_starts_with($id, 'sample-') && PTA_SA_Student::is_preview()) {
            $year = absint(substr($id, 7)) ?: PTA_SA_Catalog::current_year();
            $record = [
                'year' => $year, 'date' => $year . '-09-14', 'name' => 'Sample Student', 'hours' => self::HOURS,
                'ctec_course' => 'SAMPLE', 'irs_programs' => ['FTL' => 'SAMPLE', 'UPD' => 'SAMPLE', 'ETH' => 'SAMPLE'],
            ];
            self::send_pdf($record, true);
        }

        $owner = self::find_owner($id);
        $cert = $owner ? self::find($owner, $id) : null;
        if (!$cert || !self::can_download($owner, $current, $manager, !empty($cert['revoked']))) {
            self::not_found();
        }
        self::send_pdf($cert, false);
    }

    private static function find(int $user_id, string $id): ?array {
        foreach (self::records($user_id) as $cert) {
            if (hash_equals((string) ($cert['id'] ?? ''), $id)) {
                return $cert;
            }
        }
        return null;
    }

    private static function find_owner(string $id): int {
        if (!preg_match('/^[a-f0-9]{32,}$/', $id)) {
            return 0;
        }
        $current = get_current_user_id();
        if ($current && self::find($current, $id)) {
            return $current;
        }
        if (!current_user_can('manage_woocommerce')) {
            return 0;
        }
        $users = get_users(['meta_key' => self::META, 'meta_value' => $id, 'meta_compare' => 'LIKE', 'fields' => 'ID', 'number' => 2]);
        return $users ? (int) $users[0] : 0;
    }

    private static function not_found(): void {
        global $wp_query;
        $wp_query->set_404();
        status_header(404);
        nocache_headers();
        $template = get_404_template();
        if ($template) {
            include $template;
        } else {
            echo 'Not found';
        }
        exit;
    }

    private static function send_pdf(array $record, bool $sample): void {
        $pdf = PTA_SA_Certificate_PDF::render($record, self::settings(), $sample);
        nocache_headers();
        header('Content-Type: application/pdf');
        header('Content-Disposition: attachment; filename="Pacific-Tax-Academy-Certificate-' . (int) $record['year'] . ($sample ? '-SAMPLE' : '') . '.pdf"');
        header('Cache-Control: private, no-store');
        header('Content-Length: ' . strlen($pdf));
        echo $pdf; // phpcs:ignore WordPress.Security.EscapeOutput -- binary PDF.
        exit;
    }

    /* ------------------------------------------------------------------
     * Admin: user edit screen.
     * ------------------------------------------------------------------ */

    public static function user_box(WP_User $user): void {
        if (!current_user_can('manage_woocommerce')) {
            return;
        }
        $certs = self::records($user->ID);
        $year = PTA_SA_Catalog::current_year();
        ?>
        <h2 id="pta-certificates">Certificates</h2>
        <table class="form-table" role="presentation"><tr><th>Issued certificates</th><td>
        <?php if (!$certs) : ?>
            <p>None yet.</p>
        <?php else : ?>
            <table class="widefat striped" style="max-width:760px">
                <thead><tr><th>Year</th><th>Completed</th><th>Name on certificate</th><th>Status</th><th></th></tr></thead>
                <tbody>
                <?php foreach ($certs as $cert) : ?>
                    <tr>
                        <td><?php echo (int) $cert['year']; ?></td>
                        <td><?php echo esc_html((string) $cert['date']); ?></td>
                        <td><?php echo esc_html((string) $cert['name']); ?></td>
                        <td><?php echo !empty($cert['revoked']) ? 'Revoked ' . esc_html(substr((string) $cert['revoked'], 0, 10)) : 'Active'; ?></td>
                        <td>
                            <a href="<?php echo esc_url(self::download_url((string) $cert['id'])); ?>">Download</a> ·
                            <a href="<?php echo esc_url(wp_nonce_url(admin_url('admin-post.php?action=pta_cert_reissue&user_id=' . $user->ID . '&cert=' . rawurlencode((string) $cert['id'])), 'pta_cert_reissue_' . $user->ID)); ?>"
                               onclick="return confirm('Reissue with the legal name currently saved on this profile (<?php echo esc_js(self::legal_name($user)); ?>)? The completion date stays the same.');">Reissue with corrected name</a>
                        </td>
                    </tr>
                    <?php if (!empty($cert['log'])) : ?>
                        <tr><td colspan="5"><small><?php
                            echo esc_html(implode(' · ', array_map(static function ($l) {
                                $who = get_userdata((int) ($l['by'] ?? 0));
                                return substr((string) $l['at'], 0, 10) . ' ' . ($who ? $who->user_login : 'system') . ': ' . $l['what'];
                            }, $cert['log'])));
                        ?></small></td></tr>
                    <?php endif; ?>
                <?php endforeach; ?>
                </tbody>
            </table>
            <p class="description">To correct a name: change First name and Last name above, click Update User, then click "Reissue with corrected name".</p>
        <?php endif; ?>
        </td></tr>
        <tr><th>Issue manually</th><td>
            <?php foreach ([$year, $year - 1] as $y) : ?>
                <a class="button" href="<?php echo esc_url(wp_nonce_url(admin_url('admin-post.php?action=pta_cert_issue&user_id=' . $user->ID . '&year=' . $y), 'pta_cert_issue_' . $user->ID)); ?>">Issue <?php echo (int) $y; ?> certificate</a>
            <?php endforeach; ?>
            <p class="description">Checks Moodle first. It refuses unless all four renewal courses for that year are complete, the CTEC course number for the year is set, and the legal name is filled in.</p>
        </td></tr></table>
        <?php
    }

    private static function admin_guard(string $action): WP_User {
        $user_id = absint($_GET['user_id'] ?? 0);
        if (!current_user_can('manage_woocommerce') || !wp_verify_nonce(sanitize_text_field(wp_unslash($_GET['_wpnonce'] ?? '')), $action . '_' . $user_id)) {
            wp_die('You are not allowed to do this.', 403);
        }
        $user = get_userdata($user_id);
        if (!$user) {
            wp_die('User not found.', 404);
        }
        return $user;
    }

    private static function back(WP_User $user, string $type, string $message): void {
        set_transient('pta_cert_notice_' . get_current_user_id(), ['type' => $type, 'message' => $message], 120);
        wp_safe_redirect(add_query_arg('user_id', $user->ID, admin_url('user-edit.php')) . '#pta-certificates');
        exit;
    }

    public static function admin_reissue(): void {
        $user = self::admin_guard('pta_cert_reissue');
        $id = sanitize_text_field(wp_unslash($_GET['cert'] ?? ''));
        $name = self::legal_name($user);
        if ($name === '') {
            self::back($user, 'error', 'Add the student\'s legal first and last name first.');
        }
        $certs = self::records($user->ID);
        foreach ($certs as &$cert) {
            if (hash_equals((string) $cert['id'], $id)) {
                $old = (string) $cert['name'];
                $cert['name'] = $name;
                $cert['log'][] = ['at' => gmdate('c'), 'by' => get_current_user_id(), 'what' => 'Reissued: name "' . $old . '" → "' . $name . '"'];
                unset($cert);
                self::save_records($user->ID, $certs);
                self::back($user, 'success', 'Certificate reissued with the name ' . $name . '. The completion date did not change.');
            }
        }
        unset($cert);
        self::back($user, 'error', 'Certificate not found.');
    }

    public static function admin_issue(): void {
        $user = self::admin_guard('pta_cert_issue');
        $year = absint($_GET['year'] ?? 0);
        $result = PTA_SA_Student::courses($user, true);
        if (empty($result['ok'])) {
            self::back($user, 'error', 'Moodle could not be reached, so nothing was issued.');
        }
        $decision = self::maybe_issue($user, $result['courses'])[$year] ?? '';
        $messages = [
            'issue' => 'Certificate issued and the student was emailed.',
            'exists' => 'A certificate for ' . $year . ' already exists.',
            'wait_ctec' => 'Not issued: the CTEC course number for ' . $year . ' is empty in Settings → PTA Student Area.',
            'wait_name' => 'Not issued: the student\'s legal name is empty.',
            '' => 'Not issued: Moodle does not show all four ' . $year . ' renewal courses as complete.',
        ];
        self::back($user, $decision === 'issue' ? 'success' : ($decision === 'exists' ? 'info' : 'error'), $messages[$decision] ?? $messages['']);
    }

    public static function admin_notice(): void {
        $key = 'pta_cert_notice_' . get_current_user_id();
        $notice = get_transient($key);
        if ($notice) {
            delete_transient($key);
            printf('<div class="notice notice-%s is-dismissible"><p>%s</p></div>', esc_attr($notice['type']), esc_html($notice['message']));
        }
    }

    /* ------------------------------------------------------------------
     * Privacy export.
     * ------------------------------------------------------------------ */

    public static function register_exporter(array $exporters): array {
        $exporters['pta-certificates'] = ['exporter_friendly_name' => 'Pacific Tax Academy certificates', 'callback' => [__CLASS__, 'export']];
        return $exporters;
    }

    public static function export(string $email, int $page = 1): array {
        $user = get_user_by('email', $email);
        $data = [];
        foreach ($user ? self::records($user->ID) : [] as $cert) {
            $data[] = [
                'group_id' => 'pta-certificates',
                'group_label' => 'Certificates',
                'item_id' => 'pta-cert-' . $cert['id'],
                'data' => [
                    ['name' => 'Certificate', 'value' => (string) $cert['title']],
                    ['name' => 'Name on certificate', 'value' => (string) $cert['name']],
                    ['name' => 'Completion date', 'value' => (string) $cert['date']],
                    ['name' => 'Hours', 'value' => (string) $cert['hours']],
                    ['name' => 'CTEC course number', 'value' => (string) $cert['ctec_course']],
                    ['name' => 'Status', 'value' => !empty($cert['revoked']) ? 'Revoked ' . $cert['revoked'] : 'Active'],
                ],
            ];
        }
        return ['data' => $data, 'done' => true];
    }
}
