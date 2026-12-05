<?php
/**
 * Partial refunds under the 30-day money-back guarantee.
 *
 * Completed courses are never refundable. A single-course line refunds what was paid unless the
 * course is completed. A bundle line refunds what was paid minus the regular single-course price
 * of each completed course, never below zero. Nothing is refunded automatically: an admin reviews
 * the calculation on the order screen and clicks the button.
 *
 * @package PTA_Student_Area
 */

defined('ABSPATH') || exit;

class PTA_SA_Refunds {

    const WINDOW_DAYS = 30;
    const ACTION = 'pta_sa_refund';
    const UNENROLLED_META = '_pta_refund_unenrolled';

    /* ------------------------------------------------------------------
     * Pure calculation (no WordPress or Moodle calls; unit tested).
     * ------------------------------------------------------------------ */

    /**
     * @param array $order {
     *     paid_at: int (Unix time the order was paid),
     *     lines: list of {
     *         item_id: int, product: string, qty: int,
     *         paid: float (line total actually charged, after coupons, incl. tax),
     *         refunded: float (already refunded on this line, positive),
     *         codes: string[] (Moodle short names the line enrolled),
     *         manual: bool (team seats or several of one product: handle by hand)
     *     },
     *     earlier_codes: string[] (codes an earlier paid order also enrolled; completion belongs to that order)
     * }
     * @param array $completion code => true (completed) | false (not completed) | null (unknown).
     * @param array $prices     code => regular single-course price (float).
     * @param int   $now        Unix time.
     * @param array $names      code => course name (optional).
     */
    public static function calculate(array $order, array $completion, array $prices, int $now, array $names = []): array {
        $paid_at = (int) ($order['paid_at'] ?? 0);
        $days = $paid_at > 0 ? (int) floor(max(0, $now - $paid_at) / DAY_IN_SECONDS) : 0;
        $eligible = $paid_at > 0 && $days <= self::WINDOW_DAYS;
        $earlier = array_flip((array) ($order['earlier_codes'] ?? []));

        $result = [
            'eligible' => $eligible,
            'days_since_paid' => $days,
            'lines' => [],
            'total_refundable' => 0.0,
            'error' => '',
            'reason' => '',
        ];
        $total_cents = 0;
        $unknown = [];

        foreach ((array) ($order['lines'] ?? []) as $line) {
            $codes = array_values(array_filter((array) ($line['codes'] ?? [])));
            $paid_cents = self::cents($line['paid'] ?? 0);
            $refunded_cents = self::cents(abs((float) ($line['refunded'] ?? 0)));
            $out = [
                'item_id' => (int) ($line['item_id'] ?? 0),
                'product' => (string) ($line['product'] ?? ''),
                'paid' => self::money($paid_cents),
                'refunded' => self::money($refunded_cents),
                'courses' => [],
                'deduction' => 0.0,
                'refundable' => 0.0,
                'unenroll' => [],
                'manual' => false,
                'note' => '',
            ];

            if (!empty($line['manual']) || (int) ($line['qty'] ?? 1) > 1) {
                $out['manual'] = true;
                $out['note'] = 'Handle this line by hand: it is a tax-office order or has more than one of the same course.';
                $result['lines'][] = $out;
                continue;
            }
            if (!$codes) {
                $out['note'] = 'Not a course, so the calculator does not refund it.';
                $result['lines'][] = $out;
                continue;
            }

            $deduction = 0;
            $any_completed = false;
            foreach ($codes as $code) {
                $owned_earlier = isset($earlier[$code]);
                $state = $owned_earlier ? false : ($completion[$code] ?? null);
                if ($state === null) {
                    $unknown[] = $code;
                }
                $completed = $state === true;
                $price_cents = self::cents($prices[$code] ?? 0);
                $out['courses'][] = [
                    'code' => $code,
                    'name' => (string) ($names[$code] ?? $code),
                    'completed' => $completed,
                    'unknown' => $state === null,
                    'owned_earlier' => $owned_earlier,
                    'single_price' => self::money($price_cents),
                ];
                if ($completed) {
                    $any_completed = true;
                    $deduction += $price_cents;
                } elseif (!$owned_earlier) {
                    $out['unenroll'][] = $code;
                }
            }

            if (count($codes) === 1) {
                // Single-course line: all or nothing.
                $deduction = $any_completed ? $paid_cents : 0;
            }
            $refundable = max(0, $paid_cents - $deduction - $refunded_cents);
            if (!$eligible) {
                $refundable = 0;
            }
            $out['deduction'] = self::money(min($deduction, $paid_cents));
            $out['refundable'] = self::money($refundable);
            if ($refundable === 0) {
                $out['unenroll'] = [];
            }
            $total_cents += $refundable;
            $result['lines'][] = $out;
        }

        if ($unknown) {
            $result['error'] = 'Could not read course completion from Moodle for: ' . implode(', ', array_unique($unknown)) . '. Nothing can be refunded until it can.';
            $total_cents = 0;
            foreach ($result['lines'] as &$l) {
                $l['refundable'] = 0.0;
                $l['unenroll'] = [];
            }
            unset($l);
        }

        $result['total_refundable'] = self::money($total_cents);

        if ($result['error']) {
            $result['reason'] = $result['error'];
        } elseif (!$eligible) {
            $result['reason'] = $paid_at > 0
                ? sprintf('The 30-day money-back window ended (paid %d days ago). Use the normal WooCommerce refund for exceptions.', $days)
                : 'This order has not been paid.';
        } elseif ($total_cents === 0) {
            $result['reason'] = 'Nothing left to refund: completed courses are not refundable, and anything refundable has already been refunded.';
        }
        return $result;
    }

