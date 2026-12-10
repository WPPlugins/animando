/**
 * A theme's own sideways clip on `<body>` (F-7b, 0.6.11).
 *
 * `overflow-x: clip` on `<body>` goes to the viewport, which turns it into
 * `hidden`, and the body itself counts as `visible`: a block translated off
 * to the right then widens the viewport's scrollable area, and anchor
 * links, `scrollIntoView` or `scrollTo` can move the page sideways. With a
 * non-`visible` value on `<html>`, html's value goes to the viewport
 * instead and the body keeps its clip, so nothing can scroll sideways.
 * One path for both cases (B35, CQ-28): *Whole page* (style.scss clips the
 * body) and a theme's own body clip (Hello Elementor, Twenty Twenty-One),
 * and only when:
 * - the body computes `overflow-x: clip` (with `hidden`, keeping the value
 *   on the body would make it a scroll box of its own);
 * - `overflow-y: visible` (the same reason);
 * - no left or right margin (else `100vw` elements would be cut at the
 *   body's edge, not the viewport's).
 *
 * And only while that holds (B35): a modal or a mobile menu locks the page
 * with `body { overflow: hidden }`, which reaches the viewport only while
 * `<html>` is `visible`. The body's `style` and `class` are watched: a lock
 * removes the class, the unlock brings it back.
 */

/** The class on `<html>` (style.scss). */
export const CLIP_ROOT_CLASS = 'ba-clip-root';

/**
 * Whether `<html>` should clip sideways too.
 *
 * @param {Pick<CSSStyleDeclaration, 'overflowX'|'overflowY'|'marginLeft'|'marginRight'>} body The body's computed style.
 * @return {boolean} Clip `<html>`.
 */
export const shouldClipRoot = (body) =>
	body.overflowX === 'clip' &&
	body.overflowY === 'visible' &&
	parseFloat(body.marginLeft) === 0 &&
	parseFloat(body.marginRight) === 0;

/**
 * Clip `<html>` sideways while the body's own clip calls for it, and follow
 * the body's `style` and `class` (a scroll lock).
 *
 * @param {Document} doc The document.
 * @return {?MutationObserver} The observer (null without a body).
 */
export function clipRoot(doc = document) {
	const body = doc.body;
	const view = doc.defaultView;
	if (!body || !view) return null;
	const update = () =>
		doc.documentElement.classList.toggle(
			CLIP_ROOT_CLASS,
			shouldClipRoot(view.getComputedStyle(body))
		);
	update();
	const observer = new view.MutationObserver(update);
	observer.observe(body, {
		attributes: true,
		attributeFilter: ['style', 'class'],
	});
	return observer;
}
