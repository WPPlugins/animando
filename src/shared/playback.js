/**
 * Playback of an animation: repeat, back and forth (yoyo), pause between
 * repeats. Stored as `animation.playback` (optional; see model/types.js) and
 * applied in one place, `buildTimeline()`, so the editor Preview and the site
 * play the same. Shared by both editor tabs (presets and keyframes).
 *
 * Endless repeat (∞, `repeat: -1`) depends on the trigger (decided
 * 2026-10-20):
 * - load / on view: allowed; a click or hover animation on the same block
 *   interrupts the loop (frontend/player.js);
 * - hover: always offered, but only with the trigger option `whileOver`
 *   ("Repeat while the pointer is over the block", in the Playback row;
 *   choosing ∞ turns it on, setPlayback): when the pointer leaves, the loop
 *   finishes its current cycle and stops. With a number of repeats the
 *   option is free: on, the repeats stop early when the pointer leaves;
 * - click: not allowed, 1–10 repeats.
 */
import { limitSeconds } from './properties';

/** Most repeats that can be chosen (besides ∞). */
export const MAX_REPEAT = 10;
/** Endless repeat. */
export const ENDLESS = -1;

/** @type {{repeat: number, yoyo: boolean, repeatDelay: number}} */
export const DEFAULT_PLAYBACK = Object.freeze({
	repeat: 0,
	yoyo: false,
	repeatDelay: 0,
});

/**
 * Whether a trigger allows endless repeat.
 *
 * @param {import('./model/types').Trigger} trigger
 * @return {boolean} True for load, and hover with `whileOver`.
 */
export const allowsEndless = (trigger) =>
	trigger?.type === 'load' ||
	(trigger?.type === 'hover' && !!trigger.options?.whileOver);

/**
 * Clean playback settings: repeat −1 (∞, where the trigger allows it) or
 * 0–10, a boolean yoyo, a pause of 0 s or more (2 decimals).
 *
 * @param {Object}                          playback
 * @param {import('./model/types').Trigger} trigger
 * @return {{repeat: number, yoyo: boolean, repeatDelay: number}} Playback.
 */
export const sanitizePlayback = (playback, trigger) => {
	const p = { ...DEFAULT_PLAYBACK, ...playback };
	let repeat = Math.round(Number(p.repeat)) || 0;
	if (repeat < 0) {
		repeat = allowsEndless(trigger) ? ENDLESS : MAX_REPEAT;
	}
	repeat = repeat === ENDLESS ? ENDLESS : Math.min(repeat, MAX_REPEAT);
	const delay = Number(p.repeatDelay);
	return {
		repeat,
		yoyo: !!p.yoyo,
		repeatDelay:
			Number.isFinite(delay) && delay > 0
				? Math.round(delay * 100) / 100
				: 0,
	};
};

/**
 * The playback an animation plays with (defaults filled in, trigger rules
 * applied).
 *
 * @param {import('./model/types').Animation} animation
 * @return {{repeat: number, yoyo: boolean, repeatDelay: number}} Playback.
 */
export const getPlayback = (animation) => {
	const playback = sanitizePlayback(animation?.playback, animation?.trigger);
	// The pause as it plays: within the limits at use (CQ-17).
	return { ...playback, repeatDelay: limitSeconds(playback.repeatDelay) };
};

/**
 * Whether an animation repeats without end.
 *
 * @param {import('./model/types').Animation} animation
 * @return {boolean} True for ∞.
 */
export const isEndless = (animation) =>
	getPlayback(animation).repeat === ENDLESS;
