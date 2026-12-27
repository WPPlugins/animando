/**
 * Preset library (0.5.0; spec: docs/ROADMAP.md › Presets).
 *
 * A preset is a pure function `( options ) => { from, keyframes }`: a
 * starting point and keyframes (timing and values, no ids), exactly what
 * the Keyframes tab would hold. Everything after that is unchanged:
 * `buildTimeline()`, Preview, the site runtime and the PHP start style. The
 * site never loads this file: the editor stores the preset's output in the
 * animation.
 *
 * Presets never measure the block or the page, so a future timeline or
 * stagger (0.6.x) can call the same preset for every block or child:
 * distances are values (px, or % of the element's own size, which the
 * browser resolves). Names follow Animate.css: "Fade in Up" moves up,
 * entering from below.
 *
 * Labels live in the editor (i18n, src/editor/presetLabels.js).
 *
 * @typedef {import('./model/types').AnimValue}  AnimValue
 * @typedef {import('./model/types').AnimValues} AnimValues
 */

/**
 * Options of a preset. Missing ones take the preset's defaults.
 *
 * @typedef {Object} PresetOptions
 * @property {number}    [duration] Seconds, the whole preset (split over its
 *                                  keyframes in fixed proportions).
 * @property {number}    [delay]    Seconds before it starts.
 * @property {string}    [ease]     Ease name (easings.js); overrides the preset's own
 *                                  (each step of a multi-step preset).
 * @property {AnimValue} [distance] Presets with a direction, and Shake
 *                                  (px or %).
 * @property {string}    [start]    'previous': "Start from: Last animation"
 *                                  (1.1.0; applied in `presetOutput()`).
 */

/**
 * What a preset returns. `from`: the starting point, one the user can see:
 * `default` (attention presets) or `custom` (entrances), never `previous`,
 * which only the "Last animation" tick asks for. `keyframes`: timing and
 * values, no ids.
 *
 * @typedef {Object} PresetOutput
 * @property {Object}   from      `{ mode, values }`.
 * @property {Object[]} keyframes `{ duration, delay, ease, values }` each.
 */

import { PROPERTIES } from './properties';

/** Units a distance can use. */
export const DISTANCE_UNITS = Object.freeze(['px', '%']);

/** The preset of a new animation. */
export const DEFAULT_PRESET = 'fadeInUp';

const ENTRANCE_EASE = 'power2.out';

const val = (value, unit = '') => ({ value, unit });
const neg = (d) => val(-d.value, d.unit);

/**
 * One-step entrance: from `start` to the property defaults, which the
 * keyframe sets (0.6.12: a property a keyframe leaves out passes through,
 * so it would stay at its start).
 *
 * @param {AnimValues} start
 * @param {Object}     o     Resolved options.
 * @return {PresetOutput} Output.
 */
const entrance = (start, o) => ({
	from: { mode: 'custom', values: start },
	keyframes: [
		{
			duration: o.duration,
			delay: o.delay,
			ease: o.ease,
			values: Object.fromEntries(
				Object.keys(start).map((key) => [
					key,
					{ ...PROPERTIES[key].default },
				])
			),
		},
	],
});

/**
 * Multi-step attention preset: `steps` values, the duration split evenly.
 *
 * @param {AnimValues[]} steps
 * @param {Object}       o     Resolved options.
 * @return {PresetOutput} Output.
 */
const attention = (steps, o) => ({
	from: { mode: 'default', values: {} },
	keyframes: steps.map((values, i) => ({
		duration: Math.round((o.duration / steps.length) * 1000) / 1000,
		delay: i === 0 ? o.delay : 0,
		ease: o.ease,
		values,
	})),
});

/** Heights of Bounce's hops, a share of the distance. */
const BOUNCE_HOPS = [1, 0.4, 0.12];

/**
 * Bounce (user, 2026-11-10, note 7.16): the block jumps up by the distance
 * and lands, then twice more, lower each time. Each hop rises easing out
 * and falls easing in, and takes time as the square root of its height, as
 * a thrown object would. Another ease, when chosen, is used for every step.
 *
 * @param {Object} o Resolved options.
 * @return {PresetOutput} Output.
 */
const bounce = (o) => {
	const own = o.ease === 'power2.out';
	const shares = BOUNCE_HOPS.map(Math.sqrt);
	const total = shares.reduce((sum, s) => sum + 2 * s, 0);
	const time = (share) =>
		Math.round((o.duration * share * 1000) / total) / 1000;
	const keyframes = BOUNCE_HOPS.flatMap((height, i) => [
		{
			duration: time(shares[i]),
			delay: i === 0 ? o.delay : 0,
			ease: o.ease,
			values: {
				y: val(
					-Math.round(o.distance.value * height * 100) / 100,
					o.distance.unit
				),
			},
		},
		{
			duration: time(shares[i]),
			delay: 0,
			ease: own ? 'power2.in' : o.ease,
			values: { y: val(0, o.distance.unit) },
		},
	]);
	return { from: { mode: 'default', values: {} }, keyframes };
};

