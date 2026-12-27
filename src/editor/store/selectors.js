/**
 * Selectors.
 *
 * Data selectors read the `blockAnimator` attribute through
 * `core/block-editor` (registry selectors). They return the stored objects
 * themselves (no copies), so `useSelect` only re-renders when the data
 * really changes.
 *
 * @typedef {import('../../shared/model/types').BlockAnimator} BlockAnimator
 * @typedef {import('../../shared/model/types').Animation}     Animation
 * @typedef {import('../../shared/model/types').AnimValues}    AnimValues
 */
import { createRegistrySelector } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { migrate } from '../../shared/model/migrate';
import { readBlockAnimator } from './read';
import { getKeyframeValues } from '../../shared/timeline';
import {
	getAnimation as findAnimation,
	getMode,
	getTab,
	hasDeletedPreset,
} from '../../shared/model/animations';
import { ATTRIBUTE, START_PANEL, NO_VALUES } from './constants';

/* ---- UI state ---------------------------------------------------------- */

/**
 * @param {Object} state
 * @return {string|null} Open animation panel.
 */
export const getActiveAnimationId = (state) => state.activeAnimationId;

/**
 * @param {Object} state
 * @return {Object|null} Animation copied with "Copy animation", if any.
 */
export const getCopiedAnimation = (state) => state.clipboard;

/**
 * @param {Object} state
 * @return {Object[]} Saved presets ("My presets"), in the order saved.
 */
export const getSavedPresets = (state) => state.savedPresets;

/**
 * Tab viewed in the open animation; null = the tab that plays (see
 * `getViewedTab`).
 *
 * @param {Object} state
 * @return {string|null} 'preset', 'keyframes' or null.
 */
export const getActiveTab = (state) => state.activeTab;

/**
 * @param {Object} state
 * @return {string|null} Open keyframe panel (or `START_PANEL`).
 */
export const getActiveKeyframeId = (state) => state.activeKeyframeId;

/**
 * @param {Object} state
 * @param {string} clientId
 * @return {BlockAnimator|undefined} Data saved when the animator was switched off.
 */
export const getCachedBlockAnimator = (state, clientId) =>
	state.disabledCache[clientId];

/* ---- Block data -------------------------------------------------------- */

/**
 * The block's animation data, or null when the animator is off: as the
 * editor shows it (`readBlockAnimator()`: an animation whose saved preset
 * was deleted shows as a keyframe animation, CQ-58).
 *
 * @param {Object} state
 * @param {string} clientId
 * @return {BlockAnimator|null} Data.
 */
export const getBlockAnimator = createRegistrySelector(
	(select) => (state, clientId) =>
		readBlockAnimator(
			select(blockEditorStore).getBlockAttributes(clientId)?.[ATTRIBUTE]
		)
);

/**
 * Whether the block's stored data has an animation whose saved preset was
 * deleted (shown as a keyframe animation until the block's next edit
 * stores it so; the notice, CQ-58).
 *
 * @param {Object} state
 * @param {string} clientId
 * @return {boolean} True if one has.
 */
export const hasStoredDeletedPreset = createRegistrySelector(
	(select) => (state, clientId) =>
		!!migrate(
			select(blockEditorStore).getBlockAttributes(clientId)?.[ATTRIBUTE]
		)?.animations.some(hasDeletedPreset)
);

/**
 * @param {Object} state
 * @param {string} clientId
 * @return {boolean} True when the animator is on for this block.
 */
export const isAnimatorEnabled = (state, clientId) =>
	!!getBlockAnimator(state, clientId);

/**
 * @param {Object} state
 * @param {string} clientId
 * @param {string} animationId
 * @return {Animation|undefined} The animation.
 */
export const getAnimation = (state, clientId, animationId) =>
	findAnimation(getBlockAnimator(state, clientId), animationId);

/**
 * Values of one panel of an animation: a keyframe, or the starting point
 * (`START_PANEL`). Sparse (fill defaults with `resolveValues`). The
 * starting point has values only in "custom" mode (`NO_VALUES` otherwise).
 *
 * @param {Object}      state
 * @param {string}      clientId
 * @param {string}      animationId
 * @param {string|null} panelId     Keyframe id or `START_PANEL`.
 * @return {AnimValues|null} Values; null when the animation or the panel
 *         doesn't exist.
 */
