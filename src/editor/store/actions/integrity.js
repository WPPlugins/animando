/**
 * Editor store actions (CQ-61: split by area from actions.js, mirroring
 * shared/model; the rules in actions/index.js apply). Unique animator ids
 * across the post.
 */
/** @import { BlockAnimator } from '../../../shared/model/types' */
/** @import { Thunk } from './internal' */
import { store as blockEditorStore } from '@wordpress/block-editor';
import * as model from '../../../shared/model/animations';
import { ATTRIBUTE } from '../constants';
import { markNextChangeAsNotPersistent } from '../../wp-compat';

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
				markNextChangeAsNotPersistent(editor);
				editor.updateBlockAttributes(id, {
					[ATTRIBUTE]: model.regenerateBlockId(own),
				});
			});
		});
	};
