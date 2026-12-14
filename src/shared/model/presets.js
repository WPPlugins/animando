/**
 * Animation data model (CQ-61: split by concern from animations.js; the rules
 * in model/index.js apply). Presets and tabs (0.5.0): mode, the Presets and
 * Keyframes tabs, deleted saved presets.
 */
/** @import { BlockAnimator, Animation, Keyframe, AnimValue, StartingPoint, Playback } from './types' */
import { isPreset } from '../presets';
import { isSavedPresetName } from '../savedPresets';
import { hasNoPreset } from './playable';
import { createKeyframe } from './factories';
import { updateAnimationWith, presetOutput } from './internal';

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