/**
 * The presets, in list order. `distance`: default distance, for presets
 * that have the option. `retired`: no longer offered, still known, so an
 * animation that uses it keeps its options and what it plays (Bounce In,
 * replaced by Bounce in 0.6.10). `startFrom: false`: no "Start from" in
 * the Presets tab (`offersStartFrom()`).
 *
 * @type {{name: string, group: 'entrance'|'attention', duration: number, ease: string, distance?: AnimValue, retired?: boolean, startFrom?: boolean, build: Function}[]}
 */
const LIST = [
	{
		name: 'fadeIn',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		build: (o) => entrance({ opacity: val(0) }, o),
	},
	{
		name: 'fadeInUp',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		distance: val(40, 'px'),
		build: (o) => entrance({ opacity: val(0), y: o.distance }, o),
	},
	{
		name: 'fadeInDown',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		distance: val(40, 'px'),
		build: (o) => entrance({ opacity: val(0), y: neg(o.distance) }, o),
	},
	{
		name: 'fadeInLeft',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		distance: val(40, 'px'),
		build: (o) => entrance({ opacity: val(0), x: neg(o.distance) }, o),
	},
	{
		name: 'fadeInRight',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		distance: val(40, 'px'),
		build: (o) => entrance({ opacity: val(0), x: o.distance }, o),
	},
	{
		name: 'zoomIn',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		build: (o) => entrance({ opacity: val(0), scale: val(0.3) }, o),
	},
	{
		name: 'zoomOut',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		build: (o) => entrance({ opacity: val(0), scale: val(1.5) }, o),
	},
	{
		name: 'slideInUp',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		distance: val(100, '%'),
		build: (o) => entrance({ y: o.distance }, o),
	},
	{
		name: 'slideInDown',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		distance: val(100, '%'),
		build: (o) => entrance({ y: neg(o.distance) }, o),
	},
	{
		name: 'slideInLeft',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		distance: val(100, '%'),
		build: (o) => entrance({ x: neg(o.distance) }, o),
	},
	{
		name: 'slideInRight',
		group: 'entrance',
		duration: 0.6,
		ease: ENTRANCE_EASE,
		distance: val(100, '%'),
		build: (o) => entrance({ x: o.distance }, o),
	},
	{
		name: 'flipX',
		group: 'entrance',
		duration: 0.8,
		ease: ENTRANCE_EASE,
		build: (o) =>
			entrance({ opacity: val(0), rotationX: val(90, 'deg') }, o),
	},
	{
		name: 'flipY',
		group: 'entrance',
		duration: 0.8,
		ease: ENTRANCE_EASE,
		build: (o) =>
			entrance({ opacity: val(0), rotationY: val(90, 'deg') }, o),
	},
	{
		name: 'bounceIn',
		group: 'entrance',
		retired: true,
		duration: 0.7,
		ease: 'back.out(2)',
		build: (o) => entrance({ opacity: val(0), scale: val(0.3) }, o),
	},
	{
		name: 'rotateIn',
		group: 'entrance',
		duration: 0.8,
		ease: ENTRANCE_EASE,
		build: (o) =>
			entrance({ opacity: val(0), rotation: val(-200, 'deg') }, o),
	},
	{
		name: 'spin',
		group: 'attention',
		duration: 1,
		ease: 'none',
		// Each run and each cycle restarts at 0°, which looks like 360° → continuous.
		build: (o) => attention([{ rotation: val(360, 'deg') }], o),
	},
	{
		name: 'pulse',
		group: 'attention',
		duration: 0.6,
		ease: 'power1.inOut',
		build: (o) => attention([{ scale: val(1.05) }, { scale: val(1) }], o),
	},
	{
		name: 'shake',
		group: 'attention',
		duration: 0.6,
		ease: 'power1.inOut',
		distance: val(10, 'px'),
		// It sets Move X itself (around 0): it can't keep a move to the
		// side from the last animation (release check 1.1.0, round 1).
		startFrom: false,
		build: (o) =>
			attention(
				[
					{ x: neg(o.distance) },
					{ x: o.distance },
					{ x: neg(o.distance) },
					{ x: o.distance },
					{ x: val(0, o.distance.unit) },
				],
				o
			),
	},
	{
		name: 'bounce',
		group: 'attention',
		duration: 1,
		ease: 'power2.out',
		distance: val(24, 'px'),
		// It sets Move Y itself (up, then back to 0): it can't keep a move
		// up or down from the last animation (release check 1.1.0, round 2:
		// after an entrance that ends 20vh lower, it went back up to 0).
		startFrom: false,
		build: bounce,
	},
];

/**
 * The registry: preset by name. The built-ins are registered at load;
 * saved presets (0.6.5, src/shared/savedPresets.js) are added by the editor
 * at start (registerPreset()).
 *
 * @type {Map<string, Object>}
 */
const REGISTRY = new Map(LIST.map((p) => [p.name, p]));

/**
 * Add a preset to the registry (saved presets, 0.6.5). A name already
 * registered is replaced; built-ins can't be.
 *
 * @param {{name: string, build: Function, duration: number, ease: string, distance?: AnimValue, group?: string, label?: string}} preset
 */
