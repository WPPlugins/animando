// WP
import { useEffect } from '@wordpress/element';
import { useSelect } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { applyFilters } from '@wordpress/hooks';
// Block Animator
import { store } from '../store';
import { isDisabled } from '../settings';

/** The generated stylesheet's id, in the editor document. */
export const STYLE_ID = 'animando-list-view-icons';

/**
 * The List View row's element that shows the icon (`::after`; the icon
 * itself is in `_list-view-icons.scss`). WordPress has no List View API
 * for row badges: these class names aren't public API, and if WordPress
 * renames them the icon just doesn't show.
 */
const ROW_LABEL =
	'.block-editor-list-view-leaf[data-block="%s"] .block-editor-list-view-block-select-button__label-wrapper::after';

/**
 * The blocks with at least one animation, and whether each plays, as one
 * string ("id:1 id:0"): the same string doesn't re-render.
 *
 * @param {Function} select `useSelect`'s select.
 * @return {string} Entries, space-separated, in document order.
 */
export const animatedBlocksKey = (select) => {
	const animator = select(store);
	return select(blockEditorStore)
		.getClientIdsWithDescendants()
		.flatMap((clientId) => {
			const ba = animator.getBlockAnimator(clientId);
			return ba?.animations?.length
				? [`${clientId}:${ba.enabled ? 1 : 0}`]
				: [];
		})
		.join(' ');
};

/**
 * The stylesheet: the icon on each animated block's row; greyed when the
 * block is paused, all greyed when Animando is disabled in Settings
 * ("Stopped").
 *
 * @param {string}  key      `animatedBlocksKey()`.
 * @param {boolean} disabled Animando disabled in Settings.
 * @return {string} CSS ('' for none).
 */
export const listViewCss = (key, disabled) => {
	const blocks = key
		? key.split(' ').map((entry) => {
				const [clientId, playing] = entry.split(':');
				return { clientId, playing: playing === '1' && !disabled };
			})
		: [];
	// Client ids are UUIDs; anything else is left out of the selector.
	const safe = blocks.filter(({ clientId }) => /^[\w-]+$/.test(clientId));
	const rule = (list, body) =>
		list.length
			? `${list
					.map(({ clientId }) => ROW_LABEL.replace('%s', clientId))
					.join(',\n')} { ${body} }\n`
			: '';
	const css =
		rule(safe, 'content: "";') +
		rule(
			safe.filter(({ playing }) => !playing),
			'opacity: 0.4;'
		);
	// Filter for add-ons (1.1.0; `docs/DEVELOPMENT.md` › Add-on rules: a
	// stylesheet has no Slot): the CSS, and the animated blocks
	// (`{clientId, playing}[]`).
	return String(applyFilters('animando.listViewCss', css, safe));
};

/**
 * The Animando icon in the List View on the rows of animated blocks
 * (1.1.0): a stylesheet in the editor document (the List View isn't in
 * the canvas iframe), redrawn only when the set of animated blocks or
 * their Playing/Paused state changes. Visual only. Rendered by the plugin
 * (`registerPlugin`), so it runs with the sidebar closed.
 *
 * @return {null} Nothing rendered.
 */
export default function ListViewIcons() {
	const key = useSelect(animatedBlocksKey, []);

	useEffect(() => {
		let style = document.getElementById(STYLE_ID);
		if (!style) {
			style = document.createElement('style');
			style.id = STYLE_ID;
			document.head.appendChild(style);
		}
		style.textContent = listViewCss(key, isDisabled);
	}, [key]);

	useEffect(() => () => document.getElementById(STYLE_ID)?.remove(), []);

	return null;
}
