/**
 * Store state: editor UI only.
 *
 * Animation data is NOT kept here: it lives in the `blockAnimator` block
 * attribute, owned by `core/block-editor` (which gives us saving, dirty
 * state, undo/redo, copy/paste, …). The selectors read it from there.
 */
import { combineReducers } from '@wordpress/data';
import { savedPresets as initialSavedPresets } from '../settings';

/**
 * Animation panel open in the sidebar (null = none).
 *
 * @param {string|null} state
 * @param {Object}      action
 * @return {string|null} Animation id.
 */
function activeAnimationId(state = null, action) {
	switch (action.type) {
		case 'SET_ACTIVE_ANIMATION':
			return action.animationId;
		case 'RESET_PANELS':
			return null;
	}
	return state;
}

/**
 * Keyframe panel open in the sidebar: a keyframe id, `START_PANEL`, or null.
 *
 * @param {string|null} state
 * @param {Object}      action
 * @return {string|null} Keyframe id.
 */
function activeKeyframeId(state = null, action) {
	switch (action.type) {
		case 'SET_ACTIVE_KEYFRAME':
			return action.keyframeId;
		case 'SET_ACTIVE_ANIMATION':
			return action.keyframeId ?? null;
		case 'RESET_PANELS':
			return null;
	}
	return state;
}

/**
 * Editor tab viewed in the open animation: 'preset', 'keyframes', or null
 * (= the tab that plays). Viewing never changes what plays.
 *
 * @param {string|null} state
 * @param {Object}      action
 * @return {string|null} Tab.
 */
function activeTab(state = null, action) {
	switch (action.type) {
		case 'SET_ACTIVE_TAB':
			return action.tab;
		case 'SET_ACTIVE_ANIMATION':
			return action.tab ?? null;
		case 'RESET_PANELS':
			return null;
	}
	return state;
}

/**
 * Data of blocks whose animator was switched off in this session, keyed by
 * clientId, so switching it back on restores the animations.
 *
 * @param {Object} state
 * @param {Object} action
 * @return {Object} Cache.
 */
function disabledCache(state = {}, action) {
	switch (action.type) {
		case 'CACHE_BLOCK_ANIMATOR':
			return { ...state, [action.clientId]: action.value };
		case 'UNCACHE_BLOCK_ANIMATOR': {
			const { [action.clientId]: _removed, ...rest } = state;
			return rest;
		}
	}
	return state;
}

/**
 * Animation copied with "Copy animation" (0.6.4), pasted from the "New
 * Animation" panel of any block. Kept until the editor is closed (not
 * cleared with the panels), so it pastes into several blocks in turn.
 *
 * @param {Object|null} state
 * @param {Object}      action
 * @return {Object|null} Copied animation.
 */
function clipboard(state = null, action) {
	switch (action.type) {
		case 'COPY_ANIMATION':
			return action.animation;
	}
	return state;
}

/**
 * Saved presets (0.6.5) for the "My presets" group: those printed by PHP,
 * then those saved in this session ("Save as preset…").
 *
 * @param {Object[]} state
 * @param {Object}   action
 * @return {Object[]} Saved presets.
 */
function savedPresets(state = initialSavedPresets, action) {
	switch (action.type) {
		case 'ADD_SAVED_PRESET':
			return [...state, action.preset];
	}
	return state;
}

export default combineReducers({
	activeAnimationId,
	activeKeyframeId,
	activeTab,
	disabledCache,
	clipboard,
	savedPresets,
});
