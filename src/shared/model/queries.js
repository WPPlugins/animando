/**
 * Animation data model (CQ-61: split by concern from animations.js; the rules
 * in model/index.js apply). Reading a block's data: an animation, a keyframe,
 * whether a trigger can be added.
 */
/** @import { BlockAnimator, Animation, Keyframe, AnimValue, StartingPoint, Playback } from './types' */
import { TRIGGERS, TRIGGER_TYPES, isTrigger } from '../triggers';

/**
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @return {Animation|undefined} The animation, if present.
 */
export const getAnimation = (ba, animId) =>
	ba?.animations.find((a) => a.id === animId);

/**
 * @param {Animation} animation
 * @param {string}    kfId
 * @return {Keyframe|undefined} The keyframe, if present.
 */
export const getKeyframe = (animation, kfId) =>
	animation?.keyframes.find((k) => k.id === kfId);

/**
 * Whether one more animation with this trigger fits on the block
 * (e.g. only one `load` animation per block), and the trigger is allowed
 * for the block type.
 *
 * @param {BlockAnimator}         ba
 * @param {string}                triggerType
 * @param {ReadonlyArray<string>} [allowedTriggers] Triggers allowed for the block
 *                                                  type (default: all).
 * @return {boolean} True if it can be added.
 */
export const canAddAnimation = (
	ba,
	triggerType,
	allowedTriggers = TRIGGER_TYPES
) => {
	if (!isTrigger(triggerType) || !allowedTriggers.includes(triggerType)) {
		return false;
	}
	const count = ba.animations.filter(
		(a) => a.trigger.type === triggerType
	).length;
	return count < TRIGGERS[triggerType].maxPerBlock;
};
