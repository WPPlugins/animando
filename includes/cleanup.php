<?php
/**
 * "Remove all animations" (0.6.6): takes Block Animator's data out of the
 * site's content, so nothing is left behind when the plugin goes.
 *
 * Per post: the `blockAnimator` attribute leaves its block's comment, and
 * the classes `block-animate--this <block id>` (saveClasses.js) leave the
 * saved HTML and, where WordPress moved them after a deactivation, the
 * block's `className`. Nothing else of the post changes, byte for byte:
 * no `parse_blocks()` → `serialize_blocks()` round trip, which would
 * rewrite every block of the post (PHP prints an empty object `{}` as
 * `[]`, which other plugins' blocks may not repair the way `migrate()`
 * repairs ours, CQ-22). Each changed post is saved as a new revision, so
 * it can be undone.
 *
 * It runs in batches (large sites would time out in one request) from:
 * - Settings › Advanced › "Remove all animations" (REST, below);
 * - `wp animando cleanup [--dry-run]` (includes/cli.php; alias
 *   `wp block-animator cleanup`);
 * - uninstall.php, when "Delete all animation data when the plugin is
 *   uninstalled" is on (off by default).
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Posts per batch. */
const BLOCK_ANIMATOR_CLEANUP_BATCH = 20;

/**
 * Block comment delimiters: WordPress' own pattern (WP_Block_Parser::next_token()),
 * with the attributes' JSON as its own group.
 */
const BLOCK_ANIMATOR_BLOCK_COMMENT = '/<!--\s+(?P<closer>\/)?wp:(?P<namespace>[a-z][a-z0-9_-]*\/)?(?P<name>[a-z][a-z0-9_-]*)\s+(?:(?P<attrs>{(?:(?:[^}]+|}+(?=})|(?!}\s+\/?-->).)*+)?})\s+)?(?P<void>\/)?-->/s';

/**
 * The animator class as block comments hold it: WordPress writes `--` in
 * attributes as `\u002d\u002d` (serialize_block_attributes()), so a class
 * moved into `className` reads `block-animate\u002d\u002dthis` there (F1).
 */
const BLOCK_ANIMATOR_CLASS_IN_COMMENTS = 'block-animate\u002d\u002dthis';

// Content (pure: a string in, a string out).

/**
 * Whether a string may hold Block Animator's data: the attribute, or the
 * class as HTML or a block comment writes it.
 *
 * @param string $text Content, or a block's attributes.
 * @return bool
 */
function block_animator_cleanup_has_data( $text ) {
	foreach ( [ 'blockAnimator', 'block-animate--this', BLOCK_ANIMATOR_CLASS_IN_COMMENTS ] as $needle ) {
		if ( false !== strpos( $text, $needle ) ) {
			return true;
		}
	}
	return false;
}

/**
 * A class list without `block-animate--this` and the block id after it
 * (saveClasses.js always writes them together, in that order).
 *
 * @param string $classes Class list.
 * @return string The list, single-spaced; unchanged when it has no animator class.
 */
function block_animator_cleanup_classes( $classes ) {
	$list = preg_split( '/\s+/', trim( (string) $classes ), -1, PREG_SPLIT_NO_EMPTY );
	$i    = array_search( 'block-animate--this', $list, true );
	if ( false === $i ) {
		return $classes;
	}
	array_splice( $list, $i, 2 );
	return implode( ' ', $list );
}

/**
 * Block attributes as WordPress serializes them (serialize_block_attributes(),
 * repeated here so the pure helpers run without WordPress' block API).
 *
 * @param object $attributes Attributes.
 * @return string JSON.
 */
function block_animator_encode_block_attributes( $attributes ) {
	return strtr(
		(string) wp_json_encode( $attributes, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ),
		[
			'\\\\' => '\\u005c',
			'--'   => '\\u002d\\u002d',
			'<'    => '\\u003c',
			'>'    => '\\u003e',
			'&'    => '\\u0026',
			'\\"'  => '\\u0022',
		]
	);
}

/**
 * Remove Block Animator's data from post content.
 *
 * @param string $content Post content.
 * @return array{0: string, 1: int} The content and the number of blocks
 *                                  that had animation data (the attribute,
 *                                  or the classes alone).
 */
