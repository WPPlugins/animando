/**
 * Trigger registry — metadata shared by editor, frontend and PHP
 * (config/schema.json, `triggers`; PHP reads the types from it).
 *
 * A trigger decides *when* an animation plays; the timeline engine
 * decides *what* plays. Each trigger has three parts:
 * 1. its entry in the schema (no UI, no DOM — safe for both bundles),
 * 2. an editor options component (src/editor/triggers/),
 * 3. a frontend `attach()` function (src/frontend/triggers/).
 *
 * Adding a trigger (e.g. `scroll`) means adding those three pieces only.
 *
 * Fields:
 * - `maxPerBlock`:      how many animations of this type one block may have
 *                       (`null` in the JSON = no limit, `Infinity` here).
 * - `allowPreviousStart`: whether "start from previous animation" makes sense
 *                       (not for `load`: nothing played before it).
 * - `defaults`:         default `trigger.options`.
 */
import schema from '../../config/schema.json';

export const TRIGGERS = Object.freeze(
	Object.fromEntries(
		Object.entries(schema.triggers).map(([type, trigger]) => [
			type,
			Object.freeze({
				...trigger,
				maxPerBlock: trigger.maxPerBlock ?? Infinity,
				defaults: Object.freeze({ ...trigger.defaults }),
			}),
		])
	)
);

/** Trigger types in display order. */
export const TRIGGER_TYPES = Object.freeze(Object.keys(TRIGGERS));

/**
 * Whether `type` is a registered trigger.
 *
 * @param {string} type
 * @return {boolean} True for known triggers.
 */
export const isTrigger = (type) =>
	Object.prototype.hasOwnProperty.call(TRIGGERS, type);

/**
 * A trigger object with the type's default options.
 *
 * @param {string} type    Trigger type.
 * @param {Object} options Overrides.
 * @return {import('./model/types').Trigger} New trigger.
 */
export const createTrigger = (type, options = {}) => ({
	type,
	options: { ...TRIGGERS[type].defaults, ...options },
});

/** One CSS class name (SEC-2): no spaces, commas or other selector syntax. */
const CLASS_NAME = /^-?[_a-zA-Z][_a-zA-Z0-9-]*$/;

/**
 * The class name in a pointer trigger's `options.target` ("Trigger
 * element"), with or without the leading dot.
 *
 * @param {string} [target]
 * @return {string|null} The class name; '' when empty (the block itself is
 *                       the trigger); null when it isn't one class name
 *                       (ignored: the block itself is the trigger).
 */
export function targetClassName(target = '') {
	const name = String(target ?? '')
		.trim()
		.replace(/^\./, '');
	if (!name) return '';
	return CLASS_NAME.test(name) ? name : null;
}

/**
 * The element a pointer trigger listens on, as the frontend sees it: the
 * class name of "Trigger element", or '' for the block itself (empty, or
 * not one class name: ignored, so the block itself; 0.6.11).
 *
 * @param {Object} [options] The trigger's options.
 * @return {string} Class name, or '' for the block itself.
 */
export const triggerElement = (options) =>
	targetClassName(options?.target) ?? '';

/**
 * The block's other animations with the same trigger (click or hover) on
 * the same element (user, 2026-11-13; 0.6.11): one click or hover starts
 * them all, and only one plays ("Let it finish" ignores the second, "Start
 * immediately" cuts the first). Classes compare with `targetClassName()`
 * (`cta` and `.cta` are one element) and exact case (`.CTA` is another);
 * a click and a hover on one element don't conflict. Only the block's own
 * animations count: the same class on another block's animation is fine.
 *
 * @param {Object}   animation  The animation (`id`, `trigger`).
 * @param {Object[]} animations The block's animations.
 * @return {Object[]} The others that conflict.
 */
export const sameTriggerAnimations = (animation, animations = []) => {
	const type = animation?.trigger?.type;
	if (type !== 'click' && type !== 'hover') return [];
	const element = triggerElement(animation.trigger.options);
	return animations.filter(
		(other) =>
			other !== animation &&
			other.id !== animation.id &&
			other.trigger?.type === type &&
			triggerElement(other.trigger.options) === element
	);
};
