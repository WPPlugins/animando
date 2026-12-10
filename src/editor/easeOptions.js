/**
 * Ease options of the keyframe panel, with translated labels. Values are
 * GSAP's (src/shared/easings.js); only the labels are translated, so the
 * saved data doesn't depend on the language.
 */
import { __, sprintf } from '@wordpress/i18n';
import { EASINGS } from '../shared/easings';

/** GSAP ease family → label. */
const FAMILY_LABELS = {
	power1: __('Power1', 'animando'),
	power2: __('Power2', 'animando'),
	power3: __('Power3', 'animando'),
	power4: __('Power4', 'animando'),
	back: __('Back', 'animando'),
	bounce: __('Bounce', 'animando'),
	circ: __('Circular', 'animando'),
	elastic: __('Elastic', 'animando'),
	expo: __('Exponential', 'animando'),
	sine: __('Sine', 'animando'),
};

/** Ease direction → label. */
const DIRECTION_LABELS = {
	out: __('Out', 'animando'),
	in: __('In', 'animando'),
	inOut: __('In-Out', 'animando'),
};

/**
 * Translated label of an ease option (English label as fallback).
 *
 * @param {{label: string, family?: string, direction?: string}} ease
 * @return {string} Label.
 */
export const easeLabel = ({ label, family, direction }) => {
	if (!family) {
		return __('None', 'animando');
	}
	if (!FAMILY_LABELS[family] || !DIRECTION_LABELS[direction]) {
		return label;
	}
	return sprintf(
		/* translators: 1: ease family (e.g. "Bounce"), 2: direction ("In", "Out", "In-Out"). */
		__('%1$s %2$s', 'animando'),
		FAMILY_LABELS[family],
		DIRECTION_LABELS[direction]
	);
};

/** @type {{label: string, value: string}[]} Options for SelectControl. */
export const EASE_OPTIONS = EASINGS.map((ease) => ({
	label: easeLabel(ease),
	value: ease.value,
}));
