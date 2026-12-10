<?php
/**
 * Frontend markup of animated blocks — one `render_block` filter.
 *
 * On the block's root element:
 * - classes `block-animate--this <block id>`;
 * - `data-block-animator` with the block's data, read by the frontend runtime
 *   (src/frontend/data.js). Data travels with the block, so it works in
 *   synced patterns, template parts and query loops;
 * - the starting style of its "load" animation, so the block doesn't flash
 *   in its final position before the script runs, plus the class
 *   `ba-has-start` so the frontend stylesheet can cancel that style when the
 *   animation will not run (reduced motion, no JavaScript, a device that's
 *   off: block_animator_device_css()).
 * No wrapper: the block stays a direct child of its parent, so the parent's
 * layout rules reach it (until 0.4.8 "animate on view" wrapped blocks with
 * a starting transform — B20, B24; now src/frontend/view.js measures the
 * block's untransformed box).
 *
 * Paused blocks ("Paused" in the editor), and all blocks while Block Animator
 * is disabled in Settings, only get the classes.
 *
 * Blocks animated from outside the screen would add a horizontal scrollbar.
 * Depending on the "Prevent scrollbars" setting (includes/settings.php), the
 * class `ba-clip-x` (overflow-x: clip) goes on the container (post content,
 * template part: config `clipContainers`, filter
 * `block_animator_clip_containers`) that contains animated blocks, or
 * `ba-clip-page` on <body>.
 * Why this way: docs/DEVELOPMENT.md, "Design notes".
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_filter( 'render_block', 'block_animator_render_block', 10, 2 );
add_filter( 'render_block', 'block_animator_render_clip_container', 10, 2 );
add_filter( 'body_class', 'block_animator_body_class' );

/**
 * Classes, data and starting style of an animated block.
 *
 * @param string $content Block HTML.
 * @param array  $block   Parsed block.
 * @return string
 */
function block_animator_render_block( $content, $block ) {
	// Runs for every block of the page: the attribute check comes first, as
	// most blocks have none.
	if ( ! isset( $block['attrs']['blockAnimator'] ) || ! is_string( $content ) || $content === '' || ! block_animator_is_animatable_block( $block['blockName'] ?? '' ) ) {
		return $content;
	}
	// The editor's preview of a server-rendered block (B30): the block's own
	// markup. Its root element is the editor's block element, and the start
	// style's `.ba-has-start` rule (`!important` where the runtime doesn't
	// run) would keep Preview from moving it; the editor shows the animation
	// itself (canvas preview, Preview).
	if ( block_animator_in_block_renderer() ) {
		return $content;
	}

	$animation = block_animator_get_block_animation( $block );
	if ( ! $animation || $animation['id'] === '' ) {
		return $content;
	}

	$classes    = [ 'block-animate--this', $animation['id'] ];
	$attributes = [];
	$style      = '';

	if ( $animation['enabled'] ) {
		$style = block_animator_start_style( block_animator_get_start_values( $animation ) );
		if ( $style !== '' ) {
			$classes[] = 'ba-has-start';
			// So the runtime can tell it from a script's inline style.
			$animation['data']['startStyle'] = $style;
		}
		$attributes['data-block-animator'] = wp_json_encode( $animation['data'] );

		wp_enqueue_script( 'block-animator-frontend' );
	}

	// Custom HTML is free markup: text alone has no element to move, and
	// text before the first element would leave the text behind (0.6.1).
	if ( 'core/html' === ( $block['blockName'] ?? '' ) && block_animator_html_needs_wrapper( $content ) ) {
		$content = '<div>' . $content . '</div>';
	}

	$content = block_animator_update_root_element( $content, $classes, $attributes, $style );

	return $content;
}

/**
 * Whether a Custom HTML block's markup needs a wrapping element to be
 * animated: it has no element at all, or text comes before its first
 * element (that element would move without the text). Markup that starts
 * with an element is animated as it is: its first element moves.
 *
 * @param string $html Block HTML.
 * @return bool
 */
function block_animator_html_needs_wrapper( $html ) {
	$trimmed = ltrim( $html );
	if ( '' === $trimmed ) {
		return false;
	}
	return '<' !== $trimmed[0] || ! block_animator_find_root_element( $html );
}

