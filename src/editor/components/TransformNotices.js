// WP
import { useEffect, useRef } from '@wordpress/element';
import { useSelect, useRegistry } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { store as noticesStore } from '@wordpress/notices';
// Block Animator
import { store } from '../store';
import {
	NOTICES,
	takeTransformNotices,
	waitingNoticeIds,
} from '../filters/transforms';

/**
 * The animated blocks that hold inner blocks, as one string
 * ("id>inner,inner;…"): the same string doesn't re-render.
 *
 * @param {Function} select `useSelect`'s select.
 * @return {string} Containers.
 */
export const animatedContainersKey = (select) => {
	const be = select(blockEditorStore);
	const animator = select(store);
	return be
		.getClientIdsWithDescendants()
		.flatMap((clientId) => {
			const ba = animator.getBlockAnimator(clientId);
			const inner = ba?.animations?.length
				? be.getBlockOrder(clientId)
				: [];
			return inner.length ? [`${clientId}>${inner.join(',')}`] : [];
		})
		.join(';');
};

/**
 * @param {string} key `animatedContainersKey()`.
 * @return {Map<string, string[]>} Container → its inner blocks.
 */
const parse = (key) =>
	new Map(
		key
			? key.split(';').map((entry) => {
					const [id, inner] = entry.split('>');
					return [id, inner.split(',')];
				})
			: []
	);

/**
 * Snackbars of block transforms (1.1.0; the texts: `NOTICES` in
 * `filters/transforms.js`):
 *
 * - those planned by a transform, once its result is in the editor (the
 *   block switcher's previews run transforms too, and never get there);
 * - "Ungroup" (core replaces the group with its inner blocks, without a
 *   transform filter): an animated block that holds blocks is gone while
 *   its inner blocks are still there, and its data isn't on another block.
 *   Undo brings the group back with its animations.
 *
 * Rendered by the plugin (`registerPlugin`), so it works with the sidebar
 * closed.
 *
 * @return {null} Nothing rendered.
 */
export default function TransformNotices() {
	const registry = /** @type {any} */ (useRegistry());
	const containers = useSelect(animatedContainersKey, []);
	// The waiting notices' result blocks now in the editor.
	const arrived = useSelect((select) => {
		const be = select(blockEditorStore);
		return waitingNoticeIds()
			.filter((clientId) => be.getBlockName(clientId))
			.join(' ');
	}, []);
	const previous = useRef(parse(containers));
	// The block ids of the containers, by client id (to see whether their
	// data moved to another block).
	const previousIds = useRef(new Map());

	const notify = (text) =>
		registry
			.dispatch(noticesStore)
			.createInfoNotice(text, { type: 'snackbar' });

	useEffect(() => {
		if (!arrived) return;
		const be = registry.select(blockEditorStore);
		takeTransformNotices((clientId) => !!be.getBlockName(clientId)).forEach(
			notify
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- registry is stable
	}, [arrived]);

	useEffect(() => {
		const be = registry.select(blockEditorStore);
		const animator = registry.select(store);
		const current = parse(containers);
		const ids = () =>
			new Set(
				be
					.getClientIdsWithDescendants()
					.map((id) => animator.getBlockAnimator(id)?.id)
					.filter(Boolean)
			);
		let blockIds = null;
		for (const [clientId, inner] of previous.current) {
			if (current.has(clientId) || be.getBlockName(clientId)) continue;
			if (!inner.some((id) => be.getBlockName(id))) continue; // deleted
			blockIds ??= ids();
			if (blockIds.has(previousIds.current.get(clientId))) continue; // moved
			notify(NOTICES.ungrouped());
			break;
		}
		previous.current = current;
		previousIds.current = new Map(
			[...current.keys()].map((id) => [
				id,
				animator.getBlockAnimator(id)?.id,
			])
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- registry is stable
	}, [containers]);

	return null;
}
