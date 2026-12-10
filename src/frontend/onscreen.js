/**
 * On-screen watch for blocks with an endless run (CQ-20): the player pauses
 * a loop while its block is off-screen and resumes it when the block is
 * back.
 *
 * Decided on the block's untransformed box (view.js measure()), where the
 * block lives in the layout, not on what is drawn. An IntersectionObserver
 * sees the transformed box: a loop that moves its own block off-screen (a
 * drift x 0 → 150 %, a fly out and back, a big rotate near the edge) paused
 * itself there, frozen outside, and no intersection change ever came again
 * to resume it.
 *
 * Checked on scrolls (of the page and of boxes), resizes, load and layout
 * changes, at most every CHECK_MS, with a last check after the scroll stops.
 * A block in a box scrolled out of sight counts as on-screen (only the
 * viewport is checked): it keeps running, which is safe.
 */

import { measure } from './view';

/** A loop is already running when its block scrolls in. */
export const MARGIN = 100;
/** At most one check this often (ms) while the page scrolls. */
export const CHECK_MS = 200;

/** @type {Map<HTMLElement, (isOnScreen: boolean) => void>} */
const watched = new Map();
/** @type {Map<HTMLElement, boolean>} Last state reported (starts on-screen). */
const states = new Map();

let frame = 0;
let timer = 0;
let lastCheck = -Infinity;
/** @type {ResizeObserver|null} */
let layoutObserver = null;

/**
 * Whether a box is on-screen, MARGIN included.
 *
 * @param {{left: number, top: number, right: number, bottom: number}} r
 * @param {number}                                                     vw Viewport width.
 * @param {number}                                                     vh Viewport height.
 * @return {boolean} True if on-screen.
 */
export const isOnScreen = (r, vw, vh) =>
	r.right > -MARGIN &&
	r.left < vw + MARGIN &&
	r.bottom > -MARGIN &&
	r.top < vh + MARGIN;

const check = () => {
	frame = 0;
	lastCheck = performance.now();
	const vw = window.innerWidth;
	const vh = window.innerHeight;
	// Reads first (measure), then call back (pause / resume write styles).
	const changed = [];
	watched.forEach((onChange, element) => {
		const now = isOnScreen(measure(element), vw, vh);
		if (now !== states.get(element)) {
			states.set(element, now);
			changed.push(() => onChange(now));
		}
	});
	changed.forEach((call) => call());
};

const schedule = () => {
	if (frame || timer) return;
	const wait = lastCheck + CHECK_MS - performance.now();
	if (wait <= 0) {
		frame = window.requestAnimationFrame(check);
		return;
	}
	timer = window.setTimeout(() => {
		timer = 0;
		frame = window.requestAnimationFrame(check);
	}, wait);
};

/** Same options to remove it (see view.js: scrolls of boxes too). */
const SCROLL_OPTIONS = { capture: true, passive: true };

const start = () => {
	window.addEventListener('scroll', schedule, SCROLL_OPTIONS);
	window.addEventListener('resize', schedule);
	window.addEventListener('load', schedule);
	if (window.ResizeObserver) {
		layoutObserver = new window.ResizeObserver(schedule);
		layoutObserver.observe(document.documentElement);
	}
};

const stop = () => {
	if (frame) window.cancelAnimationFrame?.(frame);
	clearTimeout(timer);
	frame = 0;
	timer = 0;
	window.removeEventListener('scroll', schedule, SCROLL_OPTIONS);
	window.removeEventListener('resize', schedule);
	window.removeEventListener('load', schedule);
	layoutObserver?.disconnect();
	layoutObserver = null;
};

/**
 * Watch a block: `onChange( false )` when it goes off-screen, `onChange(
 * true )` when it is back. Starts as on-screen; first checked on the next
 * frame.
 *
 * @param {HTMLElement}                   element
 * @param {(isOnScreen: boolean) => void} onChange
 */
export const watchOnScreen = (element, onChange) => {
	if (!watched.size) start();
	watched.set(element, onChange);
	states.set(element, true);
	lastCheck = -Infinity; // check the new block now
	schedule();
};

/**
 * Stop watching a block.
 *
 * @param {HTMLElement} element
 */
export const unwatchOnScreen = (element) => {
	if (!watched.delete(element)) return;
	states.delete(element);
	if (!watched.size) stop();
};
