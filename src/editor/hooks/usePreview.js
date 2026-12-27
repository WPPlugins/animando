// WP
import { useRegistry } from '@wordpress/data';
import { useEffect, useRef, useState } from '@wordpress/element';
// Block Animator
import { store } from '../store';
import { getBlockWrapper } from '../helpers/canvas';
import { useCanvasSize } from './useCanvasSize';
import { buildTimeline } from '../../shared/timeline';
import { setValues, blink } from '../../shared/engine';
import { getTab } from '../../shared/model/animations';
import { isPlayable } from '../../shared/model/playable';
import { resolveValues } from '../../shared/properties';

/** Seconds the start state is shown before the first keyframe plays. */
const LEAD_IN = 0.5;
/** Seconds the end state is shown before the block is parked. */
const HOLD_END = 0.4;

/**
 * "Preview" button of an animation: plays the tab being viewed (Presets or
 * Keyframes, so the two can be compared before choosing) on the block in
 * the editor canvas, blinks, then parks the block on what the canvas shows
 * (open keyframe, starting point).
 *
 * While a preview plays the button is "Stop" (1.1.0: every preview, not
 * only endless ones). Stop returns the block to the editing view at once
 * (open keyframe, otherwise the normal position): nothing is held or left
 * for later. So does a change of selection while a preview plays (the
 * panel unmounts).
 *
 * Data is read on click (not at render), so the latest values are used.
 *
 * @param {string} clientId
 * @param {string} animationId
 * @return {{preview: () => void, isPlaying: boolean}} Click handler, and
 *         whether a preview plays (the button shows "Stop").
 */
export function usePreview(clientId, animationId) {
	// @wordpress/data types useRegistry() as a bare Function.
	const registry = /** @type {any} */ (useRegistry());
	const timeline = useRef(null);
	const parkLater = useRef(null);
	const [isPlaying, setPlaying] = useState(false);
	// The latest measurement for a park that runs later (CQ-57).
	const canvasSize = useRef(null);
	canvasSize.current = useCanvasSize(clientId);

	const park = (el) => {
		const select = registry.select(store);
		setValues(
			el,
			resolveValues(
				select.getPreviewValues(clientId, canvasSize.current) ?? {}
			)
		);
		blink(el, () => delete el.dataset.baPreviewing);
	};

	// Unmounted (panel closed, block deselected): a running preview, or a
	// park still waiting, goes back to the editing view at once.
	useEffect(
		() => () => {
			const playing = timeline.current || parkLater.current;
			timeline.current?.stop();
			timeline.current = null;
			clearTimeout(parkLater.current);
			parkLater.current = null;
			const el = playing && getBlockWrapper(clientId);
			if (el) park(el);
		},
		[] // eslint-disable-line react-hooks/exhaustive-deps -- refs, and the block of this hook's lifetime
	);

	const preview = () => {
		// A park still waiting from the last Preview's end would fire during
		// this one and take the block back to the open keyframe (B41). Also
		// when this click stops a preview: it parks at once below.
		clearTimeout(parkLater.current);
		parkLater.current = null;
		const el = getBlockWrapper(clientId);
		if (!el) return;
		if (timeline.current) {
			// "Stop": back to the editing view at once.
			timeline.current.stop();
			timeline.current = null;
			setPlaying(false);
			park(el);
			return;
		}
		const select = registry.select(store);
		const animation = getTab(
			select.getAnimation(clientId, animationId),
			select.getViewedTab(clientId, animationId)
		);
		// Nothing to play: no keyframes, or no preset chosen (0.6.5).
		if (!animation?.keyframes.length || !isPlayable(animation)) return;

		// While playing, the canvas preview stylesheet (canvasPreview.js)
		// steps aside: it would hold the block on the open keyframe.
		el.dataset.baPreviewing = '1';

		// "Start from: Last animation" plays from the normal editing
		// position: nothing played before it in the editor (user, 1.1.0
		// release check round 2; the site starts where the last animation
		// ended).
		timeline.current = buildTimeline(el, animation, {
			leadIn: LEAD_IN,
			callbacks: {
				onComplete: () => {
					timeline.current = null;
					setPlaying(false);
					parkLater.current = setTimeout(
						() => park(el),
						HOLD_END * 1000
					);
				},
			},
		});
		timeline.current.play();
		setPlaying(true);
	};

	return { preview, isPlaying };
}
