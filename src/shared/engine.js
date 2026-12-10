/**
 * Animation engine adapter: the only module that talks to the animation
 * library, Motion (MIT, https://motion.dev; it replaced GSAP in 0.6.0, see
 * docs/ROADMAP.md section 6). Everything else passes Block Animator values
 * (`{ value, unit }` per property, see model/types.js), so the engine can
 * be replaced in this one file.
 *
 * Surface:
 * - `sequence( target, plan, callbacks )`: one element's animation, a
 *   starting state and steps, with repeat / back and forth / pause; returns
 *   a run: `play()`, `stop()`, `finishCycle()`, `keepRepeating()`,
 *   `pause()`, `resume()`;
 * - `setValues( target, values )`: values at once (editor canvas);
 * - `claimStyle( target, css )`: a starting style printed by PHP is ours;
 * - `clearValues( target )`: back to the block's own styles;
 * - `readValues( target, like )`: the values the element shows now;
 * - `blink( target, onComplete )`: the editor Preview's end blink.
 *
 * How a run plays: Motion drives one progress value (`animateValue()`),
 * 0 → 1 over a cycle,
 * with the start delay, the repeats (`repeatType: 'reverse'` for back and
 * forth) and the pause between them. Each frame, the adapter turns the
 * progress into values, one track per property (rule 3, pass through,
 * 0.6.12: tracks.js): the keyframe that runs (its own delay is a hold
 * inside the cycle), and for each property the span it is in, between the
 * keyframes that set it, with the arrival keyframe's ease
 * (`easeFunction()`, easings.js), in the arrival's units. It writes them
 * itself, as `transform` (functions in the order PHP prints the starting
 * style), `opacity` and, for animations with a blur, `filter`. So the
 * first frame matches the printed style, units can change between steps
 * (−50 % → 20 px, converted as the editor does: `convertValue()`), and the
 * adapter always knows what the element shows (`readValues()`).
 *
 * @typedef {import('./model/types').AnimValues} AnimValues
 *
 * @typedef {Object} Step
 * @property {AnimValues} values          The values the keyframe sets
 *                                        (sparse: the others pass through).
 * @property {number}     duration        Seconds.
 * @property {number}     delay           Seconds before the step (a hold); the
 *                                        first step's delay is the start delay.
 * @property {string}     ease            Ease name as stored (easings.js).
 *
 * @typedef {Object} Plan
 * @property {AnimValues} start           Complete starting values, set when
 *                                        the run plays.
 * @property {Step[]}     steps           In order.
 * @property {number}     [leadIn=0]      Seconds the start is held before
 *                                        the start delay (editor Preview).
 * @property {number}     [repeat=0]      Extra cycles; -1 = endless.
 * @property {boolean}    [yoyo=false]    Every other cycle plays backwards.
 * @property {number}     [repeatDelay=0] Pause between cycles, seconds.
 *
 * @typedef {Object} Callbacks
 * @property {Function}   [onStart]       The run started.
 * @property {Function}   [onComplete]    The run reached its end.
 * @property {Function}   [onInterrupt]   The run was stopped before its end.
 *
 * @typedef {Object} Run
 * @property {Function}   play            Start (from the beginning).
 * @property {Function}   stop            Stop where it is (onInterrupt).
 * @property {Function}   finishCycle     Repeating run: end with the current
 *                                        cycle; `false` when it doesn't repeat.
 * @property {Function}   keepRepeating   Undo finishCycle().
 * @property {Function}   pause           Hold where it is (CQ-20: an endless
 *                                        loop off-screen; CQ-27: Motion's
 *                                        animation stops, so its frame loop
 *                                        can stop); `resume()` goes on.
 * @property {Function}   resume          Go on from where `pause()` held it
 *                                        (a new Motion animation, at the
 *                                        same time).
 */
// Motion's single-value animation (its `motion-dom` layer, re-exported
// by `motion`): only what a run needs, without the element and layout
// machinery of `animate()`. Times in milliseconds.
import { animateValue } from 'motion';
import {
	PROPERTIES,
	PROPERTY_KEYS,
	TRANSFORM_PERSPECTIVE,
	keysOfKind,
	isNonDefault,
	limitValue,
} from './properties';
import {
	toCssStyle,
	toFilter,
	usesFilter,
	uses3d,
	convertValue,
} from './units';
import { buildCycle, limitSetValues, locate, trackValue } from './tracks';

