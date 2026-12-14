/**
 * Animation data model (CQ-61: split by concern from animations.js; the rules
 * in model/index.js apply). The starting point ("Start from…"): mode and
 * values.
 */
/** @import { BlockAnimator, Animation, Keyframe, AnimValue, StartingPoint, Playback } from './types' */
import { PROPERTIES, isProperty } from '../properties';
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
 * otherwise hold the start). Only when it is added: later edits and
 * removing it from the start don't touch the first keyframe.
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
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        key    Property name.
 * @return {BlockAnimator} Updated block data.
 */
export const removeStartValue = (ba, animId, key) =>
	updateKeyframesTabWith(ba, animId, (anim) => {
		if (!(key in (anim.from.values ?? {}))) return anim;
		return {
			...anim,
			from: { ...anim.from, values: without(anim.from.values, key) },
		};
	});
