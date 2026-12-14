/**
 * Animation data model (CQ-61: split by concern from animations.js; the rules
 * in model/index.js apply). Trigger edits: options, and changing an animation's
 * trigger.
 */
/** @import { BlockAnimator, Animation, Keyframe, AnimValue, StartingPoint, Playback } from './types' */
import { TRIGGERS, TRIGGER_TYPES, isTrigger, createTrigger } from '../triggers';
import { ENDLESS, allowsEndless, sanitizePlayback } from '../playback';
import { getAnimation } from './queries';
import { updateAnimationWith, fitToTrigger } from './internal';

/**
 * Merge trigger options (e.g. `{ onView: true }`, `{ target: '.btn' }`).
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {Object}        options
 * @return {BlockAnimator} Updated block data.
 */
export const setTriggerOptions = (ba, animId, options) =>
	updateAnimationWith(ba, animId, (anim) => {
		const trigger = {
			...anim.trigger,
			options: { ...anim.trigger.options, ...options },
		};
		// An option may change what playback allows (hover ∞ needs
		// `whileOver`).
		return anim.playback
			? {
					...anim,
					trigger,
					playback: sanitizePlayback(anim.playback, trigger),
				}
			: { ...anim, trigger };
	});

/**
 * Why an animation can't move to another trigger (Change trigger…,
 * 0.6.7), as for a new animation: `'same'` (it has that trigger), `'off'`
 * (turned off for the block type), `'full'` (the block already has as
 * many as it can hold, its one Load animation; the animation itself not
 * counted), or null (it can).
 *
 * @param {BlockAnimator}         ba
 * @param {string}                animId
 * @param {string}                triggerType
 * @param {ReadonlyArray<string>} [allowedTriggers] See `canAddAnimation`.
 * @return {'same'|'off'|'full'|null} Reason, or null.
 */
export const triggerChangeBlocker = (
	ba,
	animId,
	triggerType,
	allowedTriggers = TRIGGER_TYPES
) => {
	const anim = getAnimation(ba, animId);
	if (anim?.trigger.type === triggerType) return 'same';
	if (!isTrigger(triggerType) || !allowedTriggers.includes(triggerType)) {
		return 'off';
	}
	const others = ba.animations.filter(
		(a) => a.id !== animId && a.trigger.type === triggerType
	).length;
	return others < TRIGGERS[triggerType].maxPerBlock ? null : 'full';
};

/**
 * What changes when an animation moves to another trigger, besides the
 * trigger options (they start at the new trigger's defaults): `'previous'`
 * ("start from previous animation" becomes the default start: nothing
 * plays before Load) and `'endless'` (∞ becomes 10 repeats: the trigger
 * can't loop). The editor asks first when the list isn't empty.
 *
 * @param {Animation} anim
 * @param {string}    triggerType
 * @return {Array<'previous'|'endless'>} What falls back.
 */
export const triggerChangeEffects = (anim, triggerType) => {
	const trigger = createTrigger(triggerType);
	/** @type {Array<'previous'|'endless'>} */
	const effects = [];
	const usesPrevious = [anim.from, anim.manual?.from].some(
		(from) => from?.mode === 'previous'
	);
	if (usesPrevious && !TRIGGERS[triggerType].allowPreviousStart) {
		effects.push('previous');
	}
	if (anim.playback?.repeat === ENDLESS && !allowsEndless(trigger)) {
		effects.push('endless');
	}
	return effects;
};

/**
 * "Change trigger…" (0.6.7): the animation keeps its id, name and motion;
 * its trigger options start at the new trigger's defaults (they differ per
 * trigger), and what the new trigger doesn't allow falls back like Paste
 * (`fitToTrigger`, `triggerChangeEffects`). Ignored when
 * `triggerChangeBlocker` gives a reason.
 *
 * @param {BlockAnimator}         ba
 * @param {string}                animId
 * @param {string}                triggerType
 * @param {ReadonlyArray<string>} [allowedTriggers] See `canAddAnimation`.
 * @return {BlockAnimator} Updated block data.
 */
export const changeTrigger = (ba, animId, triggerType, allowedTriggers) => {
	if (triggerChangeBlocker(ba, animId, triggerType, allowedTriggers)) {
		return ba;
	}
	return updateAnimationWith(ba, animId, (anim) =>
		fitToTrigger({ ...anim, trigger: createTrigger(triggerType) })
	);
};
