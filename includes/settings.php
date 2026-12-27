<?php
/**
 * Settings › Block Animator: registering the options and the form size
 * guard, the page, its block list and "Reset to defaults"; the scrollbars
 * and "Disable" options. Config: config.php; per block type: blocks.php.
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * "Prevent scrollbars caused by animations" (includes/render.php):
 * - content: clip horizontal overflow on the containers (config
 *            `clipContainers`) that contain animated blocks;
 * - page:    clip it on <body> (classic themes);
 * - off.
 * The default is config `preventOverflow` (block_animator_get_default_overflow_mode()).
 */
const BLOCK_ANIMATOR_OVERFLOW_MODES = [ 'content', 'page', 'off' ];

/** Slug of Settings › Block Animator (admin page `settings_page_{slug}`). */
const BLOCK_ANIMATOR_SETTINGS_PAGE = 'block-animator-settings';

/** "Rate Animando" in the Settings footer (1.1.0): the plugin's reviews on WordPress.org. */
const BLOCK_ANIMATOR_REVIEW_URL = 'https://wordpress.org/support/plugin/animando/reviews/#new-post';

/**
 * Tabs of the page (0.6.5), in order: `?tab=…`, General by default.
 * General, Blocks and Advanced have a form each (BLOCK_ANIMATOR_FORM_TABS);
 * Presets saves at once (REST); Advanced also holds "Remove all animations"
 * (REST, 0.6.6) and "Reset to defaults".
 */
const BLOCK_ANIMATOR_SETTINGS_TABS = [ 'general', 'blocks', 'presets', 'advanced' ];

/**
 * Hidden field printed last in each settings form (renders/settings-page.php).
 * PHP drops the fields beyond `max_input_vars` (1000 by default; about 198
 * enabled blocks reach it), so when this one is missing the form arrived cut
 * short and saving it would lose settings: see block_animator_refuse_cut_short_form().
 */
const BLOCK_ANIMATOR_FORM_END_FIELD = 'block_animator_form_end';

/**
 * Field the Blocks tab's rows are posted in, as JSON (src/admin/blocksForm.js):
 * allowed blocks and triggers are about 4 fields per enabled block,
 * and PHP's `max_input_vars` of 1000 stops at about 198 blocks. Without
 * JavaScript the plain fields are posted and the guard below still applies.
 */
const BLOCK_ANIMATOR_BLOCK_ROWS_FIELD = 'block_animator_block_rows';

/** Largest rows field read, bytes: far above 2000 blocks' rows. */
const BLOCK_ANIMATOR_BLOCK_ROWS_MAX_BYTES = 4194304;

/**
 * Register the plugin options (BLOCK_ANIMATOR_OPTIONS, includes/options.php).
 */
function block_animator_register_settings() {
	foreach ( BLOCK_ANIMATOR_OPTIONS as $name => $args ) {
		if ( ! empty( $args['rest_only'] ) ) {
			continue;
		}
		// One group per tab: a tab's form saves only its own options.
		register_setting(
			block_animator_option_group( $args['tab'] ),
			$name,
			[
				'type'              => $args['type'],
				'sanitize_callback' => $args['sanitize_callback'],
				'default'           => block_animator_get_option_default( $name ),
			]
		);
		add_filter( "pre_update_option_{$name}", 'block_animator_refuse_cut_short_form', 10, 3 );
	}
}

add_action( 'admin_init', 'block_animator_register_settings' );

/**
 * Decode the Blocks tab's rows field. Untrusted input: anything that isn't
 * the expected shape is refused as a whole, since saving part of it would
 * lose settings. Blocks the page doesn't list are ignored, and the option
 * sanitizers still check every value.
 *
 * @param mixed $json The posted field, unslashed.
 * @return array<string, array>|null The two options' values, as the plain
 *                                   form posts them; null when refused.
 *                                   A page opened before the update may
 *                                   still post `notes`: ignored.
 */
function block_animator_decode_block_rows( $json ) {
	if ( ! is_string( $json ) || strlen( $json ) > BLOCK_ANIMATOR_BLOCK_ROWS_MAX_BYTES ) {
		return null;
	}
	$rows = json_decode( $json, true, 4 ); // rows › triggers › a block › its list.
	if ( ! is_array( $rows ) || ! is_array( $rows['allowed'] ?? null ) || ! is_array( $rows['triggers'] ?? null ) ) {
		return null;
	}
	$known = block_animator_get_known_block_types();
	return [
		'block_animator_allowed_blocks' => array_values(
			array_filter(
				$rows['allowed'],
				static function ( $name ) use ( $known ) {
					return is_string( $name ) && isset( $known[ $name ] );
				}
			)
		),
		'block_animator_block_triggers' => array_intersect_key( $rows['triggers'], $known ),
	];
}

