<?php
/*
Plugin Name: GLEC course area preview
Description: Static click-through preview of the redesigned Moodle course area, served at /lms-preview/. Remove once a staging Moodle exists.
Version: 1.2.2
Author: Dream Web Digital
*/
if ( ! defined( 'ABSPATH' ) ) { exit; }
add_action( 'init', function () {
	$path = wp_parse_url( $_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH ); // phpcs:ignore
	if ( ! $path || strpos( $path, '/lms-preview' ) !== 0 ) { return; }
	if ( $path === '/lms-preview' ) { wp_safe_redirect( home_url( '/lms-preview/' ), 301 ); exit; }
	$rel = ltrim( substr( $path, strlen( '/lms-preview/' ) ), '/' );
	if ( $rel === '' ) { $rel = 'overview.html'; }
	if ( ! preg_match( '#^(index|overview|classes|lesson|complete|license-class|class-[a-z0-9-]+)\.html$|^assets/[a-z0-9-]+\.(woff2?|ttf|svg|png|jpe?g|gif|webp|bin)$#', $rel ) ) { status_header( 404 ); exit; }
	$file = __DIR__ . '/' . $rel;
	if ( ! is_file( $file ) ) { status_header( 404 ); exit; }
	$types = [ 'html' => 'text/html; charset=utf-8', 'woff2' => 'font/woff2', 'woff' => 'font/woff', 'ttf' => 'font/ttf', 'svg' => 'image/svg+xml', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'gif' => 'image/gif', 'webp' => 'image/webp', 'bin' => 'application/octet-stream' ];
	$ext = strtolower( pathinfo( $file, PATHINFO_EXTENSION ) );
	status_header( 200 );
	header( 'Content-Type: ' . ( $types[ $ext ] ?? 'application/octet-stream' ) );
	header( 'X-Robots-Tag: noindex, nofollow' );
	header( 'Cache-Control: ' . ( $ext === 'html' ? 'no-cache' : 'public, max-age=86400' ) );
	readfile( $file );
	exit;
}, 0 );
