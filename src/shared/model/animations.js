/**
 * Pure functions that create, read and update a block's animation data.
 *
 * Every update function:
 * - takes the current `BlockAnimator` and returns a NEW one (never mutates),
 * - addresses animations/keyframes by id (no array indexes, no magic -1),
 * - returns the input unchanged when the target does not exist or the
 *   change is not allowed, so callers never need to guard.
 *
 * The editor store (src/editor/store/actions.js) calls these and writes the
 * result to the block attribute.
 *
 * @typedef {import('./types').BlockAnimator}  BlockAnimator
 * @typedef {import('./types').Animation}      Animation
 * @typedef {import('./types').Keyframe}       Keyframe
 * @typedef {import('./types').AnimValue}      AnimValue
 * @typedef {import('./types').StartingPoint}  StartingPoint
 * @typedef {import('./types').Playback}       Playback
 */
import { createId } from './ids';
import { PROPERTIES, isProperty } from '../properties';
import { TRIGGERS, TRIGGER_TYPES, isTrigger, createTrigger } from '../triggers';
import { DEFAULT_EASE } from '../easings';
import {
	DEFAULT_PLAYBACK,
	ENDLESS,
	allowsEndless,
	sanitizePlayback,
} from '../playback';
import { DEFAULT_PRESET, generatePreset, isPreset } from '../presets';
import { isSavedPresetName } from '../savedPresets';
import { hasNoPreset } from './playable';

/**
 * Current data format version, stored in `BlockAnimator.version`.
 *
 * 2 (0.6.9): same fields; the classes `block-animate--this <id>` are no
 * longer in the saved markup (`savesClasses()`). On the site includes/render.php
 * puts them on the block's root element, as it always did. In the saved
 * markup they broke some blocks with Block Animator off: WordPress only
 * recovers extra classes on the root element, and a block's save() can pass
 * `className` to an inner one.
 *
 * 3 (0.6.12): a property a keyframe doesn't set passes through it (rule 3,
 * src/shared/tracks.js), where it went back to its default before.
 * `migrate()` writes those defaults into older keyframes.
 */
export const MODEL_VERSION = 3;

/**
 * Whether a block's saved markup holds the animator classes: version 1
 * data. Such a block must keep producing them, or it stops matching its
 * saved markup and the editor reports it as invalid. It moves to the
 * current version when its animation is next edited
 * (`updateBlockAnimator`), never on reading: `migrate()` leaves it alone.
 *
 * @param {BlockAnimator|null|undefined} ba Stored attribute.
 * @return {boolean} True for version 1 data.
 */
export const savesClasses = (ba) => ba?.version === 1;

/** Allowed `StartingPoint.mode` values. */
export const START_MODES = Object.freeze(['default', 'custom', 'previous']);

/* -------------------------------------------------------------------------
 * Factories
 * ---------------------------------------------------------------------- */

/**
 * Data for a block that just had the animator turned on.
 *
 * @return {BlockAnimator} New block data.
 */
export const createBlockAnimator = () => ({
	version: MODEL_VERSION,
	id: createId('block'),
	enabled: true,
	animations: [],
});

/**
 * A keyframe with default timing and no values (= property defaults).
 *
 * @param {Partial<Keyframe>} [overrides]
 * @return {Keyframe} New keyframe.
 */
/** Timing of a new keyframe, also what an emptied Duration / Delay box saves. */
export const DEFAULT_KEYFRAME_TIMING = Object.freeze({ duration: 1, delay: 0 });

export const createKeyframe = (overrides = {}) => ({
	id: createId('keyframe'),
	...DEFAULT_KEYFRAME_TIMING,
	ease: DEFAULT_EASE,
	values: {},
	...overrides,
});

/**
 * A new animation with one default keyframe, starting from the defaults.
 * With `preset`, the preset plays (`mode: 'preset'`) and the Keyframes tab
 * keeps that plain animation in `manual`. With `presetTab` instead (a new
 * animation in the editor, 0.6.5), the Presets tab is the one that plays
 * but no preset is chosen yet ("Select a preset"): it plays nothing
 * (`hasNoPreset`).
 *
 * @param {Object}  args
 * @param {string}  args.name             Label.
 * @param {string}  args.triggerType      Key of `TRIGGERS`.
 * @param {Object}  [args.triggerOptions] Overrides for the trigger defaults.
 * @param {string}  [args.preset]         Preset name.
 * @param {boolean} [args.presetTab]      Presets tab, no preset chosen.
 * @return {Animation} New animation.
 */