    private static function cents($amount): int {
        return (int) round(((float) $amount) * 100);
    }

    private static function money(int $cents): float {
        return round($cents / 100, 2);
    }

    /* ------------------------------------------------------------------
     * WordPress / WooCommerce glue.
     * ------------------------------------------------------------------ */

    public static function init(): void {
        add_action('add_meta_boxes', [__CLASS__, 'add_box'], 30);
        add_action('admin_post_' . self::ACTION, [__CLASS__, 'handle']);
        add_action('admin_notices', [__CLASS__, 'notices']);
    }

    public static function add_box(): void {
        if (!current_user_can('edit_shop_orders')) {
            return;
        }
        $screens = ['shop_order'];
        if (function_exists('wc_get_page_screen_id')) {
            $screens[] = wc_get_page_screen_id('shop-order');
        }
        foreach (array_unique($screens) as $screen) {
            add_meta_box('pta-sa-refunds', 'Refund calculator', [__CLASS__, 'render_box'], $screen, 'normal', 'default');
        }
    }

    /** Regular single-course price per course code, from products that enroll in exactly one course. */
    public static function single_prices(): array {
        static $prices = null;
        if ($prices !== null) {
            return $prices;
        }
        $prices = [];
        $ids = wc_get_products(['limit' => -1, 'return' => 'ids', 'status' => ['publish', 'private', 'draft']]);
        foreach ($ids as $id) {
            $product = wc_get_product($id);
            if (!$product) {
                continue;
            }
            $codes = PTA_SA_Commerce::courses_for($product);
            if (count($codes) === 1 && $product->get_regular_price() !== '') {
                $prices[$codes[0]] = (float) $product->get_regular_price();
            }
        }
        return $prices;
    }

    public static function course_names(array $codes): array {
        $names = [];
        $catalog = PTA_SA_Catalog::all();
        foreach ($codes as $code) {
            $parsed = PTA_SA_Catalog::parse($code);
            $names[$code] = $parsed['code'] && isset($catalog[$parsed['code']]) ? $catalog[$parsed['code']]['label'] : $code;
        }
        return $names;
    }