function block_animator_cleanup_content( $content ) {
	$content = (string) $content;
	if ( ! block_animator_cleanup_has_data( $content ) ) {
		return [ $content, 0 ];
	}

	// 1. Block comments: the attribute, and the classes in `className`.
	$comments = 0;
	$cleaned  = preg_replace_callback(
		BLOCK_ANIMATOR_BLOCK_COMMENT,
		static function ( $m ) use ( &$comments ) {
			$json = $m['attrs'] ?? '';
			if ( '' === $json || ! block_animator_cleanup_has_data( $json ) ) {
				return $m[0];
			}
			// Objects, not arrays: the block's other attributes keep their `{}`.
			$attrs = json_decode( $json );
			if ( ! is_object( $attrs ) ) {
				return $m[0];
			}
			// Attribute names in variables: camelCase, as blocks store them.
			$data    = 'blockAnimator';
			$class   = 'className';
			$changed = false;
			if ( property_exists( $attrs, $data ) ) {
				unset( $attrs->$data );
				$changed = true;
			}
			if ( isset( $attrs->$class ) && is_string( $attrs->$class ) ) {
				$classes = block_animator_cleanup_classes( $attrs->$class );
				if ( $classes !== $attrs->$class ) {
					$changed = true;
					if ( '' === $classes ) {
						unset( $attrs->$class );
					} else {
						$attrs->$class = $classes;
					}
				}
			}
			if ( ! $changed ) {
				return $m[0];
			}
			++$comments;
			$name = $m['namespace'] . $m['name'];
			$json = get_object_vars( $attrs ) ? block_animator_encode_block_attributes( $attrs ) . ' ' : '';
			return '<!-- wp:' . $name . ' ' . $json . ( empty( $m['void'] ) ? '' : '/' ) . '-->';
		},
		$content
	);
	if ( null === $cleaned ) {
		// PCRE gave up (backtracking limit): leave the post as it is.
		return [ $content, 0 ];
	}

	// 2. The saved HTML: only the `class` attributes that hold the classes.
	$html    = new WP_HTML_Tag_Processor( $cleaned );
	$classes = 0;
	while ( $html->next_tag() ) {
		$class = $html->get_attribute( 'class' );
		if ( ! is_string( $class ) || false === strpos( $class, 'block-animate--this' ) ) {
			continue;
		}
		$rest = block_animator_cleanup_classes( $class );
		if ( $rest === $class ) {
			continue;
		}
		++$classes;
		if ( '' === $rest ) {
			$html->remove_attribute( 'class' );
		} else {
			$html->set_attribute( 'class', $rest );
		}
	}

	return [ $html->get_updated_html(), max( $comments, $classes ) ];
}

// Posts.

/**
 * Every post type that may hold blocks: all of them but revisions (the
 * history: restoring one brings its animations back, as an undo should)
 * and attachments.
 *
 * @return string[]
 */
function block_animator_cleanup_post_types() {
	return array_values( array_diff( get_post_types(), [ 'revision', 'attachment' ] ) );
}

/**
 * Ids of the posts that hold animation data, in id order, after `$after`.
 * A search of `post_content` with the filters off, so search and language
 * plugins can't narrow it; ids only.
 *
 * @param int $after Last id already done.
 * @return int[]
 */
function block_animator_cleanup_find_posts( $after = 0 ) {
	$ids = [];
	// `block-animate`: the class as HTML and as block comments write it
	// (`--` or `\u002d\u002d`). A search can't hold the backslash: WordPress
	// strips it. block_animator_cleanup_content() tells them apart.
	foreach ( [ 'blockAnimator', 'block-animate' ] as $needle ) {
		$query = new WP_Query(
			[
				's'                      => $needle,
				'sentence'               => true,
				'search_columns'         => [ 'post_content' ],
				'post_type'              => block_animator_cleanup_post_types(),
				'post_status'            => array_values( array_diff( get_post_stati(), [ 'auto-draft', 'inherit' ] ) ),
				'fields'                 => 'ids',
				'posts_per_page'         => -1,
				'orderby'                => 'ID',
				'order'                  => 'ASC',
				// Other plugins' query filters (multilingual, search, access
				// rules) must not hide posts from the cleanup. A prepared
				// $wpdb query instead would fail the security lint
				// (DirectDatabaseQuery; `composer run lint:security`).
				'suppress_filters'       => true, // phpcs:ignore WordPressVIPMinimum.Performance.WPQueryParams.SuppressFilters_suppress_filters -- every post must be found, whatever other plugins filter (see above)
				'ignore_sticky_posts'    => true,
				'no_found_rows'          => true,
				'cache_results'          => false,
				'update_post_meta_cache' => false,
				'update_post_term_cache' => false,
			]
		);
		$ids = array_merge( $ids, array_map( 'intval', $query->posts ) );
	}//end foreach
	/**
	 * The posts "Remove all animations" goes through (internal: the e2e
	 * tests limit it to their own posts).
	 *
	 * @param int[] $ids Post ids.
	 */
	$ids = (array) apply_filters( 'block_animator_cleanup_post_ids', array_unique( $ids ) );
	$ids = array_values(
		array_filter(
			array_map( 'intval', $ids ),
			static function ( $id ) use ( $after ) {
				return $id > $after;
			}
		)
	);
	sort( $ids );
	return $ids;
}

