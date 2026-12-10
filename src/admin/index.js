/**
 * Settings › Block Animator (renders/settings-page.php): block search,
 * groups as an accordion (the open one remembered per browser),
 * compatibility tips, and the Presets section (React,
 * presets/). Enqueued on that page only (includes/assets.php).
 */
import { createRoot } from '@wordpress/element';
import PresetsSettings from './presets/PresetsSettings';
import CleanupTool from './cleanup/CleanupTool';
import { initBlocksForm } from './blocksForm';
import './admin.scss';

const KEY = 'blockAnimator.settings.openGroup';

/**
 * The group left open (localStorage; private windows may block it).
 *
 * @return {string|null} Group key, or null for none.
 */
const readOpenGroup = () => {
	try {
		return JSON.parse(window.localStorage.getItem(KEY));
	} catch {
		return null;
	}
};

/**
 * Remember the open group (or none).
 *
 * @param {string|null} group
 */
const writeOpenGroup = (group) => {
	try {
		window.localStorage.setItem(KEY, JSON.stringify(group));
	} catch {}
};

/**
 * Open only `group` (none for null).
 *
 * @param {HTMLDetailsElement[]} groups Groups (`<details>`).
 * @param {string|null}          group
 */
const openOnly = (groups, group) =>
	groups.forEach((d) => (d.open = d.dataset.group === group));

/**
 * Text a search matches in a row: title, block name and the info tip (not
 * the trigger labels).
 *
 * @param {Element} row `.ba-block-row`.
 * @return {string} Lowercase text.
 */
const searchText = (row) =>
	[
		...row.querySelectorAll(
			'.ba-list-main > label, .ba-block-note'
		),
	]
		.map((el) => el.textContent)
		.join(' ')
		.toLowerCase();

/**
 * HTML elements matching a selector, as an array (type checking: what a
 * selector query returns is only an `Element`).
 *
 * @param {Document|Element} root
 * @param {string}           selector
 * @return {HTMLElement[]} Elements.
 */
const all = (root, selector) =>
	/** @type {HTMLElement[]} */ (
		[...root.querySelectorAll(selector)].filter(
			(el) => el instanceof HTMLElement
		)
	);

/**
 * `<details>` elements matching a selector.
 *
 * @param {Document|Element} root
 * @param {string}           selector
 * @return {HTMLDetailsElement[]} Elements.
 */
const allDetails = (root, selector) =>
	/** @type {HTMLDetailsElement[]} */ (
		[...root.querySelectorAll(selector)].filter(
			(el) => el instanceof HTMLDetailsElement
		)
	);

/**
 * Place a compatibility tip's balloon, fixed to the window: above the icon,
 * or below it when there is no room above; shifted sideways to stay inside
 * the list (the arrow stays on the icon). Fixed, because each group's rows
 * scroll and would clip it: in a short group only the arrow showed (F4).
 *
 * @param {HTMLElement} tip  `.ba-tip`.
 * @param {Element}     list `.ba-block-list`.
 */
const placeTip = (tip, list) => {
	const balloon = tip.querySelector('.ba-block-note');
	const icon = tip.querySelector('.ba-tip-icon').getBoundingClientRect();
	const { width, height } = balloon.getBoundingClientRect();
	const gap = 14;
	const margin = 8;
	const below = icon.top - gap - height < margin;
	tip.classList.toggle('is-below', below);
	const box = list.getBoundingClientRect();
	const centred = icon.left + icon.width / 2 - width / 2;
	const left = Math.max(
		box.left + margin,
		Math.min(centred, box.right - margin - width)
	);
	tip.style.setProperty(
		'--ba-tip-top',
		`${below ? icon.bottom + gap : icon.top - gap - height}px`
	);
	tip.style.setProperty('--ba-tip-left', `${left}px`);
};

/**
 * Compatibility tips: shown on hover and keyboard focus (CSS), and on tap
 * (touch screens have no hover); Esc or a click elsewhere hides them.
 *
 * @param {Element} list `.ba-block-list`.
 */
const initTips = (list) => {
	const tips = all(list, '.ba-tip');
	const closeAll = (except) =>
		tips.forEach((t) => t !== except && t.classList.remove('is-open'));

	tips.forEach((tip) => {
		const icon = all(tip, '.ba-tip-icon')[0];
		const show = () => {
			tip.classList.remove('is-dismissed');
			placeTip(tip, list);
		};
		tip.addEventListener('mouseenter', show);
		icon.addEventListener('focus', show);
		icon.addEventListener('click', () => {
			closeAll(tip);
			show();
			tip.classList.toggle('is-open');
		});
		icon.addEventListener('keydown', (e) => {
			if (e.key === 'Escape') {
				tip.classList.remove('is-open');
				tip.classList.add('is-dismissed');
			}
		});
		tip.addEventListener('mouseleave', () =>
			tip.classList.remove('is-dismissed')
		);
		icon.addEventListener('blur', () =>
			tip.classList.remove('is-dismissed')
		);
	});
	document.addEventListener('click', (e) => {
		if (!(e.target instanceof Element) || !e.target.closest('.ba-tip')) {
			closeAll();
		}
	});
	// A shown balloon follows its icon when the page or the rows scroll.
	const follow = () =>
		tips
			.filter((t) => t.matches(':hover, :focus-within, .is-open'))
			.forEach((t) => placeTip(t, list));
	document.addEventListener('scroll', follow, {
		capture: true,
		passive: true,
	});
	window.addEventListener('resize', follow);
};