export const createAnimation = ({
	name,
	triggerType,
	triggerOptions,
	preset,
	presetTab,
}) => {
	/** @type {Animation} */
	const anim = {
		id: createId('animation'),
		name: String(name ?? '').trim(),
		trigger: createTrigger(triggerType, triggerOptions),
		from: { mode: 'default', values: {} },
		keyframes: [createKeyframe()],
	};
	if (!preset) {
		return presetTab
			? {
					...anim,
					mode: 'preset',
					manual: { from: anim.from, keyframes: anim.keyframes },
				}
			: anim;
	}
	// A preset plays; the Keyframes tab starts as a plain animation.
	const name0 = isPreset(preset) ? preset : DEFAULT_PRESET;
	return {
		...anim,
		...presetOutput(anim.trigger, name0, {}),
		mode: 'preset',
		preset: { name: name0, options: {} },
		manual: { from: anim.from, keyframes: anim.keyframes },
	};
};

/* -------------------------------------------------------------------------
 * Queries
 * ---------------------------------------------------------------------- */

/**
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @return {Animation|undefined} The animation, if present.
 */
export const getAnimation = (ba, animId) =>
	ba?.animations.find((a) => a.id === animId);

/**
 * @param {Animation} animation
 * @param {string}    kfId
 * @return {Keyframe|undefined} The keyframe, if present.
 */
export const getKeyframe = (animation, kfId) =>
	animation?.keyframes.find((k) => k.id === kfId);

/**
 * Whether one more animation with this trigger fits on the block
 * (e.g. only one `load` animation per block), and the trigger is allowed
 * for the block type.
 *
 * @param {BlockAnimator}         ba
 * @param {string}                triggerType
 * @param {ReadonlyArray<string>} [allowedTriggers] Triggers allowed for the block
 *                                                  type (default: all).
 * @return {boolean} True if it can be added.
 */
export const canAddAnimation = (
	ba,
	triggerType,
	allowedTriggers = TRIGGER_TYPES
) => {
	if (!isTrigger(triggerType) || !allowedTriggers.includes(triggerType)) {
		return false;
	}
	const count = ba.animations.filter(
		(a) => a.trigger.type === triggerType
	).length;
	return count < TRIGGERS[triggerType].maxPerBlock;
};

/* -------------------------------------------------------------------------
 * Internal helpers
 * ---------------------------------------------------------------------- */

/**
 * Apply `fn` to one animation. Returns `ba` itself if not found or if `fn`
 * returns the same animation (no-op).
 *
 * @param {BlockAnimator}               ba
 * @param {string}                      animId
 * @param {(a: Animation) => Animation} fn
 * @return {BlockAnimator} Updated block data.
 */
const updateAnimationWith = (ba, animId, fn) => {
	const index = ba.animations.findIndex((a) => a.id === animId);
	if (index === -1) return ba;
	const next = fn(ba.animations[index]);
	if (next === ba.animations[index]) return ba;
	const animations = [...ba.animations];
	animations[index] = next;
	return { ...ba, animations };
};

/**
 * Apply `fn` to one keyframe of one animation.
 *
 * @param {BlockAnimator}             ba
 * @param {string}                    animId
 * @param {string}                    kfId
 * @param {(k: Keyframe) => Keyframe} fn
 * @return {BlockAnimator} Updated block data.
 */
const updateKeyframeWith = (ba, animId, kfId, fn) =>
	updateKeyframesTabWith(ba, animId, (anim) => {
		const index = anim.keyframes.findIndex((k) => k.id === kfId);
		if (index === -1) return anim;
		const keyframes = [...anim.keyframes];
		keyframes[index] = fn(keyframes[index]);
		return { ...anim, keyframes };
	});

/**
 * A preset's starting point and keyframes, ready to store: keyframe ids
 * added, and `previous` as starting point only where the trigger allows it
 * (else `default`).
 *
 * @param {import('./types').Trigger} trigger
 * @param {string}                    name    Preset.
 * @param {Object}                    options Preset options.
 * @return {?{from: StartingPoint, keyframes: Keyframe[]}} Output; null for
 *         an unknown preset (callers keep what is stored: CQ-21).
 */
const presetOutput = (trigger, name, options) => {
	const out = generatePreset(name, options);
	if (!out) return null;
	const previousOk = !!TRIGGERS[trigger.type]?.allowPreviousStart;
	return {
		from:
			out.from.mode === 'previous' && !previousOk
				? { mode: 'default', values: {} }
				: { mode: out.from.mode, values: cloneValues(out.from.values) },
		keyframes: out.keyframes.map((kf) => ({
			...createKeyframe(),
			duration: kf.duration,
			delay: kf.delay,
			ease: kf.ease,
			values: cloneValues(kf.values),
		})),
	};
};

