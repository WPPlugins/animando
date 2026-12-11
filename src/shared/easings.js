/**
 * Eases: the options offered in the keyframe panel, and `easeFunction()`,
 * which turns a stored ease name into a function for any engine.
 *
 * Keyframes store GSAP's ease names (`power2.out`, `back.out(2)`…); they
 * stay the saved format (no data migration, 0.6.0). `value` is the name
 * stored. `label` is plain English; the editor shows translated labels
 * built from `family` and `direction` (src/editor/easeOptions.js), as this
 * module has no WordPress code.
 */
export const DEFAULT_EASE = 'none';

const FAMILIES = [
	['Power1', 'power1'],
	['Power2', 'power2'],
	['Power3', 'power3'],
	['Power4', 'power4'],
	['Back', 'back', '(1)'],
	['Bounce', 'bounce'],
	['Circular', 'circ'],
	['Elastic', 'elastic', '(1.2,0.4)'],
	['Exponential', 'expo'],
	['Sine', 'sine'],
];

const DIRECTIONS = [
	['Out', 'out'],
	['In', 'in'],
	['In-Out', 'inOut'],
];

/**
 * @type {ReadonlyArray<{label: string, value: string, family?: string, direction?: string}>}
 * `family` (GSAP name, e.g. "power1") and `direction` ("out", "in",
 * "inOut") are absent for "None".
 */
export const EASINGS = Object.freeze([
	{ label: 'None', value: DEFAULT_EASE },
	...FAMILIES.flatMap(([label, name, params = '']) =>
		DIRECTIONS.map(([dirLabel, dir]) => ({
			label: `${label} ${dirLabel}`,
			value: `${name}.${dir}${params}`,
			family: name,
			direction: dir,
		}))
	),
]);

/**
 * `power<N>` ease in: t^(N+1) (power1 = quadratic … power4 = quintic), as
 * GSAP names them.
 *
 * @param {number} n Power family number (0 … 4).
 * @return {Function} `() => ease in`.
 */
const power = (n) => () => (t) => t ** (n + 1);

/**
 * Families of ease curves, as "ease in" functions of progress t (0 → 1)
 * with their parameters. Written from Robert Penner's published easing
 * equations (and the standard in / out / in-out construction in
 * easeFunction()), not from GSAP's code.
 */
const IN = {
	power0: power(0),
	power1: power(1),
	power2: power(2),
	power3: power(3),
	power4: power(4),
	sine: () => (t) => 1 - Math.cos((t * Math.PI) / 2),
	expo: () => (t) => (t === 0 ? 0 : 2 ** (10 * t - 10)),
	circ: () => (t) => 1 - Math.sqrt(1 - t * t),
	// overshoot: how far it pulls back (Penner's s, 1.70158 by default).
	back:
		(overshoot = 1.70158) =>
		(t) =>
			(overshoot + 1) * t ** 3 - overshoot * t ** 2,
	// Penner's elastic is defined "out" (with amplitude > 1 the out curve
	// isn't the mirror of his "in" one); its "in" is the mirror.
	elastic: (amplitude, period) => {
		const out = elasticOut(amplitude, period);
		return (t) => 1 - out(1 - t);
	},
	// Penner's bounce is defined "out"; its "in" is the mirror.
	bounce: () => (t) => 1 - bounceOut(1 - t),
};

/**
 * Penner's elastic, out: overshoots and oscillates around the end.
 *
 * @param {number} [amplitude=1] Height of the swings (at least 1).
 * @param {number} [period=0.3]  Length of one swing, in progress.
 * @return {(progress: number) => number} Ease out.
 */
function elasticOut(amplitude = 1, period = 0.3) {
	const a = Math.max(1, amplitude);
	const s = (period / (2 * Math.PI)) * Math.asin(1 / a);
	return (t) =>
		a * 2 ** (-10 * t) * Math.sin(((t - s) * (2 * Math.PI)) / period) + 1;
}

/**
 * Penner's bounce, out.
 *
 * @param {number} t
 * @return {number} Progress.
 */
function bounceOut(t) {
	const n = 7.5625;
	const d = 2.75;
	if (t < 1 / d) return n * t * t;
	if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
	if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
	return n * (t -= 2.625 / d) * t + 0.984375;
}

/** GSAP's other names for the same families. */
const ALIASES = {
	linear: 'power0',
	none: 'power0',
	quad: 'power1',
	cubic: 'power2',
	quart: 'power3',
	quint: 'power4',
	strong: 'power4',
};

/** The ease GSAP plays for a name it doesn't know. */
const FALLBACK = 'power1.out';

/**
 * An ease name as stored, parsed: `family.direction(params)`; also the
 * older `Power2.easeOut` form, `linear` / `none` and the aliases.
 *
 * @param {string} name
 * @return {{family: string, direction: string, params: number[]}|null} Parts;
 *         null when it isn't an ease name.
 */
export const parseEase = (name) => {
	const match = String(name ?? '')
		.trim()
		.match(/^([a-z]+\d?)(?:\.(?:ease)?(in|out|inout))?(?:\(([^)]*)\))?$/i);
	if (!match) return null;
	const raw = match[1].toLowerCase();
	const family = ALIASES[raw] ?? raw;
	if (!IN[family]) return null;
	const direction = { in: 'in', out: 'out', inout: 'inOut' }[
		(match[2] ?? 'out').toLowerCase()
	];
	const params = (match[3] ?? '')
		.split(',')
		.map((p) => p.trim())
		.filter((p) => p !== '')
		.map(Number)
		.filter(Number.isFinite);
	return { family, direction, params };
};

/**
 * The function of an ease name as stored: progress (0 → 1) → eased
 * progress, exactly 0 at the start and 1 at the end (it may go beyond in
 * between: back, elastic). For the engine (engine.js); an unknown name
 * plays as GSAP did: `power1.out`.
 *
 * @param {string} name e.g. "power2.out", "back.out(2)", "none".
 * @return {(progress: number) => number} Ease.
 */
export const easeFunction = (name) => {
	const { family, direction, params } =
		parseEase(name) ?? parseEase(FALLBACK);
	// Penner's in-out elastic swings slower by default: period 0.3 × 1.5.
	if (family === 'elastic' && direction === 'inOut' && params.length < 2) {
		params[0] = params[0] ?? 1;
		params[1] = 0.45;
	}
	const easeIn = IN[family](...params);
	const eased = {
		in: easeIn,
		out: (t) => 1 - easeIn(1 - t),
		inOut: (t) =>
			t < 0.5 ? easeIn(2 * t) / 2 : 1 - easeIn(2 * (1 - t)) / 2,
	}[direction];
	return (t) => {
		if (t <= 0) return 0;
		if (t >= 1) return 1;
		return eased(t);
	};
};