/**
 * Where a listed post opens (Settings › Advanced links each one; user,
 * 2026-11-10, note 7.3): on the site when its type can be viewed, else its
 * editor (patterns, templates). '' when neither.
 *
 * @param WP_Post $post Post.
 * @return string URL.
 */
function block_animator_cleanup_post_url( $post ) {
	if ( is_post_type_viewable( $post->post_type ) ) {
		return (string) get_permalink( $post );
	}
	return (string) get_edit_post_link( $post, 'raw' );
}

/**
 * One post, cleaned (or only counted): the per-post part of a batch
 * (0.6.11: also "Remove animations" on one item of Find animations). The
 * caller turns KSES off around it when saving (see the batch).
 *
 * @param int  $id      Post id.
 * @param bool $dry_run Count only; change nothing.
 * @return array|null The row (`id`, `title`, `type`, `status`, `url`,
 *         `blocks`, `saved`; `error` when saving failed); null when there is
 *         no such post.
 */
function block_animator_cleanup_post( $id, $dry_run = false ) {
	$post = get_post( $id );
	if ( ! $post ) {
		return null;
	}
	[ $content, $blocks ] = block_animator_cleanup_content( $post->post_content );
	$row                  = [
		'id'     => (int) $id,
		'title'  => html_entity_decode( get_the_title( $post ), ENT_QUOTES, 'UTF-8' ),
		'type'   => $post->post_type,
		'status' => $post->post_status, // Settings lists published pages, sums up the rest (2026-11-11)
		'url'    => block_animator_cleanup_post_url( $post ),
		'blocks' => $blocks,
		'saved'  => false,
	];
	if ( ! $dry_run && $content !== $post->post_content ) {
		$result = wp_update_post(
			wp_slash(
				[
					'ID'           => (int) $id,
					'post_content' => $content,
				]
			),
			true
		);
		if ( is_wp_error( $result ) ) {
			$row['error'] = $result->get_error_message();
		} else {
			$row['saved'] = true;
		}
	}
	return $row;
}

/**
 * "Remove animations" on one item of Find animations (user, 2026-11-13;
 * 0.6.11): that post only, and only if the search finds it (a post with
 * animation data; not a revision, attachment or auto-draft). Saved as a
 * new revision, as in the full cleanup.
 *
 * @param int $id Post id.
 * @return array|null The row (block_animator_cleanup_post()); null when the
 *         search doesn't find that post.
 */
function block_animator_cleanup_one( $id ) {
	$id = (int) $id;
	if ( $id < 1 || ! in_array( $id, block_animator_cleanup_find_posts( $id - 1 ), true ) ) {
		return null;
	}
	$kses = false !== has_filter( 'content_save_pre', 'wp_filter_post_kses' );
	if ( $kses ) {
		kses_remove_filters();
	}
	try {
		return block_animator_cleanup_post( $id );
	} finally {
		if ( $kses ) {
			kses_init_filters();
		}
	}
}

/**
 * One batch: the next posts after `$after`, cleaned (or only counted).
 *
 * @param int  $after   Last id already done (0: start).
 * @param bool $dry_run Count only; change nothing.
 * @param int  $size    Posts per batch.
 * @return array{posts: array[], next: int|null, remaining: int} The posts
 *         of this batch (`id`, `title`, `type`, `status`, `url`, `blocks`, `saved`; `error`
 *         when saving failed), the `after` of the next batch (null: done),
 *         and how many posts with animations come after this batch.
 */
function block_animator_cleanup_batch( $after = 0, $dry_run = false, $size = BLOCK_ANIMATOR_CLEANUP_BATCH ) {
	$ids   = block_animator_cleanup_find_posts( (int) $after );
	$batch = array_slice( $ids, 0, max( 1, (int) $size ) );
	$posts = [];

	// Users without `unfiltered_html` (WP-CLI without --user, multisite
	// admins) would have the content filtered by KSES on save: the cleanup
	// only takes data out, so it saves the content as it is.
	$kses = false !== has_filter( 'content_save_pre', 'wp_filter_post_kses' );
	if ( $kses && ! $dry_run ) {
		kses_remove_filters();
	}
	try {
		foreach ( $batch as $id ) {
			$row = block_animator_cleanup_post( $id, $dry_run );
			if ( $row && $row['blocks'] > 0 ) {
				$posts[] = $row;
			}
		}
	} finally {
		if ( $kses && ! $dry_run ) {
			kses_init_filters();
		}
	}//end try

	$last = $batch ? end( $batch ) : null;
	return [
		'posts'     => $posts,
		'next'      => count( $ids ) > count( $batch ) ? $last : null,
		'remaining' => max( 0, count( $ids ) - count( $batch ) ),
	];
}