/** What the adapter last wrote on each element: complete values (readValues()). */
const shown = new WeakMap();

/**
 * The inline properties the adapter wrote on each element and hasn't
 * cleared yet ('transform', 'opacity', 'filter'). A run takes them over
 * even when it doesn't animate them (it clears them at its start), so an
 * interrupted fade can't leave the block half transparent.
 */
const owned = new WeakMap();

const TRANSFORM_KEYS = keysOfKind('transform');
const STYLE_KEYS = keysOfKind('style'); // opacity
const FILTER_KEYS = keysOfKind('filter');
const TRANSFORM_PROPERTIES = ['transform', 'translate', 'rotate', 'scale'];

/**
 * Inline properties the adapter holds, per element: `last`, what it wrote
 * (as the browser reads it back), and `own`, what another hand had there:
 * the block's markup, or a script that writes before or during a run. A
 * property that isn't `last` any more was written by someone else, so that
 * becomes `own`, and giving the property back restores it: a script that
 * reveals its block with an inline style keeps it (Kadence Countdown).
 *
 * @type {WeakMap<HTMLElement, Map<string, {own: string, last: string}>>}
 */
const held = new WeakMap();

/**
 * @param {HTMLElement} target
 * @return {Map<string, {own: string, last: string}>} What it holds.
 */
const heldOn = (target) => {
	if (!held.has(target)) held.set(target, new Map());
	return held.get(target);
};

/**
 * Write an inline property, keeping what another hand put there.
 *
 * @param {HTMLElement} target
 * @param {string}      property
 * @param {string}      value
 */
const write = (target, property, value) => {
	const { style } = target;
	const properties = heldOn(target);
	const seen = style[property] ?? '';
	const entry = properties.get(property) ?? { own: seen, last: seen };
	if (seen !== entry.last) entry.own = seen;
	style[property] = value;
	entry.last = style[property] ?? '';
	properties.set(property, entry);
};

/**
 * Give inline properties back: what was there returns (an empty value
 * removes a property; `removeProperty()` misses properties a DOM
 * implementation doesn't know, like `translate` in jsdom). One changed
 * since the adapter's last write is left as it is.
 *
 * @param {HTMLElement} target
 * @param {string[]}    properties
 */
const release = (target, properties) => {
	const { style } = target;
	const holding = heldOn(target);
	properties.forEach((property) => {
		const entry = holding.get(property);
		if (!entry) return;
		holding.delete(property);
		if ((style[property] ?? '') === entry.last) style[property] = entry.own;
	});
};

/** Shortest cycle Motion is asked to play, seconds (all steps at 0 s). */
const MIN_CYCLE = 0.001;

/**
 * @param {number} seconds
 * @return {number} Milliseconds (Motion's `animateValue()` unit).
 */
const ms = (seconds) => seconds * 1000;

/**
 * Sizes the units of an element's values depend on: its own untransformed
 * box (%), the viewport (vw, vh).
 *
 * @param {HTMLElement} target
 * @return {Object} `convertValue()` context.
 */
const unitContext = (target) => ({
	size: { width: target.offsetWidth, height: target.offsetHeight },
	viewport: { width: window.innerWidth, height: window.innerHeight },
});

/**
 * Write a complete set of values at once (setValues(): the editor canvas).
 * The individual `translate`, `rotate` and `scale` properties are reset, so
 * a theme's own can't add to ours.
 *
 * @param {HTMLElement} target
 * @param {AnimValues}  values           Complete values.
 * @param {Object}      flags
 * @param {boolean}     flags.withFilter Write `filter`.
 * @param {boolean}     flags.with3d     The perspective.
 */
const writeAll = (target, values, { withFilter, with3d }) => {
	const css = toCssStyle(values, with3d);
	write(target, 'translate', 'none');
	write(target, 'rotate', 'none');
	write(target, 'scale', 'none');
	write(target, 'transform', css.transform);
	write(target, 'opacity', String(css.opacity));
	if (withFilter) {
		write(target, 'filter', toFilter(values));
	}
	shown.set(target, values);
	owned.set(
		target,
		new Set(
			withFilter
				? ['transform', 'opacity', 'filter']
				: ['transform', 'opacity']
		)
	);
};

