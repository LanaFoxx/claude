<?php
/**
 * Plugin Name: PTA Store Redirects
 * Description: Sends visitors from the default WooCommerce shop and product pages to the designed course pages (/shop/ and single courses → /single-courses/, the 20-hour bundle → /20-hour-ctec-renewal/, the 60-hour course → /60-hour-qualifying-course/). Admin screens, cart, checkout and add-to-cart links are not affected. Also sends the old /privacy-policy-2/ address to /privacy-policy/. Deactivate to show the default store pages again.
 * Version: 1.0.1
 * Author: Pacific Tax Academy
 * Requires Plugins: woocommerce
 */

defined('ABSPATH') || exit;

add_action('template_redirect', static function () {
    if (is_admin() || wp_doing_ajax() || !function_exists('is_shop')) {
        return;
    }
    $path = untrailingslashit((string) wp_parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH));
    if ($path === '/privacy-policy-2') {
        wp_safe_redirect(home_url('/privacy-policy/'), 301, 'PTA Store Redirects');
        exit;
    }
    $target = '';
    if (is_shop() || is_product_taxonomy()) {
        $target = '/single-courses/';
    } elseif (is_product()) {
        $product = wc_get_product(get_queried_object_id());
        $codes = $product ? array_filter(array_map('trim', explode(',', (string) $product->get_meta('_pta_moodle_courses')))) : [];
        $joined = strtoupper(implode(' ', $codes));
        if (str_contains($joined, 'QE60')) {
            $target = '/60-hour-qualifying-course/';
        } elseif (count($codes) > 1) {
            $target = '/20-hour-ctec-renewal/';
        } else {
            $target = '/single-courses/';
        }
    }
    if ($target) {
        wp_safe_redirect(home_url($target), 302, 'PTA Store Redirects');
        exit;
    }
}, 5);
