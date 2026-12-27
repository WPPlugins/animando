/**
 * Pointer triggers ("click", "hover"): play when the target is clicked /
 * when the pointer enters it.
 *
 * The target is the block itself, or the first element with the class in
 * `options.target` (one class name, with or without the leading dot; any
 * other value is ignored, SEC-2).
 * Hover uses `pointerenter` (`mouseenter` before 0.6.1), which does not
 * fire again when the pointer moves over the target's children (`mouseover`
 * did — bug B8).
 *
 * Touch (0.6.1): a tap fires the hover's `pointerenter` and then the click.
 * When the block has a click animation, a tap plays only the click (the
 * hover would play first and both showed; WebKit may even hold the click
 * back when a hover handler changes the page); without one, a tap plays the
 * hover (`options.touchPlaysHover`, set by index.js). 0.6.7: "Hover
 * animations on touch screens" (Settings › General) can turn the tap off
 * (`touchPlaysHover` false); "repeat while over" plays one cycle per tap
 * (a finger isn't "over" the block).
 *
 * The pointer is over the block's PLACE (1.1.0 release check round 3, D and
 * E): the browser hit-tests the drawn, transformed block, so a block that
 * spins, shakes or shrinks moves its edges across a pointer resting near
 * them, and every small move of the pointer there gave leave / enter. A
 * "repeat while over" run stopped after its cycle with the pointer still on
 * the block (a fixed number of repeats ended early; an endless Spin stopped
 * and started again), and a hover could replay without the pointer leaving.
 * A leave counts only when the pointer is outside the block's untransformed
 * box (view.js `measure()`); otherwise the pointer is followed on the page
 * until it leaves that box (or the window), and an enter while it is still
 * over doesn't play again.
 *
 * 1.1.1 (B43): over the block also means over the box it was drawn in
 * when the pointer entered. A block that an earlier animation moved off
 * its place (an entrance ending 9vh lower) is hovered where it's drawn, not
 * on its place; its spin left the pointer, a small move gave a leave, and
 * pressing the button gave an enter: the hover played again, from 0° since
 * 1.1.0 (whole turns dropped from "Last animation"), turned the block away
 * and the click went to its parent.
 */
import { targetClassName } from '../../shared/triggers';
import { measure } from '../view';

/**
 * `options.target` as a selector, or null when empty / not one class name.
 *
 * @param {string} target
 * @return {string|null} Selector.
 */
export function targetSelector(target = '') {
	const name = targetClassName(target);
	if (name === null) {
		// eslint-disable-next-line no-console
		console.warn(
			`Animando: "${target}" is not a valid class name (one class, no selector).`
		);
	}
	return name ? `.${name}` : null;
}

/** `pointerenter` / `pointerleave`, or the mouse events without Pointer Events. */
const ENTER = 'onpointerenter' in window ? 'pointerenter' : 'mouseenter';
const LEAVE = 'onpointerleave' in window ? 'pointerleave' : 'mouseleave';
/** Pointer moves and leaving the window, followed after a leave over the place. */
const MOVE = 'onpointermove' in window ? 'pointermove' : 'mousemove';
const OUT = 'onpointerout' in window ? 'pointerout' : 'mouseout';

/**
 * The element a trigger listens on: the block, or the first element with
 * the class in `options.target`.
 *
 * @param {HTMLElement} element
 * @param {Object}      options
 * @return {Element|null} Target.
 */
const targetOf = (element, options) => {
	const selector = targetSelector(options.target);
	return selector ? document.querySelector(selector) : element;
};

/**
 * "click": play when the target is clicked.
 *
 * @param {Object}      args
 * @param {HTMLElement} args.element
 * @param {Object}      args.options `{ target }`.
 * @param {() => void}  args.play
 * @return {Function} Detach.
 */
export const attachClick = ({ element, options, play }) => {
	const target = targetOf(element, options);
	if (!target) return () => {};
	target.addEventListener('click', play);
	return () => target.removeEventListener('click', play);
};

/**
 * "hover": play when the pointer enters the target. A touch pointer plays it
 * only when `options.touchPlaysHover` (the block has no click animation on
 * the same target, index.js); with "repeat while over", leaving lets the
 * loop finish its cycle (player.js).
 *
 * @param {Object}      args
 * @param {HTMLElement} args.element
 * @param {Object}      args.options  `{ target, whileOver, touchPlaysHover }`.
 * @param {() => void}  args.play
 * @param {() => void}  [args.finish]
 * @return {Function} Detach.
 */
export const attachHover = ({ element, options, play, finish }) => {
	const target = targetOf(element, options);
	if (!target) return () => {};
	// The pointer is over the target's place (a mouse or pen; not a finger).
	let over = false;
	// Where the target was drawn when the pointer entered, in page
	// coordinates (null: not over).
	let drawn = null;
	const isIn = (x, y, box) =>
		x >= box.left &&
		x <= box.left + box.width &&
		y >= box.top &&
		y <= box.top + box.height;
	const isOverPlace = (event) => {
		const { clientX: x, clientY: y } = event;
		if (typeof x !== 'number' || typeof y !== 'number') return false;
		if (isIn(x, y, measure(/** @type {HTMLElement} */ (target)))) {
			return true;
		}
		return !!drawn && isIn(x + window.scrollX, y + window.scrollY, drawn);
	};
	const left = () => {
		unfollow();
		over = false;
		drawn = null;
		if (options.whileOver) finish?.();
	};
	// After a leave over the place: watch the pointer until it leaves it.
	const move = (event) => {
		if (!isOverPlace(event)) left();
	};
	const out = (event) => {
		if (!event.relatedTarget) left(); // it left the window
	};
	let following = false;
	const follow = () => {
		if (following) return;
		following = true;
		document.addEventListener(MOVE, move);
		document.addEventListener(OUT, out);
	};
	const unfollow = () => {
		if (!following) return;
		following = false;
		document.removeEventListener(MOVE, move);
		document.removeEventListener(OUT, out);
	};
	const enter = (event) => {
		const isTouch = event.pointerType === 'touch';
		if (isTouch && !options.touchPlaysHover) return;
		if (!isTouch) {
			unfollow();
			// Its edges came back under a pointer that never left: nothing new.
			if (over) return;
			over = true;
			const box = target.getBoundingClientRect();
			drawn = {
				left: box.left + window.scrollX,
				top: box.top + window.scrollY,
				width: box.width,
				height: box.height,
			};
		}
		play();
		// One cycle per tap: the loop finishes the cycle it started.
		if (isTouch && options.whileOver) finish?.();
	};
	const leave = (event) => {
		if (event.pointerType !== 'touch' && over && isOverPlace(event)) {
			follow();
			return;
		}
		left();
	};
	target.addEventListener(ENTER, enter);
	target.addEventListener(LEAVE, leave);
	return () => {
		unfollow();
		target.removeEventListener(ENTER, enter);
		target.removeEventListener(LEAVE, leave);
	};
};
