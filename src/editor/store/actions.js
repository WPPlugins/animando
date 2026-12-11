/**
 * Actions.
 *
 * - Plain actions change UI state (open panels, cache).
 * - Thunks change animation data: they read the block attribute, apply a
 *   pure function from `shared/model/animations.js`, and write the result
 *   back with `updateBlockAttributes` (so it is saved with the post and
 *   undoable like any block edit).
 *
 * @typedef {import('../../shared/model/types').BlockAnimator} BlockAnimator
 */
import { __, sprintf } from '@wordpress/i18n';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { store as noticesStore } from '@wordpress/notices';
import apiFetch from '@wordpress/api-fetch';
import * as model from '../../shared/model/animations';
import {
	presetDataFromTab,
	registerSavedPresets,
} from '../../shared/savedPresets';
import { createId } from '../../shared/model/ids';
import { migrate } from '../../shared/model/migrate';
import { ATTRIBUTE, START_PANEL } from './constants';
import { getAllowedTriggers } from '../settings';
import { targetClassName } from '../../shared/triggers';

/**
 * Thunk action: `@wordpress/data` calls it with `{ select, dispatch, registry }`.
 *
 * @typedef {(api: Object) => any} Thunk
 */

/* ---- UI state ---------------------------------------------------------- */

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

/* ---- Data: generic update ---------------------------------------------- */

/**
 * Apply `updater` to the block's data and save it to the attribute.
 * Does nothing when the animator is off or nothing changed.
 *
 * @param {string}                               clientId
 * @param {(ba: BlockAnimator) => BlockAnimator} updater
 * @return {Thunk} Thunk.
 */
export const updateBlockAnimator =
	(clientId, updater) =>
	({ registry }) => {
		const current = migrate(
			registry.select(blockEditorStore).getBlockAttributes(clientId)?.[
				ATTRIBUTE
			]
		);
		if (!current) return;
		const next = updater(current);
		if (next !== current) {
			// An edited block moves to the current version (not a newer
			// plugin's data back to this one): its next save drops the
			// classes of version 1 (`savesClasses()`).
			const version = Math.max(next.version, model.MODEL_VERSION);
			registry
				.dispatch(blockEditorStore)
				.updateBlockAttributes(clientId, {
					[ATTRIBUTE]: { ...next, version },
				});
		}
	};

/**
 * Turn a model function `( ba, ...args ) => ba` into an action
 * `( clientId, ...args )`.
 *
 * @param {(ba: Object, ...args: any[]) => Object} fn Function from shared/model/animations.js.
 * @return {(clientId: string, ...args: any[]) => Thunk} Action creator.
 */
const modelAction =
	(fn) =>
	(clientId, ...args) =>
		updateBlockAnimator(clientId, (ba) => fn(ba, ...args));

// One action per model function; see shared/model/animations.js for docs.
export const setEnabled = modelAction(model.setEnabled);
export const renameAnimation = modelAction(model.renameAnimation);
export const setTriggerOptions = modelAction(model.setTriggerOptions);
export const setStartMode = modelAction(model.setStartMode);
export const setStartValue = modelAction(model.setStartValue);
export const addStartValue = modelAction(model.addStartValue);
export const updateKeyframeTiming = modelAction(model.updateKeyframeTiming);
export const setKeyframeValue = modelAction(model.setKeyframeValue);
export const removeStartValue = modelAction(model.removeStartValue);
export const removeKeyframeValue = modelAction(model.removeKeyframeValue);
export const setPlayback = modelAction(model.setPlayback);
export const setPreset = modelAction(model.setPreset);

export const setMode = modelAction(model.setMode);
export const editAsKeyframes = modelAction(model.editAsKeyframes);

