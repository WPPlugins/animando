/**
 * Block types the animator is available for, and their allowed triggers:
 * computed by PHP (saved settings, or the defaults of
 * config/block-animator-settings.json, minus hard-denied blocks), printed as
 * `window.blockAnimatorSettings` by includes/assets.php.
 *
 * Kept in its own module so filters can import it without importing the
 * plugin entry point (which imports the filters → circular import).
 */

import { TRIGGER_TYPES } from '../shared/triggers';
import { registerSavedPresets } from '../shared/savedPresets';

/** @type {string[]} */
export const allowedBlocks = Array.isArray(
	window.blockAnimatorSettings?.allowedBlocks
)
	? window.blockAnimatorSettings.allowedBlocks
	: [];

/**
 * @param {string} blockName
 * @return {boolean} True if the animator is available for this block type.
 */
export const isAllowedBlock = (blockName) => allowedBlocks.includes(blockName);

/** @type {Object<string, string[]>} Block name → allowed trigger types. */
const blockTriggers = window.blockAnimatorSettings?.blockTriggers || {};

/**
 * Trigger types allowed for a block type (Settings › Block Animator). Blocks
 * that react to clicks/hovers themselves start without those triggers.
 *
 * @param {string} blockName
 * @return {ReadonlyArray<string>} Allowed trigger types (all when not set).
 */
export const getAllowedTriggers = (blockName) =>
	Array.isArray(blockTriggers[blockName])
		? blockTriggers[blockName]
		: TRIGGER_TYPES;

/** @type {string[]} Block types turned off in Settings that could be turned on. */
const offBlocks = Array.isArray(window.blockAnimatorSettings?.offBlocks)
	? window.blockAnimatorSettings.offBlocks
	: [];

/**
 * @param {string} blockName
 * @return {boolean} True if this block type is turned off in Settings but
 *         could be turned on (not hard-denied, not locked as incompatible).
 */
export const isOffInSettings = (blockName) => offBlocks.includes(blockName);

/** Settings › Block Animator. */
export const settingsUrl =
	window.blockAnimatorSettings?.settingsUrl ??
	'options-general.php?page=block-animator-settings';

/** Block Animator turned off in Settings: nothing plays on the site. */
export const isDisabled = !!window.blockAnimatorSettings?.disabled;

/**
 * A printed list setting, or [] when missing.
 *
 * @param {string} key Key of `window.blockAnimatorSettings`.
 * @return {string[]} List.
 */
const list = (key) =>
	Array.isArray(window.blockAnimatorSettings?.[key])
		? window.blockAnimatorSettings[key]
		: [];

/** @type {string[]} Class names (or prefixes ending with "-") of other animation systems. */
const otherAnimationClasses = list('otherAnimationClasses');

/** @type {string[]} Attribute names (or prefixes ending with "-") of other animation systems. */
const otherAnimationAttributes = list('otherAnimationAttributes');

/** @type {string[]} Block attributes (or paths into them) of other animation systems (0.6.9). */
const otherAnimationBlockAttributes = list('otherAnimationBlockAttributes');

/**
 * Whether a token matches one of the names; a name ending with "-" is a prefix.
 *
 * @param {string[]} names
 * @param {string}   token
 * @return {boolean} True if it matches.
 */
const matchesAny = (names, token) =>
	names.some((name) =>
		name.endsWith('-') ? token.startsWith(name) : token === name
	);

/**
 * Whether a block's classes include one of these markers.
 *
 * @param {string[]} names
 * @param {string}   [className] The block's `className` attribute.
 * @return {boolean} True if one matches.
 */
const classMatches = (names, className) =>
	(className || '')
		.split(/\s+/)
		.some((token) => token && matchesAny(names, token));

/**
 * Whether one of the root element's attribute names matches.
 *
 * @param {string[]} names
 * @param {string[]} attributeNames
 * @return {boolean} True if one matches.
 */
const attributeMatches = (names, attributeNames) =>
	attributeNames.some((name) => matchesAny(names, name.toLowerCase()));

/**
 * Whether one of these block attributes (or paths) has a value: anything
 * but empty or "none".
 *
 * @param {string[]} paths
 * @param {Object}   [attributes]
 * @return {boolean} True if one has a value.
 */
const blockAttributeMatches = (paths, attributes) =>
	paths.some((path) => {
		const value = path
			.split('.')
			.reduce((current, key) => current?.[key], attributes);
		if (typeof value === 'string') {
			return value.trim() !== '' && value.trim().toLowerCase() !== 'none';
		}
		return !!value;
	});

/**
 * Whether a block's classes include another animation system's (Otter
 * "Animations", Animate.css…). Their CSS animations override Block
 * Animator's transforms on the same element (B22).
 *
 * @param {string} [className] The block's `className` attribute.
 * @return {boolean} True if one matches.
 */
export const hasOtherAnimation = (className) =>
	classMatches(otherAnimationClasses, className);

/**
 * Whether a block's root element has an attribute of another animation
 * system that doesn't use classes (AOS `data-aos`), same conflict (B22).
 *
 * @param {string[]} attributeNames Attribute names of the block's root element.
 * @return {boolean} True if one matches.
 */
