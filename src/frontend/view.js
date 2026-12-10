/**
 * "In view" for the load trigger's `onView` option, measured on the block's
 * UNTRANSFORMED box: a block with a starting point may sit translated
 * off-screen (or scaled, rotated) until its animation plays.
 *
 * Until 0.4.8 PHP wrapped such blocks in a `.block-animator-wrapper` and an
 * IntersectionObserver watched the wrapper. The wrapper took the block's
 * place in its parent, so layout rules for direct children (constrained
 * width, auto margins, block styles) reached the wrapper instead of the
 * block (B20, B24). Now the block stays where it is and its untransformed
 * box is computed from what the browser reports — the transformed bounding
 * box, the element's own size and its transform matrix — with reads only
 * (no style changes, so no CSS transitions start).
 */

/** How far up into the viewport the block must come (share of its height). */
export const VIEW_LINE = 0.8;
/** Visible ratio counted as "fully visible". */
export const FULLY_VISIBLE = 0.99;

/**
 * Untransformed box of an element from its transformed bounding box.
 *
 * A point p of the element (relative to its untransformed top-left P) is
 * drawn at P + o + L·(p − o) + t (o: transform origin, L: linear part,
 * t: translation of the matrix). The bounding box of the transformed
 * element is centred on the image of its centre, so
 * P = C′ − o − L·(size/2 − o) − t.
 *
 * @param {{left: number, top: number, width: number, height: number}}         box    Transformed bounding box.
 * @param {{width: number, height: number}}                                    size   Untransformed size.
 * @param {{a: number, b: number, c: number, d: number, e: number, f: number}} m      Transform matrix.
 * @param {{x: number, y: number}}                                             origin Transform origin (px from the top-left).
 * @return {{left: number, top: number, right: number, bottom: number, width: number, height: number}} Box.
 */
export const untransformedBox = (box, size, m, origin) => {
	const hx = size.width / 2 - origin.x;
	const hy = size.height / 2 - origin.y;
	const left =
		box.left + box.width / 2 - origin.x - (m.a * hx + m.c * hy) - m.e;
	const top =
		box.top + box.height / 2 - origin.y - (m.b * hx + m.d * hy) - m.f;
	return {
		left,
		top,
		right: left + size.width,
		bottom: top + size.height,
		width: size.width,
		height: size.height,
	};
};

/**
 * Untransformed box of an element in the viewport.
 *
 * @param {HTMLElement} element
 * @return {{left: number, top: number, right: number, bottom: number, width: number, height: number}} Box.
 */
export const measure = (element) => {
	const box = element.getBoundingClientRect();
	const style = window.getComputedStyle(element);
	if (!style.transform || style.transform === 'none') {
		return box;
	}
	const [x = 0, y = 0] = style.transformOrigin.split(' ').map(parseFloat);
	return untransformedBox(
		box,
		{ width: element.offsetWidth, height: element.offsetHeight },
		new window.DOMMatrixReadOnly(style.transform),
		{ x, y }
	);
};

/**
 * Whether a box is "in view": whichever happens first —
 * - it has reached 20% up into the viewport (works for blocks of any
 *   height, including taller than the screen — B7), or
 * - it is fully visible (a short block at the very end of the page may
 *   never reach 20% up).
 *
 * @param {{left: number, top: number, right: number, bottom: number, width: number, height: number}} r
 * @param {number}                                                                                    vw Viewport width.
 * @param {number}                                                                                    vh Viewport height.
 * @return {boolean} True if in view.
 */
export const isInView = (r, vw, vh) =>
	isInArea(r, { left: 0, top: 0, right: vw, bottom: vh });

/**
 * isInView() for any visible area: the viewport, or the part of it a
 * clipping box (`overflow` other than visible) shows (B28).
 *
 * @param {{left: number, top: number, right: number, bottom: number, width: number, height: number}} r
 * @param {{left: number, top: number, right: number, bottom: number}}                                area
 * @return {boolean} True if in view.
 */
export const isInArea = (r, area) => {
	const across = r.left < area.right && r.right > area.left;
	const line = area.top + (area.bottom - area.top) * VIEW_LINE;
	if (across && r.top < line && r.bottom > area.top) {
		return true;
	}
	const size = r.width * r.height;
	const visible =
		Math.max(
			0,
			Math.min(r.right, area.right) - Math.max(r.left, area.left)
		) *
		Math.max(
			0,
			Math.min(r.bottom, area.bottom) - Math.max(r.top, area.top)
		);
	return size > 0 && visible / size >= FULLY_VISIBLE;
};

/* ---- Watcher: one for all blocks ---------------------------------------- */

