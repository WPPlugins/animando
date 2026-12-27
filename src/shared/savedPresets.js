/**
 * Saved presets (0.6.5; spec: docs/ROADMAP.md › 0.6.5): presets an
 * administrator saved from a Keyframes tab ("Save as preset…"), kept in a
 * site option (includes/presets.php) and added to the preset registry by
 * the editor at start (src/editor/settings.js).
 *
 * A saved preset is the Keyframes tab without ids: a starting point and
 * keyframes. This adapter makes it work like a built-in preset, with the
 * same options: Duration scales every keyframe (and the pauses between
 * them) in proportion, Delay is added before the first, Easing overrides
 * each step (none: each step keeps its own); no Distance.
 *
 * Pure: no WordPress code (the site never loads it).
 *
 * @typedef {import('./model/types').StartingPoint} StartingPoint
 * @typedef {import('./model/types').AnimValues}    AnimValues
 */
import { registerPreset } from './presets';
import { fillKeyframeGaps } from './model/migrate';
import { withExt } from './model/ext';

/**
 * The model of saved presets whose keyframes leave a property out on
 * purpose (rule 3, 0.6.12): the option had no version, so a preset saved
 * since then carries `model: 3` (includes/presets.php). Older ones get the
 * defaults they played filled in (fillKeyframeGaps()).
 */
export const SAVED_PRESET_MODEL = 3;

/** Saved preset names start with this (built-ins never do). */
export const SAVED_PRESET_PREFIX = 'saved-';

/**
 * A saved preset as stored (the option, REST, `window.blockAnimatorSettings`).
 *
 * @typedef {Object} SavedPreset
 * @property {string}        id        Registry name: `saved-…`.
 * @property {string}        name      Label, chosen by the admin.
 * @property {StartingPoint} from      Starting point.
 * @property {Object[]}      keyframes `{ duration, delay, ease, values }` each.
 * @property {number}        [model]   SAVED_PRESET_MODEL when saved since 0.6.12.
 */

/**
 * A saved preset under rule 3: as stored, or with its gaps filled when it
 * was saved before 0.6.12.
 *
 * @param {SavedPreset} saved
 * @return {SavedPreset} The same object, or a new one.
 */
export const migrateSavedPreset = (saved) =>
	saved.model === SAVED_PRESET_MODEL
		? saved
		: { ...saved, keyframes: fillKeyframeGaps(saved) };

/**
 * Whether a preset name is a saved preset's (registered or deleted).
 *
 * @param {*} name
 * @return {boolean} True for `saved-…`.
 */
export const isSavedPresetName = (name) =>
	typeof name === 'string' && name.startsWith(SAVED_PRESET_PREFIX);

const cloneValues = (values) =>
	Object.fromEntries(
		Object.entries(values ?? {}).map(([k, v]) => [k, { ...v }])
	);

const round = (n) => Math.round(n * 1000) / 1000;

/**
 * Whether a Keyframes tab has nothing to save as a preset (1.1.1): no
 * keyframe sets a value and it doesn't start from values of its own. The
 * Keyframes tab's "Save as preset…" link is off then, with the reason.
 *
 * @param {{from: StartingPoint, keyframes: Object[]}} tab `getKeyframesTab()`.
 * @return {boolean} True when there's nothing to save.
 */
export const isEmptyTab = ({ from, keyframes }) =>
	!(from?.mode === 'custom' && Object.keys(from.values ?? {}).length > 0) &&
	keyframes.every((kf) => Object.keys(kf.values ?? {}).length === 0);

/**
 * What "Save as preset…" saves: a Keyframes tab without ids.
 *
 * @param {{from: StartingPoint, keyframes: Object[]}} tab `getKeyframesTab()`.
 * @return {{from: StartingPoint, keyframes: Object[]}} Preset data.
 */
export const presetDataFromTab = ({ from, keyframes }) => ({
	from: {
		mode: from?.mode ?? 'default',
		values: from?.mode === 'custom' ? cloneValues(from.values) : {},
	},
	// Add-on data kept (CQ-65).
	keyframes: keyframes.map((kf) =>
		withExt(
			{
				duration: kf.duration,
				delay: kf.delay,
				ease: kf.ease,
				values: cloneValues(kf.values),
			},
			kf
		)
	),
});

/**
 * Length of a saved preset at its own timing: every keyframe's duration
 * and the pauses between keyframes (the first delay is the Delay option's).
 *
 * @param {SavedPreset} saved
 * @return {number} Seconds.
 */
const ownDuration = (saved) =>
	saved.keyframes.reduce(
		(sum, kf, i) =>
			sum + (Number(kf.duration) || 0) + (i ? Number(kf.delay) || 0 : 0),
		0
	);

/**
 * A saved preset as a registry entry (presets.js): `build()` gives the
 * starting point and keyframes for the resolved options.
 *
 * @param {SavedPreset} saved
 * @return {{name: string, label: string, group: 'saved', duration: number, ease: string, build: Function}} Entry.
 */
export const adaptSavedPreset = (saved) => {
	const own = ownDuration(saved);
	return {
		name: saved.id,
		label: saved.name,
		group: 'saved',
		// Duration 0 (only zero-length keyframes): 1 s, never scaled.
		duration: round(own) || 1,
		// No easing of its own: "Preset default" keeps each step's.
		ease: '',
		build: (o) => {
			const scale = own > 0 ? o.duration / own : 1;
			return {
				from: {
					mode: saved.from.mode,
					values: cloneValues(saved.from.values),
				},
				keyframes: saved.keyframes.map((kf, i) =>
					withExt(
						{
							duration: round((Number(kf.duration) || 0) * scale),
							delay: round(
								i === 0
									? (Number(kf.delay) || 0) + o.delay
									: (Number(kf.delay) || 0) * scale
							),
							ease: o.ease || kf.ease,
							values: cloneValues(kf.values),
						},
						kf
					)
				),
			};
		},
	};
};

/**
 * Add saved presets to the registry (the editor, at start and after "Save
 * as preset…"). Entries that aren't saved presets are skipped.
 *
 * @param {SavedPreset[]} list
 */
export const registerSavedPresets = (list) => {
	(Array.isArray(list) ? list : []).forEach((saved) => {
		if (
			isSavedPresetName(saved?.id) &&
			saved.from &&
			Array.isArray(saved.keyframes) &&
			saved.keyframes.length
		) {
			registerPreset(adaptSavedPreset(migrateSavedPreset(saved)));
		}
	});
};
