// WP
import { useEffect, useState } from '@wordpress/element';
// Block Animator
import { getBlockWrapper, measureCanvas } from '../helpers/canvas';

/** No measurement (no block, or not wanted). */
const UNKNOWN = Object.freeze({ size: null, viewport: null });

/**
 * Whether two measurements are the same.
 *
 * @param {Object} a
 * @param {Object} b
 * @return {boolean} True if equal.
 */
const same = (a, b) =>
	a.size?.width === b.size?.width &&
	a.size?.height === b.size?.height &&
	a.viewport?.width === b.viewport?.width &&
	a.viewport?.height === b.viewport?.height;

/**
 * The block's untransformed size in the canvas and the canvas window
 * (`measureCanvas()`), kept as state (CQ-57): measured when the block is
 * found, then again only when it or the window is resized (a
 * `ResizeObserver` and the window's `resize`). Selectors get it as an
 * argument, so they stay pure and nothing measures the DOM on every
 * editor change.
 *
 * @param {?string} clientId The block; null or '' for none (no work).
 * @return {{size: ?Object, viewport: ?Object}} Sizes in px (null if unknown).
 *         The same object until a size changes.
 */
export function useCanvasSize(clientId) {
	const [measured, setMeasured] = useState(UNKNOWN);

	useEffect(() => {
		if (!clientId) {
			setMeasured(UNKNOWN);
			return;
		}
		const el = getBlockWrapper(clientId);
		const update = () =>
			setMeasured((old) => {
				const next = measureCanvas(clientId);
				return same(old, next) ? old : next;
			});
		update();
		if (!el) return;
		const win = el.ownerDocument?.defaultView;
		const Observer = win?.ResizeObserver ?? globalThis.ResizeObserver;
		const observer = Observer ? new Observer(update) : null;
		observer?.observe(el);
		win?.addEventListener('resize', update);
		return () => {
			observer?.disconnect();
			win?.removeEventListener('resize', update);
		};
	}, [clientId]);

	return measured;
}