/**
 * Whether this request is the REST block renderer's (the editor's preview
 * of a server-rendered block): set by block_animator_note_block_renderer().
 *
 * @param bool|null $set Set the flag (from the REST hook); null: read it.
 * @return bool
 */
function block_animator_in_block_renderer( $set = null ) {
	static $in = false;
	if ( null !== $set ) {
		$in = (bool) $set;
	}
	return $in;
}

/**
 * Note a REST block-renderer request before its callback renders the block.
 *
 * @param mixed           $response Response so far (passed through).
 * @param array           $handler  Route handler.
 * @param WP_REST_Request $request  Request.
 * @return mixed
 */
function block_animator_note_block_renderer( $response, $handler, $request ) {
	if ( $request instanceof WP_REST_Request ) {
		block_animator_in_block_renderer( 0 === strpos( $request->get_route(), '/wp/v2/block-renderer/' ) );
	}
	return $response;
}
add_filter( 'rest_request_before_callbacks', 'block_animator_note_block_renderer', 10, 3 );

/**
 * "Content area" mode: clip horizontal overflow on the container
 * (block_animator_get_clip_containers()) that contains playing animations (their inner
 * blocks are rendered first, so their markup is already in `$content`).
 *
 * @param string $content Block HTML.
 * @param array  $block   Parsed block.
 * @return string
 */
function block_animator_render_clip_container( $content, $block ) {
	if (
		! in_array( $block['blockName'] ?? '', block_animator_get_clip_containers(), true )
		|| ! is_string( $content )
		|| strpos( $content, 'data-block-animator' ) === false
		|| block_animator_get_overflow_mode() !== 'content'
	) {
		return $content;
	}
	return block_animator_update_root_element( $content, [ 'ba-clip-x' ], [], '' );
}

/**
 * "Whole page" mode: `ba-clip-page` on <body>; the stylesheet clips only
 * when the page has playing animations (`:has()`).
 *
 * @param string[] $classes Body classes.
 * @return string[]
 */
function block_animator_body_class( $classes ) {
	if ( block_animator_get_overflow_mode() === 'page' ) {
		$classes[] = 'ba-clip-page';
	}
	return $classes;
}

/**
 * The block's animation data (`blockAnimator` attribute, see
 * src/shared/model/types.js).
 *
 * @param array $block Parsed block.
 * @return array|null [
 *     'id'      => string  block id (CSS class),
 *     'data'    => array   BlockAnimator, without animations whose trigger
 *                          is turned off for the block type,
 *     'enabled' => bool    play on the site,
 * ] or null when the block is not animated.
 */
function block_animator_get_block_animation( $block ) {
	$data = $block['attrs']['blockAnimator'] ?? null;
	// Saved content can hold anything: check types before using them (an
	// array id gave a PHP warning on every page view; SEC-1).
	if ( ! is_array( $data ) || ! isset( $data['version'] ) || ! is_string( $data['id'] ?? null ) ) {
		return null;
	}
	// Animations whose trigger is turned off for this block type stay in the
	// block (the editor shows them) but are not printed for the site; nor
	// are animations waiting for a preset (0.6.5: Presets tab, "Select a
	// preset"; they play nothing, so no data and no start style).
	$triggers           = block_animator_get_block_triggers( $block['blockName'] ?? '' );
	$data['animations'] = array_values(
		array_filter(
			(array) ( $data['animations'] ?? [] ),
			static function ( $anim ) use ( $triggers ) {
				return is_array( $anim )
					&& in_array( $anim['trigger']['type'] ?? '', $triggers, true )
					&& ! block_animator_has_no_preset( $anim );
			}
		)
	);
	// The editor's own fields (the preset, the other tab) aren't needed on
	// the site: `from` and `keyframes` are what plays.
	// "Hover animations on touch screens: Off" (0.6.7, Settings › General)
	// travels with the data: hover animations get `touch: false`, and the
	// frontend ignores a touch on them (src/frontend/triggers/pointer.js).
	// So do the hover animations of a block type whose Click is off (F3,
	// full test 2026-11-10): it takes taps itself, and a tap is a click.
	$touch_off = 'off' === block_animator_get_touch_hover() || ! in_array( 'click', $triggers, true );
	// The site's settings come only from the site (SEC-5, B36): whatever the
	// saved data holds under their keys is dropped first (`offDevices` from
	// the first block would apply to the whole page).
	unset( $data['offDevices'], $data['startImmediately'], $data['startStyle'] );
	foreach ( $data['animations'] as $i => $anim ) {
		unset( $data['animations'][ $i ]['preset'], $data['animations'][ $i ]['manual'], $data['animations'][ $i ]['mode'] );
		$options = $anim['trigger']['options'] ?? null;
		if ( is_array( $options ) ) {
			unset( $options['touch'] );
			$data['animations'][ $i ]['trigger']['options'] = $options;
		}
		if ( $touch_off && 'hover' === ( $anim['trigger']['type'] ?? '' ) ) {
			$data['animations'][ $i ]['trigger']['options'] = array_merge( (array) ( $options ?? [] ), [ 'touch' => false ] );
		}
	}
	// "When a new animation triggers while one runs: Start immediately"
	// (0.6.10, Settings › General) travels with the data too; not printed at
	// the default (src/frontend/player.js, `givesWay()`).
	if ( 'start' === block_animator_get_while_running() ) {
		$data['startImmediately'] = true;
	}
	// "Play animations on" (0.6.10, Settings › General): the devices that are
	// off, not printed when all play. No server detection: the frontend
	// follows the width, so page caches and rotating a device work.
	$devices_off = block_animator_get_devices_off();
	if ( [] !== $devices_off ) {
		$data['offDevices'] = $devices_off;
	}

	return [
		'id'      => sanitize_html_class( $data['id'] ),
		'data'    => $data,
		// "Disable Block Animator" and "Play animations on" with no device
		// (Settings) pause every block: no data, no start style, no script.
		'enabled' => ! empty( $data['enabled'] ) && ! block_animator_is_disabled() && [] !== block_animator_get_devices(),
	];
}