/*
 * Cost (CQ-8). Measuring a block (layout, computed style, matrix) costs
 * about 11 µs; doing it for every waiting block on every scroll frame made
 * long "everything fades in on view" pages drop frames on phones. So the
 * untransformed box of each waiting block is kept in DOCUMENT coordinates:
 * it doesn't move when the page scrolls, so a page scroll only needs
 * arithmetic with scrollX/Y. Blocks are measured again:
 * - all of them, when the layout may have changed: resize, load, the
 *   ResizeObserver (document or a block changed size), a block added;
 * - those inside a box that scrolls (it moves only its own content, B28;
 *   CQ-18: not every waiting block);
 * - those inside a block whose animation runs, on every frame while it
 *   runs (its transform carries them, and no event reports that: B31; an
 *   endless loop never ends), and once more when it stops;
 * - on a page scroll, those within about one viewport of the view line,
 *   at most every SAFETY_NET_MS (a safety net for layout changes nothing
 *   reports; CQ-18: every frame was costly in dense grids).
 * Blocks inside a clipping box (`overflow` other than visible) are in view
 * only in the part of the viewport the box shows (B28's second part).
 * Limit: a block inside a fixed-position container moves with the
 * viewport, not the document; it is caught when it gets a size or when the
 * layout changes.
 */

/** Page scrolls: the "near the line" safety net measures at most this often. */
const SAFETY_NET_MS = 200;

/** @type {Map<HTMLElement, Function>} Block → callback, until in view. */
const pending = new Map();
/** @type {Map<HTMLElement, Object>} Block → untransformed box, document coordinates. */
const boxes = new Map();
/** Blocks to measure in the next check (all of them after a layout change). */
const stale = new Set();
/** @type {Map<HTMLElement, HTMLElement[]>} Block → its clipping ancestors. */
const clippers = new Map();
/** Animated blocks whose animation runs (setMoving, from the player). */
const movers = new Set();
let frame = 0;
let layoutObserver = null;
let lastSafetyNet = 0;

/** @type {WeakMap<Element, boolean>} Element → clips its content (shared ancestors are read once). */
const clipsCache = new WeakMap();

/**
 * @param {Element} el
 * @return {boolean} Whether it clips its content: `overflow` other than
 *         visible (or `clip`, Block Animator's own containers, full width).
 */
const clips = (el) => {
	if (!clipsCache.has(el)) {
		const { overflowX, overflowY } = window.getComputedStyle(el);
		const clipping = (value) =>
			!!value && !['visible', 'clip'].includes(value);
		clipsCache.set(el, clipping(overflowX) || clipping(overflowY));
	}
	return clipsCache.get(el);
};

/**
 * Ancestors that clip their content (`overflow` other than visible), up to
 * the page: a block inside one is seen only through it.
 *
 * @param {HTMLElement} element
 * @return {HTMLElement[]} Clipping ancestors, nearest first.
 */
const clippingAncestors = (element) => {
	const list = [];
	for (
		let el = element.parentElement;
		el && el !== document.body && el !== document.documentElement;
		el = el.parentElement
	) {
		if (clips(el)) list.push(el);
	}
	return list;
};

/**
 * Whether a waiting block is inside an animated block that moves now.
 *
 * @param {HTMLElement} element
 * @return {boolean} True if carried by a running animation.
 */
const isCarried = (element) => {
	for (const mover of movers) {
		if (mover !== element && mover.contains(element)) return true;
	}
	return false;
};

/**
 * Mark the waiting blocks inside `container` for measuring.
 *
 * @param {Element} container
 */
const relayoutInside = (container) => {
	pending.forEach((callback, element) => {
		if (container !== element && container.contains(element)) {
			stale.add(element);
		}
	});
};

/**
 * The player says an animated block starts or stops animating (B31): while
 * it moves, the waiting blocks inside it are measured on every frame; when
 * it stops, once more.
 *
 * @param {HTMLElement} element
 * @param {boolean}     isMoving
 */
export const setMoving = (element, isMoving) => {
	if (isMoving) {
		movers.add(element);
	} else {
		movers.delete(element);
		relayoutInside(element);
	}
	if (pending.size) schedule();
};

/** Mark every waiting block for measuring, and check soon. */
const relayout = () => {
	pending.forEach((callback, element) => stale.add(element));
	schedule();
};

/**
 * Measure a block and keep its box in document coordinates.
 *
 * @param {HTMLElement} element
 * @param {number}      sx      scrollX.
 * @param {number}      sy      scrollY.
 */
const remember = (element, sx, sy) => {
	const r = measure(element);
	boxes.set(element, {
		left: r.left + sx,
		top: r.top + sy,
		right: r.right + sx,
		bottom: r.bottom + sy,
		width: r.width,
		height: r.height,
	});
};

