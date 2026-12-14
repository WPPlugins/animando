<?php
/**
 * Saved presets (0.6.5; spec: docs/ROADMAP.md › 0.6.5): presets saved from
 * the editor's Keyframes tab ("Save as preset…") and the presets hidden in
 * Settings › Presets. Two options (includes/options.php), changed only
 * through the REST routes below, by administrators (`manage_options`);
 * every editor uses the presets (includes/assets.php prints them).
 *
 * A saved preset: `{ id, name, from, keyframes }`, the Keyframes tab
 * without ids (src/shared/savedPresets.js). It's sanitized on save: known
 * properties with their own units, numbers within the limits at use
 * (CQ-17), seconds within `maxSeconds`, known starting modes.
 *
 * Nothing here touches post content: animations hold their preset's
 * keyframes, so deleting a preset changes nothing on the site.
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Saved preset ids start with this (src/shared/savedPresets.js SAVED_PRESET_PREFIX). */
const BLOCK_ANIMATOR_SAVED_PRESET_PREFIX = 'saved-';

/** Longest preset name (src/editor/components/animation/SavePresetModal.js). */
const BLOCK_ANIMATOR_PRESET_NAME_MAX_LENGTH = 60;

/**
 * The model of a preset saved since 0.6.12 (src/shared/savedPresets.js
 * SAVED_PRESET_MODEL): its keyframes may leave a property out, which then
 * passes through (rule 3). The option had no version: a preset without
 * `model` was saved before, and the editor fills its gaps with the
 * defaults it played.
 */
const BLOCK_ANIMATOR_SAVED_PRESET_MODEL = 3;

/** Most saved presets a site keeps. */
const BLOCK_ANIMATOR_MAX_SAVED_PRESETS = 100;

/** Most keyframes in a saved preset. */
const BLOCK_ANIMATOR_PRESET_MAX_KEYFRAMES = 50;

/** Add-on data (`ext`, CQ-65) kept per saved keyframe: at most this much JSON. */
const BLOCK_ANIMATOR_EXT_MAX_BYTES = 16384;

/**
 * Built-in presets, in list order (src/shared/presets.js; a Jest test keeps
 * both lists the same). Settings › Presets hides them by name.
 */
const BLOCK_ANIMATOR_BUILT_IN_PRESETS = [
	'fadeIn',
	'fadeInUp',
	'fadeInDown',
	'fadeInLeft',
	'fadeInRight',
	'zoomIn',
	'zoomOut',
	'slideInUp',
	'slideInDown',
	'slideInLeft',
	'slideInRight',
	'flipX',
	'flipY',
	'rotateIn',
	'spin',
	'pulse',
	'shake',
	'bounce',
];

/** REST namespace of the plugin. */
const BLOCK_ANIMATOR_REST_NAMESPACE = 'block-animator/v1';

// Sanitizing.

/**
 * A preset name: plain text, trimmed, at most
 * BLOCK_ANIMATOR_PRESET_NAME_MAX_LENGTH characters.
 *
 * @param mixed $name Name.
 * @return string Name ('' when unusable).
 */
function block_animator_sanitize_preset_name( $name ) {
	if ( ! is_string( $name ) ) {
		return '';
	}
	$name = trim( sanitize_text_field( $name ) );
	return function_exists( 'mb_substr' ) ? mb_substr( $name, 0, BLOCK_ANIMATOR_PRESET_NAME_MAX_LENGTH ) : substr( $name, 0, BLOCK_ANIMATOR_PRESET_NAME_MAX_LENGTH );
}

/**
 * A number for the stored data: an int when whole, else at most four
 * decimals.
 *
 * @param float $value Number.
 * @return int|float
 */
function block_animator_preset_number( $value ) {
	$value = round( (float) $value, 4 );
	return floor( $value ) === $value && abs( $value ) < PHP_INT_MAX ? (int) $value : $value;
}

/**
 * Seconds: a number from 0 to `maxSeconds` (config/schema.json).
 *
 * @param mixed $seconds Seconds.
 * @return int|float
 */
