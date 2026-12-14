/**
 * Editor store actions (CQ-61: split by area from actions.js, mirroring
 * shared/model; the rules in actions/index.js apply). Presets and tabs, saved
 * presets.
 */
/** @import { BlockAnimator } from '../../../shared/model/types' */
/** @import { Thunk } from './internal' */
import { __, sprintf } from '@wordpress/i18n';
import { store as noticesStore } from '@wordpress/notices';
import apiFetch from '@wordpress/api-fetch';
import * as model from '../../../shared/model/animations';
import {
	presetDataFromTab,
	registerSavedPresets,
} from '../../../shared/savedPresets';
import { updateBlockAnimator } from './update';
import { modelAction } from './internal';

export const setPreset = modelAction(model.setPreset);

export const setMode = modelAction(model.setMode);

export const editAsKeyframes = modelAction(model.editAsKeyframes);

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
