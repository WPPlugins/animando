<?php
/**
 * Per block type: compatibility status, triggers and the allowed list (options of Settings › Block Animator, with the config
 * defaults).
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Compatibility status of a block type, shown in Settings › Block Animator
 * (icon + note). From config `blockStatus` (kept in sync with
 * docs/TESTING.md and the compatibility spreadsheet), filter
 * `block_animator_block_status`; blocks not listed are "untested".
 * Icons: includes/status-icons.php.
 */
const BLOCK_ANIMATOR_BLOCK_STATUSES = [ 'compatible', 'suggestion', 'limited', 'incompatible', 'untested' ];

/**
 * Compatibility status of a block type.
 *
 * @param string $block_name Block name.
 * @return array{status: string, note: string} Status (BLOCK_ANIMATOR_BLOCK_STATUSES) and
 *                                             a short note for users.
 */
function block_animator_get_block_status( $block_name ) {
	static $all = null;
	if ( $all === null ) {
		/**
		 * Compatibility status per block type, shown in Settings. Block
		 * plugins can declare theirs.
		 *
		 * @param array<string, array{status: string, note?: string}> $all
		 *        Block name => status (compatible, suggestion, limited,
		 *        incompatible, untested) and an optional note.
		 */
		$all = apply_filters( 'block_animator_block_status', block_animator_get_settings_config()['blockStatus'] );
		$all = is_array( $all ) ? $all : [];
	}
	$entry  = isset( $all[ $block_name ] ) && is_array( $all[ $block_name ] ) ? $all[ $block_name ] : [];
	$status = $entry['status'] ?? 'untested';
	return [
		'status' => in_array( $status, BLOCK_ANIMATOR_BLOCK_STATUSES, true ) ? $status : 'untested',
		'note'   => is_string( $entry['note'] ?? null ) ? $entry['note'] : '',
	];
}

/**
 * The status Settings shows for a block type: block_animator_get_block_status(),
 * but "untested" when the installed plugin has another major version than
 * the tested one (user, 2026-11-10). Incompatible blocks stay incompatible:
 * that status locks them, and the site (where the installed version isn't
 * read) must lock the same blocks.
 *
 * @param string $block_name Block name.
 * @return array{status: string, note: string}
 */
function block_animator_get_shown_block_status( $block_name ) {
	$status = block_animator_get_block_status( $block_name );
	if ( in_array( $status['status'], [ 'compatible', 'suggestion', 'limited' ], true ) && block_animator_major_version_differs( $block_name ) ) {
		$status['status'] = 'untested';
	}
	return $status;
}

/**
 * The text of a block type's info tip in Settings › Blocks: its compatibility
 * note, after a sentence saying why a trigger is off by default when the
 * note doesn't say it (F5, full test 2026-11-10: Essential Blocks' form
 * fields had Click off and no tip). A block whose Click is off by inference
 * (COMPAT-10) says so first: the tip holds it since the second UI review
 * (user, 2026-11-11), where it had a line of its own.
 *
 * @param string $block_name Block name.
 * @return string Text, or '' for no tip.
 */
function block_animator_get_block_tip( $block_name ) {
	$note = block_animator_get_block_status( $block_name )['note'];
	if ( block_animator_has_inferred_triggers( $block_name ) ) {
		return trim( __( 'Click off by default: inferred from the block’s own scripts, not tested.', 'animando' ) . ' ' . $note );
	}
	if ( preg_match( '/\b(Click|Hover)\b[^.:]*\boff\b/', $note ) ) {
		return $note;
	}
	$off  = array_diff( [ 'click', 'hover' ], block_animator_get_default_block_triggers( $block_name ) );
	$why  = [
		'click' => __( 'Click is off: the block takes clicks itself.', 'animando' ),
		'hover' => __( 'Hover is off: the block reacts to the pointer itself.', 'animando' ),
		'both'  => __( 'Click and Hover are off: the block reacts to clicks and to the pointer itself.', 'animando' ),
	];
	$text = count( $off ) === 2 ? $why['both'] : ( $off ? $why[ reset( $off ) ] : '' );
	return trim( $text . ' ' . $note );
}

/**
 * Whether blocks marked "incompatible" can be enabled (Settings, advanced).
 *
 * @return bool
 */
function block_animator_allows_incompatible() {
	return (bool) get_option( 'block_animator_allow_incompatible', false );
}

/**
 * Whether a block type is locked in Settings: hard-denied (always: saving
 * drops it, block_animator_apply_hard_deny()), or marked incompatible
 * while the advanced option is off.
 *
 * @param string $block_name Block name.
 * @return bool
 */