export const hasOtherAnimationAttribute = (attributeNames) =>
	attributeMatches(otherAnimationAttributes, attributeNames);

/**
 * Whether a block keeps another animation system's animation in one of
 * its attributes (0.6.9). A name is an attribute or a path into an object
 * attribute: Spectra `UAGAnimationType`, Kadence Pro `kadenceAnimation`,
 * CoBlocks `animation`, Essential Blocks `animationData.style` (its
 * `animationData` is always an object: `{ style: 'none', … }`). The value
 * counts unless it's empty or "none". Same conflict (B22); these systems
 * print their markup only on the site, or not in the block's classes.
 *
 * @param {Object} [attributes] The block's attributes.
 * @return {boolean} True if one has a value.
 */
export const hasOtherAnimationBlockAttribute = (attributes) =>
	blockAttributeMatches(otherAnimationBlockAttributes, attributes);

/**
 * @typedef {Object} OtherAnimationPlugin
 * @property {string}   name            The plugin's name ("Otter Blocks").
 * @property {string}   turnOff         Where to turn its animation off, a
 *                                      clause ("set it to None in …").
 * @property {string[]} classes         Its class markers.
 * @property {string[]} attributes      Its root-element attribute markers.
 * @property {string[]} blockAttributes Its block attributes (or paths).
 * @property {string[]} [shared]        Those of its markers that other
 *                                      systems write too (Otter's
 *                                      `animated`, also older Animate.css).
 * @property {boolean}  [probable]      Found only by a shared marker:
 *                                      "probably from" (2026-11-13).
 */

/** @type {OtherAnimationPlugin[]} The active integrated plugins with an animation of their own (2026-11-11). */
const otherAnimationPlugins = /** @type {any} */ (
	list('otherAnimationPlugins')
);

/**
 * Each plugin with its markers split: its own, and those other systems
 * share; and the object returned for a "probable" match, made once so a
 * `useSelect` gets the same object each time.
 */
const splitPlugins = otherAnimationPlugins.map((plugin) => {
	const shared = plugin.shared || [];
	const sharedLower = shared.map((name) => name.toLowerCase());
	const classes = plugin.classes || [];
	const attributes = plugin.attributes || [];
	return {
		plugin,
		probable: { ...plugin, probable: true },
		own: {
			classes: classes.filter((name) => !shared.includes(name)),
			attributes: attributes.filter(
				(name) => !sharedLower.includes(name)
			),
		},
		shared: {
			classes: classes.filter((name) => shared.includes(name)),
			attributes: attributes.filter((name) => sharedLower.includes(name)),
		},
	};
});

/**
 * The integrated plugin whose animation a block has, so the warning can
 * name it and say where to turn it off (manager, 2026-11-11); null for
 * markers not tied to one plugin (AOS `data-aos`, Animate.css `animated`
 * without Otter), which keep the general text. Found only by a marker the
 * plugin shares with other systems (Otter's `animated`, which older
 * Animate.css writes too), it comes with `probable: true`: "probably from"
 * (manager, 2026-11-13). A plugin's own marker wins over a shared one.
 *
 * @param {Object}   block
 * @param {string}   [block.className]      The block's `className`.
 * @param {string[]} [block.attributeNames] Its root element's attribute names.
 * @param {Object}   [block.attributes]     Its attributes.
 * @return {OtherAnimationPlugin|null} The plugin, or null.
 */
export const findOtherAnimationPlugin = ({
	className,
	attributeNames = [],
	attributes,
}) => {
	const sure = splitPlugins.find(
		({ plugin, own }) =>
			classMatches(own.classes, className) ||
			attributeMatches(own.attributes, attributeNames) ||
			blockAttributeMatches(plugin.blockAttributes || [], attributes)
	);
	if (sure) {
		return sure.plugin;
	}
	const probable = splitPlugins.find(
		({ shared }) =>
			classMatches(shared.classes, className) ||
			attributeMatches(shared.attributes, attributeNames)
	);
	return probable ? probable.probable : null;
};

/* ---- Presets (0.6.5) ---------------------------------------------------- */

/**
 * Saved presets (Settings › Presets), added to the preset registry here,
 * at start, so every module that plays or lists presets sees them.
 *
 * @type {import('../shared/savedPresets').SavedPreset[]}
 */
export const savedPresets = Array.isArray(
	window.blockAnimatorSettings?.savedPresets
)
	? window.blockAnimatorSettings.savedPresets
	: [];
registerSavedPresets(savedPresets);

/** @type {string[]} Presets hidden in Settings › Presets (built-in names, saved ids). */
const hiddenPresets = list('hiddenPresets');

/**
 * Whether a preset, built-in or saved, is hidden from the list (Settings ›
 * Presets). A hidden preset still plays, and still shows in the animations
 * that use it.
 *
 * @param {string} name
 * @return {boolean} True if hidden.
 */
export const isHiddenPreset = (name) => hiddenPresets.includes(name);

/**
 * Whether the current user may save presets ("Save as preset…"):
 * administrators (`manage_options`); every editor uses them.
 */
export const canManagePresets =
	!!window.blockAnimatorSettings?.canManagePresets;
