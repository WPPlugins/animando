/**
 * The animatable properties as the panel lists them (0.6.12: one entry per
 * property, not per group; translatable labels, the schema in
 * src/shared/properties.js has no WordPress code).
 */
import { __ } from '@wordpress/i18n';
import { PROPERTY_KEYS } from '../shared/properties';

/** Property name → label. */
export const PROPERTY_LABELS = {
	x: __('Move X', 'animando'),
	y: __('Move Y', 'animando'),
	rotation: __('Rotate', 'animando'),
	rotationX: __('Rotate X (3D)', 'animando'),
	rotationY: __('Rotate Y (3D)', 'animando'),
	scale: __('Size', 'animando'),
	opacity: __('Opacity', 'animando'),
	blur: __('Blur', 'animando'),
};

/**
 * The properties in the panel's order (the "Add property" list, the rows,
 * a closed keyframe's title); a property without a label here comes last,
 * named by its key.
 *
 * @type {string[]}
 */
export const PROPERTY_ORDER = [
	...Object.keys(PROPERTY_LABELS).filter((key) =>
		PROPERTY_KEYS.includes(key)
	),
	...PROPERTY_KEYS.filter((key) => !(key in PROPERTY_LABELS)),
];

/**
 * @param {string} key Property name.
 * @return {string} Its label.
 */
export const propertyLabel = (key) => PROPERTY_LABELS[key] ?? key;
