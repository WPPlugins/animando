/**
 * What plays: an animation as the engine's plan (engine.js), shared by the
 * editor preview and the frontend.
 *
 * It answers one question: "which run plays this animation?" It does NOT
 * decide when the run plays (that is the trigger's job), and it keeps no
 * state between plays (e.g. where the last animation ended — the frontend
 * runtime tracks that and passes `startValues`).
 *
 * The plan: the starting values (set when the run plays, and again on
 * every restart), then one step per keyframe, after its own delay, with
 * the values it sets. A property a keyframe doesn't set passes through it
 * (rule 3, 0.6.12: tracks.js); `getKeyframeValues()` gives what each
 * keyframe shows.
 *
 * @typedef {import('./model/types').Animation}  Animation
 * @typedef {import('./model/types').AnimValues} AnimValues
 */
import {
	PROPERTIES,
	PROPERTY_KEYS,
	resolveValues,
	limitSeconds,
	limitValue,
	valuesEqual,
} from './properties';
import { getPlayback } from './playback';
import { sequence } from './engine';
import {
	buildCycle,
	limitSetValues,
	passingValue,
	setsProperty,
} from './tracks';

/** Rotations, in degrees. */
const ROTATIONS = ['rotation', 'rotationX', 'rotationY'];

/**
 * Where the last animation ended, without its whole turns: 360° looks as
 * 0°, so a Spin from the last animation turns again on the next run
 * instead of starting at 360° and staying there (release check 1.1.0,
 * round 1). The sign is kept: -90° stays -90°, -450° is -90°.
 *
 * @param {AnimValues} values Complete values.
 * @return {AnimValues} The same values, rotations less their whole turns.
 */
const lessWholeTurns = (values) => {
	const out = { ...values };
	for (const key of ROTATIONS) {
		const val = out[key];
		if (val?.unit === 'deg' && Math.abs(val.value) >= 360) {
			out[key] = { ...val, value: val.value % 360 || 0 };
		}
	}
	return out;
};

/**
 * Values the animation starts from, complete (defaults filled in).
 *
 * @param {Pick<Animation, "from">} animation
 * @param {AnimValues}              [previousValues] Where the block's last animation
 *                                                   ended; only used in `previous` mode.
 * @return {AnimValues} Complete start values.
 */
export const getStartValues = (animation, previousValues) => {
	const { mode, values } = animation.from;
	if (mode === 'custom') return resolveValues(values);
	if (mode === 'previous' && previousValues) {
		return lessWholeTurns(resolveValues(previousValues));
	}
	return resolveValues();
};

/**
 * The keyframes as the tracks take them: timing within the limits at use.
 *
 * @param {Pick<Animation, "keyframes">} animation
 * @return {import('./tracks').TrackStep[]} Steps (values as stored).
 */
const stepsOf = (animation) =>
	animation.keyframes.map((kf) => ({
		values: kf.values ?? {},
		duration: limitSeconds(kf.duration),
		delay: limitSeconds(kf.delay),
		ease: kf.ease,
	}));

/**
 * What each keyframe shows where it ends, complete (rule 3, tracks.js): a
 * property it sets, its own value; one it passes through, the value there
 * (in proportion to the moving time, eased as the span plays, in the next
 * point's unit); after a property's last point, that point's value; a
 * property no keyframe sets, its starting value. The end values, whether a
 * run moves, and the editor canvas use it.
 *
 * @param {Pick<Animation, "from"|"keyframes">} animation
 * @param {Object}                              [options]
 * @param {AnimValues}                          [options.startValues] Complete start values
 *                                                                    (default: getStartValues()).
 * @param {Object}                              [options.context]     `convertValue()` context (a
 *                                                                    unit change inside a span;
 *                                                                    without one only the unit
 *                                                                    changes).
 * @return {AnimValues[]} One complete set per keyframe.
 */