function block_animator_sanitize_preset_seconds( $seconds ) {
	$max = block_animator_get_schema()['limitsAtUse']['maxSeconds'];
	return is_numeric( $seconds ) ? block_animator_preset_number( min( $max, max( 0, (float) $seconds ) ) ) : 0;
}

/**
 * Animation values: known properties only, each a number with one of the
 * property's units (config/schema.json), within the limits at use (CQ-17).
 * Anything else is left out.
 *
 * @param mixed $values `{ key: { value, unit } }`.
 * @return array<string, array{value: int|float, unit: string}>
 */
function block_animator_sanitize_preset_values( $values ) {
	$properties = block_animator_get_schema()['properties'];
	$clean      = [];
	foreach ( is_array( $values ) ? $values : [] as $key => $val ) {
		$unit = is_array( $val ) ? ( $val['unit'] ?? '' ) : null;
		if (
			! isset( $properties[ $key ] )
			|| ! is_array( $val )
			|| ! isset( $val['value'] )
			|| ! is_numeric( $val['value'] )
			|| ! is_string( $unit )
			|| ! in_array( $unit, (array) ( $properties[ $key ]['units'] ?? [] ), true )
		) {
			continue;
		}
		$clean[ $key ] = [
			'value' => block_animator_preset_number( block_animator_limit_value( $properties[ $key ], (float) $val['value'], $unit ) ),
			'unit'  => $unit,
		];
	}
	return $clean;
}

/**
 * An ease name (src/shared/easings.js), e.g. `power2.out`, `back.out(2)`,
 * `none`. Names the runtime doesn't know play its fallback ease.
 *
 * @param mixed $ease Ease.
 * @return string Ease ('none' when unusable).
 */
function block_animator_sanitize_preset_ease( $ease ) {
	return is_string( $ease ) && preg_match( '/^[a-z][a-z0-9]*(\.(in|out|inOut))?(\([0-9.]{1,6}\))?$/i', $ease ) ? $ease : 'none';
}

/**
 * Add-on data (CQ-65): `ext` of a keyframe, `{ [addon]: { … } }`. The free
 * plugin keeps it and never reads inside it; only its shape is checked:
 * add-on names of lowercase letters, digits, `-` and `_`, each with an
 * object. At most BLOCK_ANIMATOR_EXT_MAX_BYTES of JSON (the saved presets
 * option is loaded on every editor and site page).
 *
 * @param mixed $ext `ext` as sent (decoded JSON: arrays).
 * @return object|null Null when there is nothing to keep.
 */
function block_animator_sanitize_ext( $ext ) {
	if ( ! is_array( $ext ) ) {
		return null;
	}
	$clean = [];
	foreach ( $ext as $addon => $data ) {
		if ( is_string( $addon ) && preg_match( '/^[a-z0-9_-]{1,40}$/', $addon ) && is_array( $data ) ) {
			// (object): `{}` in JSON when empty, as the editor stores it.
			$clean[ $addon ] = [] === $data ? (object) [] : $data;
		}
	}
	if ( strlen( (string) wp_json_encode( $clean ) ) > BLOCK_ANIMATOR_EXT_MAX_BYTES ) {
		return null;
	}
	return (object) $clean;
}

/**
 * The motion of a preset: starting point and keyframes, cleaned.
 *
 * @param mixed $data `{ from, keyframes }`.
 * @return array{from: array, keyframes: array}|null Null without keyframes.
 */