/**
 * Every batch, one after the other (uninstall, WP-CLI).
 *
 * @param bool          $dry_run  Count only.
 * @param callable|null $on_batch Called with each batch's result.
 * @return array{posts: int, blocks: int, errors: int} Totals.
 */
function block_animator_cleanup_all( $dry_run = false, $on_batch = null ) {
	$totals = [
		'posts'  => 0,
		'blocks' => 0,
		'errors' => 0,
	];
	$after  = 0;
	do {
		$result = block_animator_cleanup_batch( $after, $dry_run );
		foreach ( $result['posts'] as $post ) {
			++$totals['posts'];
			$totals['blocks'] += $post['blocks'];
			$totals['errors'] += isset( $post['error'] ) ? 1 : 0;
		}
		if ( $on_batch ) {
			call_user_func( $on_batch, $result );
		}
		$after = $result['next'];
	} while ( null !== $after );
	return $totals;
}

/**
 * Uninstall, per site (uninstall.php). One rule for all the plugin's data
 * (0.6.8): with "Delete all animation data when the plugin is uninstalled"
 * off (the default), nothing is deleted: the animations in the content, the
 * settings, the saved presets and the `uploads/block-animator` files stay,
 * so deleting and reinstalling the plugin (e.g. to update by hand) keeps
 * the site as it was. On: all of them are removed — the animations first
 * (the cleanup above, each changed post saved as a revision), then every
 * option (BLOCK_ANIMATOR_OPTIONS) and the files.
 *
 * @return bool Whether anything was deleted.
 */
function block_animator_uninstall_site() {
	if ( ! get_option( 'block_animator_delete_data_on_uninstall' ) ) {
		return false;
	}
	block_animator_cleanup_all();
	block_animator_delete_options(); // after the cleanup: it reads the settings

	$upload = wp_upload_dir( null, false );
	$dir    = trailingslashit( $upload['basedir'] ) . 'block-animator';
	if ( is_dir( $dir ) ) {
		foreach ( (array) glob( $dir . '/animator-*.json' ) as $file ) {
			wp_delete_file( $file );
		}
		@rmdir( $dir ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.WP.AlternativeFunctions.file_system_operations_rmdir -- removes it only if empty; a leftover folder is harmless
	}
	return true;
}

// REST: Settings › Advanced.

add_action( 'rest_api_init', 'block_animator_register_cleanup_route' );

/**
 * Whether the current user may remove all animations: administrators.
 *
 * @return bool
 */
function block_animator_can_cleanup() {
	return current_user_can( 'manage_options' );
}

/**
 * POST /cleanup (`{ after, dry_run }`): one batch; with `id` (0.6.11),
 * that post only (block_animator_cleanup_one()). Administrators only.
 */
function block_animator_register_cleanup_route() {
	register_rest_route(
		BLOCK_ANIMATOR_REST_NAMESPACE,
		'/cleanup',
		[
			'methods'             => 'POST',
			'callback'            => 'block_animator_rest_cleanup',
			'permission_callback' => 'block_animator_can_cleanup',
			'args'                => [
				'after'   => [
					'type'    => 'integer',
					'minimum' => 0,
					'default' => 0,
				],
				'dry_run' => [
					'type'    => 'boolean',
					'default' => false,
				],
				'id'      => [
					'type'    => 'integer',
					'minimum' => 1,
				],
			],
		]
	);
}

/**
 * POST /cleanup.
 *
 * @param WP_REST_Request $request Request.
 * @return array|WP_Error The batch (block_animator_cleanup_batch()); with
 *         `id`, a batch of that one post, or a 404 when the search doesn't
 *         find it.
 */
function block_animator_rest_cleanup( $request ) {
	if ( null !== $request['id'] ) {
		$row = block_animator_cleanup_one( (int) $request['id'] );
		if ( ! $row ) {
			return new WP_Error( 'block_animator_not_found', __( 'This post has no animations to remove.', 'animando' ), [ 'status' => 404 ] );
		}
		return [
			'posts'     => [ $row ],
			'next'      => null,
			'remaining' => 0,
		];
	}
	return block_animator_cleanup_batch( (int) $request['after'], (bool) $request['dry_run'] );
}
