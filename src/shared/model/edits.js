/**
 * Animation data model (CQ-61: split by concern from animations.js; the rules
 * in model/index.js apply). Block-level and animation-level edits: on/off, ids,
 * add, remove, rename, playback.
 */
/** @import { BlockAnimator, Animation, Keyframe, AnimValue, StartingPoint, Playback } from './types' */
import { createId } from './ids';
import {
	DEFAULT_PLAYBACK,
	ENDLESS,
	MAX_REPEAT,
	sanitizePlayback,
} from '../playback';
import { getAnimation, canAddAnimation } from './queries';
import { updateAnimationWith } from './internal';

/**
 * Turn playback on the site on/off.
 *
 * @param {BlockAnimator} ba
 * @param {boolean}       enabled
 * @return {BlockAnimator} Updated block data.
 */
export const setEnabled = (ba, enabled) =>
	ba.enabled === !!enabled ? ba : { ...ba, enabled: !!enabled };

/**
 * Give the block a new id (used when a duplicated block still carries the
 * id of the original).
 *
 * @param {BlockAnimator} ba
 * @return {BlockAnimator} Updated block data.
 */
export const regenerateBlockId = (ba) => ({
	...ba,
	id: createId('block'),
});

/**
 * Append an animation (create it with `createAnimation`). Ignored when the
 * trigger limit is reached, the trigger is not allowed or the id already
 * exists.
 *
 * @param {BlockAnimator}         ba
 * @param {Animation}             animation
 * @param {ReadonlyArray<string>} [allowedTriggers] See `canAddAnimation`.
 * @return {BlockAnimator} Updated block data.
 */
export const addAnimation = (ba, animation, allowedTriggers) => {
	if (
		getAnimation(ba, animation.id) ||
		!canAddAnimation(ba, animation.trigger.type, allowedTriggers)
	) {
		return ba;
	}
	return { ...ba, animations: [...ba.animations, animation] };
};

/**
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @return {BlockAnimator} Updated block data.
 */
export const removeAnimation = (ba, animId) =>
	getAnimation(ba, animId)
		? { ...ba, animations: ba.animations.filter((a) => a.id !== animId) }
		: ba;

/**
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        name
 * @return {BlockAnimator} Updated block data.
 */
export const renameAnimation = (ba, animId, name) =>
	updateAnimationWith(ba, animId, (anim) => ({
		...anim,
		name: String(name ?? '').trim(),
	}));

/**
 * Set playback (repeat, yoyo, pause between repeats), cleaned for the
 * animation's trigger (see `../playback.js`). The default (plays once) is
 * stored as no `playback` at all.
 *
 * @param {BlockAnimator}     ba
 * @param {string}            animId
 * @param {Partial<Playback>} changes
 * @return {BlockAnimator} Updated block data.
 */
export const setPlayback = (ba, animId, changes) =>
	updateAnimationWith(ba, animId, (anim) => {
		// Hover: choosing ∞ turns "Repeat while the pointer is over the
		// block" on (an endless hover loop must stop when the pointer leaves).
		const trigger =
			anim.trigger.type === 'hover' && changes.repeat === ENDLESS
				? {
						...anim.trigger,
						options: { ...anim.trigger.options, whileOver: true },
					}
				: anim.trigger;
		const playback = sanitizePlayback(
			{ ...anim.playback, ...changes },
			trigger
		);
		const isDefault =
			playback.repeat === DEFAULT_PLAYBACK.repeat &&
			playback.yoyo === DEFAULT_PLAYBACK.yoyo &&
			playback.repeatDelay === DEFAULT_PLAYBACK.repeatDelay;
		const { playback: old, ...rest } = { ...anim, trigger };
		return isDefault ? rest : { ...rest, playback };
	});

/**
 * More repeats than can be chosen (10, saved before 1.1.0's "10×" = 9
 * repeats) shown as the most that can (release check 1.1.0, round 3): the
 * editor's view (`readBlockAnimator`), stored with the block's next real
 * edit; the site plays what's saved until then.
 *
 * @param {BlockAnimator} ba
 * @return {BlockAnimator} The same object when nothing is above the limit.
 */
export const limitRepeats = (ba) => {
	const over = (anim) => anim.playback?.repeat > MAX_REPEAT;
	if (!ba?.animations?.some(over)) return ba;
	return {
		...ba,
		animations: ba.animations.map((anim) =>
			over(anim)
				? {
						...anim,
						playback: { ...anim.playback, repeat: MAX_REPEAT },
					}
				: anim
		),
	};
};
