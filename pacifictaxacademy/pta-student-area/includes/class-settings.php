<?php
/**
 * Settings → PTA Student Area.
 *
 * @package PTA_Student_Area
 */

defined('ABSPATH') || exit;

class PTA_SA_Settings {

    const OPTION = 'pta_sa_settings';

    /** Defaults for every setting. */
    public static function defaults(): array {
        return [
            'moodle_url'   => 'https://course.pacifictaxacademy.com',
            'secret_path'  => '',
            'phone'        => '(844) 443-4797',
            'email'        => 'info@pacifictaxacademy.com',
            'hours'        => 'Mon–Fri, 9am–6pm PT',
            'report_days'  => '',
            'browse_url'   => '/single-courses/',
            'renewal_url'  => '/20-hour-ctec-renewal/',
            'qe_url'       => '/60-hour-qualifying-course/',
            'refund_url'   => '/refund-policy/',
            'terms_url'    => '/terms/',
            'privacy_url'  => '/privacy-policy-2/',
            'questions_url' => '/questions/',
        ];
    }

    public static function get(string $key): string {
        $options = get_option(self::OPTION, []);
        $value = is_array($options) && isset($options[$key]) && $options[$key] !== '' ? $options[$key] : (self::defaults()[$key] ?? '');
        return (string) $value;
    }

    /** A site URL setting, made absolute. */
    public static function url(string $key): string {
        $value = self::get($key);
        return str_starts_with($value, '/') ? home_url($value) : $value;
    }

    public static function init(): void {
        add_action('admin_menu', [__CLASS__, 'menu']);
        add_action('admin_init', [__CLASS__, 'register']);
    }

    public static function menu(): void {
        add_options_page('PTA Student Area', 'PTA Student Area', 'manage_options', 'pta-student-area', [__CLASS__, 'page']);
    }

    public static function register(): void {
        register_setting('pta_sa_certs', PTA_SA_Certificates::OPTION, [
            'type' => 'array',
            'sanitize_callback' => static function ($input) {
                $input = is_array($input) ? wp_unslash($input) : [];
                $clean = [
                    'admin_name' => sanitize_text_field($input['admin_name'] ?? ''),
                    'admin_title' => sanitize_text_field($input['admin_title'] ?? ''),
                    'signature_id' => absint($input['signature_id'] ?? 0),
                    'years' => [],
                ];
                foreach ((array) ($input['years'] ?? []) as $year => $row) {
                    $year = absint($year);
                    if ($year < 2020 || $year > 2100 || !is_array($row)) {
                        continue;
                    }
                    $clean['years'][$year] = [
                        'ctec' => sanitize_text_field($row['ctec'] ?? ''),
                        'irs_ftl' => sanitize_text_field($row['irs_ftl'] ?? ''),
                        'irs_upd' => sanitize_text_field($row['irs_upd'] ?? ''),
                        'irs_eth' => sanitize_text_field($row['irs_eth'] ?? ''),
                    ];
                }
                return $clean;
            },
        ]);
        register_setting('pta_sa', self::OPTION, [
            'type' => 'array',
            'sanitize_callback' => static function ($input) {
                $clean = [];
                foreach (array_keys(self::defaults()) as $key) {
                    $clean[$key] = isset($input[$key]) ? sanitize_text_field(wp_unslash($input[$key])) : '';
                }
                return $clean;
            },
        ]);
    }

    public static function page(): void {
        $labels = [
            'moodle_url'  => 'Moodle URL',
            'secret_path' => 'Shared secret file (leave empty for automatic)',
            'phone'       => 'Support phone',
            'email'       => 'Support email',
            'hours'       => 'Support hours',
            'report_days' => 'Business days to report hours (shown on the dashboard; leave empty to hide)',
            'browse_url'  => 'Browse courses link',
            'renewal_url' => '20-Hour Renewal page',
            'qe_url'      => '60-Hour Qualifying page',
            'refund_url'  => 'Refund Policy page',
            'terms_url'   => 'Terms page',
            'privacy_url' => 'Privacy page',
            'questions_url' => 'Questions page',
        ];
        $status = PTA_SA_Bridge::status();
        ?>
        <div class="wrap">
            <h1>PTA Student Area</h1>
            <p><strong>Moodle connection:</strong> <?php echo esc_html($status['message']); ?></p>
            <form method="post" action="options.php">
                <?php settings_fields('pta_sa'); ?>
                <table class="form-table" role="presentation">
                    <?php foreach ($labels as $key => $label) : ?>
                        <tr>
                            <th scope="row"><label for="pta-<?php echo esc_attr($key); ?>"><?php echo esc_html($label); ?></label></th>
                            <td><input class="regular-text" id="pta-<?php echo esc_attr($key); ?>" name="<?php echo esc_attr(self::OPTION . '[' . $key . ']'); ?>"
                                value="<?php echo esc_attr(get_option(self::OPTION, [])[$key] ?? ''); ?>"
                                placeholder="<?php echo esc_attr(self::defaults()[$key]); ?>"></td>
                        </tr>
                    <?php endforeach; ?>
                </table>
                <?php submit_button(); ?>
            </form>
            <?php self::certificates_section(); ?>
            <h2>Course codes</h2>
            <p>Moodle course short names use a code and the CE year, for example <code>FTL-2026</code>. Put the short names a product enrolls in on the product's General tab (field "Moodle courses").</p>
            <ul>
                <?php foreach (PTA_SA_Catalog::all() as $code => $item) : ?>
                    <li><code><?php echo esc_html($code); ?></code> — <?php echo esc_html($item['label'] . ' (' . $item['hours'] . ' hours)'); ?></li>
                <?php endforeach; ?>
            </ul>
            <p>Admins can preview the dashboard with sample data: <a href="<?php echo esc_url(add_query_arg('pta_preview', '1', wc_get_page_permalink('myaccount'))); ?>">open preview</a>.</p>
        </div>
        <?php
    }

