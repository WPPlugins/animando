/**
 * Animation data model (CQ-61: split by concern from animations.js; the rules
 * in model/index.js apply). Data format version and factories: a block's data,
 * keyframes and animations as new.
 */
/** @import { BlockAnimator, Animation, Keyframe, AnimValue, StartingPoint, Playback } from './types' */
import { createId } from './ids';
import { createTrigger } from '../triggers';
import { DEFAULT_EASE } from '../easings';
import { DEFAULT_PRESET, isPreset } from '../presets';
import { presetOutput } from './internal';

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
