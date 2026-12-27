/**
 * One-line summaries of a collapsed section's custom values (0.6.4): shown
 * under the Repeat and trigger options titles, empty when nothing differs
 * from the defaults; and what a closed keyframe sets (0.6.12). Pure: the locale comes in as an argument.
 */
// WP
import { __, sprintf } from '@wordpress/i18n';
// Block Animator
import { targetClassName } from '../../shared/triggers';
import { getPlayback, playsOf, ENDLESS } from '../../shared/playback';
import { setsProperty } from '../../shared/tracks';
import { PROPERTY_ORDER, propertyLabel } from '../propertyLabels';

/** Between the parts of a summary. */
export const SEPARATOR = ' · ';

/**
 * A number as the locale writes it (up to 2 decimals).
 *
 * @param {number} n
 * @param {string} [locale] BCP 47, e.g. 'pt-PT'; the browser's when not set.
 * @return {string} Formatted number.
 */
const formatNumber = (n, locale) => {
	try {
		return new Intl.NumberFormat(locale || undefined, {
			maximumFractionDigits: 2,
		}).format(n);
	} catch {
		return String(n); // unknown locale tag
	}
};

/**
 * Trigger options, each part named like its field: Load "animate on view";
 * Click / Hover "trigger .cta-button" (the Trigger element as typed) and
 * "play once".
 *
 * @param {{type: string, options?: Object}} trigger
 * @return {string} Summary, or '' when the options are the defaults.
 */
export const triggerSummary = (trigger) => {
	const options = trigger?.options ?? {};
	const parts = [];
	if (trigger?.type === 'load') {
		if (options.onView) parts.push(__('animate on view', 'animando'));
	} else {
		// As typed ("cta-button" or ".cta-button"); not when invalid (the
		// field shows the error).
		const typed = String(options.target ?? '').trim();
		if (typed && targetClassName(typed)) {
			// translators: %s: the Trigger element as typed, e.g. ".cta-button".
			parts.push(sprintf(__('trigger %s', 'animando'), typed));
		}
		if (options.once) parts.push(__('play once', 'animando'));
	}
	return parts.join(SEPARATOR);
};

/**
 * Repeat: the number of plays (release check 1.1.0, round 3: "2×" is one
 * repeat) with "back and forth" when set ("3× back and forth",
 * "∞"), "pause 0.5 s", and for a hover "while over". Nothing when it plays
 * once.
 *
 * @param {Object} animation
 * @param {string} [locale]  For the numbers.
 * @return {string} Summary, or '' when it plays once.
 */
export const repeatSummary = (animation, locale) => {
	const playback = getPlayback(animation);
	if (!playback.repeat) return '';
	let count = '∞';
	if (playback.repeat !== ENDLESS) {
		const n = formatNumber(playsOf(playback.repeat), locale);
		// translators: %s: number of plays, e.g. "3".
		count = sprintf(__('%s×', 'animando'), n);
	}
	let first = count;
	if (playback.yoyo) {
		// translators: %s: number of plays, e.g. "3×" or "∞".
		first = sprintf(__('%s back and forth', 'animando'), count);
	}
	const parts = [first];
	if (playback.repeatDelay > 0) {
		const seconds = formatNumber(playback.repeatDelay, locale);
		// translators: %s: pause between repeats in seconds, e.g. "0.5".
		parts.push(sprintf(__('pause %s s', 'animando'), seconds));
	}
	if (
		animation.trigger?.type === 'hover' &&
		(playback.repeat === ENDLESS || animation.trigger.options?.whileOver)
	) {
		parts.push(__('while over', 'animando'));
	}
	return parts.join(SEPARATOR);
};

/**
 * What a keyframe sets, for its title when closed (0.6.12): "Move Y,
 * Opacity", in the panel's order.
 *
 * @param {Object} [values] The keyframe's values.
 * @return {string} Summary, or '' when it sets nothing.
 */
export const keyframeSummary = (values) =>
	PROPERTY_ORDER.filter((key) => setsProperty(values, key))
		.map(propertyLabel)
		.join(', ');