function block_animator_sanitize_preset_motion( $data ) {
	$keyframes = is_array( $data['keyframes'] ?? null ) ? array_values( $data['keyframes'] ) : [];
	$keyframes = array_slice( array_filter( $keyframes, 'is_array' ), 0, BLOCK_ANIMATOR_PRESET_MAX_KEYFRAMES );
	if ( ! $keyframes ) {
		return null;
	}
	$mode = $data['from']['mode'] ?? 'default';
	$mode = in_array( $mode, [ 'default', 'custom', 'previous' ], true ) ? $mode : 'default';
	return [
		'from'      => [
			'mode'   => $mode,
			// (object): `{}` in JSON, as the editor stores empty values.
			'values' => (object) ( 'custom' === $mode ? block_animator_sanitize_preset_values( $data['from']['values'] ?? [] ) : [] ),
		],
		'keyframes' => array_map(
			static function ( $kf ) {
				$clean = [
					'duration' => block_animator_sanitize_preset_seconds( $kf['duration'] ?? 0 ),
					'delay'    => block_animator_sanitize_preset_seconds( $kf['delay'] ?? 0 ),
					'ease'     => block_animator_sanitize_preset_ease( $kf['ease'] ?? 'none' ),
					'values'   => (object) block_animator_sanitize_preset_values( $kf['values'] ?? [] ),
				];
				// Add-on data (CQ-65): kept, not read.
				$ext = block_animator_sanitize_ext( $kf['ext'] ?? null );
				if ( null !== $ext ) {
					$clean['ext'] = $ext;
				}
				return $clean;
			},
			array_values( $keyframes )
		),
	];
}

/**
 * The saved presets option: a list of valid presets with unique ids and
 * names, at most BLOCK_ANIMATOR_MAX_SAVED_PRESETS.
 *
 * @param mixed $presets Saved presets.
 * @return array[]
 */
function block_animator_sanitize_saved_presets( $presets ) {
	$clean = [];
	$names = [];
	foreach ( is_array( $presets ) ? $presets : [] as $preset ) {
		$preset = json_decode( (string) wp_json_encode( $preset ), true ); // stdClass values → arrays
		$id     = $preset['id'] ?? '';
		$name   = block_animator_sanitize_preset_name( $preset['name'] ?? '' );
		$motion = block_animator_sanitize_preset_motion( $preset );
		if (
			! is_string( $id )
			|| ! preg_match( '/^' . BLOCK_ANIMATOR_SAVED_PRESET_PREFIX . '[a-z0-9]{1,32}$/', $id )
			|| isset( $clean[ $id ] )
			|| '' === $name
			|| isset( $names[ strtolower( $name ) ] )
			|| null === $motion
		) {
			continue;
		}
		$clean[ $id ] = [
			'id'   => $id,
			'name' => $name,
		] + $motion;
		// Kept only as it was written (0.6.12): anything else is an older preset.
		if ( BLOCK_ANIMATOR_SAVED_PRESET_MODEL === ( $preset['model'] ?? null ) ) {
			$clean[ $id ]['model'] = BLOCK_ANIMATOR_SAVED_PRESET_MODEL;
		}
		$names[ strtolower( $name ) ] = true;
	}//end foreach
	return array_slice( array_values( $clean ), 0, BLOCK_ANIMATOR_MAX_SAVED_PRESETS );
}

/**
 * Every preset name, in the editor's order: saved presets (their ids)
 * first, then the built-ins.
 *
 * @param array[]|null $saved Saved presets (default: the saved option).
 * @return string[]
 */
function block_animator_get_preset_names( $saved = null ) {
	$saved = null === $saved ? block_animator_get_saved_presets() : $saved;
	return array_merge( array_column( $saved, 'id' ), BLOCK_ANIMATOR_BUILT_IN_PRESETS );
}

/**
 * The hidden presets option (0.6.5: built-in names and saved preset ids):
 * known names only, in the editor's order; at least one preset, built-in
 * or saved, stays visible (else the first one is shown again).
 *
 * @param mixed    $names Preset names.
 * @param string[] $known Every preset name (default: block_animator_get_preset_names()).
 * @return string[]
 */
function block_animator_sanitize_hidden_presets( $names, $known = null ) {
	$known  = null === $known ? block_animator_get_preset_names() : $known;
	$hidden = array_values( array_intersect( $known, is_array( $names ) ? $names : [] ) );
	if ( $hidden && count( $hidden ) >= count( $known ) ) {
		array_shift( $hidden );
	}
	return $hidden;
}

// Reading.

/**
 * Saved presets, as the editor and Settings use them.
 *
 * @return array[]
 */
function block_animator_get_saved_presets() {
	return block_animator_sanitize_saved_presets( get_option( 'block_animator_saved_presets', [] ) );
}

/**
 * Presets hidden in Settings › Presets (built-in names, saved ids). A
 * deleted saved preset leaves the list by itself.
 *
 * @return string[]
 */