/**
 * Which tab plays on the site: `preset` or `keyframes` (missing = all
 * animations made before 0.5.0). `preset` without a preset chosen (0.6.5)
 * plays nothing (`hasNoPreset`).
 *
 * @param {Animation} anim
 * @return {'preset'|'keyframes'} Mode.
 */
export const getMode = (anim) =>
	anim?.mode === 'preset' ? 'preset' : 'keyframes';

export { hasNoPreset };

/**
 * The Keyframes tab's starting point and keyframes: what plays when it is
 * the playing tab, else the hand-made animation kept in `manual`.
 *
 * @param {Animation} anim
 * @return {{from: StartingPoint, keyframes: Keyframe[]}} Keyframes tab.
 */
export const getKeyframesTab = (anim) =>
	getMode(anim) === 'preset'
		? {
				from: anim.manual?.from ?? { mode: 'default', values: {} },
				// A placeholder when `manual` has no keyframes: a new id each
				// time (CQ-21: one shared id would end up in copies); the
				// editor reads it through getTab(), cached per animation.
				keyframes: anim.manual?.keyframes?.length
					? anim.manual.keyframes
					: [createKeyframe()],
			}
		: { from: anim.from, keyframes: anim.keyframes };

/**
 * Like updateAnimationWith, but `fn` sees and changes the Keyframes tab
 * (`from`, `keyframes`), wherever it is stored: the keyframe and starting
 * point edits of the editor go there, also while a preset plays.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {Function}      fn     `( animation-like ) => animation-like`.
 * @return {BlockAnimator} Updated block data.
 */
const updateKeyframesTabWith = (ba, animId, fn) =>
	updateAnimationWith(ba, animId, (anim) => {
		if (getMode(anim) !== 'preset') return fn(anim);
		const view = { ...anim, ...getKeyframesTab(anim) };
		const next = fn(view);
		if (next === view) return anim;
		return {
			...anim,
			manual: { from: next.from, keyframes: next.keyframes },
		};
	});

/**
 * Seconds as a non-negative number with at most 2 decimals
 * (avoids float noise like 0.30000000000000004 in the saved markup).
 *
 * @param {*} seconds
 * @return {number} Clean value.
 */
const toSeconds = (seconds) => {
	const n = Number(seconds);
	return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};

/* -------------------------------------------------------------------------
 * Block-level updates
 * ---------------------------------------------------------------------- */

/**
 * Turn playback on the site on/off.
 *
 * @param {BlockAnimator} ba
 * @param {boolean}       enabled
 * @return {BlockAnimator} Updated block data.
 */
export const setEnabled = (ba, enabled) =>
	ba.enabled === !!enabled ? ba : { ...ba, enabled: !!enabled };

/**
 * Give the block a new id (used when a duplicated block still carries the
 * id of the original).
 *
 * @param {BlockAnimator} ba
 * @return {BlockAnimator} Updated block data.
 */
export const regenerateBlockId = (ba) => ({
	...ba,
	id: createId('block'),
});

/* -------------------------------------------------------------------------
 * Animation updates
 * ---------------------------------------------------------------------- */

/**
 * Append an animation (create it with `createAnimation`). Ignored when the
 * trigger limit is reached, the trigger is not allowed or the id already
 * exists.
 *
 * @param {BlockAnimator}         ba
 * @param {Animation}             animation
 * @param {ReadonlyArray<string>} [allowedTriggers] See `canAddAnimation`.
 * @return {BlockAnimator} Updated block data.
 */
export const addAnimation = (ba, animation, allowedTriggers) => {
	if (
		getAnimation(ba, animation.id) ||
		!canAddAnimation(ba, animation.trigger.type, allowedTriggers)
	) {
		return ba;
	}
	return { ...ba, animations: [...ba.animations, animation] };
};

/**
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @return {BlockAnimator} Updated block data.
 */
export const removeAnimation = (ba, animId) =>
	getAnimation(ba, animId)
		? { ...ba, animations: ba.animations.filter((a) => a.id !== animId) }
		: ba;

/**
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        name
 * @return {BlockAnimator} Updated block data.
 */
export const renameAnimation = (ba, animId, name) =>
	updateAnimationWith(ba, animId, (anim) => ({
		...anim,
		name: String(name ?? '').trim(),
	}));

/**
 * Merge trigger options (e.g. `{ onView: true }`, `{ target: '.btn' }`).
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {Object}        options
 * @return {BlockAnimator} Updated block data.
 */