/**
 * What a run writes (CQ-19, B32): only the properties it animates, planned
 * once. A transform when a transform property is away from its default in
 * any of the run's value sets (with only those functions, in the schema's
 * order: the order PHP prints the start style in, and the perspective first
 * for a 3D rotation); `opacity` (and any other `style` property) only when
 * it is away from its default somewhere; `filter` only with a blur.
 *
 * @param {AnimValues[]} valueSets Start and the keyframes' set values
 *                                 (sanitized). The values a property passes
 *                                 through lie between its points.
 * @return {{transformKeys: string[], styleKeys: string[], withFilter: boolean, with3d: boolean}} Plan.
 */
export const planWrites = (valueSets) => {
	const used = (key) =>
		valueSets.some((values) => isNonDefault(key, values[key]));
	return {
		transformKeys: TRANSFORM_KEYS.filter(used),
		styleKeys: STYLE_KEYS.filter(used),
		withFilter: usesFilter(valueSets),
		with3d: uses3d(valueSets),
	};
};

/**
 * A value set within the limits at use, every property present (a value
 * with a foreign unit or not a number becomes the default).
 *
 * @param {AnimValues} values
 * @return {AnimValues} New complete values.
 */
const sanitize = (values) =>
	Object.fromEntries(
		PROPERTY_KEYS.map((key) => [
			key,
			{ ...limitValue(key, values[key] ?? PROPERTIES[key].default) },
		])
	);

/**
 * A plan's cycle: its values within the limits at use, one track per
 * property (tracks.js), at least MIN_CYCLE long. What `play()` builds, and
 * what the equivalence test samples.
 *
 * @param {Plan}                  plan
 * @param {Object}                context `convertValue()` context.
 * @param {ReadonlyArray<string>} [keys]  Properties to track (default: all).
 * @return {import('./tracks').Cycle} Cycle.
 */
export const planCycle = (plan, context, keys = PROPERTY_KEYS) => {
	const cycle = buildCycle(
		sanitize(plan.start),
		plan.steps.map((step) => ({
			...step,
			values: limitSetValues(step.values),
		})),
		context,
		keys
	);
	cycle.length = Math.max(cycle.length, MIN_CYCLE);
	return cycle;
};

/**
 * Build the run of one element's animation. Nothing moves until `play()`.
 *
 * @param {HTMLElement} target
 * @param {Plan}        plan
 * @param {Callbacks}   [callbacks]
 * @return {Run} Run.
 */