function block_animator_is_locked_block( $block_name ) {
	if ( block_animator_is_hard_denied_block( $block_name ) ) {
		return true;
	}
	return block_animator_get_block_status( $block_name )['status'] === 'incompatible' && ! block_animator_allows_incompatible();
}

/**
 * Whether "Allow blocks marked incompatible" can unlock any of these
 * blocks: one marked incompatible and not hard-denied. None on a stock
 * install (every block the config marks incompatible is hard-denied);
 * `block_animator_block_status` can add some (0.6.8).
 *
 * @param string[] $block_names Block names.
 * @return bool
 */
function block_animator_has_unlockable_blocks( $block_names ) {
	foreach ( $block_names as $name ) {
		if ( block_animator_get_block_status( $name )['status'] === 'incompatible' && ! block_animator_is_hard_denied_block( $name ) ) {
			return true;
		}
	}
	return false;
}

/**
 * Keep known trigger types, in the schema's order (block_animator_get_trigger_types()).
 *
 * @param mixed $triggers Trigger types.
 * @return string[]
 */
function block_animator_sanitize_trigger_list( $triggers ) {
	$triggers = is_array( $triggers ) ? array_filter( $triggers, 'is_string' ) : [];
	return array_values( array_intersect( block_animator_get_trigger_types(), $triggers ) );
}

/**
 * Default triggers named by the config `blockTriggers` and the filter.
 *
 * @return array<string, mixed> Block name => trigger list.
 */
function block_animator_get_declared_block_triggers() {
	static $defaults = null;
	if ( $defaults === null ) {
		/**
		 * Default triggers per block type, for blocks that react to clicks or
		 * hovers themselves. The admin can still change them in
		 * Settings › Block Animator. A block named here never gets an
		 * inferred default (COMPAT-10).
		 *
		 * @param array<string, string[]> $defaults Block name => allowed triggers
		 *                                          ('load', 'click', 'hover').
		 */
		$defaults = apply_filters( 'block_animator_default_block_triggers', block_animator_get_settings_config()['blockTriggers'] );
		$defaults = is_array( $defaults ) ? $defaults : [];
	}
	return $defaults;
}

/**
 * COMPAT-10 (0.6.6): whether a block type seems to handle clicks itself,
 * from its registration: a script for the site (`viewScript`,
 * `viewScriptModule`) or the Interactivity API (`supports.interactivity`
 * `true` or `{ interactive: true }`; `{ clientNavigation: true }` alone
 * only says it survives client-side navigation). A guess, never a block:
 * no name-based rules (ROADMAP › Decisions).
 *
 * Third-party blocks only (0.6.6, user test): core blocks keep their
 * config defaults, which the compatibility runs test. Image, Search, File,
 * Query and Navigation declare the Interactivity API, yet Image works with
 * Click. A scope by namespace, not a rule per block name.
 *
 * @param string $block_name Block name.
 * @return bool
 */
function block_animator_block_handles_clicks( $block_name ) {
	if ( 0 === strpos( $block_name, 'core/' ) ) {
		return false;
	}
	$type = WP_Block_Type_Registry::get_instance()->get_registered( $block_name );
	if ( ! $type ) {
		return false;
	}
	if ( ! empty( $type->view_script_handles ) || ! empty( $type->view_script_module_ids ) ) {
		return true;
	}
	$interactivity = is_array( $type->supports ) ? ( $type->supports['interactivity'] ?? false ) : false;
	return true === $interactivity || ( is_array( $interactivity ) && ! empty( $interactivity['interactive'] ) );
}

/**
 * Whether a block type's default triggers are inferred (COMPAT-10): the
 * config and the filter don't name it, and it seems to handle clicks
 * itself. Settings marks them "inferred, not tested".
 *
 * @param string $block_name Block name.
 * @return bool
 */
function block_animator_has_inferred_triggers( $block_name ) {
	return ! isset( block_animator_get_declared_block_triggers()[ $block_name ] ) && block_animator_block_handles_clicks( $block_name );
}

/**
 * Default triggers of a block type: config `blockTriggers`, then the filter;
 * else all triggers, without Click when the block seems to handle clicks
 * itself (COMPAT-10).
 *
 * @param string $block_name Block name.
 * @return string[]
 */
function block_animator_get_default_block_triggers( $block_name ) {
	$declared = block_animator_get_declared_block_triggers();
	if ( isset( $declared[ $block_name ] ) ) {
		return block_animator_sanitize_trigger_list( $declared[ $block_name ] );
	}
	$all = block_animator_get_trigger_types();
	return block_animator_block_handles_clicks( $block_name ) ? array_values( array_diff( $all, [ 'click' ] ) ) : $all;
}

/**
 * Triggers allowed for a block type: the saved choice, or the default.
 *
 * @param string $block_name Block name.
 * @return string[]
 */
