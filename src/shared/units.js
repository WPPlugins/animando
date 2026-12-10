/**
 * Unit handling for animated values.
 *
 * Values are stored as `{ value, unit }` (see `model/types.js`). This module
 * is the only place that converts them to CSS (the engine writes that CSS:
 * engine.js).
 *
 * @typedef {import('./model/types').AnimValue}  AnimValue
 * @typedef {import('./model/types').AnimValues} AnimValues
 */
import {
	PROPERTIES,
	PROPERTY_KEYS,
	TRANSFORM_PERSPECTIVE,
	keysOfKind,
	isNonDefault,
	limitValue,
} from './properties';

/**
 * Format a value for CSS: "50%", "45deg", or a plain number when
 * unitless.
 *
 * @param {AnimValue} val
 * @return {string|number} CSS-ready value.
 */
export const formatValue = ({ value, unit }) =>
	unit ? `${value}${unit}` : value;

/**
 * A property's value formatted as it plays: within the limits at use
 * (properties.js `limitValue`, CQ-17).
 *
 * @param {string}    key
 * @param {AnimValue} val
 * @return {string|number} CSS-ready value.
 */
const played = (key, val) => formatValue(limitValue(key, val));

/** Filter properties (`kind: 'filter'`), in schema order. */
const FILTER_KEYS = keysOfKind('filter');

/**
 * Whether any of the value sets has a filter property away from its
 * default. Only then does an animation write `filter` at all: any filter
 * other than `none`, even `blur(0px)`, makes the block a stacking context
 * and the containing block of its `position: fixed` children.
 *
 * @param {AnimValues[]} valueSets
 * @return {boolean} True if a filter is used.
 */
export const usesFilter = (valueSets) =>
	valueSets.some((values) =>
		FILTER_KEYS.some((key) => isNonDefault(key, values?.[key]))
	);

/** 3D rotations (`rotateX`, `rotateY`). */
const KEYS_3D = PROPERTY_KEYS.filter((key) =>
	/^rotate[XY]$/.test(PROPERTIES[key].css)
);

/**
 * Whether any of the value sets rotates in 3D. Only then does an animation
 * get a perspective (it would flatten nothing otherwise, but changes
 * stacking like a filter).
 *
 * @param {AnimValues[]} valueSets
 * @return {boolean} True if a 3D rotation is used.
 */
export const uses3d = (valueSets) =>
	valueSets.some((values) =>
		KEYS_3D.some((key) => isNonDefault(key, values?.[key]))
	);

/**
 * The `filter` string of a set of values: every filter property, defaults
 * included ("blur(0px)"), so all the strings of one animation have the same
 * shape from step to step.
 *
 * @param {AnimValues} values
 * @return {string} e.g. "blur(4px)".
 */
export const toFilter = (values) =>
	FILTER_KEYS.map(
		(key) =>
			`${PROPERTIES[key].css}(${played(
				key,
				values[key] ?? PROPERTIES[key].default
			)})`
	).join(' ');

/**
 * Inline CSS for a set of values: the transform functions in the schema's
 * order (translate → rotate → rotateY → rotateX → scale), the order PHP
 * prints the starting style in and the engine animates (engine.js), so a
 * static preview matches the animation.
 *
 * @param {AnimValues} values   Should be complete (see `resolveValues`).
 * @param {boolean}    [with3d] Add the perspective (default: when these
 *                              values use a 3D rotation; an animation
 *                              passes its own, the same on every step).
 * @return {{transform: string, opacity: (number|string), filter: string}} Style
 *         object; `filter` is '' when every filter is at its default.
 */
export const toCssStyle = (values, with3d = uses3d([values])) => {
	const transform = [
		...(with3d ? [`perspective(${TRANSFORM_PERSPECTIVE}px)`] : []),
		...keysOfKind('transform')
			.filter((key) => values[key])
			.map(
				(key) => `${PROPERTIES[key].css}(${played(key, values[key])})`
			),
	].join(' ');

	return {
		transform,
		opacity: values.opacity ? played('opacity', values.opacity) : 1,
		filter: usesFilter([values]) ? toFilter(values) : '',
	};
};

/**
 * Pixels in one unit of a position value.
 *
 * @param {string}                                                                             key     'x' (horizontal) or 'y' (vertical).
 * @param {string}                                                                             unit    'px', '%', 'vw' or 'vh'.
 * @param {{size: {width: number, height: number}, viewport: {width: number, height: number}}} context
 * @return {number|null} Pixels, or null when unknown (no size).
 */
const pixelsPerUnit = (key, unit, { size, viewport }) => {
	const axis = key === 'y' ? 'height' : 'width';
	const perUnit = {
		px: 1,
		'%': size?.[axis] / 100, // the block's own size (as CSS translate)
		vw: viewport?.width / 100,
		vh: viewport?.height / 100,
	}[unit];
	return perUnit > 0 ? perUnit : null;
};

/**
 * Convert a position value to another unit so the block doesn't move:
 * `%` is relative to the block's own untransformed size, `vw`/`vh` to the
 * viewport (in the editor: the canvas window). Rounded to whole pixels, or
 * one decimal for % and vw/vh. Without a size to convert with, only the
 * unit changes (as before 0.4.10).
 *
 * Not clamped to the property's min/max: clamping would move the block.
 *
 * @param {string}                                                                             key     'x' or 'y'.
 * @param {AnimValue}                                                                          val
 * @param {string}                                                                             toUnit
 * @param {{size: {width: number, height: number}, viewport: {width: number, height: number}}} context
 * @return {AnimValue} Converted value.
 */
export const convertValue = (key, val, toUnit, context) => {
	if (val.unit === toUnit) {
		return val;
	}
	const from = pixelsPerUnit(key, val.unit, context);
	const to = pixelsPerUnit(key, toUnit, context);
	if (!from || !to) {
		return { value: val.value, unit: toUnit };
	}
	const raw = (val.value * from) / to;
	const value = toUnit === 'px' ? Math.round(raw) : Math.round(raw * 10) / 10;
	return { value: value === 0 ? 0 : value, unit: toUnit }; // no -0
};
