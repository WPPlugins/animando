// WP
import { __, sprintf } from '@wordpress/i18n';

/**
 * "Animation #%d", translated: the template of numbered default names.
 *
 * @return {string} Template with one `%d`.
 */
const numberedTemplate = () =>
	/* translators: %d: a number, e.g. "Animation #2". */
	__('Animation #%d', 'animando');

/**
 * Escape a string for a regular expression.
 *
 * @param {string} text
 * @return {string} Escaped.
 */
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The default name of a new animation (Editor and settings requests,
 * 2026-12-11), shown as the Name field's placeholder and used when the
 * field is left empty:
 *
 * - On Page Load: "Entrance" (a block has one Load animation, so it is
 *   unique in the block);
 * - otherwise, and before a trigger is chosen: "Animation #x", the next
 *   free number in the block (one more than the highest "Animation #x").
 *
 * @param {Object[]} animations  The block's animations (may be empty).
 * @param {string}   triggerType The chosen trigger, or ''.
 * @return {string} Name.
 */
export const defaultAnimationName = (animations, triggerType) => {
	if (triggerType === 'load') return __('Entrance', 'animando');
	const [before, after] = numberedTemplate().split('%d');
	const pattern = new RegExp(
		`^${escape(before)}(\\d+)${escape(after ?? '')}$`
	);
	const highest = (animations ?? []).reduce((max, anim) => {
		const match = pattern.exec(String(anim?.name ?? '').trim());
		return match ? Math.max(max, Number(match[1])) : max;
	}, 0);
	return sprintf(numberedTemplate(), highest + 1);
};