    /** Build the calculator input for a WooCommerce order. */
    public static function input_for(WC_Order $order): array {
        $paid = $order->get_date_paid() ?: $order->get_date_created();
        $lines = [];
        $all_codes = [];
        $team = (bool) $order->get_meta('_pta_team_order') || (bool) $order->get_meta('_pta_office_name');
        foreach ($order->get_items() as $item_id => $item) {
            $product = $item->get_product();
            $codes = $product ? PTA_SA_Commerce::courses_for($product) : [];
            $all_codes = array_merge($all_codes, $codes);
            $lines[] = [
                'item_id' => $item_id,
                'product' => $item->get_name(),
                'qty' => (int) $item->get_quantity(),
                'paid' => (float) $item->get_total() + (float) $item->get_total_tax(),
                'refunded' => abs((float) $order->get_total_refunded_for_item($item_id))
                    + abs((float) $order->get_tax_refunded_for_item($item_id, 0)),
                'codes' => $codes,
                'manual' => $team,
            ];
        }
        return [
            'paid_at' => $paid ? $paid->getTimestamp() : 0,
            'lines' => $lines,
            'earlier_codes' => self::earlier_codes($order, array_unique($all_codes)),
        ];
    }

    /** Codes in this order that an earlier paid order from the same customer also enrolled. */
    private static function earlier_codes(WC_Order $order, array $codes): array {
        $customer = $order->get_customer_id();
        $paid = $order->get_date_paid() ?: $order->get_date_created();
        if (!$customer || !$codes || !$paid) {
            return [];
        }
        $earlier = [];
        $orders = wc_get_orders(['customer_id' => $customer, 'status' => ['wc-processing', 'wc-completed'], 'limit' => -1, 'exclude' => [$order->get_id()]]);
        foreach ($orders as $other) {
            $other_paid = $other->get_date_paid() ?: $other->get_date_created();
            // Only orders that actually enrolled the student count (order note "Enrolled in Moodle").
            if (!$other_paid || $other_paid->getTimestamp() >= $paid->getTimestamp() || !$other->get_meta('_pta_enrolled')) {
                continue;
            }
            foreach ($other->get_items() as $item) {
                $product = $item->get_product();
                foreach ($product ? PTA_SA_Commerce::courses_for($product) : [] as $code) {
                    if (in_array($code, $codes, true)) {
                        $earlier[] = $code;
                    }
                }
            }
        }
        return array_values(array_unique($earlier));
    }

    /**
     * Completion per code from Moodle (same source as the dashboard). Codes this tool already
     * unenrolled count as not completed; anything else Moodle does not report is unknown.
     */
    public static function completion_for(WC_Order $order, array $codes): array {
        $user = $order->get_user();
        $map = array_fill_keys($codes, null);
        if (!$user) {
            return $map;
        }
        $result = PTA_SA_Student::courses($user, true);
        if (empty($result['ok'])) {
            return $map;
        }
        $removed = (array) $order->get_meta(self::UNENROLLED_META);
        foreach ($result['courses'] as $course) {
            $short = (string) ($course['shortname'] ?? '');
            if (array_key_exists($short, $map)) {
                $map[$short] = !empty($course['completed']);
            }
        }
        foreach ($removed as $code) {
            if (array_key_exists($code, $map) && $map[$code] === null) {
                $map[$code] = false;
            }
        }
        return $map;
    }

    public static function for_order(WC_Order $order): array {
        $input = self::input_for($order);
        $codes = [];
        foreach ($input['lines'] as $line) {
            $codes = array_merge($codes, $line['codes']);
        }
        $codes = array_values(array_unique($codes));
        return self::calculate($input, self::completion_for($order, $codes), self::single_prices(), time(), self::course_names($codes));
    }

    /* ------------------------------------------------------------------
     * Admin box.
     * ------------------------------------------------------------------ */