/**
 * Whether this save's rows field was refused: set by
 * block_animator_read_block_rows(), read by the form guard.
 *
 * @param bool|null $set Set the flag; null: read it.
 * @return bool
 */
function block_animator_block_rows_refused( $set = null ) {
	static $refused = false;
	if ( null !== $set ) {
		$refused = (bool) $set;
	}
	return $refused;
}

/**
 * The Blocks tab's save, before options.php reads it: put the rows field's
 * values where the plain form posts them, so the rest is the same path
 * (the option sanitizers, the form guard). options.php checks the same
 * nonce and capability afterwards.
 */
function block_animator_read_block_rows() {
	$nonce = isset( $_POST['_wpnonce'] ) ? sanitize_text_field( wp_unslash( $_POST['_wpnonce'] ) ) : '';
	$group = block_animator_option_group( 'blocks' );
	if ( ! isset( $_POST[ BLOCK_ANIMATOR_BLOCK_ROWS_FIELD ] ) || ! wp_verify_nonce( $nonce, $group . '-options' ) || ! current_user_can( 'manage_options' ) ) {
		return;
	}
	// admin.js escapes what this sanitizer would change, so it keeps valid
	// JSON whole, and anything it does change no longer decodes.
	$rows = block_animator_decode_block_rows( sanitize_text_field( wp_unslash( $_POST[ BLOCK_ANIMATOR_BLOCK_ROWS_FIELD ] ) ) );
	if ( null === $rows ) {
		block_animator_block_rows_refused( true );
		return;
	}
	foreach ( $rows as $option => $value ) {
		$_POST[ $option ] = wp_slash( $value ); // options.php unslashes it.
	}
}
add_action( 'admin_init', 'block_animator_read_block_rows' );

/**
 * Settings form size guard (CQ-9): a save of the settings form without its
 * last field (BLOCK_ANIMATOR_FORM_END_FIELD) keeps every option as it was and shows an
 * error naming `max_input_vars`, instead of saving a partial form (blocks
 * past the cut would lose their triggers, or be disabled).
 *
 * Hooked to `pre_update_option_{$option}` for every option of a form
 * (BLOCK_ANIMATOR_OPTIONS); other saves (reset, code, REST) aren't the form
 * and pass through.
 *
 * @param mixed  $value     New value (sanitized).
 * @param mixed  $old_value Saved value.
 * @param string $option    Option name.
 * @return mixed The value to save.
 */
function block_animator_refuse_cut_short_form( $value, $old_value, $option = '' ) {
	// The option's own tab form, by its nonce (settings_fields();
	// options.php has checked it already). Any other save passes through.
	$tab     = BLOCK_ANIMATOR_OPTIONS[ $option ]['tab'] ?? '';
	$nonce   = isset( $_POST['_wpnonce'] ) ? sanitize_text_field( wp_unslash( $_POST['_wpnonce'] ) ) : '';
	$refused = 'blocks' === $tab && block_animator_block_rows_refused();
	if ( '' === $tab || ! wp_verify_nonce( $nonce, block_animator_option_group( $tab ) . '-options' ) || ( isset( $_POST[ BLOCK_ANIMATOR_FORM_END_FIELD ] ) && ! $refused ) ) {
		return $value;
	}
	// One notice for the whole form, not one per option.
	$codes = wp_list_pluck( get_settings_errors( BLOCK_ANIMATOR_OPTION_GROUP ), 'code' );
	if ( $refused ) {
		if ( ! in_array( 'block_animator_rows_refused', $codes, true ) ) {
			add_settings_error(
				BLOCK_ANIMATOR_OPTION_GROUP,
				'block_animator_rows_refused',
				__( 'Settings not saved: the list of blocks could not be read. Reload the page and try again.', 'animando' )
			);
		}
		return $old_value;
	}
	if ( ! in_array( 'block_animator_form_cut_short', $codes, true ) ) {
		add_settings_error(
			BLOCK_ANIMATOR_OPTION_GROUP,
			'block_animator_form_cut_short',
			sprintf(
				/* translators: %d: the PHP setting max_input_vars. */
				__( 'Settings not saved: the server received only part of the form. PHP accepts %d fields per request (max_input_vars) and this page has more. Allow fewer blocks, or ask your host to raise max_input_vars.', 'animando' ),
				(int) ini_get( 'max_input_vars' )
			)
		);
	}
	return $old_value;
}