    /** Certificates: per-year CTEC and IRS numbers, administrator and signature. */
    private static function certificates_section(): void {
        wp_enqueue_media();
        $c = PTA_SA_Certificates::settings();
        $current = PTA_SA_Catalog::current_year();
        $years = array_unique(array_merge([$current - 1, $current, $current + 1], array_map('intval', array_keys((array) $c['years']))));
        rsort($years);
        $name = PTA_SA_Certificates::OPTION;
        $sig = $c['signature_id'] ? wp_get_attachment_image_url((int) $c['signature_id'], 'medium') : '';
        ?>
        <h2 id="certificates">Certificates</h2>
        <p>No certificate is issued for a CE year until its CTEC course number is filled in. Students who finish before then see a message that their certificate is on the way, and get it on the next check once the number is saved.</p>
        <form method="post" action="options.php">
            <?php settings_fields('pta_sa_certs'); ?>
            <table class="widefat striped" style="max-width:980px">
                <thead><tr><th>CE year</th><th>CTEC course number</th><th>IRS program number: Federal Tax Law</th><th>IRS: Federal Tax Update</th><th>IRS: Ethics</th></tr></thead>
                <tbody>
                <?php foreach ($years as $y) : $row = PTA_SA_Certificates::year_settings((int) $y); ?>
                    <tr>
                        <th scope="row"><?php echo (int) $y; ?><?php echo $y === $current ? ' (current)' : ''; ?></th>
                        <?php foreach (['ctec', 'irs_ftl', 'irs_upd', 'irs_eth'] as $k) : ?>
                            <td><input type="text" class="regular-text" style="width:100%" name="<?php echo esc_attr($name . '[years][' . (int) $y . '][' . $k . ']'); ?>" value="<?php echo esc_attr($row[$k]); ?>"></td>
                        <?php endforeach; ?>
                    </tr>
                <?php endforeach; ?>
                </tbody>
            </table>
            <table class="form-table" role="presentation">
                <tr><th><label for="pta-cert-admin">Administrator name</label></th><td><input class="regular-text" id="pta-cert-admin" name="<?php echo esc_attr($name); ?>[admin_name]" value="<?php echo esc_attr($c['admin_name']); ?>"></td></tr>
                <tr><th><label for="pta-cert-title">Administrator title</label></th><td><input class="regular-text" id="pta-cert-title" name="<?php echo esc_attr($name); ?>[admin_title]" value="<?php echo esc_attr($c['admin_title']); ?>"></td></tr>
                <tr><th>Signature image</th><td>
                    <input type="hidden" id="pta-cert-sig" name="<?php echo esc_attr($name); ?>[signature_id]" value="<?php echo (int) $c['signature_id']; ?>">
                    <img id="pta-cert-sig-preview" src="<?php echo esc_url($sig); ?>" alt="" style="max-height:60px;<?php echo $sig ? '' : 'display:none;'; ?>background:#fff;border:1px solid #dcdcde;padding:4px">
                    <p><button type="button" class="button" id="pta-cert-sig-pick">Choose signature (PNG with a transparent background)</button>
                    <button type="button" class="button-link" id="pta-cert-sig-clear">Remove</button></p>
                </td></tr>
            </table>
            <?php submit_button('Save certificate settings'); ?>
        </form>
        <script>
        (function(){var pick=document.getElementById('pta-cert-sig-pick'),clear=document.getElementById('pta-cert-sig-clear'),id=document.getElementById('pta-cert-sig'),img=document.getElementById('pta-cert-sig-preview'),frame;
        pick.addEventListener('click',function(){if(!frame){frame=wp.media({title:'Administrator signature',library:{type:'image/png'},multiple:false});frame.on('select',function(){var a=frame.state().get('selection').first().toJSON();id.value=a.id;img.src=(a.sizes&&a.sizes.medium?a.sizes.medium.url:a.url);img.style.display='';});}frame.open();});
        clear.addEventListener('click',function(){id.value='0';img.style.display='none';});})();
        </script>
        <?php
    }
}