function block_animator_get_hidden_presets() {
	return block_animator_sanitize_hidden_presets( get_option( 'block_animator_hidden_presets', [] ) );
}

/**
 * Whether the current user may save and manage presets: administrators.
 *
 * @return bool
 */
function block_animator_can_manage_presets() {
	return current_user_can( 'manage_options' );
}

// Changes (pure: list in, list or WP_Error out; the REST callbacks save).

/**
 * Whether a name is used by another saved preset (case-insensitive).
 *
 * @param array[] $presets Saved presets.
 * @param string  $name    Name.
 * @param string  $except  Id of the preset being renamed.
 * @return bool
 */
function block_animator_preset_name_taken( array $presets, $name, $except = '' ) {
	foreach ( $presets as $preset ) {
		if ( $preset['id'] !== $except && strtolower( $preset['name'] ) === strtolower( $name ) ) {
			return true;
		}
	}
	return false;
}

/**
 * Add a preset.
 *
 * @param array[] $presets Saved presets.
 * @param array   $data    `{ name, from, keyframes }` from the editor.
 * @return array{0: array[], 1: array}|WP_Error The new list and the new
 *         preset, or why it can't be saved.
 */
function block_animator_add_saved_preset( array $presets, array $data ) {
	$name   = block_animator_sanitize_preset_name( $data['name'] ?? '' );
	$motion = block_animator_sanitize_preset_motion( $data );
	if ( '' === $name ) {
		return new WP_Error( 'block_animator_preset_name', __( 'Give the preset a name.', 'animando' ), [ 'status' => 400 ] );
	}
	if ( null === $motion ) {
		return new WP_Error( 'block_animator_preset_empty', __( 'This animation has no keyframes to save.', 'animando' ), [ 'status' => 400 ] );
	}
	if ( block_animator_preset_name_taken( $presets, $name ) ) {
		return new WP_Error( 'block_animator_preset_name_taken', __( 'A preset with this name already exists.', 'animando' ), [ 'status' => 409 ] );
	}
	if ( count( $presets ) >= BLOCK_ANIMATOR_MAX_SAVED_PRESETS ) {
		return new WP_Error(
			'block_animator_preset_limit',
			/* translators: %d: the most presets a site keeps. */
			sprintf( __( 'This site already has %d saved presets: delete one in Settings › Animando first.', 'animando' ), BLOCK_ANIMATOR_MAX_SAVED_PRESETS ),
			[ 'status' => 409 ]
		);
	}
	$ids = wp_list_pluck( $presets, 'id' );
	do {
		$id = BLOCK_ANIMATOR_SAVED_PRESET_PREFIX . strtolower( wp_generate_password( 8, false ) );
	} while ( in_array( $id, $ids, true ) );

	$preset = [
		'id'   => $id,
		'name' => $name,
	] + $motion + [ 'model' => BLOCK_ANIMATOR_SAVED_PRESET_MODEL ];
	return [ array_merge( $presets, [ $preset ] ), $preset ];
}

/**
 * Rename a preset.
 *
 * @param array[] $presets Saved presets.
 * @param string  $id      Preset id.
 * @param mixed   $name    New name.
 * @return array[]|WP_Error The new list, or why it can't be renamed.
 */
function block_animator_rename_saved_preset( array $presets, $id, $name ) {
	$name = block_animator_sanitize_preset_name( $name );
	if ( ! in_array( $id, wp_list_pluck( $presets, 'id' ), true ) ) {
		return new WP_Error( 'block_animator_preset_missing', __( 'This preset no longer exists.', 'animando' ), [ 'status' => 404 ] );
	}
	if ( '' === $name ) {
		return new WP_Error( 'block_animator_preset_name', __( 'Give the preset a name.', 'animando' ), [ 'status' => 400 ] );
	}
	if ( block_animator_preset_name_taken( $presets, $name, $id ) ) {
		return new WP_Error( 'block_animator_preset_name_taken', __( 'A preset with this name already exists.', 'animando' ), [ 'status' => 409 ] );
	}
	return array_map(
		static function ( $preset ) use ( $id, $name ) {
			return $preset['id'] === $id ? array_merge( $preset, [ 'name' => $name ] ) : $preset;
		},
		$presets
	);
}