/**
 * Add "Block Animator" to Settings menu
 */
function block_animator_add_settings_page() {
	add_options_page(
		__( 'Animando', 'animando' ),
		__( 'Animando', 'animando' ),
		'manage_options',
		BLOCK_ANIMATOR_SETTINGS_PAGE,
		'block_animator_render_settings_page'
	);
}

add_action( 'admin_menu', 'block_animator_add_settings_page' );

/**
 * A Settings link on the Plugins screen, before Deactivate (user,
 * 2026-11-10, note 7.11).
 *
 * @param string[] $links Action links.
 * @param string   $file  Plugin file, relative to the plugins folder.
 * @return string[]
 */
function block_animator_plugin_action_links( $links, $file ) {
	if ( plugin_basename( BLOCK_ANIMATOR_PLUGIN_FILE ) !== $file || ! current_user_can( 'manage_options' ) ) {
		return $links;
	}
	$settings = '<a href="' . esc_url( block_animator_settings_tab_url( 'general' ) ) . '">' . esc_html__( 'Settings', 'animando' ) . '</a>';
	return array_merge( [ 'settings' => $settings ], (array) $links );
}
add_filter( 'plugin_action_links', 'block_animator_plugin_action_links', 10, 2 );

/**
 * Body class of Settings › Block Animator (0.6.8): its header spans the
 * page, as on core's Privacy page (src/admin/admin.scss).
 *
 * @param string $classes Admin body classes.
 * @return string
 */
function block_animator_settings_body_class( $classes ) {
	$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	if ( $screen && 'settings_page_' . BLOCK_ANIMATOR_SETTINGS_PAGE === $screen->id ) {
		$classes .= ' ba-settings-page';
	}
	return $classes;
}

add_filter( 'admin_body_class', 'block_animator_settings_body_class' );

/**
 * The tab shown (`?tab=…`; General when missing or unknown). Only picks
 * what to show, so no nonce: read with filter_input(), checked against
 * the list of tabs.
 *
 * @param string|null $requested The `tab` query argument (default: the request's).
 * @return string One of BLOCK_ANIMATOR_SETTINGS_TABS.
 */
function block_animator_get_settings_tab( $requested = null ) {
	$requested = null === $requested ? filter_input( INPUT_GET, 'tab' ) : $requested;
	$tab       = is_string( $requested ) ? sanitize_key( $requested ) : '';
	return in_array( $tab, BLOCK_ANIMATOR_SETTINGS_TABS, true ) ? $tab : 'general';
}

/**
 * URL of a tab of the page.
 *
 * @param string $tab One of BLOCK_ANIMATOR_SETTINGS_TABS.
 * @return string URL.
 */
function block_animator_settings_tab_url( $tab ) {
	return add_query_arg(
		[
			'page' => BLOCK_ANIMATOR_SETTINGS_PAGE,
			'tab'  => $tab,
		],
		admin_url( 'options-general.php' )
	);
}

/**
 * Render settings page ui
 */
function block_animator_render_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}

	include_once __DIR__ . '/../renders/settings-page.php';
	block_animator_print_settings_page();
}

/**
 * Sanitize the "prevent scrollbars" mode.
 *
 * @param mixed $value Posted or saved value.
 * @return string One of BLOCK_ANIMATOR_OVERFLOW_MODES.
 */
function block_animator_sanitize_overflow_mode( $value ) {
	return in_array( $value, BLOCK_ANIMATOR_OVERFLOW_MODES, true ) ? $value : block_animator_get_default_overflow_mode();
}

/**
 * Current "prevent scrollbars" mode.
 *
 * @return string One of BLOCK_ANIMATOR_OVERFLOW_MODES.
 */
function block_animator_get_overflow_mode() {
	return block_animator_sanitize_overflow_mode( get_option( 'block_animator_prevent_overflow', block_animator_get_option_default( 'block_animator_prevent_overflow' ) ) );
}

/** "Hover animations on touch screens" (0.6.7): play on tap, or never. */
const BLOCK_ANIMATOR_TOUCH_HOVER_MODES = [ 'tap', 'off' ];

/**
 * Sanitize "Hover animations on touch screens".
 *
 * @param mixed $value Posted value.
 * @return string One of BLOCK_ANIMATOR_TOUCH_HOVER_MODES (default 'tap').
 */
function block_animator_sanitize_touch_hover( $value ) {
	return in_array( $value, BLOCK_ANIMATOR_TOUCH_HOVER_MODES, true ) ? $value : 'tap';
}

/**
 * Current "Hover animations on touch screens" mode.
 *
 * @return string 'tap' (a tap plays the hover, unless a click animation of
 *                the block listens on the same element) or 'off'.
 */
