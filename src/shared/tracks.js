/**
 * Rule 3, pass through (0.6.12; docs/analysis/2026-11-17-keyframe-properties.md
 * › "Rule 3, exactly"): how a property plays across keyframes that don't
 * all set it. Pure maths, shared by the engine's frames (engine.js) and the
 * values each keyframe shows (timeline.js `getKeyframeValues()`: the end
 * values, the editor canvas).
 *
 * - For each property, the keyframes that set it are its points. Between
 *   two points (or from the starting point to the first one) it moves in
 *   one span; keyframes in between don't stop it.
 * - A span uses the ease of the keyframe it arrives at, over the whole
 *   span.
 * - A keyframe's delay pauses every span: a span's clock counts only the
 *   keyframes' durations.
 * - After its last point a property holds; a property no keyframe sets
 *   stays at the starting value.
 * - A span starts from the previous point converted to the arrival
 *   point's unit (`convertValue()`), as steps did.
 *
 * With every property set in every keyframe (what the v3 migration writes
 * into older content), each span is one keyframe and the numbers are
 * exactly those of the steps until 0.6.11: the offset in a one-keyframe
 * span is the time itself, and its length the keyframe's duration.
 *
 * @typedef {import('./model/types').AnimValues} AnimValues
 *
 * @typedef {Object} TrackStep
 * @property {AnimValues} values   The values the keyframe sets (sparse,
 *                                 within the limits at use).
 * @property {number}     duration Seconds.
 * @property {number}     delay    Seconds (the first one is the start
 *                                 delay, outside the cycle).
 * @property {string}     ease     Ease name.
 */

/**
 * @typedef {Object} Span
 * @property {number}   from   Value where the span starts, in `unit`.
 * @property {number}   delta  Change over the span.
 * @property {string}   unit   The arrival point's unit.
 * @property {number}   low    Limit at use (back and elastic overshoot).
 * @property {number}   high   Limit at use, the other side.
 * @property {Function} ease   The arrival keyframe's ease.
 * @property {number}   length Moving seconds: its keyframes' durations.
 * @property {number[]} before Per keyframe index in the span: moving
 *                             seconds of the span's keyframes before it.
 */

/**
 * @typedef {Object} Track
 * @property {Span[]} spans    Per keyframe index: the span it is in, or the
 *                             last span once the property holds.
 * @property {number} holdFrom First keyframe index after the last point.
 */

/**
 * @typedef {Object} Cycle
 * @property {Object[]}               keyframes Per keyframe: `hold` (its
 *                                              delay inside the cycle, 0
 *                                              for the first), `duration`.
 * @property {number}                 length    Seconds of a cycle.
 * @property {Object<string, ?Track>} tracks    Per property; null when no
 *                                              keyframe sets it.
 * @property {AnimValues}             start     Complete starting values.
 */
import {
	PROPERTIES,
	PROPERTY_KEYS,
	LIMITS_AT_USE,
	limitValue,
	isProperty,
} from './properties';
import { convertValue } from './units';
import { easeFunction } from './easings';

/**
 * The limits at use of a property in a unit (properties.js `limitValue`),
 * for the numbers between two points (back and elastic eases overshoot).
 *
 * @param {string} key
 * @param {string} unit
 * @return {number[]} [ low, high ].
 */
export const boundsOf = (key, unit) => {
	const { min, max, pxLimit } = PROPERTIES[key];
	return unit === 'px' && pxLimit
		? [-pxLimit, pxLimit]
		: [min * LIMITS_AT_USE.factor, max * LIMITS_AT_USE.factor];
};

/**
 * Whether a keyframe sets a property: a known property with a value (an
 * invalid value is set too: it plays as the default, as before).
 *
 * @param {Object} values Keyframe values.
 * @param {string} key
 * @return {boolean} True if it sets `key`.
 */
export const setsProperty = (values, key) =>
	isProperty(key) && values?.[key] !== undefined && values?.[key] !== null;

/**
 * The values a keyframe sets, within the limits at use (sparse).
 *
 * @param {Object} values Keyframe values as stored.
 * @return {AnimValues} New object.
 */
export const limitSetValues = (values) =>
	Object.fromEntries(
		PROPERTY_KEYS.filter((key) => setsProperty(values, key)).map((key) => [
			key,
			{ ...limitValue(key, values[key]) },
		])
	);

/**
 * One property's track.
 *
 * @param {string}      key
 * @param {AnimValues}  start   Complete, within the limits.
 * @param {TrackStep[]} steps
 * @param {Object}      context `convertValue()` context.
 * @return {?Track} Null when no keyframe sets it.
 */
