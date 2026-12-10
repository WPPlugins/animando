<?php
/**
 * Page builder note (user, 2026-11-16; 0.6.11): when a page builder is
 * active, Settings › General says what Block Animator animates there, in
 * the words of the readme's FAQ answer ("Does it work with Elementor or
 * other page builders?"), with a link to it. Once after activation, the
 * Plugins screen shows the same note as a dismissible notice; never a
 * notice on every admin page (WordPress.org guidelines).
 *
 * Detected by the constants the builders define, which only they define:
 * Elementor, the Divi theme (or a child of it) and Divi Builder, Beaver
 * Builder, WPBakery Page Builder and Bricks (a theme). Oxygen isn't
 * detected: its classic version and Oxygen 6 have nothing in common to
 * check reliably.
 *
 * @package block-animator
 */

defined( 'ABSPATH' ) || exit;

/** The readme's FAQ on WordPress.org. */
const BLOCK_ANIMATOR_FAQ_URL = 'https://wordpress.org/plugins/animando/#faq';

/** Set on activation: the Plugins screen shows the note once (an option of BLOCK_ANIMATOR_OPTIONS). */
const BLOCK_ANIMATOR_BUILDER_NOTICE_OPTION = 'block_animator_builder_notice';

/**
 * The active page builders, by name.
 *
 * @return string[] Names, e.g. [ 'Elementor' ].
 */
function block_animator_get_active_page_builders() {
	$theme    = function_exists( 'get_template' ) ? (string) get_template() : '';
	$builders = [
		'Elementor'             => defined( 'ELEMENTOR_VERSION' ),
		'Divi'                  => 'divi' === strtolower( $theme ) || defined( 'ET_BUILDER_PLUGIN_VERSION' ),
		'Beaver Builder'        => defined( 'FL_BUILDER_VERSION' ),
		'WPBakery Page Builder' => defined( 'WPB_VC_VERSION' ),
		'Bricks'                => 'bricks' === strtolower( $theme ) || defined( 'BRICKS_VERSION' ),
	];
	/**
	 * The active page builders the note names (0.6.11).
	 *
	 * @param string[] $names Names of the detected builders.
	 */
	return (array) apply_filters( 'block_animator_page_builders', array_keys( array_filter( $builders ) ) );
}

/**
 * The note's text: the FAQ answer's words, for the builders found.
 *
 * @param string[] $names Builder names.
 * @return string Text.
 */
function block_animator_page_builder_note_text( array $names ) {
	$list = wp_sprintf_l( '%l', $names );
	return sprintf(
		/* translators: %1$s: page builder name(s), e.g. "Elementor" or "Elementor and Divi". */
		_n(
			'%1$s is active. Animando animates blocks made in the block editor, not page-builder widgets. Posts and pages written in the block editor animate as usual. A page built with %1$s is made of its own widgets, so there’s nothing for Animando to animate there. With a classic or page-builder theme, choose “Whole page” under “Prevent scrollbars caused by animations”.',
			'%1$s are active. Animando animates blocks made in the block editor, not page-builder widgets. Posts and pages written in the block editor animate as usual. A page built with %1$s is made of its own widgets, so there’s nothing for Animando to animate there. With a classic or page-builder theme, choose “Whole page” under “Prevent scrollbars caused by animations”.',
			count( $names ),
			'animando'
		),
		$list
	);
}

/**
 * The note, if a page builder is active.
 *
 * @param bool $dismissible The Plugins screen's notice (else Settings › General's).
 */
function block_animator_render_page_builder_note( $dismissible = false ) {
	$names = block_animator_get_active_page_builders();
	if ( ! $names ) {
		return;
	}
	?>
	<div class="notice notice-info ba-page-builder-note<?php echo $dismissible ? ' is-dismissible' : ' inline'; ?>">
		<p>
			<?php echo esc_html( block_animator_page_builder_note_text( $names ) ); ?>
			<a href="<?php echo esc_url( BLOCK_ANIMATOR_FAQ_URL ); ?>" target="_blank" rel="noopener noreferrer">
				<?php esc_html_e( 'Read the FAQ', 'animando' ); ?><span class="screen-reader-text"> <?php esc_html_e( '(opens in a new tab)', 'animando' ); ?></span>
			</a>
		</p>
	</div>
	<?php
}

/**
 * Activation: the Plugins screen shows the note once.
 */
function block_animator_activate_page_builder_note() {
	update_option( BLOCK_ANIMATOR_BUILDER_NOTICE_OPTION, 1, false );
}

/**
 * The Plugins screen right after activation: the note, once. The flag goes
 * on that first visit, with a page builder or without.
 */
function block_animator_plugins_screen_page_builder_note() {
	$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	if ( ! $screen || 'plugins' !== $screen->id || ! current_user_can( 'manage_options' ) || ! get_option( BLOCK_ANIMATOR_BUILDER_NOTICE_OPTION ) ) {
		return;
	}
	delete_option( BLOCK_ANIMATOR_BUILDER_NOTICE_OPTION );
	block_animator_render_page_builder_note( true );
}
add_action( 'admin_notices', 'block_animator_plugins_screen_page_builder_note' );
