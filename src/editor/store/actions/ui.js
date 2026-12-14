/**
 * Editor store actions (CQ-61: split by area from actions.js, mirroring
 * shared/model; the rules in actions/index.js apply). UI state: the open
 * animation, keyframe and tab.
 */
/** @import { BlockAnimator } from '../../../shared/model/types' */
/** @import { Thunk } from './internal' */

/**
 * Open an animation panel (and optionally one of its keyframes).
 *
 * @param {string|null} animationId
 * @param {string|null} [keyframeId]
 * @return {Object} Action.
 */
export const setActiveAnimation = (animationId, keyframeId = null) => ({
	type: 'SET_ACTIVE_ANIMATION',
	animationId,
	keyframeId,
});

/**
 * Open a keyframe panel (`START_PANEL` for "Start from…", null to close).
 *
 * @param {string|null} keyframeId
 * @return {Object} Action.
 */
export const setActiveKeyframe = (keyframeId) => ({
	type: 'SET_ACTIVE_KEYFRAME',
	keyframeId,
});

/**
 * Show a tab of the open animation ('preset' or 'keyframes'). Viewing never
 * changes what plays on the site (`setMode`).
 *
 * @param {string} tab
 * @return {Object} Action.
 */
export const setActiveTab = (tab) => ({ type: 'SET_ACTIVE_TAB', tab });

/**
 * Close all panels (block deselected, sidebar closed…).
 *
 * @return {Object} Action.
 */
export const resetPanels = () => ({ type: 'RESET_PANELS' });