export const setTriggerOptions = (ba, animId, options) =>
	updateAnimationWith(ba, animId, (anim) => {
		const trigger = {
			...anim.trigger,
			options: { ...anim.trigger.options, ...options },
		};
		// An option may change what playback allows (hover ∞ needs
		// `whileOver`).
		return anim.playback
			? {
					...anim,
					trigger,
					playback: sanitizePlayback(anim.playback, trigger),
				}
			: { ...anim, trigger };
	});

/**
 * Set playback (repeat, yoyo, pause between repeats), cleaned for the
 * animation's trigger (see `../playback.js`). The default (plays once) is
 * stored as no `playback` at all.
 *
 * @param {BlockAnimator}     ba
 * @param {string}            animId
 * @param {Partial<Playback>} changes
 * @return {BlockAnimator} Updated block data.
 */
export const setPlayback = (ba, animId, changes) =>
	updateAnimationWith(ba, animId, (anim) => {
		// Hover: choosing ∞ turns "Repeat while the pointer is over the
		// block" on (an endless hover loop must stop when the pointer leaves).
		const trigger =
			anim.trigger.type === 'hover' && changes.repeat === ENDLESS
				? {
						...anim.trigger,
						options: { ...anim.trigger.options, whileOver: true },
					}
				: anim.trigger;
		const playback = sanitizePlayback(
			{ ...anim.playback, ...changes },
			trigger
		);
		const isDefault =
			playback.repeat === DEFAULT_PLAYBACK.repeat &&
			playback.yoyo === DEFAULT_PLAYBACK.yoyo &&
			playback.repeatDelay === DEFAULT_PLAYBACK.repeatDelay;
		const { playback: old, ...rest } = { ...anim, trigger };
		return isDefault ? rest : { ...rest, playback };
	});

/**
 * Choose where the animation starts. Values set for `custom` are kept when
 * switching modes, so switching back does not lose them. `previous` is
 * ignored for triggers that don't allow it (e.g. `load`).
 *
 * @param {BlockAnimator}         ba
 * @param {string}                animId
 * @param {StartingPoint['mode']} mode
 * @return {BlockAnimator} Updated block data.
 */
export const setStartMode = (ba, animId, mode) =>
	updateKeyframesTabWith(ba, animId, (anim) => {
		const allowed =
			START_MODES.includes(mode) &&
			(mode !== 'previous' ||
				TRIGGERS[anim.trigger.type]?.allowPreviousStart);
		if (!allowed || anim.from.mode === mode) return anim;
		return { ...anim, from: { ...anim.from, mode } };
	});

/**
 * Set one starting value (used when mode is `custom`).
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        key    Property name.
 * @param {AnimValue}     value
 * @return {BlockAnimator} Updated block data.
 */
export const setStartValue = (ba, animId, key, value) =>
	isProperty(key)
		? updateKeyframesTabWith(ba, animId, (anim) => ({
				...anim,
				from: {
					...anim.from,
					values: { ...anim.from.values, [key]: { ...value } },
				},
			}))
		: ba;

/**
 * Add a property to a custom starting point (0.6.12, the start panel's
 * "Add property"): the first keyframe gets it too, at its default, unless
 * it already sets it, so the block animates back to normal (rule 3 would
 * otherwise hold the start). Only when it is added: later edits and
 * removing it from the start don't touch the first keyframe.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        key    Property name.
 * @param {AnimValue}     value  Starting value.
 * @return {BlockAnimator} Updated block data.
 */
export const addStartValue = (ba, animId, key, value) =>
	isProperty(key)
		? updateKeyframesTabWith(ba, animId, (anim) => {
				const [first, ...rest] = anim.keyframes ?? [];
				const sets =
					!first ||
					(first.values?.[key] !== undefined &&
						first.values?.[key] !== null);
				return {
					...anim,
					from: {
						...anim.from,
						values: { ...anim.from.values, [key]: { ...value } },
					},
					keyframes: sets
						? anim.keyframes
						: [
								{
									...first,
									values: {
										...first.values,
										[key]: { ...PROPERTIES[key].default },
									},
								},
								...rest,
							],
				};
			})
		: ba;

/**
 * A values object without one property.
 *
 * @param {Object<string, AnimValue>} values
 * @param {string}                    key
 * @return {Object<string, AnimValue>} New object.
 */
const without = (values, key) =>
	Object.fromEntries(Object.entries(values).filter(([k]) => k !== key));

/**
 * Remove one starting value: the starting point is at its default there.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        key    Property name.
 * @return {BlockAnimator} Updated block data.
 */
export const removeStartValue = (ba, animId, key) =>
	updateKeyframesTabWith(ba, animId, (anim) => {
		if (!(key in (anim.from.values ?? {}))) return anim;
		return {
			...anim,
			from: { ...anim.from, values: without(anim.from.values, key) },
		};
	});