function block_animator_get_block_triggers( $block_name ) {
	$saved = get_option( 'block_animator_block_triggers', [] );
	if ( is_array( $saved ) && isset( $saved[ $block_name ] ) && is_array( $saved[ $block_name ] ) ) {
		return block_animator_sanitize_trigger_list( $saved[ $block_name ] );
	}
	return block_animator_get_default_block_triggers( $block_name );
}

/**
 * What an option saved for blocks Settings doesn't list now (their plugin is
 * inactive). A save of the Blocks tab changes listed blocks only, whichever
 * way it arrives, so these stay until "Reset to defaults" or the uninstall.
 * Hard-denied blocks are left out; a block its plugin's integration denies
 * can't be told while that plugin is off, so the allowed list checks again
 * on reading (block_animator_get_allowed_blocks()).
 *
 * @param string $option Option holding block name => value.
 * @return array<string, mixed> Block name => saved value.
 */
function block_animator_saved_entries_of_unlisted_blocks( $option ) {
	$saved = get_option( $option, [] );
	if ( ! is_array( $saved ) ) {
		return [];
	}
	$listed = block_animator_get_known_block_types();
	$kept   = [];
	foreach ( $saved as $name => $value ) {
		if ( is_string( $name ) && ! isset( $listed[ $name ] ) && ! block_animator_is_hard_denied_block( $name ) ) {
			$kept[ $name ] = $value;
		}
	}
	return $kept;
}

/**
 * Sanitize the triggers posted by the settings page. Only choices that differ
 * from the block's default are stored, so later default changes (config,
 * filter) still apply to untouched blocks. Only listed blocks change
 * (block_animator_saved_entries_of_unlisted_blocks()).
 *
 * @param mixed $values Block name => trigger list.
 * @return array<string, string[]>
 */
function block_animator_sanitize_block_triggers( $values ) {
	$out = [];
	foreach ( block_animator_saved_entries_of_unlisted_blocks( 'block_animator_block_triggers' ) as $name => $triggers ) {
		$out[ $name ] = block_animator_sanitize_trigger_list( $triggers );
	}
	if ( ! is_array( $values ) ) {
		return $out;
	}
	$listed = block_animator_get_known_block_types();
	foreach ( $values as $name => $triggers ) {
		$name = sanitize_text_field( (string) $name );
		if ( ! isset( $listed[ $name ] ) || block_animator_is_hard_denied_block( $name ) ) {
			continue;
		}
		$triggers = block_animator_sanitize_trigger_list( $triggers );
		if ( $triggers !== block_animator_get_default_block_triggers( $name ) ) {
			$out[ $name ] = $triggers;
		}
	}
	return $out;
}

/**
 * Get allowed blocks from option
 */
function block_animator_get_allowed_blocks_option() {
	return block_animator_get_allowed_blocks()['list'];
}

/**
 * Allowed block types, as a list and as a set (name => index) for lookups.
 * Called for every rendered block (block_animator_is_animatable_block()), so it is
 * computed once per request, and again only when an option it reads changes.
 *
 * @return array{list: string[], set: array<string, int>}
 */
function block_animator_get_allowed_blocks() {
	static $cache = null;

	// null = option never saved (or was deleted by Reset)
	$raw = get_option( 'block_animator_allowed_blocks', null );
	$key = [ $raw, block_animator_allows_incompatible() ];
	if ( $cache !== null && $cache['key'] === $key ) {
		return $cache;
	}

	// Never saved: the JSON defaults. Saved (even empty): respect it.
	$allowed = is_null( $raw )
		? block_animator_get_default_allowed_blocks_from_json()
		: block_animator_apply_hard_deny( is_array( $raw ) ? $raw : [] );

	// Blocks marked incompatible stay off unless the advanced option allows
	// them (also when they come from the defaults).
	$list = array_values(
		array_filter(
			$allowed,
			static function ( $name ) {
				return ! block_animator_is_locked_block( $name );
			}
		)
	);

	$cache = [
		'key'  => $key,
		'list' => $list,
		'set'  => array_flip( $list ),
	];
	return $cache;
}

/**
 * Sanitize allowed blocks (and enforce hard deny). Only listed blocks change
 * (block_animator_saved_entries_of_unlisted_blocks()): none ticked means
 * none of them.
 *
 * @param mixed $values Block names posted by the settings page.
 * @return string[]
 */
function block_animator_sanitize_allowed_blocks( $values ) {
	$listed = block_animator_get_known_block_types();
	$posted = array_filter(
		is_array( $values ) ? $values : [],
		static function ( $name ) use ( $listed ) {
			return is_string( $name ) && isset( $listed[ $name ] );
		}
	);
	$saved  = get_option( 'block_animator_allowed_blocks', [] );
	$kept   = array_filter(
		is_array( $saved ) ? $saved : [],
		static function ( $name ) use ( $listed ) {
			return is_string( $name ) && ! isset( $listed[ $name ] );
		}
	);
	// block_animator_apply_hard_deny() also sanitizes, drops empties and duplicates.
	return block_animator_apply_hard_deny( array_merge( $posted, $kept ) );
}