export const getKeyframeValues = (animation, options = {}) => {
	const { startValues = getStartValues(animation), context = {} } = options;
	const steps = stepsOf(animation);
	const start = Object.fromEntries(
		PROPERTY_KEYS.map((key) => [
			key,
			{
				...limitValue(key, startValues[key] ?? PROPERTIES[key].default),
			},
		])
	);
	const cycle = buildCycle(
		start,
		steps.map((step) => ({ ...step, values: limitSetValues(step.values) })),
		context
	);
	return steps.map((step, index) =>
		Object.fromEntries(
			PROPERTY_KEYS.map((key) => {
				if (setsProperty(step.values, key)) {
					return [key, step.values[key]];
				}
				const track = cycle.tracks[key];
				if (!track) return [key, startValues[key] ?? start[key]];
				if (index >= track.holdFrom) {
					// Holds its last point: that keyframe's own value.
					return [key, steps[track.holdFrom - 1].values[key]];
				}
				return [key, passingValue(cycle, key, index)];
			})
		)
	);
};

/**
 * Values the animation ends on, complete: its last keyframe, or its
 * starting point when it plays back and forth (yoyo) an odd number of
 * repeats (the last cycle runs backwards). An endless animation never
 * ends; its last keyframe is returned.
 *
 * @param {Animation}  animation
 * @param {AnimValues} [previousValues] For a `previous` starting point.
 * @return {AnimValues} Complete end values.
 */
export const getEndValues = (animation, previousValues) => {
	const { repeat, yoyo } = getPlayback(animation);
	const start = getStartValues(animation, previousValues);
	if (yoyo && repeat > 0 && repeat % 2 === 1) return start;
	if (!animation.keyframes.length) return resolveValues();
	return getKeyframeValues(animation, { startValues: start }).at(-1);
};

/**
 * Whether a run moves the block: it isn't where the run starts, or a
 * keyframe goes elsewhere. The end alone doesn't say: Spin ends where the
 * last Spin ended, Pulse and Shake end where they started.
 *
 * @param {Animation}  animation
 * @param {AnimValues} blockValues Where the block is now.
 * @return {boolean} True if the block moves.
 */
export const runMoves = (animation, blockValues) => {
	const start = getStartValues(animation, blockValues);
	return (
		!valuesEqual(blockValues, start) ||
		getKeyframeValues(animation, { startValues: start }).some(
			(values) => !valuesEqual(values, start)
		)
	);
};

/**
 * The run that plays one animation on one element (engine.js, the only
 * module that knows the animation library): the starting values, then one
 * step per keyframe, with the animation's playback.
 *
 * Durations and delays play within the limits at use (CQ-17). The first
 * keyframe's delay is the start delay: with the lead-in (editor Preview)
 * it plays once, not at every repeat.
 *
 * @param {HTMLElement} target                Element to animate.
 * @param {Animation}   animation             Animation (v1 model).
 * @param {Object}      [options]
 * @param {AnimValues}  [options.startValues] Override the start values
 *                                            (default: `getStartValues( animation )`).
 * @param {number}      [options.leadIn=0]    Seconds to hold the start state
 *                                            before the first keyframe.
 * @param {Object}      [options.callbacks]   `onStart`, `onComplete`,
 *                                            `onInterrupt`.
 * @return {import('./engine').Run} Paused run; call `.play()`.
 */
export const buildTimeline = (target, animation, options = {}) =>
	sequence(target, timelinePlan(animation, options), options.callbacks);

/**
 * The engine's plan of an animation (buildTimeline()): the starting values,
 * one step per keyframe, the playback.
 *
 * @param {Animation}  animation
 * @param {Object}     [options]             buildTimeline()'s.
 * @param {AnimValues} [options.startValues]
 * @param {number}     [options.leadIn=0]
 * @return {import('./engine').Plan} Plan.
 */
export const timelinePlan = (animation, options = {}) => {
	const { startValues = getStartValues(animation), leadIn = 0 } = options;
	const { repeat, yoyo, repeatDelay } = getPlayback(animation);
	return {
		start: startValues,
		steps: stepsOf(animation),
		leadIn,
		repeat,
		yoyo,
		repeatDelay,
	};
};