export const sequence = (target, plan, callbacks = {}) => {
	const {
		steps: rawSteps,
		leadIn = 0,
		repeat = 0,
		yoyo = false,
		repeatDelay = 0,
	} = plan;
	// Values within the limits at use: the start complete, the keyframes'
	// as they set them.
	const start = sanitize(plan.start);
	const steps = rawSteps.map((step) => ({
		...step,
		values: limitSetValues(step.values),
	}));
	const repeats = repeat !== 0;
	const writes = planWrites([start, ...steps.map((s) => s.values)]);
	const { transformKeys, styleKeys, withFilter, with3d } = writes;
	const writesTransform = transformKeys.length > 0;
	const delay = leadIn + (steps[0]?.delay ?? 0);
	// Back and forth an odd number of repeats: the last cycle runs back.
	const endsBackwards = yoyo && repeat > 0 && repeat % 2 === 1;

	let controls = null;
	let cycle = null; // tracks.js buildCycle()
	let current = null; // complete values the element shows (mutated)
	let startedAt = 0;
	let state = 'idle'; // idle → playing → done | stopped
	let finishAt = null; // seconds from play(): end of the last cycle
	let finishTimer = null;
	let pausedAt = null; // performance.now() when paused; null: running
	let heldTime = 0; // Motion's time (s, delay included) where pause() held it

	const written = () => {
		const groups = new Set();
		if (writesTransform) groups.add('transform');
		styleKeys.forEach((key) => groups.add(PROPERTIES[key].css));
		if (withFilter) groups.add('filter');
		return groups;
	};
	const perspective = with3d
		? `perspective(${TRANSFORM_PERSPECTIVE}px) `
		: '';

	// The run's own writes, from `current`.
	const paint = () => {
		if (writesTransform) {
			write(
				target,
				'transform',
				perspective +
					transformKeys
						.map(
							(key) =>
								`${PROPERTIES[key].css}(${current[key].value}${current[key].unit})`
						)
						.join(' ')
			);
		}
		for (const key of styleKeys) {
			write(target, PROPERTIES[key].css, String(current[key].value));
		}
		if (withFilter) {
			write(
				target,
				'filter',
				FILTER_KEYS.map(
					(key) =>
						`${PROPERTIES[key].css}(${current[key].value}${current[key].unit})`
				).join(' ')
			);
		}
	};

	// The numbers at a time in the cycle, into `current`: only the
	// properties the run writes (the others stay at their defaults).
	const keys = [
		...transformKeys,
		...styleKeys,
		...(withFilter ? FILTER_KEYS : []),
	];
	const render = (progress) => {
		const at = locate(cycle, progress * cycle.length);
		if (!at) return; // no steps: nothing moves
		for (const key of keys) {
			const { value, unit } = trackValue(cycle, key, at);
			current[key].value = value;
			current[key].unit = unit;
		}
		paint();
	};

	// At the end, what ends at its default is given back (B32): an identity
	// transform would still make the block the reference box of `position:
	// fixed` elements inside it (a Popup), and a written `opacity: 1` would
	// hide the block's own (a Separator's 0.4).
	const clearDefaults = () => {
		const groups = owned.get(target) ?? new Set();
		if (
			writesTransform &&
			transformKeys.every((key) => !isNonDefault(key, current[key]))
		) {
			release(target, TRANSFORM_PROPERTIES);
			groups.delete('transform');
		}
		for (const key of styleKeys) {
			if (!isNonDefault(key, current[key])) {
				release(target, [PROPERTIES[key].css]);
				groups.delete(PROPERTIES[key].css);
			}
		}
		if (withFilter && !usesFilter([current])) {
			release(target, ['filter']);
			groups.delete('filter');
		}
		owned.set(target, groups);
	};

	// The run's own clock, held while paused.
	const elapsed = () => ((pausedAt ?? performance.now()) - startedAt) / 1000;
	const armFinishTimer = () => {
		clearTimeout(finishTimer);
		finishTimer = setTimeout(
			finishIfDue,
			Math.max(0, (finishAt - elapsed()) * 1000) + 20
		);
	};

	const done = (finalProgress) => {
		if (state !== 'playing') return;
		state = 'done';
		clearTimeout(finishTimer);
		render(finalProgress);
		clearDefaults();
		callbacks.onComplete?.();
	};

	// finishCycle(): stop when the cycle that runs ends, on its last values.
	const finishIfDue = () => {
		if (finishAt === null || elapsed() < finishAt) return;
		const iteration = Math.round(
			(finishAt - delay - cycle.length) / (cycle.length + repeatDelay)
		);
		controls?.stop();
		done(yoyo && iteration % 2 === 1 ? 0 : 1);
	};

	// Motion drives the progress; `at`: its time to start from (s, the delay
	// included; resume()).
	const startMotion = (at) => {
		controls = animateValue({
			keyframes: [0, 1],
			duration: ms(cycle.length),
			ease: 'linear',
			delay: ms(delay),
			repeat: repeat < 0 ? Infinity : repeat,
			repeatType: yoyo ? 'reverse' : 'loop',
			repeatDelay: ms(repeatDelay),
			onUpdate: (progress) => {
				// Not after the run ended, nor from a paused run's animation.
				if (state !== 'playing' || pausedAt !== null) return;
				render(progress);
				finishIfDue();
			},
			onComplete: () => done(endsBackwards ? 0 : 1),
		});
		if (at > 0) controls.time = at;
	};

	return {
		play: () => {
			if (state !== 'idle') return;
			state = 'playing';
			cycle = planCycle(plan, unitContext(target), keys);
			current = sanitize(start);
			shown.set(target, current);

			// Take over what earlier runs left inline but this one doesn't
			// animate: it ends at the default for this run, so it goes.
			const mine = written();
			(owned.get(target) ?? new Set()).forEach((group) => {
				if (mine.has(group)) return;
				release(
					target,
					group === 'transform' ? TRANSFORM_PROPERTIES : [group]
				);
			});
			owned.set(target, mine);
			if (writesTransform) {
				write(target, 'translate', 'none');
				write(target, 'rotate', 'none');
				write(target, 'scale', 'none');
			}
			paint();

			startedAt = performance.now();
			// After the current script, as GSAP did: the page adds its blocks
			// one by one and starts load animations as it goes; onStart's
			// classes must find them all (player.js, Stage).
			queueMicrotask(() => {
				if (state === 'playing') callbacks.onStart?.();
			});
			startMotion(0);
		},
		stop: () => {
			if (state !== 'playing') return;
			state = 'stopped';
			clearTimeout(finishTimer);
			controls?.stop();
			callbacks.onInterrupt?.();
		},
		finishCycle: () => {
			if (!repeats || state !== 'playing') return false;
			const period = cycle.length + repeatDelay;
			const iteration = Math.max(
				0,
				Math.floor((elapsed() - delay) / period)
			);
			finishAt = delay + iteration * period + cycle.length;
			// A frame may not come during the pause: a timer as well.
			if (pausedAt === null) armFinishTimer();
			return true;
		},
		// CQ-27: a paused Motion animation keeps Motion's frame loop running
		// (50 off-screen loops: 1.67 ms a frame at CPU ×4); stopped, the loop
		// can stop. Its time is kept, and `resume()` starts a new one there.
		pause: () => {
			if (state !== 'playing' || pausedAt !== null) return;
			pausedAt = performance.now();
			clearTimeout(finishTimer);
			heldTime = controls?.time ?? 0;
			controls?.stop();
			controls = null;
		},
		resume: () => {
			if (state !== 'playing' || pausedAt === null) return;
			startedAt += performance.now() - pausedAt;
			pausedAt = null;
			startMotion(heldTime);
			if (finishAt !== null) armFinishTimer();
		},
		keepRepeating: () => {
			finishAt = null;
			clearTimeout(finishTimer);
		},
	};
};