/* -------------------------------------------------------------------------
 * Keyframe updates
 * ---------------------------------------------------------------------- */

/**
 * Append a keyframe (default: a new default keyframe). Pass your own from
 * `createKeyframe()` when the caller needs to know its id.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {Keyframe}      [keyframe]
 * @return {BlockAnimator} Updated block data.
 */
export const addKeyframe = (ba, animId, keyframe = createKeyframe()) =>
	updateKeyframesTabWith(ba, animId, (anim) => ({
		...anim,
		keyframes: [...anim.keyframes, keyframe],
	}));

/**
 * Insert a copy of a keyframe right after it.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        kfId
 * @param {string}        [newId] Id for the copy (generated if omitted).
 * @return {BlockAnimator} Updated block data.
 */
export const duplicateKeyframe = (
	ba,
	animId,
	kfId,
	newId = createId('keyframe')
) =>
	updateKeyframesTabWith(ba, animId, (anim) => {
		const index = anim.keyframes.findIndex((k) => k.id === kfId);
		if (index === -1) return anim;
		const source = anim.keyframes[index];
		const copy = {
			...source,
			id: newId,
			values: cloneValues(source.values),
		};
		const keyframes = [...anim.keyframes];
		keyframes.splice(index + 1, 0, copy);
		return { ...anim, keyframes };
	});

/**
 * Remove a keyframe. An animation always keeps at least one keyframe.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        kfId
 * @return {BlockAnimator} Updated block data.
 */
export const removeKeyframe = (ba, animId, kfId) =>
	updateKeyframesTabWith(ba, animId, (anim) =>
		anim.keyframes.length > 1 && getKeyframe(anim, kfId)
			? {
					...anim,
					keyframes: anim.keyframes.filter((k) => k.id !== kfId),
				}
			: anim
	);

/**
 * Update keyframe timing. Only `duration`, `delay` and `ease` are accepted;
 * seconds are clamped to >= 0 and rounded to 2 decimals.
 *
 * @param {BlockAnimator}                                      ba
 * @param {string}                                             animId
 * @param {string}                                             kfId
 * @param {{duration?: number, delay?: number, ease?: string}} changes
 * @return {BlockAnimator} Updated block data.
 */
export const updateKeyframeTiming = (ba, animId, kfId, changes) => {
	const clean = {};
	if ('duration' in changes) clean.duration = toSeconds(changes.duration);
	if ('delay' in changes) clean.delay = toSeconds(changes.delay);
	if (typeof changes.ease === 'string' && changes.ease) {
		clean.ease = changes.ease;
	}
	if (!Object.keys(clean).length) return ba;
	return updateKeyframeWith(ba, animId, kfId, (kf) => ({
		...kf,
		...clean,
	}));
};

/**
 * Set one animated value of a keyframe.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        kfId
 * @param {string}        key    Property name.
 * @param {AnimValue}     value
 * @return {BlockAnimator} Updated block data.
 */
export const setKeyframeValue = (ba, animId, kfId, key, value) =>
	isProperty(key)
		? updateKeyframeWith(ba, animId, kfId, (kf) => ({
				...kf,
				values: { ...kf.values, [key]: { ...value } },
			}))
		: ba;

/**
 * Remove one animated value of a keyframe: the property passes through it
 * (rule 3, 0.6.12).
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {string}        kfId
 * @param {string}        key    Property name.
 * @return {BlockAnimator} Updated block data.
 */
export const removeKeyframeValue = (ba, animId, kfId, key) =>
	updateKeyframeWith(ba, animId, kfId, (kf) => {
		if (!(key in (kf.values ?? {}))) return kf;
		return { ...kf, values: without(kf.values, key) };
	});

/**
 * Copy a values object one level deep (each value is a flat `{value,unit}`).
 *
 * @param {Object<string, AnimValue>} values
 * @return {Object<string, AnimValue>} Copy.
 */
function cloneValues(values) {
	return Object.fromEntries(
		Object.entries(values).map(([k, v]) => [k, { ...v }])
	);
}

/* -------------------------------------------------------------------------
 * Presets (0.5.0)
 * ---------------------------------------------------------------------- */

/**
 * Choose the preset and/or change its options. While the preset plays, its
 * starting point and keyframes are generated again.
 *
 * @param {BlockAnimator}                     ba
 * @param {string}                            animId
 * @param {{name?: string, options?: Object}} changes
 * @return {BlockAnimator} Updated block data.
 */