export const registerPreset = (preset) => {
	if (!isBuiltInPreset(preset.name)) {
		REGISTRY.set(preset.name, preset);
	}
};

/**
 * A preset by name, or null when no preset has that name (content from a
 * newer version, a deleted saved preset): callers keep what is stored
 * instead of playing another preset (CQ-21).
 *
 * @param {string} name
 * @return {?Object} Preset.
 */
export const getPreset = (name) => REGISTRY.get(name) ?? null;

/**
 * Whether `name` is a built-in preset (not a saved one).
 *
 * @param {string} name
 * @return {boolean} True for a built-in.
 */
export const isBuiltInPreset = (name) => LIST.some((p) => p.name === name);

/**
 * Whether `name` is a retired built-in preset (no longer offered; Bounce
 * In since 0.6.10).
 *
 * @param {string} name
 * @return {boolean} True if retired.
 */
export const isRetiredPreset = (name) =>
	LIST.some((p) => p.name === name && p.retired);

/**
 * The built-in presets the list offers to an animation that uses
 * `current`: the presets not retired, and a retired one only when it is
 * `current` (2026-11-11: an animation that uses Bounce In still shows it,
 * until another preset is picked), in list order. Name, group, whether it
 * has a distance, whether it is retired.
 *
 * @param {string} [current] The animation's preset; '' or none for a list without retired ones.
 * @return {ReadonlyArray<{name: string, group: string, hasDistance: boolean, retired: boolean}>} Presets.
 */
export const offeredPresets = (current = '') =>
	Object.freeze(
		LIST.filter((p) => !p.retired || p.name === current).map(
			({ name, group, distance, retired }) =>
				Object.freeze({
					name,
					group,
					hasDistance: !!distance,
					retired: !!retired,
				})
		)
	);

/**
 * The built-in presets for the list: name, group, whether it has a
 * distance; retired ones left out (offeredPresets()). Saved presets: the
 * editor's store (getSavedPresets()).
 *
 * @type {ReadonlyArray<{name: string, group: string, hasDistance: boolean, retired: boolean}>}
 */
export const PRESETS = offeredPresets();

/**
 * Whether `name` is a preset.
 *
 * @param {string} name
 * @return {boolean} True if known.
 */
export const isPreset = (name) => REGISTRY.has(name);

/**
 * A preset's options with its defaults filled in and values cleaned
 * (seconds ≥ 0; a distance in px or %).
 *
 * @param {string}        name
 * @param {PresetOptions} [options]
 * @return {{duration: number, delay: number, ease: string, distance: ?AnimValue}} Options.
 */
export const resolvePresetOptions = (name, options = {}) => {
	// For the fields: an unknown preset shows the default preset's options.
	const preset = getPreset(name) ?? getPreset(DEFAULT_PRESET);
	const seconds = (s, fallback) => {
		const n = Number(s);
		return Number.isFinite(n) && n >= 0
			? Math.round(n * 100) / 100
			: fallback;
	};
	const d = options.distance;
	return {
		duration: seconds(options.duration, preset.duration) || preset.duration,
		delay: seconds(options.delay, 0),
		ease:
			typeof options.ease === 'string' && options.ease
				? options.ease
				: preset.ease,
		distance: preset.distance
			? {
					value: Number.isFinite(Number(d?.value))
						? Number(d.value)
						: preset.distance.value,
					unit: DISTANCE_UNITS.includes(d?.unit)
						? d.unit
						: preset.distance.unit,
				}
			: null,
	};
};

/**
 * Starting point and keyframes of a preset; null for an unknown name (it
 * used to give the default preset silently: CQ-21).
 *
 * @param {string}        name
 * @param {PresetOptions} [options]
 * @return {?PresetOutput} Output.
 */
export const generatePreset = (name, options) => {
	const preset = getPreset(name);
	return preset ? preset.build(resolvePresetOptions(name, options)) : null;
};

/**
 * Whether a preset's output has a start of its own: a custom start (the
 * entrances: fade, slide, zoom… whose start is the effect) or "last
 * animation" (a saved preset). Effects (pulse, shake…) start from the
 * normal position.
 *
 * @param {?{from: Object}} out generatePreset()'s output.
 * @return {boolean} True if it has.
 */
export const hasOwnStart = (out) =>
	!!out &&
	(out.from?.mode !== 'default' ||
		Object.keys(out.from?.values ?? {}).length > 0);

/**
 * Whether the Presets tab offers "Start from" for a preset (1.1.0): only
 * for presets that start from the normal position (`hasOwnStart()`); saved
 * presets by the same rule. Not for a preset marked `startFrom: false`
 * (Shake and Bounce: they set Move X or Move Y themselves, so a move on
 * that axis would not be kept).
 * Unknown presets: no.
 *
 * @param {string} name
 * @return {boolean} True if offered.
 */
export const offersStartFrom = (name) => {
	const out = generatePreset(name, {});
	return !!out && !hasOwnStart(out) && getPreset(name)?.startFrom !== false;
};