/* ---- Data: actions that also move the UI focus ------------------------- */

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
 * "Copy animation" (0.6.4): keep a copy of the animation as it is now (later
 * edits don't change it) and confirm with a notice; the "New Animation"
 * panel of any block then offers to paste it.
 *
 * @param {string} clientId
 * @param {string} animationId
 * @return {Thunk} Thunk.
 */
export const copyAnimation =
	(clientId, animationId) =>
	({ select, dispatch, registry }) => {
		const animation = select.getAnimation(clientId, animationId);
		if (!animation) return;
		dispatch({
			type: 'COPY_ANIMATION',
			animation: model.cloneAnimation(animation),
		});
		const className = targetClassName(animation.trigger.options?.target);
		registry.dispatch(noticesStore).createSuccessNotice(
			className
				? sprintf(
						/* translators: %s: CSS class name, e.g. "my-button". */
						__(
							'Animation copied, with its trigger element (.%s). Select another block to paste it.',
							'animando'
						),
						className
					)
				: __(
						'Animation copied. Select another block to paste it.',
						'animando'
					),
			{ type: 'snackbar', id: 'block-animator-copied' }
		);
	};

/**
 * Paste the copied animation into a block (0.6.4): turns its animator on if
 * needed, adds a copy with new ids (`pasteAnimation`) and opens it. Nothing
 * happens when the block can't take it (`pasteBlocker`: the panel shows
 * why).
 *
 * @param {string} clientId
 * @return {Thunk} Thunk.
 */
export const pasteAnimation =
	(clientId) =>
	({ select, dispatch, registry }) => {
		const copied = select.getCopiedAnimation();
		if (!copied) return;
		dispatch(enableAnimator(clientId));
		const allowed = getAllowedTriggers(
			registry.select(blockEditorStore).getBlockName(clientId)
		);
		const before = select.getBlockAnimator(clientId)?.animations ?? [];
		dispatch(
			updateBlockAnimator(clientId, (ba) =>
				model.pasteAnimation(ba, copied, allowed)
			)
		);
		const after = select.getBlockAnimator(clientId)?.animations ?? [];
		if (after.length > before.length) {
			dispatch(setActiveAnimation(after.at(-1).id, null));
		}
	};

/**
 * "Paste animation" into an existing animation (0.6.4): its motion becomes
 * the copied one's; it keeps its own name and trigger (`pasteMotion`). The
 * panel asks first.
 *
 * @param {string} clientId
 * @param {string} animationId
 * @return {Thunk} Thunk.
 */
export const pasteMotion =
	(clientId, animationId) =>
	({ select, dispatch }) => {
		const copied = select.getCopiedAnimation();
		if (!copied) return;
		dispatch(
			updateBlockAnimator(clientId, (ba) =>
				model.pasteMotion(ba, animationId, copied)
			)
		);
	};

/**
 * "Change trigger…" (0.6.7): the animation keeps its name and motion; its
 * trigger options start at the new trigger's defaults
 * (`model.changeTrigger`). Ignored when the trigger is off for the block
 * type or the block can't hold another (its one Load).
 *
 * @param {string} clientId
 * @param {string} animationId
 * @param {string} triggerType
 * @return {Thunk} Thunk.
 */
export const changeTrigger =
	(clientId, animationId, triggerType) =>
	({ dispatch, registry }) => {
		const allowed = getAllowedTriggers(
			registry.select(blockEditorStore).getBlockName(clientId)
		);
		dispatch(
			updateBlockAnimator(clientId, (ba) =>
				model.changeTrigger(ba, animationId, triggerType, allowed)
			)
		);
	};

/**
 * "Save as preset…" (0.6.5, administrators): save the animation's Keyframes
 * tab (starting point and keyframes, no ids) as a preset of the site
 * (REST, includes/presets.php), then add it to "My presets".
 *
 * @param {string} clientId
 * @param {string} animationId
 * @param {string} name        The preset's name.
 * @return {Thunk} Thunk; resolves to the saved preset, rejects with the
 *         REST error (its `message` is shown in the dialog).
 */
export const saveAsPreset =
	(clientId, animationId, name) =>
	async ({ select, dispatch, registry }) => {
		const animation = select.getAnimation(clientId, animationId);
		if (!animation) return null;
		const preset = await apiFetch({
			path: '/block-animator/v1/presets',
			method: 'POST',
			data: {
				name,
				...presetDataFromTab(model.getKeyframesTab(animation)),
			},
		});
		registerSavedPresets([preset]);
		dispatch({ type: 'ADD_SAVED_PRESET', preset });
		registry.dispatch(noticesStore).createSuccessNotice(
			sprintf(
				/* translators: %s: name of the saved preset. */
				__(
					'Preset “%s” saved. It’s in “My presets” in the Presets tab.',
					'animando'
				),
				preset.name
			),
			{ type: 'snackbar', id: 'block-animator-preset-saved' }
		);
		return preset;
	};

/**
 * Animations of the block whose saved preset was deleted become keyframe
 * animations (0.6.5, `keepDeletedPresetsAsKeyframes`), with a notice. Runs
 * when the block's panel shows; afterwards they are plain keyframe
 * animations, so the notice shows once.
 *
 * @param {string} clientId
 * @return {Thunk} Thunk.
 */
export const keepDeletedPresetsAsKeyframes =
	(clientId) =>
	({ select, dispatch, registry }) => {
		const ba = select.getBlockAnimator(clientId);
		if (ba === model.keepDeletedPresetsAsKeyframes(ba)) return;
		dispatch(
			updateBlockAnimator(clientId, model.keepDeletedPresetsAsKeyframes)
		);
		registry
			.dispatch(noticesStore)
			.createInfoNotice(
				__(
					'A preset this block used was deleted. Its animation plays as before, and is now a keyframe animation.',
					'animando'
				),
				{ type: 'snackbar', id: 'block-animator-preset-deleted' }
			);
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

/**
 * Open "Start from…" and switch the starting point on/off
 * (`custom` ⇄ `default`).
 *
 * @param {string}  clientId
 * @param {string}  animationId
 * @param {boolean} on
 * @return {Thunk} Thunk.
 */
export const toggleStartingPoint =
	(clientId, animationId, on) =>
	({ dispatch }) => {
		dispatch(
			setStartMode(clientId, animationId, on ? 'custom' : 'default')
		);
		dispatch(setActiveKeyframe(on ? START_PANEL : null));
	};

/* ---- Animator on/off --------------------------------------------------- */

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

/* ---- Integrity --------------------------------------------------------- */

/** Blocks that show a saved part or pattern (see savedBlockKey). */
const SHARED_CONTAINERS = ['core/template-part', 'core/block'];

/**
 * Where a block is saved: the template part or synced pattern it belongs
 * to (the nearest one) and its place in it. Two copies of the same saved
 * block get the same key; a block saved with the post or template gets
 * its client id (unique).
 *
 * @param {Object} be       `core/block-editor` selectors.
 * @param {string} clientId
 * @return {string} Key.
 */
const savedBlockKey = (be, clientId) => {
	const path = [];
	let id = clientId;
	while (id) {
		const parent = be.getBlockRootClientId(id);
		path.unshift(be.getBlockIndex(id));
		if (parent && SHARED_CONTAINERS.includes(be.getBlockName(parent))) {
			const { slug, theme, ref } = be.getBlockAttributes(parent) ?? {};
			const entity =
				ref !== undefined ? `pattern:${ref}` : `part:${theme}//${slug}`;
			return `${entity}/${path.join('.')}`;
		}
		id = parent;
	}
	return clientId;
};

/** Blocks waiting for the id check (see ensureUniqueBlockId). */
const pendingIdChecks = new Set();

/**
 * Give a block a new animator id if an EARLIER block in the post already
 * uses it (a duplicated or pasted block carries the original's id — bug
 * B2). The first block keeps its id, so its frontend classes don't change.
 * Not recorded as an undo step: it is part of the duplicate itself.
 *
 * A template part or synced pattern shown twice (a template with the same
 * part twice, a pattern used twice in a post) shows the SAME saved block
 * twice: both copies keep their id (0.6.7). A new id would change the
 * part or pattern itself, and so both copies.
 *
 * Every animated block asks on mount, so the checks are batched: the
 * blocks that ask in the same task are checked in ONE pass over the post
 * (it was one pass per animated block: blocks × animated blocks).
 *
 * @param {string} clientId
 * @return {Thunk} Thunk.
 */
export const ensureUniqueBlockId =
	(clientId) =>
	({ registry, select }) => {
		pendingIdChecks.add(clientId);
		if (pendingIdChecks.size > 1) return; // a pass is already scheduled

		Promise.resolve().then(() => {
			const toCheck = [...pendingIdChecks];
			pendingIdChecks.clear();

			// Animator id → where the first block (document order) that
			// uses it is saved.
			const be = registry.select(blockEditorStore);
			const firstWithId = new Map();
			be.getClientIdsWithDescendants().forEach((id) => {
				const animatorId = select.getBlockAnimator(id)?.id;
				if (animatorId && !firstWithId.has(animatorId)) {
					firstWithId.set(animatorId, savedBlockKey(be, id));
				}
			});

			const editor = registry.dispatch(blockEditorStore);
			toCheck.forEach((id) => {
				const own = select.getBlockAnimator(id);
				if (!own || firstWithId.get(own.id) === savedBlockKey(be, id)) {
					return;
				}
				editor.__unstableMarkNextChangeAsNotPersistent();
				editor.updateBlockAttributes(id, {
					[ATTRIBUTE]: model.regenerateBlockId(own),
				});
			});
		});
	};