    public static function render_box($post_or_order): void {
        $order = $post_or_order instanceof WC_Order ? $post_or_order : wc_get_order($post_or_order->ID ?? 0);
        if (!$order || !current_user_can('edit_shop_orders')) {
            return;
        }
        if (!$order->is_paid() && !$order->get_date_paid()) {
            echo '<p>This order has not been paid, so there is nothing to refund.</p>';
            return;
        }
        $calc = self::for_order($order);
        $paid = $order->get_date_paid() ?: $order->get_date_created();
        $fmt = static fn($v) => wp_strip_all_tags(wc_price($v, ['currency' => $order->get_currency()]));
        ?>
        <div class="pta-refunds">
            <p>
                Paid <strong><?php echo esc_html($paid ? wc_format_datetime($paid) : '—'); ?></strong>
                · <?php echo (int) $calc['days_since_paid']; ?> days ago ·
                <?php echo $calc['eligible'] ? '<strong style="color:#1a7f37">Inside the 30-day window</strong>' : '<strong style="color:#b32d2e">Outside the 30-day window</strong>'; ?>
            </p>
            <?php if ($calc['error']) : ?>
                <div class="notice notice-error inline"><p><?php echo esc_html($calc['error']); ?></p></div>
            <?php endif; ?>
            <table class="widefat striped" style="margin:8px 0">
                <thead><tr><th>Item</th><th>Paid</th><th>Courses</th><th>Deduction</th><th>Refundable</th></tr></thead>
                <tbody>
                <?php foreach ($calc['lines'] as $line) : ?>
                    <tr>
                        <td><?php echo esc_html($line['product']); ?><?php echo $line['refunded'] > 0 ? '<br><small>Already refunded: ' . esc_html($fmt($line['refunded'])) . '</small>' : ''; ?></td>
                        <td><?php echo esc_html($fmt($line['paid'])); ?></td>
                        <td>
                            <?php if ($line['note']) : ?>
                                <em><?php echo esc_html($line['note']); ?></em>
                            <?php endif; ?>
                            <?php foreach ($line['courses'] as $c) :
                                $label = $c['unknown'] ? 'Unknown' : ($c['completed'] ? 'Completed' : 'Not completed');
                                $color = $c['unknown'] ? '#b32d2e' : ($c['completed'] ? '#1a7f37' : '#50575e'); ?>
                                <div><?php echo esc_html($c['name']); ?> — <strong style="color:<?php echo esc_attr($color); ?>"><?php echo esc_html($label); ?></strong>
                                <?php echo $c['owned_earlier'] ? ' <small>(completion counts on an earlier order)</small>' : ''; ?>
                                <small>(<?php echo esc_html($fmt($c['single_price'])); ?>)</small></div>
                            <?php endforeach; ?>
                        </td>
                        <td><?php echo esc_html($fmt($line['deduction'])); ?></td>
                        <td><strong><?php echo esc_html($fmt($line['refundable'])); ?></strong></td>
                    </tr>
                <?php endforeach; ?>
                </tbody>
            </table>
            <p style="font-size:14px">Total refundable: <strong><?php echo esc_html($fmt($calc['total_refundable'])); ?></strong></p>
            <?php if ($calc['total_refundable'] > 0) : ?>
                <?php $url = wp_nonce_url(admin_url('admin-post.php?action=' . self::ACTION . '&order_id=' . $order->get_id()), self::ACTION . '_' . $order->get_id()); ?>
                <p><a class="button button-primary" href="<?php echo esc_url($url); ?>"
                      onclick="return confirm('Refund <?php echo esc_js($fmt($calc['total_refundable'])); ?> and remove the student from unfinished courses?');">
                    Refund <?php echo esc_html($fmt($calc['total_refundable'])); ?> and remove from unfinished courses</a></p>
                <p class="description">Completed courses stay with the student. Hours already reported to CTEC or the IRS are not changed.</p>
            <?php else : ?>
                <p class="description"><?php echo esc_html($calc['reason']); ?></p>
            <?php endif; ?>
        </div>
        <?php
    }

    /* ------------------------------------------------------------------
     * Issue the refund.
     * ------------------------------------------------------------------ */