export const setPreset = (ba, animId, changes) =>
	updateAnimationWith(ba, animId, (anim) => {
		// No preset yet ("Select a preset"): only choosing one sets it.
		if (!anim.preset && !isPreset(changes.name)) return anim;
		const old = anim.preset ?? { name: changes.name, options: {} };
		const preset = {
			name: isPreset(changes.name) ? changes.name : old.name,
			options: { ...old.options, ...changes.options },
		};
		const next = { ...anim, preset };
		if (getMode(anim) !== 'preset') return next;
		// An unknown preset keeps the keyframes it stored.
		const out = presetOutput(anim.trigger, preset.name, preset.options);
		return out ? { ...next, ...out } : next;
	});

/**
 * Choose which tab plays on the site. Nothing is lost: switching to the
 * preset keeps the hand-made animation in `manual`; switching back puts it
 * back.
 *
 * @param {BlockAnimator}        ba
 * @param {string}               animId
 * @param {'preset'|'keyframes'} mode
 * @return {BlockAnimator} Updated block data.
 */
export const setMode = (ba, animId, mode) =>
	updateAnimationWith(ba, animId, (anim) => {
		if (getMode(anim) === mode) return anim;
		if (mode === 'preset') {
			const manual = { from: anim.from, keyframes: anim.keyframes };
			// No preset chosen (0.6.5): the Presets tab plays, i.e. nothing,
			// until one is chosen; no default preset.
			if (!anim.preset) return { ...anim, mode: 'preset', manual };
			const { preset } = anim;
			const out = presetOutput(anim.trigger, preset.name, preset.options);
			if (!out) return anim; // an unknown preset can't play
			return {
				...anim,
				...out,
				mode: 'preset',
				preset,
				manual,
			};
		}
		if (mode !== 'keyframes') return anim;
		const { manual, ...rest } = anim;
		return { ...rest, ...getKeyframesTab(anim), mode: 'keyframes' };
	});

/**
 * "Edit as keyframes": copy the preset's starting point and keyframes into
 * the Keyframes tab (replacing what it had). What plays doesn't change.
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @return {BlockAnimator} Updated block data.
 */
export const editAsKeyframes = (ba, animId) =>
	updateAnimationWith(ba, animId, (anim) => {
		const { preset } = anim;
		if (!preset) return anim; // nothing to copy
		const copy = presetOutput(anim.trigger, preset.name, preset.options);
		if (!copy) return anim;
		return getMode(anim) === 'preset'
			? { ...anim, manual: copy }
			: { ...anim, ...copy, preset };
	});

/**
 * Whether an animation plays a saved preset that was deleted (0.6.5): it
 * still holds the preset's starting point and keyframes, and plays them.
 * Built-in names this version doesn't know (content from a newer version)
 * aren't "deleted": they keep what they store (CQ-21).
 *
 * @param {Animation} anim
 * @return {boolean} True if its saved preset is gone.
 */
export const hasDeletedPreset = (anim) =>
	getMode(anim) === 'preset' &&
	isSavedPresetName(anim.preset?.name) &&
	!isPreset(anim.preset.name);

/**
 * Animations whose saved preset was deleted become keyframe animations
 * (0.6.5): the Keyframes tab gets what they play (their stored starting
 * point and keyframes, replacing the tab's own), and the preset is
 * dropped, so the Presets tab offers the default preset again. What plays
 * doesn't change; never another preset (no Fade in Up fallback).
 *
 * @param {BlockAnimator} ba
 * @return {BlockAnimator} Updated block data (the same object when no
 *         animation needs it).
 */
export const keepDeletedPresetsAsKeyframes = (ba) => {
	if (!ba?.animations?.some(hasDeletedPreset)) return ba;
	return {
		...ba,
		animations: ba.animations.map((anim) => {
			if (!hasDeletedPreset(anim)) return anim;
			const { manual: _manual, preset: _preset, ...rest } = anim;
			return { ...rest, mode: 'keyframes' };
		}),
	};
};

/**
 * Tab output per animation object, so selectors return stable values:
 * generated ids (the preset's keyframes, the Keyframes tab's placeholder)
 * would change on every call.
 */
const presetTabCache = new WeakMap();
const keyframesTabCache = new WeakMap();

/**
 * An animation as one editor tab would play it: the animation itself for
 * the tab that plays; else the same animation with that tab's starting
 * point and keyframes (Preview plays the tab being viewed). Cached per
 * animation object, so selectors return stable values.
 *
 * @param {Animation}            anim
 * @param {'preset'|'keyframes'} tab
 * @return {Animation} Animation as that tab plays it.
 */