/**
 * Whether blocks of this type can be animated: allowed in the settings and
 * not hard-denied.
 *
 * @param string $block_name Block name.
 * @return bool
 */
function block_animator_is_animatable_block( $block_name ) {
	// The allowed list never contains hard-denied blocks (block_animator_apply_hard_deny()).
	return $block_name !== '' && isset( block_animator_get_allowed_blocks()['set'][ $block_name ] );
}

/**
 * The default allowed blocks: every block type whose status is "compatible"
 * or "suggestion", core's (config/block-animator-settings.json) and those of
 * the active integrated plugins alike (user, 2026-11-10, note 7.14; core too
 * since F8, 2026-11-11, which replaced core's fixed list of 17). Limited,
 * untested and incompatible ones stay off; hard-denied blocks never count.
 * Only while the Blocks tab was never saved: a plugin activated later adds
 * its blocks, and "Reset to defaults" or the uninstall bring this back.
 *
 * @return string[] Block names.
 */
function block_animator_get_default_allowed_blocks_from_json() {
	$blocks = [];
	foreach ( array_keys( (array) block_animator_get_settings_config()['blockStatus'] ) as $name ) {
		if ( in_array( block_animator_get_block_status( (string) $name )['status'], [ 'compatible', 'suggestion' ], true ) ) {
			$blocks[] = (string) $name;
		}
	}
	return block_animator_apply_hard_deny( $blocks );
}

/**
 * Register the `blockAnimator` attribute in PHP too (B30). The editor
 * registers it in JavaScript, but server-rendered blocks preview through
 * the REST block renderer, which checks attributes against the PHP block
 * type: without this, an animated Breadcrumbs or Archives showed "Error:
 * [object Object]" in the editor.
 *
 * Every block that isn't hard-denied, not only the allowed ones: a block
 * animated before its type was turned off in Settings keeps its data, and
 * its preview must still work.
 *
 * @param array  $args       Block type arguments.
 * @param string $block_name Block name.
 * @return array
 */
function block_animator_register_block_attribute( $args, $block_name ) {
	if ( ! is_array( $args ) || ! is_string( $block_name ) || block_animator_is_hard_denied_block( $block_name ) ) {
		return $args;
	}
	$attributes = isset( $args['attributes'] ) && is_array( $args['attributes'] ) ? $args['attributes'] : [];
	if ( ! isset( $attributes['blockAnimator'] ) ) {
		$attributes['blockAnimator'] = [ 'type' => 'object' ];
	}
	$args['attributes'] = $attributes;
	return $args;
}
add_filter( 'register_block_type_args', 'block_animator_register_block_attribute', 10, 2 );

/**
 * The block types Settings lists: the server's registry, plus the blocks
 * an active integration names as registered only in JavaScript
 * (`jsOnlyBlocks`, 0.6.9; Spectra registers most of its blocks in its
 * editor script only). Those get an object with `name`, `title` and
 * `js_only`; the editor and render_block() work by block name, so they
 * can be animated like the others.
 *
 * @return array<string, object> Block name => block type (or its stand-in).
 */
function block_animator_get_known_block_types() {
	$types = class_exists( 'WP_Block_Type_Registry' ) ? WP_Block_Type_Registry::get_instance()->get_all_registered() : [];
	foreach ( block_animator_get_integrations() as $integration ) {
		foreach ( (array) ( $integration['jsOnlyBlocks'] ?? [] ) as $name => $title ) {
			if ( is_string( $name ) && is_string( $title ) && ! isset( $types[ $name ] ) ) {
				$types[ $name ] = (object) [
					'name'    => $name,
					'title'   => $title,
					'js_only' => true,
				];
			}
		}
	}
	return $types;
}

/**
 * Block types listed in Settings that are turned off there but could be
 * turned on (not hard-denied, not locked as incompatible): the editor's
 * sidebar points to Settings for them, and says "can't be animated" for
 * the others (0.6.1).
 *
 * @return string[] Block names.
 */
function block_animator_get_blocks_off_in_settings() {
	$allowed = block_animator_get_allowed_blocks()['set'];
	$off     = [];
	foreach ( array_keys( block_animator_get_known_block_types() ) as $name ) {
		if ( ! isset( $allowed[ $name ] ) && ! block_animator_is_hard_denied_block( $name ) && ! block_animator_is_locked_block( $name ) ) {
			$off[] = $name;
		}
	}
	return $off;
}
