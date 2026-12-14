/**
 * Data migrations: `migrate()` brings any stored `blockAnimator` attribute up
 * to `MODEL_VERSION`. Add a step here whenever the format changes.
 *
 * (The converter from the 0.1.x JSON-file format was removed after 0.2.0;
 * see git history and docs/CHANGELOG.md.)
 *
 * @typedef {import('./types').BlockAnimator} BlockAnimator
 */
import { PROPERTIES, PROPERTY_KEYS } from '../properties';
import { setsProperty } from '../tracks';
import { fixExt, isBrokenExt } from './ext';

/**
 * The properties a starting point and its keyframes set: the custom
 * starting point's and any keyframe's.
 *
 * @param {{from: Object, keyframes: Object[]}} motion
 * @return {string[]} Property names, in schema order.
 */
const setProperties = ({ from, keyframes }) => {
	const sets = [
		...(from?.mode === 'custom' ? [from.values] : []),
		...(keyframes ?? []).map((kf) => kf?.values),
	];
	return PROPERTY_KEYS.filter((key) =>
		sets.some((values) => setsProperty(values, key))
	);
};

/**
 * The properties any animation of a block sets (each one, and its
 * Keyframes tab copy in `manual`). Where the block's last animation ended
 * can differ from the defaults only on these: each run ends at its start
 * on the properties its keyframes don't set, and the first run starts
 * from the defaults.
 *
 * @param {Object[]} animations
 * @return {string[]} Property names, in schema order.
 */
export const blockProperties = (animations) => {
	const sets = new Set(
		(animations ?? []).flatMap((a) => [
			...setProperties(a),
			...(a.manual ? setProperties(a.manual) : []),
		])
	);
	return PROPERTY_KEYS.filter((key) => sets.has(key));
};

/**
 * The properties a starting point and its keyframes use: those the custom
 * starting point or any keyframe sets. For a "Last animation" start, also
 * those the block's animations set (blockProperties()); every property
 * when the block isn't known (a saved preset): the block may come from
 * anywhere.
 *
 * @param {{from: Object, keyframes: Object[]}} motion
 * @param {string[]}                            [onBlock] blockProperties() of the block it plays on.
 * @return {string[]} Property names, in schema order.
 */
export const usedProperties = (motion, onBlock) => {
	if (motion.from?.mode !== 'previous') return setProperties(motion);
	if (!onBlock) return [...PROPERTY_KEYS];
	const used = new Set([...onBlock, ...setProperties(motion)]);
	return PROPERTY_KEYS.filter((key) => used.has(key));
};

/**
 * Model v3 (0.6.12, rule 3: a property a keyframe doesn't set passes
 * through it): every keyframe gets the default of each property the motion
 * uses but the keyframe leaves out, which is what it played until 0.6.11
 * (rule 1). With no gaps, rule 3 plays exactly as rule 1. Idempotent;
 * keyframes with nothing to add are kept as they are.
 *
 * @param {{from: Object, keyframes: Object[]}} motion    Starting point and
 *                                                        keyframes (an
 *                                                        animation, its
 *                                                        `manual` copy, a
 *                                                        saved preset).
 * @param {string[]}                            [onBlock] blockProperties()
 *                                                        of its block, when
 *                                                        known.
 * @return {Object[]} Keyframes.
 */
export const fillKeyframeGaps = (motion, onBlock) => {
	const used = usedProperties(motion, onBlock);
	return (motion.keyframes ?? []).map((kf) => {
		const missing = used.filter((key) => !setsProperty(kf?.values, key));
		if (!missing.length) return kf;
		return {
			...kf,
			values: {
				...kf.values,
				...Object.fromEntries(
					missing.map((key) => [key, { ...PROPERTIES[key].default }])
				),
			},
		};
	});
};

/**
 * Version 1 or 2 → the gaps filled (fillKeyframeGaps()), in the animation
 * that plays and in the Keyframes tab kept in `manual`; a "Last animation"
 * start with the properties of the block's animations.
 *
 * @param {BlockAnimator} value
 * @return {BlockAnimator} New data.
 */
const fillGaps = (value) => {
	const onBlock = blockProperties(value.animations);
	return {
		...value,
		animations: (value.animations ?? []).map((a) => {
			const filled = { ...a, keyframes: fillKeyframeGaps(a, onBlock) };
			if (a.manual) {
				filled.manual = {
					...a.manual,
					keyframes: fillKeyframeGaps(a.manual, onBlock),
				};
			}
			return filled;
		}),
	};
};

/** migrate()'s results, by stored value: the editor reads them often. */
const migrated = new WeakMap();