const buildTrack = (key, start, steps, context) => {
	const spans = new Array(steps.length);
	let previous = start[key];
	let after = 0; // first keyframe index not yet in a span
	let last = null;
	steps.forEach((step, point) => {
		const to = step.values[key];
		if (!to) return;
		const from = convertValue(key, previous, to.unit, context);
		const [low, high] = boundsOf(key, to.unit);
		const span = {
			from: from.value,
			delta: to.value - from.value,
			unit: to.unit,
			low,
			high,
			ease: easeFunction(step.ease),
			length: 0,
			before: [],
		};
		let moving = 0;
		for (let k = after; k <= point; k++) {
			span.before[k] = moving;
			moving += steps[k].duration;
			spans[k] = span;
		}
		span.length = moving;
		previous = to;
		after = point + 1;
		last = span;
	});
	if (!last) return null;
	for (let k = after; k < steps.length; k++) spans[k] = last;
	return { spans, holdFrom: after };
};

/**
 * A cycle's tracks.
 *
 * @param {AnimValues}            start   Complete starting values, within the limits.
 * @param {TrackStep[]}           steps   In order; `values` sparse, within the limits.
 * @param {Object}                context `convertValue()` context.
 * @param {ReadonlyArray<string>} [keys]  Properties to track (default: all).
 * @return {Cycle} Cycle.
 */
export const buildCycle = (start, steps, context, keys = PROPERTY_KEYS) => {
	const keyframes = steps.map((step, i) => ({
		hold: i === 0 ? 0 : step.delay,
		duration: step.duration,
	}));
	return {
		keyframes,
		length: keyframes.reduce((sum, k) => sum + k.hold + k.duration, 0),
		tracks: Object.fromEntries(
			keys.map((key) => [key, buildTrack(key, start, steps, context)])
		),
		start,
	};
};

/**
 * Where a time in the cycle is: the keyframe, and the seconds it has moved
 * (0 during its delay), or past the end.
 *
 * @param {Cycle}  cycle
 * @param {number} time  Seconds from the cycle's start.
 * @return {?{index: number, moved: number, past: boolean}} Null without keyframes.
 */
export const locate = (cycle, time) => {
	const { keyframes } = cycle;
	if (!keyframes.length) return null;
	let t = time;
	for (let index = 0; index < keyframes.length; index++) {
		const { hold, duration } = keyframes[index];
		if (t < hold) return { index, moved: 0, past: false };
		t -= hold;
		if (t < duration) return { index, moved: t, past: false };
		t -= duration;
	}
	return { index: keyframes.length - 1, moved: 0, past: true };
};

/**
 * Eased progress of a span at a place in the cycle.
 *
 * @param {Track}  track
 * @param {Object} at    locate().
 * @return {{span: Span, e: number}} The span and its eased progress.
 */
const progressOf = (track, at) => {
	const span = track.spans[at.index];
	if (at.past || at.index >= track.holdFrom) return { span, e: 1 };
	const moved = span.before[at.index] + at.moved;
	if (moved === 0) return { span, e: 0 };
	return { span, e: span.length > 0 ? span.ease(moved / span.length) : 1 };
};

/**
 * One property's number and unit at a place in the cycle, within the
 * limits at use.
 *
 * @param {Cycle}  cycle
 * @param {string} key
 * @param {Object} at    locate().
 * @return {{value: number, unit: string}} Value (new object).
 */
export const trackValue = (cycle, key, at) => {
	const track = cycle.tracks[key];
	if (!track) return { ...cycle.start[key] };
	const { span, e } = progressOf(track, at);
	return {
		value: Math.min(
			span.high,
			Math.max(span.low, span.from + span.delta * e)
		),
		unit: span.unit,
	};
};

/**
 * Every tracked property at a time in the cycle (the engine's frame, and
 * the equivalence test).
 *
 * @param {Cycle}  cycle
 * @param {number} time  Seconds from the cycle's start.
 * @return {AnimValues} Values of the tracked properties (new objects).
 */
export const cycleValuesAt = (cycle, time) => {
	const at = locate(cycle, time);
	return Object.fromEntries(
		Object.keys(cycle.tracks).map((key) => [
			key,
			at ? trackValue(cycle, key, at) : { ...cycle.start[key] },
		])
	);
};

/**
 * One property's value where a keyframe ends, while it passes through:
 * between two points, in proportion to the moving time and eased as the
 * span plays.
 *
 * @param {Cycle}  cycle
 * @param {string} key
 * @param {number} index Keyframe index.
 * @return {{value: number, unit: string}} Value.
 */
export const passingValue = (cycle, key, index) =>
	trackValue(cycle, key, {
		index,
		moved: cycle.keyframes[index].duration,
		past: false,
	});