/**
 * Delete a preset. Animations that use it keep playing (they hold its
 * keyframes) and become keyframe animations when edited. Refused when it
 * is the only visible preset (at least one stays visible).
 *
 * @param array[]  $presets Saved presets.
 * @param string   $id      Preset id.
 * @param string[] $hidden  Hidden presets.
 * @return array[]|WP_Error The new list, or why it can't be deleted.
 */
function block_animator_delete_saved_preset( array $presets, $id, array $hidden = [] ) {
	return block_animator_delete_saved_presets( $presets, [ $id ], $hidden );
}

/**
 * Delete several presets at once (Settings › Presets, bulk Delete): all or
 * none. Refused when one of them no longer exists, or when no visible
 * preset would be left.
 *
 * @param array[]  $presets Saved presets.
 * @param string[] $ids     Preset ids.
 * @param string[] $hidden  Hidden presets.
 * @return array[]|WP_Error The new list, or why they can't be deleted.
 */
function block_animator_delete_saved_presets( array $presets, array $ids, array $hidden = [] ) {
	$ids  = array_values( array_unique( array_map( 'strval', $ids ) ) );
	$rest = array_values(
		array_filter(
			$presets,
			static function ( $preset ) use ( $ids ) {
				return ! in_array( $preset['id'], $ids, true );
			}
		)
	);
	if ( ! $ids || count( $presets ) - count( $rest ) !== count( $ids ) ) {
		return new WP_Error( 'block_animator_preset_missing', __( 'This preset no longer exists.', 'animando' ), [ 'status' => 404 ] );
	}
	$visible = array_diff( block_animator_get_preset_names( $rest ), $hidden );
	if ( ! $visible ) {
		return new WP_Error( 'block_animator_presets_all_hidden', __( 'At least one preset must stay visible: show another preset first.', 'animando' ), [ 'status' => 400 ] );
	}
	return $rest;
}

// REST.

add_action( 'rest_api_init', 'block_animator_register_preset_routes' );

/**
 * Routes:
 * - POST   /presets           save a preset (`{ name, from, keyframes }`);
 * - POST   /presets/{id}      rename (`{ name }`);
 * - DELETE /presets/{id}      delete;
 * - POST   /presets/delete    delete several (`{ ids: string[] }`, all or none);
 * - POST   /presets/hidden    the hidden presets, built-in or saved (`{ hidden: string[] }`).
 * Each answers with the result; errors carry a message for the user.
 */
function block_animator_register_preset_routes() {
	$permission = 'block_animator_can_manage_presets';
	register_rest_route(
		BLOCK_ANIMATOR_REST_NAMESPACE,
		'/presets',
		[
			'methods'             => 'POST',
			'callback'            => 'block_animator_rest_add_preset',
			'permission_callback' => $permission,
		]
	);
	register_rest_route(
		BLOCK_ANIMATOR_REST_NAMESPACE,
		'/presets/hidden',
		[
			'methods'             => 'POST',
			'callback'            => 'block_animator_rest_hide_presets',
			'permission_callback' => $permission,
			'args'                => [
				'hidden' => [
					'type'     => 'array',
					'items'    => [ 'type' => 'string' ],
					'required' => true,
				],
			],
		]
	);
	register_rest_route(
		BLOCK_ANIMATOR_REST_NAMESPACE,
		'/presets/delete',
		[
			'methods'             => 'POST',
			'callback'            => 'block_animator_rest_delete_presets',
			'permission_callback' => $permission,
			'args'                => [
				'ids' => [
					'type'     => 'array',
					'items'    => [ 'type' => 'string' ],
					'required' => true,
				],
			],
		]
	);
	register_rest_route(
		BLOCK_ANIMATOR_REST_NAMESPACE,
		'/presets/(?P<id>' . BLOCK_ANIMATOR_SAVED_PRESET_PREFIX . '[a-z0-9]{1,32})',
		[
			[
				'methods'             => 'POST',
				'callback'            => 'block_animator_rest_rename_preset',
				'permission_callback' => $permission,
				'args'                => [
					'name' => [
						'type'     => 'string',
						'required' => true,
					],
				],
			],
			[
				'methods'             => 'DELETE',
				'callback'            => 'block_animator_rest_delete_preset',
				'permission_callback' => $permission,
			],
		]
	);
}