function block_animator_get_touch_hover() {
	return block_animator_sanitize_touch_hover( get_option( 'block_animator_touch_hover', 'tap' ) );
}

/** "When a new animation triggers while one runs" (0.6.10). */
const BLOCK_ANIMATOR_WHILE_RUNNING_MODES = [ 'finish', 'start' ];

/**
 * Sanitize "When a new animation triggers while one runs".
 *
 * @param mixed $value Posted value.
 * @return string One of BLOCK_ANIMATOR_WHILE_RUNNING_MODES (default 'finish').
 */
function block_animator_sanitize_while_running( $value ) {
	return in_array( $value, BLOCK_ANIMATOR_WHILE_RUNNING_MODES, true ) ? $value : 'finish';
}

/**
 * Current "When a new animation triggers while one runs" mode.
 *
 * @return string 'finish' (the running animation completes; the new trigger
 *                is ignored, with the exceptions of `givesWay()` in
 *                src/frontend/player.js) or 'start' (it stops, the new one
 *                starts at once).
 */
function block_animator_get_while_running() {
	return block_animator_sanitize_while_running( get_option( 'block_animator_while_running', 'finish' ) );
}

/**
 * Sanitize "Play animations on" (0.6.10): the known devices posted, in the
 * schema's order. The form always posts the field, so none is a real value.
 *
 * @param mixed $value Posted value.
 * @return string[] Device names (config/schema.json `devices`).
 */
function block_animator_sanitize_devices( $value ) {
	$posted = (array) $value;
	return array_values(
		array_filter(
			array_keys( block_animator_get_schema()['devices'] ),
			static function ( $device ) use ( $posted ) {
				return in_array( $device, $posted, true );
			}
		)
	);
}

/**
 * The devices animations play on.
 *
 * @return string[] Device names.
 */
function block_animator_get_devices() {
	return block_animator_sanitize_devices( get_option( 'block_animator_devices', block_animator_get_option_default( 'block_animator_devices' ) ) );
}

/**
 * The devices animations don't play on.
 *
 * @return string[] Device names.
 */
function block_animator_get_devices_off() {
	return array_values( array_diff( array_keys( block_animator_get_schema()['devices'] ), block_animator_get_devices() ) );
}

/**
 * Media query of some devices, by the widths of config/schema.json
 * `devices`, as `deviceQuery()` in src/shared/devices.js. Takes any list, so
 * a narrower setting than the site's can use it too.
 *
 * @param string[] $devices Device names.
 * @return string e.g. "(max-width: 767.98px)", '' for none.
 */
function block_animator_device_query( array $devices ) {
	$queries = [];
	foreach ( block_animator_get_schema()['devices'] as $device => $width ) {
		if ( ! in_array( $device, $devices, true ) ) {
			continue;
		}
		$parts = [];
		if ( isset( $width['min'] ) ) {
			$parts[] = "(min-width: {$width['min']}px)";
		}
		if ( isset( $width['max'] ) ) {
			$parts[] = "(max-width: {$width['max']}px)";
		}
		$queries[] = implode( ' and ', $parts );
	}
	return implode( ', ', $queries );
}

/**
 * The rule that cancels starting styles on the devices that are off: the
 * declarations of `ba-cancel-start` (src/frontend/style.scss), printed only
 * then, so a default site gets no extra CSS. With all devices off no
 * starting style is printed, so neither is the rule.
 *
 * @return string CSS, or ''.
 */
function block_animator_device_css() {
	$off = block_animator_get_devices_off();
	if ( [] === $off || [] === block_animator_get_devices() ) {
		return '';
	}
	return '@media ' . block_animator_device_query( $off ) . '{.ba-has-start{transform: none !important;opacity: 1 !important;filter: none !important;}}';
}

/**
 * Whether Block Animator is turned off (Settings › "Disable Block
 * Animator"): no animation plays on the site; data and settings are kept.
 *
 * @return bool
 */
function block_animator_is_disabled() {
	return (bool) get_option( 'block_animator_disabled', false );
}

/**
 * Block list of the settings page (0.4.4): enabled blocks first (whatever
 * their status), then by status; each group sorted by title.
 *
 * @param array<string, object> $block_types Block types (block_animator_get_known_block_types()).
 * @return array<string, array<string, object>> Group key (enabled,
 *         tested, untested, incompatible) => block name => block type.
 */