/**
 * "Select all" in each group's column header (0.6.8): ticks or unticks the
 * enable box of the group's rows the search shows, skipping locked rows
 * (hard-denied, incompatible). Mixed (`indeterminate`) when only some of
 * them are ticked; disabled when the group shows none it can change.
 * Nothing is saved until "Save Changes"; the trigger boxes stay per block.
 *
 * @param {HTMLElement} group `.ba-block-group`.
 * @return {() => void} Updates the box's state (after a search).
 */
const initSelectAll = (group) => {
	const box = group.querySelector('.ba-block-select-all');
	if (!(box instanceof HTMLInputElement)) {
		return () => {};
	}
	/** @return {HTMLInputElement[]} Enable boxes of the shown, unlocked rows. */
	const targets = () =>
		all(group, '.ba-block-row')
			.filter((row) => !row.hidden)
			.flatMap((row) => {
				const input = row.querySelector('.ba-block-allowed');
				return input instanceof HTMLInputElement && !input.disabled
					? [input]
					: [];
			});
	const update = () => {
		const inputs = targets();
		const ticked = inputs.filter((input) => input.checked).length;
		box.disabled = inputs.length === 0;
		box.checked = inputs.length > 0 && ticked === inputs.length;
		box.indeterminate = ticked > 0 && ticked < inputs.length;
	};
	box.addEventListener('change', () => {
		// Read once: each row's change event below updates the box.
		const on = box.checked;
		targets().forEach((input) => {
			if (input.checked !== on) {
				input.checked = on;
				input.dispatchEvent(new Event('change', { bubbles: true }));
			}
		});
		update();
	});
	group.addEventListener('change', (e) => {
		if (
			e.target instanceof Element &&
			e.target.matches('.ba-block-allowed')
		) {
			update();
		}
	});
	update();
	return update;
};

const init = () => {
	const form = document.querySelector('form.ba-tab-blocks');
	if (form instanceof HTMLFormElement) initBlocksForm(form);
	const list = document.querySelector('.ba-block-list');
	const input = document.getElementById('ba-block-search');
	if (!list || !(input instanceof HTMLInputElement)) {
		return;
	}
	const groups = allDetails(list, 'details.ba-block-group');
	const noMatch = all(list, '.ba-block-no-match')[0];
	let searching = false;

	initTips(list);
	const updateSelectAll = all(list, '.ba-block-group').map(initSelectAll);
	// An accordion: one group open at a time; the open one is remembered,
	// so the page reopens where the admin was (e.g. after "Save Changes").
	openOnly(groups, readOpenGroup());
	groups.forEach((d) =>
		d.addEventListener('toggle', () => {
			if (searching) {
				return;
			}
			if (d.open) {
				openOnly(groups, d.dataset.group);
				writeOpenGroup(d.dataset.group);
			} else if (![...groups].some((g) => g.open)) {
				writeOpenGroup(null);
			}
		})
	);

	// Filters rows by title, block name and tip.
	input.addEventListener('input', () => {
		const q = input.value.trim().toLowerCase();
		const wasSearching = searching;
		searching = q !== '';
		let any = false;
		all(list, '.ba-block-group').forEach((group) => {
			let visible = 0;
			all(group, '.ba-block-row').forEach((row) => {
				const match = !searching || searchText(row).includes(q);
				row.hidden = !match;
				if (match) {
					visible++;
				}
			});
			group.hidden = visible === 0;
			if (visible) {
				any = true;
			}
		});
		// While searching, every group with a match opens (several at once);
		// afterwards the single open group comes back.
		if (searching) {
			groups.forEach((d) => (d.open = true));
		} else if (wasSearching) {
			openOnly(groups, readOpenGroup());
		}
		if (noMatch) noMatch.hidden = any;
		updateSelectAll.forEach((update) => update());
	});
};

/** Settings › Presets (0.6.5), in its container. */
const initPresets = () => {
	const root = document.getElementById('ba-presets-settings');
	if (!root) return;
	const data = window.blockAnimatorPresets ?? {};
	createRoot(root).render(
		<PresetsSettings
			initialSaved={Array.isArray(data.saved) ? data.saved : []}
			initialHidden={Array.isArray(data.hidden) ? data.hidden : []}
			noticeRoot={document.getElementById('ba-presets-notices')}
		/>
	);
};

/** Settings › Advanced › Remove all animations (0.6.6), in its container. */
const initCleanup = () => {
	const root = document.getElementById('ba-cleanup-tool');
	if (root) createRoot(root).render(<CleanupTool />);
};

const start = () => {
	init();
	initPresets();
	initCleanup();
};

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', start);
} else {
	start();
}
