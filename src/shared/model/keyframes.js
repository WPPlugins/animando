/**
 * Animation data model (CQ-61: split by concern from animations.js; the rules
 * in model/index.js apply). Keyframe edits: add, duplicate, remove, timing,
 * values.
 */
/** @import { BlockAnimator, Animation, Keyframe, AnimValue, StartingPoint, Playback } from './types' */
import { createId } from './ids';
import { isProperty } from '../properties';
import { createKeyframe } from './factories';
import { getKeyframe } from './queries';
import { updateKeyframesTabWith, without, cloneValues } from './internal';
import { withExt } from './ext';

/**
 * Apply `fn` to one keyframe of one animation.
 *
 * @param {BlockAnimator}             ba
 * @param {string}                    animId
 * @param {string}                    kfId
 * @param {(k: Keyframe) => Keyframe} fn
 * @return {BlockAnimator} Updated block data.
 */
const updateKeyframeWith = (ba, animId, kfId, fn) =>
	updateKeyframesTabWith(ba, animId, (anim) => {
		const index = anim.keyframes.findIndex((k) => k.id === kfId);
		if (index === -1) return anim;
		const keyframes = [...anim.keyframes];
		keyframes[index] = fn(keyframes[index]);
		return { ...anim, keyframes };
	});

/**
 * Seconds as a non-negative number with at most 2 decimals
 * (avoids float noise like 0.30000000000000004 in the saved markup).
 *
 * @param {*} seconds
 * @return {number} Clean value.
 */
const toSeconds = (seconds) => {
	const n = Number(seconds);
	return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};

/**
 * Append a keyframe (default: a new default keyframe). Pass your own from
 * `createKeyframe()` when the caller needs to know its id.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {Keyframe}      [keyframe]
 * @return {BlockAnimator} Updated block data.
 */
export const addKeyframe = (ba, animId, keyframe = createKeyframe()) =>
	updateKeyframesTabWith(ba, animId, (anim) => ({
		...anim,
		keyframes: [...anim.keyframes, keyframe],
	}));

/**
 * Insert a copy of a keyframe right after it.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        kfId
 * @param {string}        [newId] Id for the copy (generated if omitted).
 * @return {BlockAnimator} Updated block data.
 */
export const duplicateKeyframe = (
	ba,
	animId,
	kfId,
	newId = createId('keyframe')
) =>
	updateKeyframesTabWith(ba, animId, (anim) => {
		const index = anim.keyframes.findIndex((k) => k.id === kfId);
		if (index === -1) return anim;
		const source = anim.keyframes[index];
		// Add-on data copied too, not shared (CQ-65).
		const copy = withExt(
			{ ...source, id: newId, values: cloneValues(source.values) },
			source
		);
		const keyframes = [...anim.keyframes];
		keyframes.splice(index + 1, 0, copy);
		return { ...anim, keyframes };
	});

/**
 * Remove a keyframe. An animation always keeps at least one keyframe.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        kfId
 * @return {BlockAnimator} Updated block data.
 */
export const removeKeyframe = (ba, animId, kfId) =>
	updateKeyframesTabWith(ba, animId, (anim) =>
		anim.keyframes.length > 1 && getKeyframe(anim, kfId)
			? {
					...anim,
					keyframes: anim.keyframes.filter((k) => k.id !== kfId),
				}
			: anim
	);

/**
 * Update keyframe timing. Only `duration`, `delay` and `ease` are accepted;
 * seconds are clamped to >= 0 and rounded to 2 decimals.
 *
 * @param {BlockAnimator}                                      ba
 * @param {string}                                             animId
 * @param {string}                                             kfId
 * @param {{duration?: number, delay?: number, ease?: string}} changes
 * @return {BlockAnimator} Updated block data.
 */
export const updateKeyframeTiming = (ba, animId, kfId, changes) => {
	const clean = {};
	if ('duration' in changes) clean.duration = toSeconds(changes.duration);
	if ('delay' in changes) clean.delay = toSeconds(changes.delay);
	if (typeof changes.ease === 'string' && changes.ease) {
		clean.ease = changes.ease;
	}
	if (!Object.keys(clean).length) return ba;
	return updateKeyframeWith(ba, animId, kfId, (kf) => ({
		...kf,
		...clean,
	}));
};

/**
 * Set one animated value of a keyframe.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        kfId
 * @param {string}        key    Property name.
 * @param {AnimValue}     value
 * @return {BlockAnimator} Updated block data.
 */
export const setKeyframeValue = (ba, animId, kfId, key, value) =>
	isProperty(key)
		? updateKeyframeWith(ba, animId, kfId, (kf) => ({
				...kf,
				values: { ...kf.values, [key]: { ...value } },
			}))
		: ba;

/**
 * Remove one animated value of a keyframe: the property passes through it
 * (rule 3, 0.6.12).
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        kfId
 * @param {string}        key    Property name.
 * @return {BlockAnimator} Updated block data.
 */
export const removeKeyframeValue = (ba, animId, kfId, key) =>
	updateKeyframeWith(ba, animId, kfId, (kf) => {
		if (!(key in (kf.values ?? {}))) return kf;
		return { ...kf, values: without(kf.values, key) };
	});
