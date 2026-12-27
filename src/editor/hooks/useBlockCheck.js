// WP
import { useEffect, useState } from '@wordpress/element';
import { useRegistry, useSelect } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';

/**
 * A check on the block's markup or its element in the canvas, run after
 * render (not during it), only while `enabled`:
 *
 * - by default again when the block or its inner blocks change (cheap
 *   checks: a query in the canvas);
 * - with `onSelectAndSave`, only when the block is selected (the panel
 *   mounts) and at each save of the post (CQ-64: checks that serialize
 *   the block, `getBlockContent()`, ran on every change of the selected
 *   block). The save is `core/editor`'s `isSavingPost()`, read by name: no
 *   `@wordpress/editor` import, and nothing where that store isn't there.
 *
 * @param {string}                                   clientId
 * @param {boolean}                                  enabled
 * @param {(block: Object, clientId: string) => any} check                     (block, clientId) →
 *                                                                             found (or what was
 *                                                                             found); defined
 *                                                                             once (module level).
 * @param {Object}                                   [options]
 * @param {boolean}                                  [options.onSelectAndSave] See above.
 * @return {any} The check's result; false while not enabled.
 */
export function useBlockCheck(
	clientId,
	enabled,
	check,
	{ onSelectAndSave = false } = {}
) {
	// @wordpress/data types useRegistry() as a bare Function.
	const registry = /** @type {any} */ (useRegistry());
	const when = useSelect(
		(select) => {
			if (!enabled) return false;
			if (!onSelectAndSave) {
				return select(blockEditorStore).getBlock(clientId);
			}
			return !!(
				/** @type {any} */ (select('core/editor'))?.isSavingPost?.()
			);
		},
		[clientId, enabled, onSelectAndSave]
	);
	const [found, setFound] = useState(false);
	useEffect(() => {
		const block =
			enabled && registry.select(blockEditorStore).getBlock(clientId);
		setFound(!!block && check(block, clientId));
	}, [when, enabled, registry, clientId, check]);
	return found;
}
