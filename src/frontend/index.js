/**
 * Block Animator — frontend runtime.
 *
 * For every block with animation data (printed by PHP, see data.js):
 * create a player (player.js) and attach each animation to its trigger
 * (triggers/). The trigger decides WHEN; the player builds the timeline
 * with the shared engine (shared/timeline.js) and plays it.
 *
 * Built as `build/frontend.js` + `build/style-frontend.css`
 * (webpack.config.js), loaded by includes/assets.php.
 */
import { DATA_SELECTOR, readBlockData } from './data';
import './style.scss';
import { Stage, START_CLASS } from './player';
import { TRIGGERS } from './triggers';
import { prefersReducedMotion, READY_FLAG } from './motion';
import { targetClassName } from '../shared/triggers';
import { clipRoot } from './clip';
import { claimStyle, clearValues } from '../shared/engine';

/**
 * Trigger options as the triggers get them. A hover gets
 * `touchPlaysHover`: on a touch screen a tap plays it only when no click
 * animation of the block listens on the same element (else the tap plays
 * only the click: pointer.js), and never with "Hover animations on touch
 * screens: Off" (0.6.7, Settings › General: PHP prints `touch: false` on
 * the hover animations).
 *
 * @param {Object}   animation
 * @param {Object[]} animations The block's animations.
 * @return {Object} Options.
 */
const triggerOptions = (animation, animations) => {
	const options = animation.trigger.options ?? {};
	if (animation.trigger.type !== 'hover') return options;
	const target = targetClassName(options.target);
	return {
		...options,
		touchPlaysHover:
			options.touch !== false &&
			!animations.some(
				(a) =>
					a.trigger?.type === 'click' &&
					targetClassName(a.trigger.options?.target) === target
			),
	};
};

/**
 * Wire one block: its player, and each animation on its trigger.
 *
 * @param {Stage}       stage
 * @param {HTMLElement} element
 * @param {Object}      data    The block's data (readBlockData()).
 */
const wire = (stage, element, data) => {
	const player = stage.add(element, data);
	data.animations.forEach((animation) => {
		const attach = TRIGGERS[animation.trigger?.type];
		attach?.({
			element,
			options: triggerOptions(animation, data.animations),
			play: () => player.play(animation),
			finish: () => player.finish(animation),
		});
	});
};

/**
 * A block whose data threw while it was wired goes back to its normal
 * place (B36): no printed starting style (it may start from opacity 0),
 * nothing the runtime wrote, and its player leaves the stage.
 *
 * @param {Stage}       stage
 * @param {HTMLElement} element
 * @param {Object}      data    The block's data, as read.
 */
const release = (stage, element, data) => {
	stage.players.forEach((player) => {
		if (player.element === element) stage.players.delete(player);
	});
	if (typeof data?.startStyle === 'string') {
		claimStyle(element, data.startStyle);
	}
	clearValues(element);
	element.classList.remove(START_CLASS);
};

/**
 * Wire every animated block of the page — unless the visitor prefers
 * reduced motion: then the player is off (see motion.js). Each block in
 * its own `try` (B36, CQ-50): one block's malformed data doesn't stop the
 * others; it goes back to its normal place with one warning. The ready
 * flag is set after the loop: if the runtime itself fails, the no-script
 * fallback (assets.php) shows the blocks.
 */
function init() {
	if (prefersReducedMotion()) {
		window[READY_FLAG] = true; // the runtime started (see assets.php)
		return;
	}

	clipRoot();
	const stage = new Stage();

	Array.from(
		document.querySelectorAll(DATA_SELECTOR),
		(el) => /** @type {HTMLElement} */ (el)
	).forEach((element) => {
		const data = readBlockData(element);
		if (!data?.enabled) return;
		try {
			wire(stage, element, data);
		} catch (error) {
			try {
				release(stage, element, data);
			} catch {
				// Released as far as it goes.
			}
			// eslint-disable-next-line no-console
			console.warn(
				'Animando: a block’s animation data is malformed; it stays in place.',
				element,
				error
			);
		}
	});
	window[READY_FLAG] = true; // the runtime started (see assets.php)
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', init);
} else {
	init();
}