    public static function handle(): void {
        $order_id = absint($_GET['order_id'] ?? 0);
        if (!current_user_can('edit_shop_orders') || !wp_verify_nonce((string) ($_GET['_wpnonce'] ?? ''), self::ACTION . '_' . $order_id)) {
            wp_die('You are not allowed to do this.', 403);
        }
        $order = wc_get_order($order_id);
        if (!$order) {
            wp_die('Order not found.', 404);
        }
        $back = $order->get_edit_order_url();

        // Always recalculate on the server.
        $calc = self::for_order($order);
        if ($calc['error'] || $calc['total_refundable'] <= 0) {
            self::notice('error', $calc['reason'] ?: 'Nothing to refund.');
            wp_safe_redirect($back);
            exit;
        }

        $line_items = [];
        $unenroll = [];
        $kept = [];
        foreach ($calc['lines'] as $line) {
            foreach ($line['courses'] as $c) {
                if ($c['completed']) {
                    $kept[] = $c['name'];
                }
            }
            if ($line['refundable'] <= 0) {
                continue;
            }
            $item = $order->get_item($line['item_id']);
            $tax_total = $item ? (float) $item->get_total_tax() : 0.0;
            $gross = (float) $line['paid'];
            $tax_part = ($tax_total > 0 && $gross > 0) ? round($line['refundable'] * $tax_total / $gross, 2) : 0.0;
            $taxes = [];
            if ($tax_part > 0 && $item) {
                $item_taxes = $item->get_taxes();
                $rate_id = key(array_filter((array) ($item_taxes['total'] ?? [])));
                if ($rate_id) {
                    $taxes[$rate_id] = $tax_part;
                }
            }
            $line_items[$line['item_id']] = [
                'qty' => 0,
                'refund_total' => round($line['refundable'] - $tax_part, 2),
                'refund_tax' => $taxes,
            ];
            $unenroll = array_merge($unenroll, $line['unenroll']);
        }
        $unenroll = array_values(array_unique($unenroll));

        $gateway = wc_get_payment_gateway_by_order($order);
        $can_auto = $gateway && $gateway->supports('refunds');
        $refund = wc_create_refund([
            'order_id' => $order->get_id(),
            'amount' => $calc['total_refundable'],
            'reason' => '30-day money-back guarantee (refund calculator)',
            'line_items' => $line_items,
            'refund_payment' => $can_auto,
            'restock_items' => false,
        ]);

        if (is_wp_error($refund)) {
            $order->add_order_note('Refund calculator: the refund of ' . wp_strip_all_tags(wc_price($calc['total_refundable'])) . ' failed (' . $refund->get_error_message() . '). Nobody was removed from any course.');
            self::notice('error', 'The refund failed: ' . $refund->get_error_message() . ' The student was not removed from any course.');
            wp_safe_redirect($back);
            exit;
        }

        $money_note = $can_auto ? '' : ' The payment method cannot refund automatically: return the money by hand.';
        $removed_ok = true;
        $user = $order->get_user();
        if ($unenroll) {
            $response = $user ? PTA_SA_Bridge::call('unenrol', PTA_SA_Bridge::identity($user) + ['courses' => $unenroll]) : null;
            $removed_ok = $response !== null;
            if ($removed_ok) {
                $done = (array) $order->get_meta(self::UNENROLLED_META);
                $order->update_meta_data(self::UNENROLLED_META, array_values(array_unique(array_merge($done, $unenroll))));
                $order->save();
                if ($user) {
                    PTA_SA_Student::forget($user->ID);
                }
            }
        }

        $note = 'Refund calculator: refunded ' . wp_strip_all_tags(wc_price($calc['total_refundable'])) . '.';
        $note .= ' Kept as completed: ' . ($kept ? implode(', ', array_unique($kept)) : 'none') . '.';
        if ($unenroll) {
            $note .= $removed_ok
                ? ' Removed from: ' . implode(', ', $unenroll) . '.'
                : ' Could not remove the student from: ' . implode(', ', $unenroll) . '. Remove them in Moodle by hand.';
        }
        $order->add_order_note($note . $money_note);

        if (!$removed_ok) {
            self::notice('warning', 'Refund created, but the student could not be removed from: ' . implode(', ', $unenroll) . '. Remove them in Moodle by hand.' . $money_note);
        } else {
            self::notice($can_auto ? 'success' : 'warning', 'Refunded ' . wp_strip_all_tags(wc_price($calc['total_refundable'])) . '.' . $money_note);
        }
        wp_safe_redirect($back);
        exit;
    }

    private static function notice(string $type, string $message): void {
        set_transient('pta_sa_refund_notice_' . get_current_user_id(), ['type' => $type, 'message' => $message], 120);
    }

    public static function notices(): void {
        $key = 'pta_sa_refund_notice_' . get_current_user_id();
        $notice = get_transient($key);
        if (!$notice) {
            return;
        }
        delete_transient($key);
        printf('<div class="notice notice-%s is-dismissible"><p>%s</p></div>', esc_attr($notice['type']), esc_html($notice['message']));
    }
}
