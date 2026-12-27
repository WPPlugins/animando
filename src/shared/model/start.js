/**
 * Animation data model (CQ-61: split by concern from animations.js; the rules
 * in model/index.js apply). The starting point ("Start from…"): mode and
 * values.
 */
/** @import { BlockAnimator, Animation, Keyframe, AnimValue, StartingPoint, Playback } from './types' */
import { PROPERTIES, PROPERTY_KEYS, isProperty } from '../properties';
import { TRIGGERS } from '../triggers';
import { START_MODES } from './factories';
import { updateKeyframesTabWith, without } from './internal';

/**
 * Choose where the animation starts. Values set for `custom` are kept when
 * switching modes, so switching back does not lose them. `previous` is
 * ignored for triggers that don't allow it (e.g. `load`).
 *
 * @param {BlockAnimator}         ba
 * @param {string}                animId
 * @param {StartingPoint['mode']} mode
 * @return {BlockAnimator} Updated block data.
 */
export const setStartMode = (ba, animId, mode) =>
	updateKeyframesTabWith(ba, animId, (anim) => {
		const allowed =
			START_MODES.includes(mode) &&
			(mode !== 'previous' ||
				TRIGGERS[anim.trigger.type]?.allowPreviousStart);
		if (!allowed || anim.from.mode === mode) return anim;
		return { ...anim, from: { ...anim.from, mode } };
	});

/**
 * Set one starting value (used when mode is `custom`).
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        key    Property name.
 * @param {AnimValue}     value
 * @return {BlockAnimator} Updated block data.
 */
export const setStartValue = (ba, animId, key, value) =>
	isProperty(key)
		? updateKeyframesTabWith(ba, animId, (anim) => ({
				...anim,
				from: {
					...anim.from,
					values: { ...anim.from.values, [key]: { ...value } },
				},
			}))
		: ba;

/**
 * Add a property to a custom starting point (0.6.12, the start panel's
 * "Add property"): the first keyframe gets it too, at its default, unless
 * it already sets it, so the block animates back to normal (rule 3 would
 * otherwise hold the start). Later edits of the start don't touch the
 * first keyframe; removing the property from the start takes it back out
 * of the first keyframe while it is still at its default (1.1.1, see
 * `removeStartValue()`).
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        key    Property name.
 * @param {AnimValue}     value  Starting value.
 * @return {BlockAnimator} Updated block data.
 */
export const addStartValue = (ba, animId, key, value) =>
	isProperty(key)
		? updateKeyframesTabWith(ba, animId, (anim) => {
				const [first, ...rest] = anim.keyframes ?? [];
				const sets =
					!first ||
					(first.values?.[key] !== undefined &&
						first.values?.[key] !== null);
				return {
					...anim,
					from: {
						...anim.from,
						values: { ...anim.from.values, [key]: { ...value } },
					},
					keyframes: sets
						? anim.keyframes
						: [
								{
									...first,
									values: {
										...first.values,
										[key]: { ...PROPERTIES[key].default },
									},
								},
								...rest,
							],
				};
			})
		: ba;

/**
 * Remove one starting value: the starting point is at its default there.
 * The first keyframe loses the property too while it holds the property's
 * default (1.1.1, user 2026-12-16; what `addStartValue()` put there, so
 * add then remove leaves the keyframes as they were). Any other value in
 * the first keyframe is the user's and stays. A first keyframe left with
 * no values stays, empty (the block passes through it). Before 1.1.1
 * (0.6.12) removing it left the first keyframe alone.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        key    Property name.
 * @return {BlockAnimator} Updated block data.
 */
export const removeStartValue = (ba, animId, key) =>
	updateKeyframesTabWith(ba, animId, (anim) => {
		if (!(key in (anim.from.values ?? {}))) return anim;
		const [first, ...rest] = anim.keyframes ?? [];
		const atDefault =
			isProperty(key) &&
			first?.values?.[key] !== undefined &&
			first.values[key] !== null &&
			first.values[key].value === PROPERTIES[key].default.value;
		return {
			...anim,
			from: { ...anim.from, values: without(anim.from.values, key) },
			keyframes: atDefault
				? [{ ...first, values: without(first.values, key) }, ...rest]
				: anim.keyframes,
		};
	});

/**
 * Whether the "Start from…" panel lists properties (1.1.1): a custom
 * starting point that sets at least one. The panel's own rule, not the
 * stored values alone: values kept from "custom" while "Last animation" is
 * ticked (`setStartMode()`) aren't listed. While it lists some, the
 * "Last animation" box is hidden; while "Last animation" is ticked, the
 * properties and "Add property" are.
 *
 * @param {StartingPoint} from
 * @return {boolean} True when properties are listed.
 */
export const listsStartValues = (from) =>
	from?.mode === 'custom' &&
	PROPERTY_KEYS.some(
		(key) => from.values?.[key] !== undefined && from.values?.[key] !== null
	);