function block_animator_get_settings_block_groups( array $block_types ) {
	$allowed = block_animator_get_allowed_blocks()['set'];
	$groups  = [
		'enabled'      => [],
		'tested'       => [], // compatible, suggestion, limited
		'untested'     => [],
		'incompatible' => [],
	];

	foreach ( $block_types as $name => $block_type ) {
		if ( isset( $allowed[ $name ] ) ) {
			$groups['enabled'][ $name ] = $block_type;
			continue;
		}
		$status = block_animator_get_shown_block_status( $name )['status'];
		$group  = in_array( $status, [ 'untested', 'incompatible' ], true ) ? $status : 'tested';

		$groups[ $group ][ $name ] = $block_type;
	}

	foreach ( $groups as $key => $list ) {
		// By the label the row shows: the title, or the name of untitled blocks.
		uasort(
			$groups[ $key ],
			static function ( $a, $b ) {
				return strcasecmp( '' !== $a->title ? $a->title : $a->name, '' !== $b->title ? $b->title : $b->name );
			}
		);
	}
	return $groups;
}

add_action( 'admin_post_block_animator_reset_defaults', 'block_animator_reset_defaults' );

/**
 * Reset settings to plugin defaults (delete saved options).
 * Falls back to config/block-animator-settings.json in the editor.
 */
function block_animator_reset_defaults() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'You are not allowed to do this.', 'animando' ) );
	}

	check_admin_referer( 'block_animator_reset_defaults', 'block_animator_reset_nonce' );

	// get_option( …, null ) returns null again: no custom settings.
	block_animator_reset_options();

	// The notice, the way options.php passes "Settings saved." to the page
	// (settings_errors() shows it after the redirect).
	add_settings_error(
		BLOCK_ANIMATOR_OPTION_GROUP,
		'block_animator_reset',
		__( 'Animando settings were reset to defaults.', 'animando' ),
		'success'
	);
	set_transient( 'settings_errors', get_settings_errors(), 30 );

	// Back to the Advanced tab, where the notice belongs.
	$redirect = add_query_arg(
		[
			'page'             => BLOCK_ANIMATOR_SETTINGS_PAGE,
			'tab'              => 'advanced',
			'settings-updated' => 'true',
		],
		admin_url( 'options-general.php' )
	);

	wp_safe_redirect( $redirect );
	exit;
}

/**
 * The Settings header's logo (user, 2026-11-11): `assets/images/ba-v-logo.svg`
 * as inline SVG, rebuilt from its viewBox and paths only, so the file's
 * prolog, ids and editor attributes stay out of the page. The file sets no
 * colours: the paths take `fill="currentColor"`, the page's CSS gives the
 * colour. Decorative: the `h1` holds the title as screen-reader text.
 *
 * @return string SVG markup; '' when the file can't be read.
 */
function block_animator_get_settings_logo() {
	$file = dirname( __DIR__ ) . '/assets/images/ba-v-logo.svg';
	$svg  = is_readable( $file ) ? (string) file_get_contents( $file ) : ''; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file of the plugin
	if ( ! preg_match( '/viewBox="([\d.\s-]+)"/', $svg, $view_box ) || ! preg_match_all( '/<path\b[^>]*\sd="([^"]+)"/', $svg, $paths ) ) {
		return '';
	}
	$out = '<svg xmlns="http://www.w3.org/2000/svg" class="ba-settings-logo" viewBox="' . esc_attr( $view_box[1] ) . '" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" aria-hidden="true" focusable="false">';
	foreach ( $paths[1] as $d ) {
		$out .= '<path d="' . esc_attr( $d ) . '"></path>';
	}
	return $out . '</svg>';
}

/**
 * Tags and attributes of the Settings page's icons (includes/status-icons.php
 * and the status icon's <span>), for wp_kses(): the page escapes its icon
 * markup like any other output.
 *
 * @return array<string, array<string, bool>>
 */
function block_animator_icon_allowed_html() {
	$paint = [
		'fill'            => true,
		'stroke'          => true,
		'stroke-width'    => true,
		'stroke-linecap'  => true,
		'stroke-linejoin' => true,
		'fill-rule'       => true,
		'clip-rule'       => true,
	];
	return [
		'span'   => [
			'class'      => true,
			'role'       => true,
			'aria-label' => true,
			'title'      => true,
		],
		'svg'    => [
			'xmlns'       => true,
			'class'       => true,
			'width'       => true,
			'height'      => true,
			'viewbox'     => true,
			'aria-hidden' => true,
			'focusable'   => true,
		] + $paint,
		'symbol' => [
			'id'      => true,
			'viewbox' => true,
		],
		'g'      => $paint,
		'path'   => [ 'd' => true ] + $paint,
		'use'    => [ 'href' => true ],
	];
}