/**
 * Whether an animation waits for a preset (0.6.5): the Presets tab plays,
 * with no preset chosen ("Select a preset"). It plays nothing
 * (src/shared/model/playable.js).
 *
 * @param array $anim Animation.
 * @return bool
 */
function block_animator_has_no_preset( array $anim ) {
	return 'preset' === ( $anim['mode'] ?? '' ) && empty( $anim['preset'] );
}

/**
 * Starting values of the first "load" animation with a custom starting point.
 *
 * @param array $animation block_animator_get_block_animation() result.
 * @return array<string, string> CSS-ready values keyed by property ('x' => '-50%').
 */
function block_animator_get_start_values( $animation ) {
	foreach ( $animation['data']['animations'] ?? [] as $anim ) {
		if ( ( $anim['trigger']['type'] ?? '' ) !== 'load' || ( $anim['from']['mode'] ?? '' ) !== 'custom' ) {
			continue;
		}
		// Only known properties, a unit from the property's own `units`
		// (config/schema.json) and a number (SEC-1). A value with another
		// unit is left out: printed without its unit it would void the
		// whole transform. The number is printed within the limits at use
		// (CQ-17), as the runtime plays it.
		$properties = block_animator_get_schema()['properties'];
		$values     = [];
		foreach ( (array) ( $anim['from']['values'] ?? [] ) as $key => $val ) {
			$unit = $val['unit'] ?? '';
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
			$values[ $key ] = block_animator_format_number( block_animator_limit_value( $properties[ $key ], (float) $val['value'], $unit ) ) . $unit;
		}
		return $values;
	}//end foreach
	return [];
}

/**
 * A value within the limits at use (config/schema.json `limitsAtUse`, as
 * `limitValue()` in src/shared/properties.js): `factor` × the property's
 * min/max, or ±`pxLimit` for a px value of a property that has one.
 *
 * @param array  $property Property schema.
 * @param float  $value    Value.
 * @param string $unit     Its unit.
 * @return float
 */
function block_animator_limit_value( array $property, $value, $unit ) {
	$factor = block_animator_get_schema()['limitsAtUse']['factor'];
	if ( 'px' === $unit && isset( $property['pxLimit'] ) ) {
		$low  = - (float) $property['pxLimit'];
		$high = (float) $property['pxLimit'];
	} else {
		$low  = (float) ( $property['min'] ?? 0 ) * $factor;
		$high = (float) ( $property['max'] ?? 0 ) * $factor;
	}
	return min( $high, max( $low, $value ) );
}

