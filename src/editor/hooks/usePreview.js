// WP
import { useRegistry } from '@wordpress/data';
import { useEffect, useRef, useState } from '@wordpress/element';
// Block Animator
import { store } from '../store';
import { getBlockWrapper, measureCanvas } from '../helpers/canvas';
import { buildTimeline } from '../../shared/timeline';
import { setValues, blink } from '../../shared/engine';
import { getTab } from '../../shared/model/animations';
import { isPlayable } from '../../shared/model/playable';
import { isEndless } from '../../shared/playback';
import { resolveValues } from '../../shared/properties';

/** Seconds the start state is shown before the first keyframe plays. */
const LEAD_IN = 0.5;
/** Seconds the end state is shown before the block is parked. */
const HOLD_END = 0.4;

/**
 * "Preview" button of an animation: plays the tab being viewed (Presets or
 * Keyframes, so the two can be compared before choosing) on the block in
 * the editor canvas, blinks, then parks the block on what the canvas shows
 * (open keyframe, starting point). An endless animation plays until the
 * button is clicked again ("Stop").
 *
 * Data is read on click (not at render), so the latest values are used.
 *
 * @param {string} clientId
 * @param {string} animationId
 * @return {{preview: () => void, isEndlessPlaying: boolean}} Click handler,
 *         and whether an endless preview runs (the button shows "Stop").
 */
export function usePreview(clientId, animationId) {
	// @wordpress/data types useRegistry() as a bare Function.
	const registry = /** @type {any} */ (useRegistry());
	const timeline = useRef(null);
	const parkLater = useRef(null);
	const [isEndlessPlaying, setEndlessPlaying] = useState(false);

	// Unmounted (panel closed, block deselected): stop a running preview.
	useEffect(
		() => () => {
			timeline.current?.stop();
			timeline.current = null;
			clearTimeout(parkLater.current);
		},
		[]
	);

	const park = (el) => {
		const select = registry.select(store);
		setValues(
			el,
			resolveValues(
				select.getPreviewValues(clientId, measureCanvas(clientId)) ?? {}
			)
		);
		blink(el, () => delete el.dataset.baPreviewing);
	};

	const preview = () => {
		// A park still waiting from the last Preview's end would fire during
		// this one and take the block back to the open keyframe (B41). Also
		// when this click stops a preview: it parks at once below.
		clearTimeout(parkLater.current);
		parkLater.current = null;
		const el = getBlockWrapper(clientId);
		if (!el) return;
		if (timeline.current) {
			// "Stop" (endless), or a click while a preview plays: stop it.
			timeline.current.stop();
			timeline.current = null;
			setEndlessPlaying(false);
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

		timeline.current = buildTimeline(el, animation, {
			leadIn: LEAD_IN,
			callbacks: {
				onComplete: () => {
					timeline.current = null;
					parkLater.current = setTimeout(
						() => park(el),
						HOLD_END * 1000
					);
				},
			},
		});
		timeline.current.play();
		setEndlessPlaying(isEndless(animation));
	};

	return { preview, isEndlessPlaying };
}
