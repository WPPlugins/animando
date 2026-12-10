<?php
/**
 * Scripts and styles.
 *
 * Built by webpack.config.js into build/:
 *   editor.js + editor.css             the sidebar (block editor only)
 *   frontend.js                        the runtime that plays animations
 *   style-frontend.css                 frontend rules (also in the editor canvas)
 *   admin.js + admin.css               Settings › Block Animator page
 * Each `*.asset.php` lists the script's dependencies and a version hash.
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Dependencies + version of a built script.
 *
 * @param string $name Entry name ('editor', 'frontend').
 * @return array{dependencies: string[], version: string}
 */
function block_animator_asset_meta( $name ) {
	$file = BLOCK_ANIMATOR_PLUGIN_DIR . "build/{$name}.asset.php";
	return file_exists( $file )
		? require $file
		: [
			'dependencies' => [],
			'version'      => (string) filemtime( BLOCK_ANIMATOR_PLUGIN_FILE ),
		];
}

/**
 * The built frontend stylesheet (build/style-frontend.css, or its RTL copy),
 * for printing inline on the site. '' when not built.
 *
 * @return string CSS.
 */
function block_animator_frontend_css() {
	$file = BLOCK_ANIMATOR_PLUGIN_DIR . ( is_rtl() ? 'build/style-frontend-rtl.css' : 'build/style-frontend.css' );
	$css  = is_readable( $file ) ? file_get_contents( $file ) : ''; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- local file
	return is_string( $css ) ? trim( $css ) : '';
}

/**
 * Register every handle once; the hooks below enqueue them.
 */
function block_animator_register_assets() {
	$editor   = block_animator_asset_meta( 'editor' );
	$frontend = block_animator_asset_meta( 'frontend' );

	wp_register_script( 'block-animator-editor', BLOCK_ANIMATOR_PLUGIN_URL . 'build/editor.js', $editor['dependencies'], $editor['version'], true );
	wp_register_style( 'block-animator-editor', BLOCK_ANIMATOR_PLUGIN_URL . 'build/editor.css', [ 'wp-components' ], $editor['version'] );

	// Deferred: doesn't block parsing. Not in the footer: in block themes the
	// blocks render before <head> is printed, so it can be fetched early;
	// in classic themes it is enqueued later and WordPress prints it in the
	// footer anyway.
	wp_register_script(
		'block-animator-frontend',
		BLOCK_ANIMATOR_PLUGIN_URL . 'build/frontend.js',
		$frontend['dependencies'],
		$frontend['version'],
		[
			'in_footer' => false,
			'strategy'  => 'defer',
		]
	);
	// The frontend stylesheet holds the fallback that cancels starting styles
	// (reduced motion, no JavaScript, runtime not started). On the site it is
	// printed inline, so the fallback depends only on the HTML document: a
	// stylesheet that fails together with the script (rate limit, ad
	// blocker, flaky network) would leave blocks invisible (B25), and one
	// render-blocking request is saved. The editor canvas keeps the file.
	// The CSS is read when the style is enqueued (block_animator_enqueue_block_assets()),
	// not on every request (REST, AJAX, cron).
	wp_register_style(
		'block-animator-frontend',
		is_admin() ? BLOCK_ANIMATOR_PLUGIN_URL . 'build/style-frontend.css' : false,
		[],
		$frontend['version']
	);

	wp_set_script_translations( 'block-animator-editor', 'animando' );
}
add_action( 'init', 'block_animator_register_assets' );

/**
 * Settings › Block Animator: search and folded groups (src/admin/).
 *
 * @param string $hook_suffix Admin page.
 */
function block_animator_enqueue_admin_assets( $hook_suffix ) {
	if ( 'settings_page_' . BLOCK_ANIMATOR_SETTINGS_PAGE !== $hook_suffix ) {
		return;
	}
	$admin = block_animator_asset_meta( 'admin' );
	wp_enqueue_script( 'block-animator-admin', BLOCK_ANIMATOR_PLUGIN_URL . 'build/admin.js', $admin['dependencies'], $admin['version'], true );
	wp_set_script_translations( 'block-animator-admin', 'animando' );
	// Settings › Presets (src/admin/presets/).
	wp_add_inline_script(
		'block-animator-admin',
		'window.blockAnimatorPresets = ' . wp_json_encode(
			[
				'saved'  => block_animator_get_saved_presets(),
				'hidden' => block_animator_get_hidden_presets(),
			]
		) . ';',
		'before'
	);
	wp_enqueue_style( 'block-animator-admin', BLOCK_ANIMATOR_PLUGIN_URL . 'build/admin.css', [ 'wp-components' ], $admin['version'] );
}
add_action( 'admin_enqueue_scripts', 'block_animator_enqueue_admin_assets' );