const check = (now = performance.now()) => {
	frame = 0;
	const vw = document.documentElement.clientWidth;
	const vh = window.innerHeight;
	const sx = window.scrollX;
	const sy = window.scrollY;
	const viewport = { left: 0, top: 0, right: vw, bottom: vh };
	// The safety net (see Cost): near blocks are measured again at most
	// every SAFETY_NET_MS.
	const safetyNet = now - lastSafetyNet >= SAFETY_NET_MS;
	if (safetyNet) lastSafetyNet = now;
	let carried = false;
	// Reads first (measure), then call back (callbacks start animations).
	const due = [];
	pending.forEach((callback, element) => {
		let box = boxes.get(element);
		// Near the view line (within a viewport of it).
		const near =
			safetyNet && box && box.top - sy < vh * 2 && box.bottom - sy > -vh;
		const isMoved = movers.size > 0 && isCarried(element);
		carried ||= isMoved;
		if (!box || stale.has(element) || near || isMoved) {
			remember(element, sx, sy);
			box = boxes.get(element);
		}
		const r = {
			left: box.left - sx,
			top: box.top - sy,
			right: box.right - sx,
			bottom: box.bottom - sy,
			width: box.width,
			height: box.height,
		};
		// Inside clipping boxes: only the part of the viewport they show.
		let area = viewport;
		for (const clipper of clippers.get(element) ?? []) {
			const c = clipper.getBoundingClientRect();
			area = {
				left: Math.max(area.left, c.left),
				top: Math.max(area.top, c.top),
				right: Math.min(area.right, c.right),
				bottom: Math.min(area.bottom, c.bottom),
			};
		}
		if (isInArea(r, area)) {
			due.push([element, callback]);
		}
	});
	stale.clear();
	// Blocks carried by a running animation: check again next frame.
	if (carried) schedule();
	due.forEach(([element, callback]) => {
		forget(element);
		callback();
	});
	if (!pending.size) {
		stop();
	}
};

const schedule = () => {
	if (!frame) {
		frame = window.requestAnimationFrame(check);
	}
};

/**
 * A scroll: of the page (positions are cached in document coordinates, so
 * nothing moved) or of a box (its content moved: measure again).
 *
 * @param {Event} event
 */
const onScroll = (event) => {
	const target = event.target;
	if (
		target !== document &&
		target !== document.documentElement &&
		target !== document.body &&
		target !== window
	) {
		// Only the box's own content moved (CQ-18).
		const box = /** @type {Element} */ (target);
		if (box.contains) relayoutInside(box);
		schedule();
		return;
	}
	schedule();
};

/**
 * Scrolls of any element, not only of the page: scroll events don't bubble,
 * so a block inside a scrollable box (`overflow: auto`, a modal's content)
 * is only seen in capture (B28). Same options to remove it.
 */
const SCROLL_OPTIONS = { capture: true, passive: true };

const start = () => {
	window.addEventListener('scroll', onScroll, SCROLL_OPTIONS);
	window.addEventListener('resize', relayout);
	window.addEventListener('load', relayout);
	// Layout changes without scrolling: the document's size (images, fonts,
	// content loading), and each watched block's own size (whenInView): a
	// block revealed without scrolling — a tab opened by a click — goes from
	// 0×0 to a size while the page doesn't move (B26).
	if (window.ResizeObserver) {
		layoutObserver = new window.ResizeObserver(relayout);
		layoutObserver.observe(document.documentElement);
	}
};

const stop = () => {
	// Nothing waits: no check is needed any more.
	if (frame) window.cancelAnimationFrame?.(frame);
	frame = 0;
	window.removeEventListener('scroll', onScroll, SCROLL_OPTIONS);
	window.removeEventListener('resize', relayout);
	window.removeEventListener('load', relayout);
	layoutObserver?.disconnect();
	layoutObserver = null;
};

/**
 * Stop watching a block (played, or detached).
 *
 * @param {HTMLElement} element
 */
const forget = (element) => {
	pending.delete(element);
	boxes.delete(element);
	stale.delete(element);
	clippers.delete(element);
	layoutObserver?.unobserve(element);
};

/**
 * Call `callback` once, when `element` comes into view (see isInView).
 *
 * @param {HTMLElement} element
 * @param {Function}    callback
 * @return {Function} Stop watching this element.
 */
export const whenInView = (element, callback) => {
	if (!pending.size) {
		start();
	}
	pending.set(element, callback);
	stale.add(element);
	const clipping = clippingAncestors(element);
	if (clipping.length) clippers.set(element, clipping);
	layoutObserver?.observe(element); // its own size changes (B26)
	schedule();
	return () => {
		forget(element);
		if (!pending.size) {
			stop();
		}
	};
};