export const getTab = (anim, tab) => {
	if (!anim || tab === getMode(anim)) return anim;
	if (tab === 'keyframes') {
		if (!keyframesTabCache.has(anim)) {
			keyframesTabCache.set(anim, { ...anim, ...getKeyframesTab(anim) });
		}
		return keyframesTabCache.get(anim);
	}
	if (!presetTabCache.has(anim)) {
		const { preset } = anim;
		// No preset, or an unknown one: the tab shows what the animation
		// stores (no preset: Preview is off).
		const out =
			preset && presetOutput(anim.trigger, preset.name, preset.options);
		presetTabCache.set(anim, out ? { ...anim, ...out } : anim);
	}
	return presetTabCache.get(anim);
};

/**
 * A copy of an animation with new ids: the animation, its keyframes and
 * the Keyframes tab's keyframes kept in `manual` (Copy animation, 0.6.x:
 * ids must stay unique in the block that gets the copy; CQ-21).
 *
 * @param {Animation} anim
 * @return {Animation} Copy (values copied too, nothing shared).
 */
export const cloneAnimation = (anim) => {
	const cloneKeyframe = (kf) => ({
		...kf,
		id: createId('keyframe'),
		values: cloneValues(kf.values ?? {}),
	});
	const copy = {
		...anim,
		id: createId('animation'),
		trigger: {
			...anim.trigger,
			options: { ...anim.trigger?.options },
		},
		from: { ...anim.from, values: cloneValues(anim.from?.values ?? {}) },
		keyframes: (anim.keyframes ?? []).map(cloneKeyframe),
	};
	if (anim.playback) copy.playback = { ...anim.playback };
	if (anim.preset) {
		copy.preset = { ...anim.preset, options: { ...anim.preset.options } };
	}
	if (anim.manual) {
		copy.manual = {
			from: {
				...anim.manual.from,
				values: cloneValues(anim.manual.from?.values ?? {}),
			},
			keyframes: (anim.manual.keyframes ?? []).map(cloneKeyframe),
		};
	}
	return copy;
};

/**
 * Why a copied animation can't be pasted into a block (Copy animation,
 * 0.6.4): `'off'` (its trigger is turned off for the block type), `'full'`
 * (the block already has as many animations with that trigger as it can
 * hold: its one Load animation), or null (it can).
 *
 * @param {BlockAnimator|null}    ba                The block's data (null: animator off).
 * @param {string}                triggerType
 * @param {ReadonlyArray<string>} [allowedTriggers] See `canAddAnimation`.
 * @return {'off'|'full'|null} Reason, or null.
 */
export const pasteBlocker = (
	ba,
	triggerType,
	allowedTriggers = TRIGGER_TYPES
) => {
	if (!isTrigger(triggerType) || !allowedTriggers.includes(triggerType)) {
		return 'off';
	}
	return canAddAnimation(
		ba ?? createBlockAnimator(),
		triggerType,
		allowedTriggers
	)
		? null
		: 'full';
};

/**
 * Paste a copied animation (Copy animation, 0.6.4): a copy with new ids
 * (`cloneAnimation`), everything else as is. Ignored, like `addAnimation`,
 * when `pasteBlocker` gives a reason.
 *
 * @param {BlockAnimator}         ba
 * @param {Animation}             animation         The copied animation.
 * @param {ReadonlyArray<string>} [allowedTriggers] See `canAddAnimation`.
 * @return {BlockAnimator} Updated block data.
 */
export const pasteAnimation = (ba, animation, allowedTriggers) =>
	addAnimation(ba, cloneAnimation(animation), allowedTriggers);

/**
 * "Paste animation" into an existing animation (0.6.4): its motion becomes
 * the copied one's — preset or keyframes, playback, starting point, with
 * new keyframe ids — and it keeps its own id, name and trigger (type and
 * options). What the copy needs and this trigger doesn't allow falls back
 * like a preset does (`presetOutput()`): "start from previous" becomes the
 * default start, a preset is generated again for this trigger, and the
 * playback is cleaned for it (∞ becomes 10 repeats where it can't loop).
 *
 * @param {BlockAnimator} ba
 * @param {string}        animId
 * @param {Animation}     copied The copied animation.
 * @return {BlockAnimator} Updated block data.
 */
export const pasteMotion = (ba, animId, copied) =>
	updateAnimationWith(ba, animId, (anim) => {
		const {
			id: _id,
			name: _name,
			trigger: _trigger,
			...motion
		} = cloneAnimation(copied);
		return fitToTrigger({
			...motion,
			id: anim.id,
			name: anim.name,
			trigger: anim.trigger,
		});
	});

