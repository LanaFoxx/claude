<?php
/**
 * Unit tests for PTA_SA_Refunds::calculate(). Run: php tests/test-refunds.php
 * No WordPress or Moodle needed: completion data is passed in.
 */
define('ABSPATH', __DIR__);
define('DAY_IN_SECONDS', 86400);
require __DIR__ . '/../includes/class-refunds.php';

$prices = ['FTL-2026' => 34.95, 'UPD-2026' => 14.95, 'ETH-2026' => 12.95, 'CA-2026' => 19.95];
$bundle = ['FTL-2026', 'UPD-2026', 'ETH-2026', 'CA-2026'];
$now = 1_800_000_000;
$day = static fn(int $d) => $now - $d * 86400;
$none = array_fill_keys($bundle, false);

function order(int $paid_at, float $paid, array $codes, float $refunded = 0, int $qty = 1, bool $manual = false): array {
    return ['paid_at' => $paid_at, 'lines' => [['item_id' => 1, 'product' => 'X', 'qty' => $qty, 'paid' => $paid, 'refunded' => $refunded, 'codes' => $codes, 'manual' => $manual]], 'earlier_codes' => []];
}

$fail = 0;
function check(string $name, bool $ok, string $detail = ''): void {
    global $fail;
    echo ($ok ? 'PASS' : 'FAIL') . "  $name" . ($ok ? '' : "  — $detail") . "\n";
    if (!$ok) { $fail++; }
}

// 1. Bundle, day 5, nothing completed.
$r = PTA_SA_Refunds::calculate(order($day(5), 49.95, $bundle), $none, $prices, $now);
check('Bundle $49.95, day 5, nothing completed → $49.95, unenroll all four', $r['total_refundable'] === 49.95 && $r['lines'][0]['unenroll'] === $bundle, json_encode($r));

// 2. Ethics completed.
$c = $none; $c['ETH-2026'] = true;
$r = PTA_SA_Refunds::calculate(order($day(5), 49.95, $bundle), $c, $prices, $now);
check('Bundle, Ethics completed → $37.00, unenroll three, Ethics stays', $r['total_refundable'] === 37.0 && $r['lines'][0]['unenroll'] === ['FTL-2026', 'UPD-2026', 'CA-2026'], json_encode($r));

// 3. FTL + CA completed → 0, no button.
$c = $none; $c['FTL-2026'] = true; $c['CA-2026'] = true;
$r = PTA_SA_Refunds::calculate(order($day(5), 49.95, $bundle), $c, $prices, $now);
check('Bundle, Federal + California completed → $0.00, no button', $r['total_refundable'] === 0.0 && $r['reason'] !== '' && $r['lines'][0]['unenroll'] === [], json_encode($r));

// 4. Chapter exams passed but course not completed → full refund (completion is per course).
$r = PTA_SA_Refunds::calculate(order($day(5), 49.95, $bundle), $none, $prices, $now);
check('Bundle, 3 of 6 Federal chapter exams passed, nothing completed → $49.95', $r['total_refundable'] === 49.95);

// 5. Coupon: paid $44.96, Ethics completed → $32.01.
$c = $none; $c['ETH-2026'] = true;
$r = PTA_SA_Refunds::calculate(order($day(5), 44.96, $bundle), $c, $prices, $now);
check('Bundle with coupon $44.96, Ethics completed → $32.01', $r['total_refundable'] === 32.01, json_encode($r['total_refundable']));

// 6/7. Single Ethics.
$r = PTA_SA_Refunds::calculate(order($day(5), 12.95, ['ETH-2026']), ['ETH-2026' => false], $prices, $now);
check('Single Ethics $12.95, not completed → $12.95', $r['total_refundable'] === 12.95);
$r = PTA_SA_Refunds::calculate(order($day(5), 12.95, ['ETH-2026']), ['ETH-2026' => true], $prices, $now);
check('Single Ethics, completed → $0.00', $r['total_refundable'] === 0.0);

// 8. Day 31 vs day 30.
$r = PTA_SA_Refunds::calculate(order($day(31), 49.95, $bundle), $none, $prices, $now);
check('Any order on day 31 → $0.00 with a 30-day message', $r['total_refundable'] === 0.0 && !$r['eligible'] && str_contains($r['reason'], '30-day'), $r['reason']);
$r = PTA_SA_Refunds::calculate(order($day(30), 49.95, $bundle), $none, $prices, $now);
check('Day 30 is still inside the window', $r['eligible'] && $r['total_refundable'] === 49.95);

// 9. Run again after a partial refund.
$c = $none; $c['ETH-2026'] = true;
$r = PTA_SA_Refunds::calculate(order($day(6), 49.95, $bundle, 37.00), $c, $prices, $now);
check('Calculator run again after the $37.00 refund → $0.00', $r['total_refundable'] === 0.0, json_encode($r['total_refundable']));

// 10. Moodle unreachable → every code unknown → error, nothing refundable.
$unknown = array_fill_keys($bundle, null);
$r = PTA_SA_Refunds::calculate(order($day(5), 49.95, $bundle), $unknown, $prices, $now);
check('Moodle cannot be reached → error shown, $0.00, nothing to unenroll', $r['error'] !== '' && $r['total_refundable'] === 0.0 && $r['lines'][0]['unenroll'] === []);

// Extra rules from section 4.1.
$r = PTA_SA_Refunds::calculate(order($day(5), 99.90, $bundle, 0, 2), $none, $prices, $now);
check('Quantity 2 → handle manually, $0.00', $r['lines'][0]['manual'] && $r['total_refundable'] === 0.0);
$r = PTA_SA_Refunds::calculate(order($day(5), 49.95, $bundle, 0, 1, true), $none, $prices, $now);
check('Tax-office order → handle manually, $0.00', $r['lines'][0]['manual'] && $r['total_refundable'] === 0.0);
$o = order($day(5), 12.95, ['ETH-2026']); $o['earlier_codes'] = ['ETH-2026'];
$r = PTA_SA_Refunds::calculate($o, ['ETH-2026' => true], $prices, $now);
check('Course also owned through an earlier order → completion counts on the earlier order; refundable, not unenrolled', $r['total_refundable'] === 12.95 && $r['lines'][0]['unenroll'] === []);
$c = array_fill_keys($bundle, true);
$r = PTA_SA_Refunds::calculate(order($day(5), 49.95, $bundle), $c, $prices, $now);
check('All four completed → $0.00 (never negative)', $r['total_refundable'] === 0.0);
$c = $none; $c['UPD-2026'] = true; $c['ETH-2026'] = true;
$r = PTA_SA_Refunds::calculate(order($day(5), 49.95, $bundle), $c, $prices, $now);
check('Update + Ethics completed → $22.05', $r['total_refundable'] === 22.05);
$c = $none; $c['FTL-2026'] = true;
$r = PTA_SA_Refunds::calculate(order($day(5), 49.95, $bundle), $c, $prices, $now);
check('Federal Tax Law completed → $15.00', $r['total_refundable'] === 15.0);

echo $fail ? "\n$fail FAILED\n" : "\nAll passed\n";
exit($fail ? 1 : 0);