/**
 * Save the list (not autoloaded: read by the editor and Settings only).
 *
 * @param array[] $presets Saved presets.
 */
function block_animator_update_saved_presets( array $presets ) {
	update_option( 'block_animator_saved_presets', block_animator_sanitize_saved_presets( $presets ), false );
}

/**
 * POST /presets.
 *
 * @param WP_REST_Request $request Request.
 * @return WP_REST_Response|WP_Error The saved preset.
 */
function block_animator_rest_add_preset( $request ) {
	$result = block_animator_add_saved_preset( block_animator_get_saved_presets(), (array) $request->get_json_params() );
	if ( is_wp_error( $result ) ) {
		return $result;
	}
	block_animator_update_saved_presets( $result[0] );
	return new WP_REST_Response( $result[1], 201 );
}

/**
 * POST /presets/{id}.
 *
 * @param WP_REST_Request $request Request.
 * @return array|WP_Error The renamed preset.
 */
function block_animator_rest_rename_preset( $request ) {
	$id     = (string) $request['id'];
	$result = block_animator_rename_saved_preset( block_animator_get_saved_presets(), $id, $request['name'] );
	if ( is_wp_error( $result ) ) {
		return $result;
	}
	block_animator_update_saved_presets( $result );
	foreach ( $result as $preset ) {
		if ( $preset['id'] === $id ) {
			return $preset;
		}
	}
	return [];
}

/**
 * DELETE /presets/{id}.
 *
 * @param WP_REST_Request $request Request.
 * @return array|WP_Error `{ deleted: true, id }`.
 */
function block_animator_rest_delete_preset( $request ) {
	$id     = (string) $request['id'];
	$result = block_animator_remove_saved_presets( [ $id ] );
	if ( is_wp_error( $result ) ) {
		return $result;
	}
	return [
		'deleted' => true,
		'id'      => $id,
	];
}

/**
 * POST /presets/delete.
 *
 * @param WP_REST_Request $request Request.
 * @return array|WP_Error `{ deleted: string[] }`.
 */
function block_animator_rest_delete_presets( $request ) {
	$ids    = array_values( array_unique( array_map( 'strval', (array) $request['ids'] ) ) );
	$result = block_animator_remove_saved_presets( $ids );
	if ( is_wp_error( $result ) ) {
		return $result;
	}
	return [ 'deleted' => $ids ];
}

/**
 * Delete saved presets and save: they leave the hidden list too.
 *
 * @param string[] $ids Preset ids.
 * @return true|WP_Error
 */
function block_animator_remove_saved_presets( array $ids ) {
	$result = block_animator_delete_saved_presets( block_animator_get_saved_presets(), $ids, block_animator_get_hidden_presets() );
	if ( is_wp_error( $result ) ) {
		return $result;
	}
	block_animator_update_saved_presets( $result );
	update_option( 'block_animator_hidden_presets', block_animator_sanitize_hidden_presets( get_option( 'block_animator_hidden_presets', [] ), block_animator_get_preset_names( $result ) ) );
	return true;
}

/**
 * POST /presets/hidden.
 *
 * @param WP_REST_Request $request Request.
 * @return array|WP_Error `{ hidden: string[] }`.
 */
function block_animator_rest_hide_presets( $request ) {
	$known = block_animator_get_preset_names();
	$names = array_intersect( $known, (array) $request['hidden'] );
	if ( count( $names ) >= count( $known ) ) {
		return new WP_Error( 'block_animator_presets_all_hidden', __( 'At least one preset must stay visible.', 'animando' ), [ 'status' => 400 ] );
	}
	$hidden = block_animator_sanitize_hidden_presets( $names, $known );
	update_option( 'block_animator_hidden_presets', $hidden );
	return [ 'hidden' => $hidden ];
}