/**
 * `[]` → `{}`: PHP encodes an empty JSON object as an empty array.
 *
 * @param {*} v Value.
 * @return {*} The value, or `{}` instead of an array.
 */
const asObject = (v) => (Array.isArray(v) ? {} : v);

/**
 * Whether a keyframe list has a `values` printed as `[]`.
 *
 * @param {Object[]} [keyframes]
 * @return {boolean} True if one needs repair.
 */
const brokenKeyframes = (keyframes) =>
	!!keyframes?.some((k) => Array.isArray(k.values) || isBrokenExt(k.ext));

/**
 * @param {Object[]} keyframes
 * @return {Object[]} Keyframes with `values` as objects.
 */
const fixKeyframes = (keyframes) =>
	keyframes.map((k) => {
		const fixed = { ...k, values: asObject(k.values) };
		if ('ext' in k) fixed.ext = fixExt(k.ext);
		return fixed;
	});

/**
 * Whether one animation has an empty object printed as `[]`: the v1
 * fields, and those added in 0.5.0 (`playback`, `preset.options`, the
 * Keyframes tab kept in `manual`; CQ-22).
 *
 * @param {Object} a Animation.
 * @return {boolean} True if it needs repair.
 */
const isBroken = (a) =>
	isBrokenExt(a.ext) ||
	Array.isArray(a.trigger?.options) ||
	Array.isArray(a.from?.values) ||
	brokenKeyframes(a.keyframes) ||
	Array.isArray(a.playback) ||
	Array.isArray(a.preset?.options) ||
	Array.isArray(a.manual?.from?.values) ||
	brokenKeyframes(a.manual?.keyframes);

/**
 * Repair the PHP round trip (empty objects printed as `[]`) in v1 data:
 * PHP prints the site's data, and rewrites content (`parse_blocks()` →
 * `serialize_blocks()`, e.g. the Uninstall cleanup) the editor then opens.
 * Returns the same object when nothing needs fixing, so `useSelect`
 * references stay stable in the editor.
 *
 * @param {BlockAnimator} value
 * @return {BlockAnimator} Repaired data.
 */
const fixEmptyObjects = (value) => {
	if (!(value.animations ?? []).some(isBroken)) return value;
	return {
		...value,
		animations: value.animations.map((a) => {
			if (!isBroken(a)) return a;
			/** @type {Object} */
			const fixed = {
				...a,
				trigger: { ...a.trigger, options: asObject(a.trigger.options) },
				from: { ...a.from, values: asObject(a.from.values) },
				keyframes: fixKeyframes(a.keyframes),
			};
			if ('playback' in a) fixed.playback = asObject(a.playback);
			if ('ext' in a) fixed.ext = fixExt(a.ext);
			if (a.preset) {
				fixed.preset = {
					...a.preset,
					options: asObject(a.preset.options),
				};
			}
			if (a.manual) {
				fixed.manual = {
					...a.manual,
					from: {
						...a.manual.from,
						values: asObject(a.manual.from?.values),
					},
					keyframes: fixKeyframes(a.manual.keyframes ?? []),
				};
			}
			return fixed;
		}),
	};
};

/**
 * Bring a stored attribute value up to the current version.
 *
 * - Invalid / unversioned values → `null` (nothing usable).
 * - Current or NEWER versions keep their content: data written by a newer
 *   plugin release must never be rewritten (or lost) by an older one. Only
 *   empty objects that PHP turned into `[]` are repaired.
 * - Versions 1 and 2 → 3 (0.6.12): the gaps of the keyframes are filled
 *   with the defaults they played (fillKeyframeGaps()), so they play as
 *   before under rule 3.
 * - Version 1 has the same fields as version 2 and keeps the number 1 here:
 *   it decides what the block's save produces (`savesClasses()`), and that
 *   must match its saved markup. An edit moves it on
 *   (`updateBlockAnimator`). Its gaps are filled on every read.
 *
 * The same stored value gives the same result object (the editor's
 * selectors read it on every render).
 *
 * @param {Object|null|undefined} value Stored `blockAnimator` attribute.
 * @return {BlockAnimator|null} Current-version data.
 */
export const migrate = (value) => {
	if (!value || typeof value !== 'object') return null;
	if (typeof value.version !== 'number') return null;
	if (migrated.has(value)) return migrated.get(value);
	let next = fixEmptyObjects(value);
	if (next.version < 3) {
		next = fillGaps(next);
		if (next.version === 2) next.version = 3;
	}
	migrated.set(value, next);
	migrated.set(next, next); // migrate( migrate( x ) ) is the same object
	return next;
};