/**
 * Block editor: the sidebar script/styles + the allowed block types and
 * their allowed triggers.
 */
function block_animator_enqueue_editor_assets() {
	// The sidebar uses @wordpress/editor, which must not load in the
	// widgets editor / Customizer.
	$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	if ( $screen && in_array( $screen->id, [ 'widgets', 'customize' ], true ) ) {
		return;
	}

	wp_enqueue_script( 'block-animator-editor' );
	wp_enqueue_style( 'block-animator-editor' );
	$allowed = block_animator_get_allowed_blocks_option();
	wp_add_inline_script(
		'block-animator-editor',
		'window.blockAnimatorSettings = ' . wp_json_encode(
			[
				'allowedBlocks'                 => $allowed,
				'blockTriggers'                 => (object) array_combine( $allowed, array_map( 'block_animator_get_block_triggers', $allowed ) ),
				'otherAnimationClasses'         => block_animator_get_other_animation_classes(),
				'otherAnimationAttributes'      => block_animator_get_other_animation_attributes(),
				'otherAnimationBlockAttributes' => block_animator_get_other_animation_block_attributes(),
				'otherAnimationPlugins'         => block_animator_get_other_animation_plugins(),
				'disabled'                      => block_animator_is_disabled(),
				'offBlocks'                     => block_animator_get_blocks_off_in_settings(),
				'settingsUrl'                   => admin_url( 'options-general.php?page=' . BLOCK_ANIMATOR_SETTINGS_PAGE ),
				'savedPresets'                  => block_animator_get_saved_presets(),
				'hiddenPresets'                 => block_animator_get_hidden_presets(),
				'canManagePresets'              => block_animator_can_manage_presets(),
			]
		) . ';',
		'before'
	);
}
add_action( 'enqueue_block_editor_assets', 'block_animator_enqueue_editor_assets' );

/**
 * Frontend stylesheet, on every page (it must be in <head>: it hides nothing
 * itself, but cancels starting styles for reduced motion / no JavaScript
 * before the first paint). Inline on the site, a file in the editor canvas
 * iframe (`enqueue_block_assets` runs for both; see block_animator_register_assets()).
 *
 * In the editor canvas, with "Prevent scrollbars caused by animations" on
 * (any mode but off): `overflow-x: clip` on the post's root container, so a
 * block previewed from outside it doesn't widen the canvas and give the
 * iframe a scrollbar (0.6.1). Not on the iframe's `body`: its overflow goes
 * to the viewport, where `clip` becomes `hidden` and the canvas could still
 * scroll sideways. x only, as on the site.
 *
 * The runtime script is enqueued by render.php only on pages that contain an
 * animated block.
 */
function block_animator_enqueue_block_assets() {
	$styles = wp_styles();
	if ( ! $styles->get_data( 'block-animator-frontend', 'after' ) ) {
		if ( ! is_admin() ) {
			wp_add_inline_style( 'block-animator-frontend', block_animator_frontend_css() . block_animator_device_css() );
		} elseif ( 'off' !== block_animator_get_overflow_mode() ) {
			wp_add_inline_style( 'block-animator-frontend', block_animator_editor_canvas_css() );
		}
	}
	wp_enqueue_style( 'block-animator-frontend' );
}

/**
 * The editor canvas's own rule (block_animator_enqueue_block_assets()).
 *
 * @return string CSS.
 */
function block_animator_editor_canvas_css() {
	return '.editor-styles-wrapper .is-root-container{overflow-x:clip}';
}
add_action( 'enqueue_block_assets', 'block_animator_enqueue_block_assets' );

/**
 * Inline <head> script for the no-JavaScript fallback (src/frontend/style.scss):
 * - sets `html.ba-js` at once, so starting styles apply from the first paint;
 * - removes it if the runtime has not started 1 s after the page loaded
 *   (script blocked or failing), so the inline frontend CSS cancels the
 *   starting styles and blocks are not left off-screen/invisible.
 * Without JavaScript the class is never set. The runtime signals it started
 * with `window.blockAnimatorReady` (src/frontend/motion.js).
 */
function block_animator_print_head_script() {
	wp_print_inline_script_tag(
		"(function(h){h.classList.add('ba-js');addEventListener('load',function(){setTimeout(function(){if(!window.blockAnimatorReady){h.classList.remove('ba-js');}},1000);});})(document.documentElement);"
	);
}
add_action( 'wp_head', 'block_animator_print_head_script', 1 );
