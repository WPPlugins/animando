<?php
/**
 * WP-CLI (0.6.6): `wp animando cleanup [--dry-run]`, the "Remove all
 * animations" tool (includes/cleanup.php) from the command line, for large
 * sites, before uninstalling. `wp block-animator cleanup`, its name until
 * 1.0.2, stays as an alias (same handler), so scripts that use it keep
 * working.
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Remove all animations from the site's content.
 *
 * Takes the `blockAnimator` attribute and the classes
 * `block-animate--this <block id>` out of every post, page, pattern,
 * template and template part. Each changed post is saved as a new revision,
 * so it can be undone. Nothing else of the content changes.
 *
 * ## OPTIONS
 *
 * [--dry-run]
 * : List what would change; change nothing.
 *
 * ## EXAMPLES
 *
 *     wp animando cleanup --dry-run
 *     wp animando cleanup
 *
 * @param array $args       Positional arguments (none).
 * @param array $assoc_args `dry-run`.
 */
function block_animator_cli_cleanup( $args, $assoc_args ) {
	$dry_run = ! empty( $assoc_args['dry-run'] );

	// Logged out, the search leaves out password-protected posts: run as an
	// administrator unless --user names one.
	if ( ! get_current_user_id() ) {
		$admins = get_users(
			[
				'role'   => 'administrator',
				'number' => 1,
				'fields' => 'ID',
			]
		);
		if ( $admins ) {
			wp_set_current_user( (int) $admins[0] );
		}
	}

	$totals = block_animator_cleanup_all(
		$dry_run,
		static function ( $batch ) use ( $dry_run ) {
			foreach ( $batch['posts'] as $post ) {
				$line = sprintf( '%s #%d "%s": %d', $post['type'], $post['id'], $post['title'], $post['blocks'] );
				if ( isset( $post['error'] ) ) {
					WP_CLI::warning( $line . ' — not saved: ' . $post['error'] );
				} else {
					WP_CLI::log( $line . ( $dry_run ? '' : ' — removed' ) );
				}
			}
		}
	);

	if ( 0 === $totals['posts'] ) {
		WP_CLI::success( 'No animations in the content.' );
	} elseif ( $dry_run ) {
		WP_CLI::success( sprintf( 'Dry run: %d blocks with animations in %d posts. Nothing changed.', $totals['blocks'], $totals['posts'] ) );
	} elseif ( $totals['errors'] ) {
		WP_CLI::error( sprintf( 'Animations removed from %d posts; %d could not be saved (see above).', $totals['posts'] - $totals['errors'], $totals['errors'] ) );
	} else {
		WP_CLI::success( sprintf( 'Animations removed from %d blocks in %d posts (each saved as a revision).', $totals['blocks'], $totals['posts'] ) );
	}
}

WP_CLI::add_command( 'animando cleanup', 'block_animator_cli_cleanup' );
// The command's name until 1.0.2: an alias, for scripts that use it.
WP_CLI::add_command( 'block-animator cleanup', 'block_animator_cli_cleanup' );
