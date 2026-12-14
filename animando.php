<?php
/**
 * Plugin Name:       Animando – The Block Animator
 * Description:       Animate blocks in the block editor: presets or your own keyframes, on load, view, click or hover.
 * Version:           1.0.6
 * Requires at least: 6.7
 * Requires PHP:      7.4
 * Author:            Pedro
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       animando
 * Domain Path:       /languages
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

define( 'BLOCK_ANIMATOR_PLUGIN_FILE', __FILE__ );
define( 'BLOCK_ANIMATOR_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'BLOCK_ANIMATOR_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

/*
 * includes/
 *   options.php   option names, types, defaults (register, reset, uninstall)
 *   config.php    config/*.json: animation schema, hard deny, ecosystem defaults
 *   blocks.php    per block type: status, triggers, allowed list
 *   settings.php  settings page: register, form guard, block groups, reset
 *   new-blocks.php  compatible blocks of plugins installed later: the notice
 *   page-builders.php  the page builder note (Settings › General, Plugins)
 *   presets.php   saved presets and hidden built-ins: sanitize, REST routes
 *   assets.php    editor + frontend scripts and styles
 *   render.php    frontend markup of animated blocks (classes, data, start style)
 *   cleanup.php   "Remove all animations" from the content (Settings, uninstall)
 *   cli.php       `wp animando cleanup` (WP-CLI only)
 */
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/status-icons.php';
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/options.php';
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/config.php';
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/blocks.php';
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/settings.php';
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/new-blocks.php';
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/page-builders.php';
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/presets.php';
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/assets.php';
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/render.php';
require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/cleanup.php';
register_activation_hook( __FILE__, 'block_animator_activate_page_builder_note' );
if ( defined( 'WP_CLI' ) && WP_CLI ) {
	require_once BLOCK_ANIMATOR_PLUGIN_DIR . 'includes/cli.php';
}
