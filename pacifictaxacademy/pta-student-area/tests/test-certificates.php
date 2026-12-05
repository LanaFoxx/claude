<?php
/**
 * Unit tests for certificate rules and the PDF. Run: php tests/test-certificates.php
 * No WordPress or Moodle needed.
 */
define('ABSPATH', __DIR__);
function current_datetime() { return new DateTimeImmutable('2026-12-05 12:00:00'); }
require __DIR__ . '/../includes/class-catalog.php';
require __DIR__ . '/../includes/class-certificates.php';
require __DIR__ . '/../includes/class-certificate-pdf.php';

$fail = 0;
function check(string $name, bool $ok, string $detail = ''): void {
    global $fail;
    echo ($ok ? 'PASS' : 'FAIL') . "  $name" . ($ok ? '' : "  — $detail") . "\n";
    if (!$ok) { $fail++; }
}
function c(string $short, bool $done, int $t = 0): array { return ['shortname' => $short, 'completed' => $done, 'timecompleted' => $done ? $t : 0]; }

$ctec = [2026 => '6363-CE-0101'];
$three = [c('FTL-2026', true, 100), c('UPD-2026', true, 200), c('ETH-2026', true, 300), c('CA-2026', false)];
$four = [c('FTL-2026', true, 100), c('UPD-2026', true, 200), c('ETH-2026', true, 300), c('CA-2026', true, 250)];

// 1
$d = PTA_SA_Certificates::decide(PTA_SA_Certificates::years($three), [], 'Maria Test', $ctec);
check('1. Three of four complete → nothing issued', $d === [], json_encode($d));

// 2
$y = PTA_SA_Certificates::years($four);
$d = PTA_SA_Certificates::decide($y, [], 'Maria Test', $ctec);
check('2. Fourth completed → issue once', $d === [2026 => 'issue'], json_encode($d));
check('2. Completion date = latest of the four completion dates', $y[2026]['date'] === 300, (string) $y[2026]['date']);

// 3
$existing = [['year' => 2026, 'id' => str_repeat('a', 40)]];
$ok = true;
for ($i = 0; $i < 10; $i++) { $ok = $ok && PTA_SA_Certificates::decide($y, $existing, 'Maria Test', $ctec) === [2026 => 'exists']; }
check('3. Ten refreshes after issue → still one certificate, nothing new', $ok);

// 4
$d = PTA_SA_Certificates::decide($y, [], 'Maria Test', [2026 => '']);
check('4. CTEC course number empty → wait_ctec, nothing issued', $d === [2026 => 'wait_ctec'], json_encode($d));
$d = PTA_SA_Certificates::decide($y, [], 'Maria Test', []);
check('4b. No settings row for the year → wait_ctec', $d === [2026 => 'wait_ctec']);

// 5
$d = PTA_SA_Certificates::decide($y, [], 'Maria Test', $ctec);
check('5. Number entered afterwards → issue, date still the real completion date', $d === [2026 => 'issue'] && $y[2026]['date'] === 300);

// 6
$d = PTA_SA_Certificates::decide($y, [], '   ', $ctec);
check('6. Legal name empty → wait_name, nothing issued', $d === [2026 => 'wait_name'], json_encode($d));

// 7 / 8
check('7. Another logged-in student → denied (404)', !PTA_SA_Certificates::can_download(5, 9, false, false));
check('8. Logged-out visitor → denied (404)', !PTA_SA_Certificates::can_download(5, 0, false, false));
check('   Owner → allowed', PTA_SA_Certificates::can_download(5, 5, false, false));
check('   Shop manager → allowed', PTA_SA_Certificates::can_download(5, 1, true, false));
check('   Owner of a revoked certificate → denied', !PTA_SA_Certificates::can_download(5, 5, false, true));

// 10
$both = array_merge($four, [c('FTL-2027', true, 900), c('UPD-2027', true, 901), c('ETH-2027', true, 902), c('CA-2027', true, 905)]);
$d = PTA_SA_Certificates::decide(PTA_SA_Certificates::years($both), $existing, 'Maria Test', $ctec + [2027 => '6363-CE-0202']);
check('10. Same four courses for the next CE year → a second certificate for that year', $d === [2027 => 'issue', 2026 => 'exists'], json_encode($d));

// Extras
$d = PTA_SA_Certificates::decide(PTA_SA_Certificates::years([c('FTL-2026', true, 1), c('UPD-2026', true, 2), c('ETH-2026', true, 3), c('CA-2027', true, 4)]), [], 'Maria Test', $ctec + [2027 => 'x']);
check('   Courses from different CE years do not combine', $d === []);
$d = PTA_SA_Certificates::decide(PTA_SA_Certificates::years(array_merge($four, [c('QE60-2027', true, 5)])), [], 'Maria Test', $ctec);
check('   60-hour course does not affect the renewal certificate', $d === [2026 => 'issue']);

// 11: PDF fields (HTML) and a real render.
$rec = ['year' => 2026, 'date' => '2026-12-04', 'name' => 'Maria Test', 'hours' => 20, 'ctec_course' => '6363-CE-0101', 'irs_programs' => ['FTL' => 'F-1', 'UPD' => 'U-2', 'ETH' => 'E-3']];
$html = PTA_SA_Certificate_PDF::html($rec, ['admin_name' => 'Melissa Sentak', 'admin_title' => 'CTEC Administrator'], false, dirname(__DIR__));
$fields = [
    'logo' => 'data:image/png;base64,',
    'address' => '630 1st Ave #100, San Diego, CA 92101',
    'location' => 'Location of presentation: Self-study (online)',
    'title' => 'Certificate of Completion',
    'presents' => 'Presents to', 'name' => 'Maria Test',
    'for' => 'For completion of', 'course' => '20-Hour CTEC Continuing Education',
    'hours' => '10 hours Federal Tax Law, 3 hours Federal Tax Update, 2 hours Ethics and 5 hours California',
    'ctec' => 'CTEC Course Number: <b>6363-CE-0101</b>',
    'irs' => 'IRS Program Numbers: Federal Tax Law <b>F-1</b>',
    'sig1' => 'Completion Date', 'sig2' => 'Signature of Administrator', 'sig3' => 'Melissa Sentak, CTEC Administrator', 'sig4' => 'Date Signed',
    'footer' => 'Pacific Tax Academy, LLC&nbsp;&nbsp;|&nbsp;&nbsp;(844) 443-4797&nbsp;&nbsp;|&nbsp;&nbsp;info@pacifictaxacademy.com&nbsp;&nbsp;|&nbsp;&nbsp;pacifictaxacademy.com',
];
$missing = array_keys(array_filter($fields, static fn($f) => !str_contains($html, $f)));
check('11. All eleven fields present in the certificate', !$missing, implode(', ', $missing));
check('11. California has no IRS number', !str_contains($html, 'California <b>'));
check('11. No "approved" wording on the certificate', stripos($html, 'approved') === false);
check('11. No outside URLs loaded', !preg_match('/(src|href)=["\']https?:/i', $html) && !str_contains($html, 'url(\'http'));
$xss = PTA_SA_Certificate_PDF::html(['name' => '<script>x</script>'] + $rec, [], false, dirname(__DIR__));
check('   Name is escaped', !str_contains($xss, '<script>x'));
$sample = PTA_SA_Certificate_PDF::html($rec, [], true, dirname(__DIR__));
check('   Preview sample has SAMPLE across it', str_contains($sample, '>SAMPLE<'));

echo $fail ? "\n$fail FAILED\n" : "\nAll passed\n";
exit($fail ? 1 : 0);