/**
 * A starting style PHP printed on the element is the adapter's: what it
 * holds, as if it had written it. Its value tells that style from a script's
 * write: a script that replaced it before the first run wrote its own.
 *
 * @param {HTMLElement} target
 * @param {string}      css    The printed style.
 */
export const claimStyle = (target, css) => {
	const probe = target.ownerDocument.createElement('div');
	probe.style.cssText = css;
	for (const property of ['transform', 'opacity', 'filter']) {
		const last = probe.style[property];
		if (last) heldOn(target).set(property, { own: '', last });
	}
};

/**
 * Back to the block's own styles: everything the adapter holds is given
 * back, a printed starting style included.
 *
 * @param {HTMLElement} target
 */
export const clearValues = (target) => {
	release(target, [...heldOn(target).keys()]);
	owned.delete(target);
	shown.delete(target);
};

/**
 * Show values at once, e.g. the open keyframe in the editor canvas. A
 * filter is written only when a filter property is away from its default.
 *
 * @param {HTMLElement} target
 * @param {AnimValues}  values Complete values.
 */
export const setValues = (target, values) => {
	const withFilter = usesFilter([values]);
	writeAll(target, values, { withFilter, with3d: uses3d([values]) });
	if (!withFilter) {
		release(target, ['filter']);
	}
};

/**
 * The values an element shows now (mid-animation too), in the units of
 * `like`: where an interrupted animation left the block. What the adapter
 * last wrote; `like` itself for an element it never animated.
 *
 * @param {HTMLElement} target
 * @param {AnimValues}  like   Complete values (units to use).
 * @return {AnimValues} Values, rounded to 2 decimals.
 */
export const readValues = (target, like) => {
	const values = shown.get(target);
	if (!values) return like;
	const context = unitContext(target);
	return Object.fromEntries(
		PROPERTY_KEYS.map((key) => {
			const { value, unit } = convertValue(
				key,
				values[key],
				like[key].unit,
				context
			);
			return [
				key,
				{
					value: Number.isFinite(value)
						? Math.round(value * 100) / 100
						: like[key].value,
					unit,
				},
			];
		})
	);
};

/**
 * Three quick opacity dips (the editor Preview's "done" signal).
 *
 * @param {HTMLElement} target
 * @param {Function}    [onComplete]
 */
export const blink = (target, onComplete) => {
	animateValue({
		keyframes: [0, 3],
		duration: ms(0.3),
		ease: 'linear',
		onUpdate: (dips) => {
			const within = dips % 1;
			target.style.opacity = String(
				1 - 0.5 * (1 - Math.abs(1 - 2 * within))
			);
		},
		onComplete: () => {
			target.style.opacity = '1';
			onComplete?.();
		},
	});
};
