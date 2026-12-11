// WP
import { useEffect, useState } from '@wordpress/element';
import { useSelect } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';

/**
 * A check on the block's markup or its element in the canvas, run after
 * render (not during it) and again when the block or its inner blocks
 * change; only while `enabled`.
 *
 * @param {string}                                   clientId
 * @param {boolean}                                  enabled
 * @param {(block: Object, clientId: string) => any} check    (block, clientId) →
 *                                                            found (or what
 *                                                            was found);
 *                                                            defined once
 *                                                            (module level).
 * @return {any} The check's result; false while not enabled.
 */
export function useBlockCheck(clientId, enabled, check) {
	const block = useSelect(
		(select) => enabled && select(blockEditorStore).getBlock(clientId),
		[clientId, enabled]
	);
	const [found, setFound] = useState(false);
	useEffect(() => {
		setFound(!!block && check(block, clientId));
	}, [block, clientId, check]);
	return found;
}
