<?php
/**
 * Certificate PDF: landscape US Letter, one page, built on request from a stored record.
 * Uses the bundled dompdf, fonts and logo only; nothing is loaded from another site.
 *
 * @package PTA_Student_Area
 */

defined('ABSPATH') || exit;

class PTA_SA_Certificate_PDF {

    const ADDRESS = '630 1st Ave #100, San Diego, CA 92101';

    private static function e(string $s): string {
        return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
    }

    private static function data_uri(string $file, string $mime): string {
        return is_readable($file) ? 'data:' . $mime . ';base64,' . base64_encode((string) file_get_contents($file)) : '';
    }

    private static function long_date(string $ymd): string {
        $ts = strtotime($ymd . ' 12:00:00');
        return $ts ? gmdate('F j, Y', $ts) : $ymd;
    }

    /** The certificate HTML (public so tests can check every field). */
    public static function html(array $record, array $settings, bool $sample, string $base_dir, string $signature_file = ''): string {
        $fonts = '';
        foreach ([300, 400, 700, 900] as $w) {
            $fonts .= "@font-face{font-family:'RHD';font-weight:{$w};font-style:normal;src:url('" . $base_dir . "/assets/fonts/RedHatDisplay-{$w}.ttf') format('truetype');}";
        }
        $logo = self::data_uri($base_dir . '/assets/img/pta-logo.png', 'image/png');
        $sig = $signature_file ? self::data_uri($signature_file, 'image/png') : '';
        $irs = (array) ($record['irs_programs'] ?? []);
        $admin = trim((string) ($settings['admin_name'] ?? '')) ?: 'Melissa Sentak';
        $title = trim((string) ($settings['admin_title'] ?? '')) ?: 'CTEC Administrator';
        $completed = self::long_date((string) ($record['date'] ?? ''));
        $irs_parts = [];
        foreach (['FTL' => 'Federal Tax Law', 'UPD' => 'Federal Tax Update', 'ETH' => 'Ethics'] as $code => $label) {
            if (trim((string) ($irs[$code] ?? '')) !== '') {
                $irs_parts[] = self::e($label) . ' <b>' . self::e((string) $irs[$code]) . '</b>';
            }
        }
        $watermark = $sample ? '<div class="wm">SAMPLE</div>' : '';

        return '<!doctype html><html><head><meta charset="utf-8"><style>'
            . $fonts
            . '@page{size:letter landscape;margin:0}'
            . 'html,body{margin:0;padding:0}'
            . 'body{font-family:RHD,DejaVu Sans,sans-serif;color:#04243F;width:11in;height:8.5in}'
            . '.page{position:relative;width:11in;height:8.5in;overflow:hidden}'
            . '.band{position:absolute;left:0;top:0;width:11in;height:0.12in;background:#04243F}'
            . '.band2{position:absolute;right:0;top:0;width:3.3in;height:0.12in;background:#FB5A35}'
            . '.frame{position:absolute;left:0.3in;top:0.38in;right:0.3in;bottom:0.3in;border:1.5pt solid #04243F}'
            . '.frame2{position:absolute;left:0.38in;top:0.46in;right:0.38in;bottom:0.38in;border:0.6pt solid #DCE5EC}'
            . '.in{position:absolute;left:0.8in;right:0.8in;top:0.62in;text-align:center}'
            . '.logo{height:0.62in}'
            . '.addr{font-size:10.5pt;color:#4A6076;margin-top:5pt;font-weight:400}'
            . '.loc{font-size:10.5pt;color:#4A6076;margin-top:1pt;font-weight:400}'
            . 'h1{font-size:34pt;font-weight:900;margin:16pt 0 0;letter-spacing:-0.3pt;line-height:1}'
            . '.small{font-size:12.5pt;font-weight:300;color:#4A6076;margin-top:12pt}'
            . '.name{font-size:30pt;font-weight:700;margin-top:3pt;line-height:1.1}'
            . '.rule{width:5.2in;height:1.6pt;background:#FB5A35;margin:7pt auto 0}'
            . '.course{font-size:19pt;font-weight:900;margin-top:3pt}'
            . '.hours{font-size:12pt;font-weight:400;margin-top:8pt}'
            . '.num{font-size:11pt;font-weight:400;margin-top:7pt;color:#04243F}.irs{font-size:9.5pt;white-space:nowrap}'
            . '.num b{font-weight:700}'
            . '.sigs{position:absolute;left:0.9in;right:0.9in;bottom:0.88in}'
            . '.sigs table{width:100%;border-collapse:collapse;table-layout:fixed}'
            . '.sigs td{text-align:center;padding:0 0.2in;font-size:10pt;color:#4A6076}'
            . '.sigs tr.v td{height:0.5in;vertical-align:bottom;padding-bottom:4pt;font-size:12pt;color:#04243F;font-weight:700}'
            . '.sigs tr.l td{vertical-align:top;padding-top:0}'
            . '.sigs tr.l td div{border-top:0.9pt solid #04243F;padding-top:4pt}'
            . '.sigimg{height:0.45in}'
            . '.who{font-size:9.5pt;color:#04243F;font-weight:700;margin-top:2pt}'
            . '.foot{position:absolute;left:0;right:0;bottom:0.52in;text-align:center;font-size:9.5pt;color:#4A6076}'
            . '.wm{position:absolute;left:1.3in;top:3.2in;width:8.4in;text-align:center;font-size:120pt;font-weight:900;color:#FB5A35;opacity:0.16;transform:rotate(-18deg)}'
            . '</style></head><body><div class="page">'
            . '<div class="band"></div><div class="band2"></div><div class="frame"></div><div class="frame2"></div>'
            . '<div class="in">'
            . ($logo ? '<img class="logo" src="' . $logo . '" alt="Pacific Tax Academy">' : '<div style="font-size:22pt;font-weight:900">Pacific Tax Academy</div>')
            . '<div class="addr">' . self::e(self::ADDRESS) . '</div>'
            . '<div class="loc">Location of presentation: Self-study (online)</div>'
            . '<h1>Certificate of Completion</h1>'
            . '<div class="small">Presents to</div>'
            . '<div class="name">' . self::e((string) ($record['name'] ?? '')) . '</div>'
            . '<div class="rule"></div>'
            . '<div class="small">For completion of</div>'
            . '<div class="course">20-Hour CTEC Continuing Education</div>'
            . '<div class="hours">10 hours Federal Tax Law, 3 hours Federal Tax Update, 2 hours Ethics and 5 hours California</div>'
            . '<div class="num">CTEC Course Number: <b>' . self::e((string) ($record['ctec_course'] ?? '')) . '</b></div>'
            . ($irs_parts ? '<div class="num irs">IRS Program Numbers: ' . implode('&nbsp;&nbsp;&nbsp;', $irs_parts) . '</div>' : '')
            . '</div>'
            . '<div class="sigs"><table>'
            . '<tr class="v"><td>' . self::e($completed) . '</td><td>' . ($sig ? '<img class="sigimg" src="' . $sig . '" alt="">' : '&nbsp;') . '</td><td>' . self::e($completed) . '</td></tr>'
            . '<tr class="l"><td><div>Completion Date</div></td><td><div>Signature of Administrator</div><span class="who">' . self::e($admin . ', ' . $title) . '</span></td><td><div>Date Signed</div></td></tr>'
            . '</table></div>'
            . '<div class="foot">Pacific Tax Academy, LLC&nbsp;&nbsp;|&nbsp;&nbsp;(844) 443-4797&nbsp;&nbsp;|&nbsp;&nbsp;info@pacifictaxacademy.com&nbsp;&nbsp;|&nbsp;&nbsp;pacifictaxacademy.com</div>'
            . $watermark
            . '</div></body></html>';
    }

