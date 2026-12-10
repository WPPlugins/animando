<?php
/**
 * The plugin's options in one place: register_setting() (settings.php),
 * "Reset to defaults" and uninstall.php loop over this map, so a new option
 * can't be forgotten in reset or uninstall.
 *
 * No other plugin file is needed to read it: uninstall.php includes it alone.
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Key of the page's notices (add_settings_error()). Since 0.6.5 each tab
 * of the page has its own form and settings group: see
 * block_animator_option_group().
 */
const BLOCK_ANIMATOR_OPTION_GROUP = 'block_animator_settings';

/** Tabs of Settings › Block Animator whose options are saved by a form. */
const BLOCK_ANIMATOR_FORM_TABS = [ 'general', 'blocks', 'advanced' ];

/**
 * Settings group of a tab's form (settings_fields()): options.php saves
 * only the options of the posted group, so saving one tab never changes
 * another tab's settings (0.6.5).
 *
 * @param string $tab One of BLOCK_ANIMATOR_FORM_TABS.
 * @return string Group.
 */
function block_animator_option_group( $tab ) {
	return BLOCK_ANIMATOR_OPTION_GROUP . '_' . $tab;
}

/**
 * Option name => register_setting() arguments:
 * - `type`, `sanitize_callback`: as in register_setting();
 * - `default`: the value when the option was never saved;
 * - `default_callback` (optional): function that returns the default, for
 *   defaults read from the config (it replaces `default`);
 * - `keep_on_reset` (optional): "Reset to defaults" leaves it alone, for
 *   the admin's own data that has no default to go back to (saved
 *   presets). Uninstall still deletes it.
 * - `tab`: the Settings tab whose form saves it (BLOCK_ANIMATOR_FORM_TABS);
 *   not for `rest_only` options.
 * - `rest_only` (optional): not a field of the settings form (options.php
 *   would empty it on every save); changed through the REST routes of
 *   includes/presets.php, or by the plugin itself (the known block types,
 *   includes/new-blocks.php).
 *
 * `block_animator_allowed_blocks` is read with get_option( …, null ): "never
 * saved" means "use the config defaults" (block_animator_get_allowed_blocks()).
 */
const BLOCK_ANIMATOR_OPTIONS = [
	'block_animator_allowed_blocks'           => [
		'tab'               => 'blocks',
		'type'              => 'array',
		'sanitize_callback' => 'block_animator_sanitize_allowed_blocks',
		'default'           => [],
	],
	'block_animator_prevent_overflow'         => [
		'tab'               => 'general',
		'type'              => 'string',
		'sanitize_callback' => 'block_animator_sanitize_overflow_mode',
		'default'           => 'content',
		'default_callback'  => 'block_animator_get_default_overflow_mode',
	],
	// 0.6.7: "Hover animations on touch screens" (Settings › General).
	'block_animator_touch_hover'              => [
		'tab'               => 'general',
		'type'              => 'string',
		'sanitize_callback' => 'block_animator_sanitize_touch_hover',
		'default'           => 'tap',
	],
	// 0.6.10: "When a new animation triggers while one runs" (Settings › General).
	'block_animator_while_running'            => [
		'tab'               => 'general',
		'type'              => 'string',
		'sanitize_callback' => 'block_animator_sanitize_while_running',
		'default'           => 'finish',
	],
	// 0.6.10: "Play animations on" (Settings › General): the devices that
	// play; config/schema.json `devices` has their widths.
	'block_animator_devices'                  => [
		'tab'               => 'general',
		'type'              => 'array',
		'sanitize_callback' => 'block_animator_sanitize_devices',
		'default'           => [ 'desktop', 'tablet', 'mobile' ],
	],
	'block_animator_disabled'                 => [
		'tab'               => 'general',
		'type'              => 'boolean',
		'sanitize_callback' => 'rest_sanitize_boolean',
		'default'           => false,
	],
	'block_animator_allow_incompatible'       => [
		'tab'               => 'blocks',
		'type'              => 'boolean',
		'sanitize_callback' => 'rest_sanitize_boolean',
		'default'           => false,
	],
	'block_animator_block_triggers'           => [
		'tab'               => 'blocks',
		'type'              => 'object',
		'sanitize_callback' => 'block_animator_sanitize_block_triggers',
		'default'           => [],
	],
	// 0.6.6: uninstall.php removes all animations from the content first
	// (includes/cleanup.php). Off by default, the usual WordPress practice.
	'block_animator_delete_data_on_uninstall' => [
		'tab'               => 'advanced',
		'type'              => 'boolean',
		'sanitize_callback' => 'rest_sanitize_boolean',
		'default'           => false,
	],
	'block_animator_saved_presets'            => [
		'type'              => 'array',
		'sanitize_callback' => 'block_animator_sanitize_saved_presets',
		'default'           => [],
		'keep_on_reset'     => true,
		'rest_only'         => true,
	],
	'block_animator_hidden_presets'           => [
		'type'              => 'array',
		'sanitize_callback' => 'block_animator_sanitize_hidden_presets',
		'default'           => [],
		'rest_only'         => true,
	],
	// 0.6.11: the block types Settings listed at the last save of the
	// Blocks tab (includes/new-blocks.php). Not a form field: the plugin
	// keeps it. Reset and uninstall delete it.
	// 0.6.11: set on activation; the Plugins screen then shows the page
	// builder note once (includes/page-builders.php).
	'block_animator_builder_notice'           => [
		'type'              => 'boolean',
		'sanitize_callback' => 'rest_sanitize_boolean',
		'default'           => false,
		'rest_only'         => true,
	],
	'block_animator_known_blocks'             => [
		'type'              => 'array',
		'sanitize_callback' => 'block_animator_sanitize_known_blocks',
		'default'           => [],
		'rest_only'         => true,
	],
];

