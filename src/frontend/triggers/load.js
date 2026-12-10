/**
 * "load" trigger: play when the page loads, or — with `onView` — when the
 * block comes into view (view.js: measured on the block's untransformed
 * box, since a block with a starting point may start off-screen).
 */
import { whenInView } from '../view';

/**
 * @param {Object}      args
 * @param {HTMLElement} args.element Block element.
 * @param {Object}      args.options `{ onView }`.
 * @param {Function}    args.play    Plays the animation.
 * @return {Function} Detach.
 */
export default function attachLoad({ element, options, play }) {
	if (!options.onView) {
		play();
		return () => {};
	}
	return whenInView(element, play);
}