/**
 * A number for CSS: plain decimal notation (never `1.0E-7`), at most four
 * decimals, no trailing zeros, no `-0`.
 *
 * @param float $value Number.
 * @return string
 */
function block_animator_format_number( $value ) {
	$text = rtrim( rtrim( number_format( $value, 4, '.', '' ), '0' ), '.' );
	return '-0' === $text ? '0' : $text;
}

/**
 * Inline CSS for starting values, from the property schema
 * (config/schema.json, shared with src/shared/properties.js): transform
 * functions in the schema's order (translate, rotate, scale: the order the
 * engine writes, src/shared/engine.js), filter functions, then plain
 * properties.
 *
 * A filter is printed only when one differs from its default: any filter,
 * even `blur(0px)`, makes the block a stacking context, and the engine only
 * touches `filter` in animations that use one (src/shared/units.js).
 *
 * @param array<string, string> $values block_animator_get_start_values() result.
 * @return string e.g. "transform: translateX(-50%) scale(0.5); filter: blur(4px); opacity: 0" or ''.
 */
function block_animator_start_style( $values ) {
	$transform = [];
	$filter    = [];
	$plain     = [];
	$filtered  = false;
	$rotated3d = false;
	foreach ( block_animator_get_schema()['properties'] as $key => $property ) {
		if ( ! isset( $values[ $key ] ) || $values[ $key ] === '' ) {
			continue;
		}
		$css  = (string) ( $property['css'] ?? '' );
		$kind = $property['kind'] ?? '';
		if ( 'transform' === $kind ) {
			$transform[] = "{$css}({$values[$key]})";
			$rotated3d   = $rotated3d || ( in_array( $css, [ 'rotateX', 'rotateY' ], true ) && (float) $values[ $key ] !== (float) ( $property['default']['value'] ?? 0 ) );
		} elseif ( 'filter' === $kind ) {
			$filter[] = "{$css}({$values[$key]})";
			$filtered = $filtered || (float) $values[ $key ] !== (float) ( $property['default']['value'] ?? 0 );
		} elseif ( 'style' === $kind ) {
			$plain[] = "{$css}: {$values[$key]}";
		}
	}

	$parts = [];
	if ( $transform && $rotated3d ) {
		// The same perspective the engine writes for 3D rotations (src/shared/engine.js).
		array_unshift( $transform, 'perspective(' . (int) ( block_animator_get_schema()['transformPerspective'] ?? 800 ) . 'px)' );
	}
	if ( $transform ) {
		$parts[] = 'transform: ' . implode( ' ', $transform );
	}
	if ( $filtered ) {
		$parts[] = 'filter: ' . implode( ' ', $filter );
	}
	return implode( '; ', array_merge( $parts, $plain ) );
}

/**
 * Add classes, attributes and inline style to the block's root element.
 *
 * @param string                $html       Block HTML.
 * @param string[]              $classes    Classes to add.
 * @param array<string, string> $attributes Attributes to set.
 * @param string                $style Appended to any existing style.
 * @return string
 */
function block_animator_update_root_element( $html, array $classes, array $attributes, $style ) {
	$p = block_animator_find_root_element( $html );
	if ( ! $p ) {
		return $html;
	}
	foreach ( $classes as $class ) {
		$p->add_class( $class );
	}
	foreach ( $attributes as $name => $value ) {
		$p->set_attribute( $name, $value );
	}
	if ( $style !== '' ) {
		$existing = trim( (string) $p->get_attribute( 'style' ) );
		$p->set_attribute( 'style', $existing === '' ? "{$style};" : rtrim( $existing, '; ' ) . "; {$style};" );
	}
	return $p->get_updated_html();
}

/**
 * Tag processor positioned on the block's root element: the first tag that
 * is not a <style>, <script>… some blocks print before their markup
 * (config/schema.json `nonRootTags`).
 *
 * @param string $html Block HTML.
 * @return WP_HTML_Tag_Processor|null Null when the block has no root element.
 */
function block_animator_find_root_element( $html ) {
	$non_root = block_animator_get_schema()['nonRootTags'];
	$p        = new WP_HTML_Tag_Processor( $html );
	while ( $p->next_tag() ) {
		if ( ! in_array( $p->get_tag(), $non_root, true ) ) {
			return $p;
		}
	}
	return null;
}