/**
 * Options earlier versions saved and this one no longer uses. The upgrade
 * deletes them (block_animator_delete_retired_options()), and so do
 * "Reset to defaults" and the uninstall, for a site not yet upgraded.
 * - `block_animator_block_notes`: the admins' notes per block, Settings ›
 *   Blocks' "Add a note" (0.4.7 to 0.6.9), removed in 0.6.10 (user's
 *   second UI review, 2026-11-11).
 */
const BLOCK_ANIMATOR_RETIRED_OPTIONS = [ 'block_animator_block_notes' ];

/**
 * Default value of an option (BLOCK_ANIMATOR_OPTIONS).
 *
 * @param string $name Option name.
 * @return mixed
 */
function block_animator_get_option_default( $name ) {
	$args = BLOCK_ANIMATOR_OPTIONS[ $name ];
	return isset( $args['default_callback'] ) ? call_user_func( $args['default_callback'] ) : $args['default'];
}

/**
 * Delete every option (BLOCK_ANIMATOR_OPTIONS) of the current site: uninstall.
 */
function block_animator_delete_options() {
	foreach ( array_merge( array_keys( BLOCK_ANIMATOR_OPTIONS ), BLOCK_ANIMATOR_RETIRED_OPTIONS ) as $name ) {
		delete_option( $name );
	}
}

/**
 * "Reset to defaults": delete the options, except those flagged
 * `keep_on_reset` (saved presets), and the retired ones.
 */
function block_animator_reset_options() {
	foreach ( BLOCK_ANIMATOR_OPTIONS as $name => $args ) {
		if ( empty( $args['keep_on_reset'] ) ) {
			delete_option( $name );
		}
	}
	foreach ( BLOCK_ANIMATOR_RETIRED_OPTIONS as $name ) {
		delete_option( $name );
	}
}

/**
 * The upgrade: delete the retired options a site still has
 * (BLOCK_ANIMATOR_RETIRED_OPTIONS). No version is stored: an option that
 * is there is deleted, once, and then the check finds nothing (WordPress
 * caches options it didn't find, so it costs no query after the first).
 * On admin requests, where an update happens and the settings are used;
 * each site of a network on its own first admin request.
 */
function block_animator_delete_retired_options() {
	foreach ( BLOCK_ANIMATOR_RETIRED_OPTIONS as $name ) {
		if ( false !== get_option( $name, false ) ) {
			delete_option( $name );
		}
	}
}

add_action( 'admin_init', 'block_animator_delete_retired_options' );
