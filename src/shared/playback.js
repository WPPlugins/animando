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
 * - click: not allowed, 2–10 plays.
 *
 * Labels count plays (release check 1.1.0, round 3, user): "2×" is one play
 * and one repeat. The stored value is still the number of repeats (2× = 1,
 * 10× = 9): no migration, no `MODEL_VERSION` change. Before, the list went
 * up to 10 repeats (11 plays): such an animation plays as saved on the
 * site, shows as 10× in the editor, and is stored as 9 with the block's
 * next real edit (`limitRepeats()`, a read-time view like CQ-58).
 */
import { limitSeconds } from './properties';

/** Most repeats that can be chosen (besides ∞): 10 plays. */
export const MAX_REPEAT = 9;
/** Most repeats an animation saved before 1.1.0 can have (11 plays). */
export const SAVED_MAX_REPEAT = 10;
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
 * 0–9 (`max`), a boolean yoyo, a pause of 0 s or more (2 decimals).
 *
 * @param {Object}                          playback
 * @param {import('./model/types').Trigger} trigger
 * @param {number}                          [max]    Most repeats: what can be
 *                                                   chosen; playing, what may
 *                                                   be saved (`getPlayback`).
 * @return {{repeat: number, yoyo: boolean, repeatDelay: number}} Playback.
 */
export const sanitizePlayback = (playback, trigger, max = MAX_REPEAT) => {
	const p = { ...DEFAULT_PLAYBACK, ...playback };
	let repeat = Math.round(Number(p.repeat)) || 0;
	if (repeat < 0) {
		repeat = allowsEndless(trigger) ? ENDLESS : max;
	}
	repeat = repeat === ENDLESS ? ENDLESS : Math.min(repeat, max);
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
 * applied). Up to 10 repeats, as saved before 1.1.0: the site plays what's
 * saved (the editor shows its own view, `limitRepeats()`).
 *
 * @param {import('./model/types').Animation} animation
 * @return {{repeat: number, yoyo: boolean, repeatDelay: number}} Playback.
 */
export const getPlayback = (animation) => {
	const playback = sanitizePlayback(
		animation?.playback,
		animation?.trigger,
		SAVED_MAX_REPEAT
	);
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

/**
 * The number of plays a stored repeat count gives: "2×" for 1.
 *
 * @param {number} repeat Stored repeats (not ∞).
 * @return {number} Plays.
 */
export const playsOf = (repeat) => repeat + 1;
