/**
 * Editor store actions (CQ-61: split by area from actions.js, mirroring
 * shared/model; the rules in actions/index.js apply). The generic data update:
 * apply a model function to the block attribute.
 */
/** @import { BlockAnimator } from '../../../shared/model/types' */
/** @import { Thunk } from './internal' */
import { store as blockEditorStore } from '@wordpress/block-editor';
import * as model from '../../../shared/model/animations';
import { migrate } from '../../../shared/model/migrate';
import { ATTRIBUTE } from '../constants';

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
