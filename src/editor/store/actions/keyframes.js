/**
 * Editor store actions (CQ-61: split by area from actions.js, mirroring
 * shared/model; the rules in actions/index.js apply). Keyframe edits.
 */
/** @import { BlockAnimator } from '../../../shared/model/types' */
/** @import { Thunk } from './internal' */
import * as model from '../../../shared/model/animations';
import { createId } from '../../../shared/model/ids';
import { setActiveKeyframe } from './ui';
import { updateBlockAnimator } from './update';
import { modelAction } from './internal';

export const updateKeyframeTiming = modelAction(model.updateKeyframeTiming);

export const setKeyframeValue = modelAction(model.setKeyframeValue);

export const removeKeyframeValue = modelAction(model.removeKeyframeValue);

/**
 * Append a keyframe and open it.
 *
 * @param {string} clientId
 * @param {string} animationId
 * @return {Thunk} Thunk.
 */
export const addKeyframe =
	(clientId, animationId) =>
	({ dispatch }) => {
		const keyframe = model.createKeyframe();
		dispatch(
			updateBlockAnimator(clientId, (ba) =>
				model.addKeyframe(ba, animationId, keyframe)
			)
		);
		dispatch(setActiveKeyframe(keyframe.id));
	};

/**
 * Duplicate a keyframe and open the copy.
 *
 * @param {string} clientId
 * @param {string} animationId
 * @param {string} keyframeId
 * @return {Thunk} Thunk.
 */
export const duplicateKeyframe =
	(clientId, animationId, keyframeId) =>
	({ dispatch }) => {
		const newId = createId('keyframe');
		dispatch(
			updateBlockAnimator(clientId, (ba) =>
				model.duplicateKeyframe(ba, animationId, keyframeId, newId)
			)
		);
		dispatch(setActiveKeyframe(newId));
	};

/**
 * Remove a keyframe and open the one before it.
 *
 * @param {string} clientId
 * @param {string} animationId
 * @param {string} keyframeId
 * @return {Thunk} Thunk.
 */
export const removeKeyframe =
	(clientId, animationId, keyframeId) =>
	({ dispatch, select }) => {
		const keyframes =
			select.getAnimation(clientId, animationId)?.keyframes ?? [];
		const index = keyframes.findIndex((k) => k.id === keyframeId);
		dispatch(
			updateBlockAnimator(clientId, (ba) =>
				model.removeKeyframe(ba, animationId, keyframeId)
			)
		);
		dispatch(
			setActiveKeyframe(keyframes[Math.max(0, index - 1)]?.id ?? null)
		);
	};
