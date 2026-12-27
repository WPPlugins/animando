/**
 * Animation data model (CQ-61: split by concern from animations.js; the rules
 * in model/index.js apply). Copy and paste: an animation, or its motion onto
 * another.
 */
/** @import { BlockAnimator, Animation, Keyframe, AnimValue, StartingPoint, Playback } from './types' */
import { createId } from './ids';
import { TRIGGER_TYPES, isTrigger } from '../triggers';
import { createBlockAnimator } from './factories';
import { canAddAnimation } from './queries';
import { updateAnimationWith, cloneValues, fitToTrigger } from './internal';
import { withExt } from './ext';
import { addAnimation } from './edits';
import { MAX_REPEAT } from '../playback';

/**
 * A copy of an animation with new ids: the animation, its keyframes and
 * the Keyframes tab's keyframes kept in `manual` (Copy animation, 0.6.x:
 * ids must stay unique in the block that gets the copy; CQ-21).
 *
 * @param {Animation} anim
 * @return {Animation} Copy (values copied too, nothing shared).
 */
export const cloneAnimation = (anim) => {
	// Add-on data copied too, not shared (CQ-65).
	const cloneKeyframe = (kf) =>
		withExt(
			{
				...kf,
				id: createId('keyframe'),
				values: cloneValues(kf.values ?? {}),
			},
			kf
		);
	let copy = {
		...anim,
		id: createId('animation'),
		trigger: {
			...anim.trigger,
			options: { ...anim.trigger?.options },
		},
		from: { ...anim.from, values: cloneValues(anim.from?.values ?? {}) },
		keyframes: (anim.keyframes ?? []).map(cloneKeyframe),
	};
	copy = withExt(copy, anim);
	if (anim.playback) {
		copy.playback = { ...anim.playback };
		// 10 repeats saved before 1.1.0: a copy is new, it gets the most that
		// can be chosen (10×; release check 1.1.0, round 3).
		if (copy.playback.repeat > MAX_REPEAT)
			copy.playback.repeat = MAX_REPEAT;
	}
	if (anim.preset) {
		copy.preset = { ...anim.preset, options: { ...anim.preset.options } };
	}
	if (anim.manual) {
		copy.manual = {
			from: {
				...anim.manual.from,
				values: cloneValues(anim.manual.from?.values ?? {}),
			},
			keyframes: (anim.manual.keyframes ?? []).map(cloneKeyframe),
		};
	}
	return copy;
};

/**
 * Why a copied animation can't be pasted into a block (Copy animation,
 * 0.6.4): `'off'` (its trigger is turned off for the block type), `'full'`
 * (the block already has as many animations with that trigger as it can
 * hold: its one Load animation), or null (it can).
 *
 * @param {BlockAnimator|null}    ba                The block's data (null: animator off).
 * @param {string}                triggerType
 * @param {ReadonlyArray<string>} [allowedTriggers] See `canAddAnimation`.
 * @return {'off'|'full'|null} Reason, or null.
 */
export const pasteBlocker = (
	ba,
	triggerType,
	allowedTriggers = TRIGGER_TYPES
) => {
	if (!isTrigger(triggerType) || !allowedTriggers.includes(triggerType)) {
		return 'off';
	}
	return canAddAnimation(
		ba ?? createBlockAnimator(),
		triggerType,
		allowedTriggers
	)
		? null
		: 'full';
};

/**
 * Paste a copied animation (Copy animation, 0.6.4): a copy with new ids
 * (`cloneAnimation`), everything else as is. Ignored, like `addAnimation`,
 * when `pasteBlocker` gives a reason.
 *
 * @param {BlockAnimator}         ba
 * @param {Animation}             animation         The copied animation.
 * @param {ReadonlyArray<string>} [allowedTriggers] See `canAddAnimation`.
 * @return {BlockAnimator} Updated block data.
 */
export const pasteAnimation = (ba, animation, allowedTriggers) =>
	addAnimation(ba, cloneAnimation(animation), allowedTriggers);

/**
 * "Paste animation" into an existing animation (0.6.4): its motion becomes
 * the copied one's — preset or keyframes, playback, starting point, with
 * new keyframe ids — and it keeps its own id, name and trigger (type and
 * options) and add-on data (`ext`, CQ-65). What the copy needs and this trigger doesn't allow falls back
 * like a preset does (`presetOutput()`): "start from previous" becomes the
 * default start, a preset is generated again for this trigger, and the
 * playback is cleaned for it (∞ becomes 10 plays, 9 repeats, where it can't loop).
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {Animation}     copied The copied animation.
 * @return {BlockAnimator} Updated block data.
 */
export const pasteMotion = (ba, animId, copied) =>
	updateAnimationWith(ba, animId, (anim) => {
		const {
			id: _id,
			name: _name,
			trigger: _trigger,
			ext: _ext,
			...motion
		} = cloneAnimation(copied);
		// Its own add-on data too (CQ-65): the free plugin can't tell what
		// an add-on's data belongs to, so it keeps the animation's; the
		// pasted keyframes bring theirs.
		return fitToTrigger(
			withExt(
				{
					...motion,
					id: anim.id,
					name: anim.name,
					trigger: anim.trigger,
				},
				anim
			)
		);
	});