/**
 * An animation's motion fitted to its trigger (Paste animation, Change
 * trigger): "start from previous" becomes the default start where the
 * trigger has nothing before it (Load), a preset is generated again for
 * the trigger, and the playback is cleaned for it (∞ becomes 10 repeats
 * where it can't loop; a default playback is left out).
 *
 * @param {Animation} anim
 * @return {Animation} The animation, fitted.
 */
const fitToTrigger = (anim) => {
	const { trigger } = anim;
	const previousOk = !!TRIGGERS[trigger.type]?.allowPreviousStart;
	const fit = (from) =>
		from?.mode === 'previous' && !previousOk
			? { ...from, mode: 'default' }
			: from;
	/** @type {Animation} */
	const out = { ...anim, from: fit(anim.from) };
	if (out.manual) {
		out.manual = { ...out.manual, from: fit(out.manual.from) };
	}
	if (getMode(out) === 'preset' && out.preset) {
		const generated = presetOutput(
			trigger,
			out.preset.name,
			out.preset.options
		);
		if (generated) Object.assign(out, generated);
	}
	if ('playback' in out) {
		const clean = sanitizePlayback(out.playback, trigger);
		const isDefault =
			clean.repeat === DEFAULT_PLAYBACK.repeat &&
			clean.yoyo === DEFAULT_PLAYBACK.yoyo &&
			clean.repeatDelay === DEFAULT_PLAYBACK.repeatDelay;
		if (isDefault) delete out.playback;
		else out.playback = clean;
	}
	return out;
};

/**
 * Why an animation can't move to another trigger (Change trigger…,
 * 0.6.7), as for a new animation: `'same'` (it has that trigger), `'off'`
 * (turned off for the block type), `'full'` (the block already has as
 * many as it can hold, its one Load animation; the animation itself not
 * counted), or null (it can).
 *
 * @param {BlockAnimator}         ba
 * @param {string}                animId
 * @param {string}                triggerType
 * @param {ReadonlyArray<string>} [allowedTriggers] See `canAddAnimation`.
 * @return {'same'|'off'|'full'|null} Reason, or null.
 */
export const triggerChangeBlocker = (
	ba,
	animId,
	triggerType,
	allowedTriggers = TRIGGER_TYPES
) => {
	const anim = getAnimation(ba, animId);
	if (anim?.trigger.type === triggerType) return 'same';
	if (!isTrigger(triggerType) || !allowedTriggers.includes(triggerType)) {
		return 'off';
	}
	const others = ba.animations.filter(
		(a) => a.id !== animId && a.trigger.type === triggerType
	).length;
	return others < TRIGGERS[triggerType].maxPerBlock ? null : 'full';
};

/**
 * What changes when an animation moves to another trigger, besides the
 * trigger options (they start at the new trigger's defaults): `'previous'`
 * ("start from previous animation" becomes the default start: nothing
 * plays before Load) and `'endless'` (∞ becomes 10 repeats: the trigger
 * can't loop). The editor asks first when the list isn't empty.
 *
 * @param {Animation} anim
 * @param {string}    triggerType
 * @return {Array<'previous'|'endless'>} What falls back.
 */
export const triggerChangeEffects = (anim, triggerType) => {
	const trigger = createTrigger(triggerType);
	/** @type {Array<'previous'|'endless'>} */
	const effects = [];
	const usesPrevious = [anim.from, anim.manual?.from].some(
		(from) => from?.mode === 'previous'
	);
	if (usesPrevious && !TRIGGERS[triggerType].allowPreviousStart) {
		effects.push('previous');
	}
	if (anim.playback?.repeat === ENDLESS && !allowsEndless(trigger)) {
		effects.push('endless');
	}
	return effects;
};

/**
 * "Change trigger…" (0.6.7): the animation keeps its id, name and motion;
 * its trigger options start at the new trigger's defaults (they differ per
 * trigger), and what the new trigger doesn't allow falls back like Paste
 * (`fitToTrigger`, `triggerChangeEffects`). Ignored when
 * `triggerChangeBlocker` gives a reason.
 *
 * @param {BlockAnimator}         ba
 * @param {string}                animId
 * @param {string}                triggerType
 * @param {ReadonlyArray<string>} [allowedTriggers] See `canAddAnimation`.
 * @return {BlockAnimator} Updated block data.
 */
export const changeTrigger = (ba, animId, triggerType, allowedTriggers) => {
	if (triggerChangeBlocker(ba, animId, triggerType, allowedTriggers)) {
		return ba;
	}
	return updateAnimationWith(ba, animId, (anim) =>
		fitToTrigger({ ...anim, trigger: createTrigger(triggerType) })
	);
};
