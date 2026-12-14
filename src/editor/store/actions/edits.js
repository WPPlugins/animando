/**
 * Editor store actions (CQ-61: split by area from actions.js, mirroring
 * shared/model; the rules in actions/index.js apply). Animator on/off, and
 * animation-level edits: add, remove, rename, playback.
 */
/** @import { BlockAnimator } from '../../../shared/model/types' */
/** @import { Thunk } from './internal' */
import { store as blockEditorStore } from '@wordpress/block-editor';
import * as model from '../../../shared/model/animations';
import { ATTRIBUTE } from '../constants';
import { getAllowedTriggers } from '../../settings';
import { setActiveAnimation, resetPanels } from './ui';
import { updateBlockAnimator } from './update';
import { modelAction } from './internal';

// One action per model function; see shared/model/animations.js for docs.
export const setEnabled = modelAction(model.setEnabled);

export const renameAnimation = modelAction(model.renameAnimation);

export const setPlayback = modelAction(model.setPlayback);

/**
 * Create an animation and open its first keyframe.
 *
 * @param {string} clientId
 * @param {Object} args     `{ name, triggerType }`, see `createAnimation`.
 * @return {Thunk} Thunk.
 */
export const addAnimation =
	(clientId, args) =>
	({ dispatch, registry }) => {
		// New animations open in the Presets tab on "Select a preset"
		// (0.6.5: no default preset); they play nothing until one is chosen.
		const animation = model.createAnimation({
			...args,
			presetTab: !args.preset,
		});
		const allowed = getAllowedTriggers(
			registry.select(blockEditorStore).getBlockName(clientId)
		);
		dispatch(
			updateBlockAnimator(clientId, (ba) =>
				model.addAnimation(ba, animation, allowed)
			)
		);
		dispatch(setActiveAnimation(animation.id, null));
	};

/**
 * @param {string} clientId
 * @param {string} animationId
 * @return {Thunk} Thunk.
 */
export const removeAnimation =
	(clientId, animationId) =>
	({ dispatch }) => {
		dispatch(
			updateBlockAnimator(clientId, (ba) =>
				model.removeAnimation(ba, animationId)
			)
		);
		dispatch(resetPanels());
	};

/**
 * Switch the animator on for a block: restores the data cached when it was
 * switched off in this session, or starts empty.
 *
 * @param {string} clientId
 * @return {Thunk} Thunk.
 */
export const enableAnimator =
	(clientId) =>
	({ registry, select, dispatch }) => {
		if (select.getBlockAnimator(clientId)) return;
		const value =
			select.getCachedBlockAnimator(clientId) ??
			model.createBlockAnimator();
		registry
			.dispatch(blockEditorStore)
			.updateBlockAttributes(clientId, { [ATTRIBUTE]: value });
		dispatch({ type: 'UNCACHE_BLOCK_ANIMATOR', clientId });
	};

/**
 * Switch the animator off: the attribute is removed (nothing is saved or
 * printed for this block) and the data is kept in memory for this session.
 *
 * @param {string} clientId
 * @return {Thunk} Thunk.
 */
export const disableAnimator =
	(clientId) =>
	({ registry, select, dispatch }) => {
		const value = select.getBlockAnimator(clientId);
		if (!value) return;
		dispatch({ type: 'CACHE_BLOCK_ANIMATOR', clientId, value });
		dispatch(resetPanels());
		registry
			.dispatch(blockEditorStore)
			.updateBlockAttributes(clientId, { [ATTRIBUTE]: undefined });
	};