    /** Render the PDF bytes. */
    public static function render(array $record, array $settings, bool $sample = false, ?string $base_dir = null, ?string $cache_dir = null): string {
        $base_dir = $base_dir ?? untrailingslashit(PTA_SA_DIR);
        require_once $base_dir . '/lib/dompdf/autoload.inc.php';

        if ($cache_dir === null) {
            $uploads = wp_upload_dir();
            $cache_dir = trailingslashit($uploads['basedir']) . 'pta-sa-pdf-fonts';
        }
        if (!is_dir($cache_dir)) {
            @mkdir($cache_dir, 0755, true); // phpcs:ignore
            @file_put_contents($cache_dir . '/index.html', ''); // phpcs:ignore
        }

        $signature_file = '';
        if (!empty($settings['signature_id']) && function_exists('get_attached_file')) {
            $signature_file = (string) get_attached_file((int) $settings['signature_id']);
        }

        $options = new \Dompdf\Options();
        $options->set('isRemoteEnabled', false);
        $options->set('isPhpEnabled', false);
        $options->set('defaultFont', 'DejaVu Sans');
        $options->set('fontDir', $cache_dir);
        $options->set('fontCache', $cache_dir);
        $options->set('tempDir', $cache_dir);
        $options->setChroot([$base_dir, $cache_dir]);

        $dompdf = new \Dompdf\Dompdf($options);
        $dompdf->loadHtml(self::html($record, $settings, $sample, $base_dir, $signature_file), 'UTF-8');
        $dompdf->setPaper('letter', 'landscape');
        $dompdf->render();
        return (string) $dompdf->output();
    }
}