export const getPanelValues = (state, clientId, animationId, panelId) => {
	const animation = getAnimation(state, clientId, animationId);
	if (!animation || !panelId) return null;

	// Panels are the Keyframes tab's, also while a preset plays (cached:
	// its placeholder keyframe keeps its id).
	const { from, keyframes } = getTab(animation, 'keyframes');
	if (panelId === START_PANEL) {
		return from.mode === 'custom' ? (from.values ?? NO_VALUES) : NO_VALUES;
	}
	return keyframes.find((k) => k.id === panelId)?.values ?? null;
};

/**
 * Tab viewed for an animation: the one chosen in the open animation, else
 * the one that plays.
 *
 * @param {Object} state
 * @param {string} clientId
 * @param {string} animationId
 * @return {'preset'|'keyframes'} Tab.
 */
export const getViewedTab = (state, clientId, animationId) => {
	const animation = getAnimation(state, clientId, animationId);
	return (
		(animationId === state.activeAnimationId && state.activeTab) ||
		getMode(animation)
	);
};

/** getKeyframeValues() per Keyframes tab: the same objects for useSelect. */
const shownValues = new WeakMap();

/**
 * A conversion context as a cache key.
 *
 * @param {?Object} context `{ size, viewport }` (useCanvasSize()).
 * @return {string} Key.
 */
const contextKey = (context) =>
	[
		context?.size?.width,
		context?.size?.height,
		context?.viewport?.width,
		context?.viewport?.height,
	].join(',');

/**
 * What each keyframe of a Keyframes tab shows (rule 3: a property it
 * doesn't set, the value it passes through there), cached.
 *
 * @param {{from: Object, keyframes: Object[]}} tab     getTab( …, 'keyframes' ).
 * @param {?Object}                             context Block and window
 *                                                      sizes in the canvas
 *                                                      (a unit change
 *                                                      inside a span).
 * @return {AnimValues[]} Complete values per keyframe.
 */
const keyframesShown = (tab, context) => {
	const key = contextKey(context);
	const cached = shownValues.get(tab.keyframes);
	if (cached?.from === tab.from && cached.key === key) return cached.values;
	const values = getKeyframeValues(tab, { context: context ?? undefined });
	shownValues.set(tab.keyframes, { from: tab.from, key, values });
	return values;
};

/**
 * What one keyframe of the Keyframes tab shows, complete: the values it
 * sets, and those it passes through (rule 3, 0.6.12). An added property
 * starts at it, so adding it doesn't move the block.
 *
 * @param {Object}  state
 * @param {string}  clientId
 * @param {string}  animationId
 * @param {string}  keyframeId
 * @param {?Object} [context]   useCanvasSize(): converts a unit change
 *                              inside a span as the unit switch does.
 * @return {AnimValues|null} Values, or null for an unknown keyframe.
 */
export const getKeyframeShownValues = (
	state,
	clientId,
	animationId,
	keyframeId,
	context = null
) => {
	const animation = getAnimation(state, clientId, animationId);
	if (!animation) return null;
	const tab = getTab(animation, 'keyframes');
	const index = tab.keyframes.findIndex((k) => k.id === keyframeId);
	return index < 0 ? null : keyframesShown(tab, context)[index];
};

/**
 * Values the editor canvas should show for the block: those of the open
 * panel in the Keyframes tab: "Start from…" (its own values), or a
 * keyframe, complete (0.6.12: what it shows, getKeyframeShownValues());
 * `null` when nothing is open, and in the Presets tab (the block stays in
 * place).
 *
 * @param {Object}  state
 * @param {string}  clientId
 * @param {?Object} [context] useCanvasSize() (see getKeyframeShownValues()).
 * @return {AnimValues|null} Values to preview.
 */
export const getPreviewValues = (state, clientId, context = null) => {
	const animationId = state.activeAnimationId;
	const animation = getAnimation(state, clientId, animationId);
	if (!animation) return null;
	// Presets tab: the block stays in place (it moves only while Preview
	// plays; user's review, 2026-10-20).
	if (getViewedTab(state, clientId, animationId) === 'preset') {
		return null;
	}
	const panelId = state.activeKeyframeId;
	if (!panelId || panelId === START_PANEL) {
		return getPanelValues(state, clientId, animationId, panelId);
	}
	return getKeyframeShownValues(
		state,
		clientId,
		animationId,
		panelId,
		context
	);
};
