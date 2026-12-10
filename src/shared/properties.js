/**
 * Animatable properties — the single source of truth, shared with PHP:
 * config/schema.json (`properties`; PHP prints the starting style from it,
 * includes/render.php).
 *
 * Defaults, editor controls, the "has a value" indicator, preview CSS and
 * the CSS the engine writes are all derived from it. To animate a new property (e.g.
 * `skewX`, `brightness`), add one entry to the JSON.
 *
 * Keys are the stored names (GSAP's property names until 0.5.x, kept:
 * saved content). Labels live in the editor (i18n), keyed by
 * `group`, so this file stays free of WordPress dependencies and can be
 * bundled into the frontend.
 *
 * Fields:
 * - `group`:   editor panel the control is shown in.
 * - `default`: value when the property is not set ({@link AnimValue}).
 * - `units`:   allowed units; the first one is the default. `[ '' ]` = unitless.
 * - `min`, `max`, `step`: control range (the editor's fields).
 * - `pxLimit`: optional, the limit at use for values in px (position).
 * - `kind`:    how it reaches CSS: `transform` (a function in `transform`,
 *              in the schema's order), `filter` (a function in `filter`) or
 *              `style` (its own CSS property).
 * - `css`:     the transform/filter function, or the CSS property.
 *
 * @typedef {import('./model/types').AnimValue} AnimValue
 */
import schema from '../../config/schema.json';

/**
 * Freeze an object and everything in it.
 *
 * @param {Object} object
 * @return {Object} The same object, frozen.
 */
const deepFreeze = (object) => {
	Object.values(object).forEach(
		(v) => v && typeof v === 'object' && deepFreeze(v)
	);
	return Object.freeze(object);
};

export const PROPERTIES = deepFreeze(schema.properties);

/**
 * Perspective (px) for 3D rotations (`rotateX` / `rotateY`): set on the
 * animated element itself, only in animations that use one (units.js).
 */
export const TRANSFORM_PERSPECTIVE = schema.transformPerspective;

/**
 * Limits at use (CQ-17, SEC-3): stored values are never changed, but what
 * is played or printed stays within `factor` × the property's min/max
 * (`pxLimit` for px positions: unit conversion turns −200 % of a wide
 * block into thousands of px), and durations and delays within
 * `maxSeconds`. Generous on purpose: content made in the editor is inside
 * them.
 */
export const LIMITS_AT_USE = Object.freeze({ ...schema.limitsAtUse });

/** Property names in display/render order. */
export const PROPERTY_KEYS = Object.freeze(Object.keys(PROPERTIES));

/**
 * Property names of one kind, in schema order.
 *
 * @param {'transform'|'filter'|'style'} kind
 * @return {string[]} Keys.
 */
export const keysOfKind = (kind) =>
	PROPERTY_KEYS.filter((key) => PROPERTIES[key].kind === kind);

/**
 * Whether `key` is an animatable property.
 *
 * @param {string} key
 * @return {boolean} True for known properties.
 */
export const isProperty = (key) =>
	Object.prototype.hasOwnProperty.call(PROPERTIES, key);

/**
 * Default value of every property, as a fresh object.
 *
 * @return {Object<string, AnimValue>} Defaults keyed by property.
 */
export const getDefaultValues = () =>
	Object.fromEntries(
		PROPERTY_KEYS.map((key) => [key, { ...PROPERTIES[key].default }])
	);

/**
 * Fill missing properties with their defaults.
 *
 * @param {Object<string, AnimValue>} [values] Sparse values.
 * @return {Object<string, AnimValue>} Complete values (new object).
 */
export const resolveValues = (values = {}) => ({
	...getDefaultValues(),
	...values,
});

/**
 * Whether a value differs from its property default (drives the
 * "has a value" indicator in the editor).
 *
 * @param {string}    key
 * @param {AnimValue} [val]
 * @return {boolean} True when set and different from the default.
 */
export const isNonDefault = (key, val) =>
	!!val && val.value !== PROPERTIES[key].default.value;

/**
 * Whether two value sets render the same (every property compared after
 * filling defaults; units must match too).
 *
 * @param {Object<string, AnimValue>} a
 * @param {Object<string, AnimValue>} b
 * @return {boolean} True when equal.
 */
export const valuesEqual = (a, b) => {
	const ra = resolveValues(a);
	const rb = resolveValues(b);
	return PROPERTY_KEYS.every(
		(key) =>
			ra[key].value === rb[key].value && ra[key].unit === rb[key].unit
	);
};

/**
 * A value as it is played: a number within the limits at use
 * (LIMITS_AT_USE); a value that isn't a number, or whose unit isn't one of
 * the property's `units`, plays as the property's default (PHP leaves it
 * out of the start style: the same position).
 *
 * @param {string}    key Property.
 * @param {AnimValue} val
 * @return {AnimValue} The same object when nothing changes.
 */
export const limitValue = (key, val) => {
	const { min, max, pxLimit, units, default: fallback } = PROPERTIES[key];
	if (!units.includes(val.unit)) {
		return { ...fallback };
	}
	// Saved content may hold a string (a numeric one plays).
	const raw = /** @type {number|string} */ (val.value);
	const number =
		typeof raw === 'number' ||
		(typeof raw === 'string' && raw.trim() !== '')
			? Number(raw)
			: NaN;
	if (!Number.isFinite(number)) {
		return { ...fallback };
	}
	const { factor } = LIMITS_AT_USE;
	const [low, high] =
		val.unit === 'px' && pxLimit
			? [-pxLimit, pxLimit]
			: [min * factor, max * factor];
	const value = Math.min(high, Math.max(low, number));
	return value === val.value ? val : { ...val, value };
};

/**
 * Seconds (a duration or delay) as they are played: 0 to
 * LIMITS_AT_USE.maxSeconds; not a number → 0.
 *
 * @param {*} seconds
 * @return {number} Seconds.
 */
export const limitSeconds = (seconds) => {
	const number = Number(seconds);
	return Number.isFinite(number)
		? Math.min(LIMITS_AT_USE.maxSeconds, Math.max(0, number))
		: 0;
};
