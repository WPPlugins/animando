/**
 * Animation data model (CQ-61: split by concern from animations.js; the rules
 * in model/index.js apply). Helpers shared by the model's files (not exported
 * by model/index.js).
 */
/** @import { BlockAnimator, Animation, Keyframe, AnimValue, StartingPoint, Playback } from './types' */
import { TRIGGERS } from '../triggers';
import { DEFAULT_PLAYBACK, sanitizePlayback } from '../playback';
import { generatePreset, offersStartFrom } from '../presets';
import { createKeyframe } from './factories';
import { withExt } from './ext';
import { getMode, getKeyframesTab } from './presets';

/**
 * Apply `fn` to one animation. Returns `ba` itself if not found or if `fn`
 * returns the same animation (no-op).
 *
 * @param {BlockAnimator}               ba
 * @param {string}                      animId
 * @param {(a: Animation) => Animation} fn
 * @return {BlockAnimator} Updated block data.
 */
export const updateAnimationWith = (ba, animId, fn) => {
	const index = ba.animations.findIndex((a) => a.id === animId);
	if (index === -1) return ba;
	const next = fn(ba.animations[index]);
	if (next === ba.animations[index]) return ba;
	const animations = [...ba.animations];
	animations[index] = next;
	return { ...ba, animations };
};

/**
 * A preset's starting point and keyframes, ready to store: keyframe ids
 * added, and `previous` as starting point only where the trigger allows it
 * (else `default`).
 *
 * "Start from: Last animation" (1.1.0, the option `start: 'previous'`):
 * a preset that offers it (an effect that starts from the normal position:
 * pulse, spin, bounce…; `offersStartFrom()`) starts from where the block's last animation
 * ended, where the trigger allows it. Any other value of `start` is
 * ignored; an older version ignores the option (its preset output starts
 * from the normal position, as before).
 *
 * @param {import('./types').Trigger} trigger
 * @param {string}                    name    Preset.
 * @param {Object}                    options Preset options.
 * @return {?{from: StartingPoint, keyframes: Keyframe[]}} Output; null for
 *         an unknown preset (callers keep what is stored: CQ-21).
 */
export const presetOutput = (trigger, name, options) => {
	const out = generatePreset(name, options);
	if (!out) return null;
	const previousOk = !!TRIGGERS[trigger.type]?.allowPreviousStart;
	const fromLast =
		previousOk && options?.start === 'previous' && offersStartFrom(name);
	let from = { mode: out.from.mode, values: cloneValues(out.from.values) };
	if (out.from.mode === 'previous' && !previousOk) {
		from = { mode: 'default', values: {} };
	} else if (fromLast) {
		from = { mode: 'previous', values: {} };
	}
	return {
		from,
		// A saved preset's keyframes carry their add-on data (CQ-65).
		keyframes: out.keyframes.map((kf) =>
			withExt(
				{
					...createKeyframe(),
					duration: kf.duration,
					delay: kf.delay,
					ease: kf.ease,
					values: cloneValues(kf.values),
				},
				kf
			)
		),
	};
};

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
export const updateKeyframesTabWith = (ba, animId, fn) =>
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
 * A values object without one property.
 *
 * @param {Object<string, AnimValue>} values
 * @param {string}                    key
 * @return {Object<string, AnimValue>} New object.
 */
export const without = (values, key) =>
	Object.fromEntries(Object.entries(values).filter(([k]) => k !== key));

/**
 * Copy a values object one level deep (each value is a flat `{value,unit}`).
 *
 * @param {Object<string, AnimValue>} values
 * @return {Object<string, AnimValue>} Copy.
 */
export function cloneValues(values) {
	return Object.fromEntries(
		Object.entries(values).map(([k, v]) => [k, { ...v }])
	);
}

/**
 * An animation's motion fitted to its trigger (Paste animation, Change
 * trigger): "start from previous" becomes the default start where the
 * trigger has nothing before it (Load), a preset is generated again for
 * the trigger, and the playback is cleaned for it (∞ becomes 10 plays
 * where it can't loop; a default playback is left out).
 *
 * @param {Animation} anim
 * @return {Animation} The animation, fitted.
 */
export const fitToTrigger = (anim) => {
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
