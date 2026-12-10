<?php
/**
 * Uninstall: one rule for all the plugin's data (0.6.8,
 * block_animator_uninstall_site() in includes/cleanup.php).
 *
 * - "Delete all animation data when the plugin is uninstalled" off (Settings
 *   › Advanced, the default): everything stays — the animations in the
 *   content, the settings, the saved presets, uploads/block-animator/. A
 *   reinstall finds the site as it was. Without the plugin the block
 *   attribute is ignored (blocks render in their layout position) and the
 *   classes stay in the markup, harmless.
 * - On: the animations are removed from the content (each changed post
 *   saved as a revision), then the settings, the saved presets and
 *   uploads/block-animator/ (v0 JSON files, kept as a backup after
 *   conversion).
 *
 * @package block-animator
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

require_once __DIR__ . '/includes/options.php';
require_once __DIR__ . '/includes/presets.php'; // BLOCK_ANIMATOR_REST_NAMESPACE
require_once __DIR__ . '/includes/cleanup.php';

if ( is_multisite() ) {
	foreach ( get_sites(
		[
			'fields' => 'ids',
			'number' => 0,
		]
	) as $block_animator_site_id ) {
		switch_to_blog( $block_animator_site_id );
		block_animator_uninstall_site();
		restore_current_blog();
	}
} else {
	block_animator_uninstall_site();
}
