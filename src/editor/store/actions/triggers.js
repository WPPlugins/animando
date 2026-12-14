/**
 * Editor store actions (CQ-61: split by area from actions.js, mirroring
 * shared/model; the rules in actions/index.js apply). Trigger options, and
 * changing an animation's trigger.
 */
/** @import { BlockAnimator } from '../../../shared/model/types' */
/** @import { Thunk } from './internal' */
import { store as blockEditorStore } from '@wordpress/block-editor';
import * as model from '../../../shared/model/animations';
import { getAllowedTriggers } from '../../settings';
import { updateBlockAnimator } from './update';
import { modelAction } from './internal';

export const setTriggerOptions = modelAction(model.setTriggerOptions);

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
