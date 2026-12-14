/**
 * Editor store actions (CQ-61: split by area from actions.js, mirroring
 * shared/model; the rules in actions/index.js apply). Copy and paste.
 */
/** @import { BlockAnimator } from '../../../shared/model/types' */
/** @import { Thunk } from './internal' */
import { __, sprintf } from '@wordpress/i18n';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { store as noticesStore } from '@wordpress/notices';
import * as model from '../../../shared/model/animations';
import { getAllowedTriggers } from '../../settings';
import { targetClassName } from '../../../shared/triggers';
import { setActiveAnimation } from './ui';
import { updateBlockAnimator } from './update';
import { enableAnimator } from './edits';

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
