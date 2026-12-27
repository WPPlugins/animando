/**
 * Playback state on the frontend.
 *
 * - `Stage`: all animated blocks of the page; knows whether any of them is
 *   animating (CSS class `ba-page-animating` on <html> meanwhile, and
 *   `ba-animating` on every animated block, a public hook since 0.0.6).
 * - `BlockPlayer`: one per block; plays its animations one at a time and
 *   remembers where the last one ended (for "start from last animation")
 *   and which one played last (for "play only once").
 */
import { isPlayable } from '../shared/model/playable';
import {
	buildTimeline,
	getStartValues,
	getEndValues,
	runMoves,
} from '../shared/timeline';
import { readValues, claimStyle, clearValues } from '../shared/engine';
import { matchDevices } from '../shared/devices';
import { getPlayback, isEndless } from '../shared/playback';
import { watchOnScreen, unwatchOnScreen } from './onscreen';
import { prefersReducedMotion } from './motion';
import { setMoving } from './view';

/** On every animated block while any animation of the page runs. */
export const ANIMATING_CLASS = 'ba-animating';
/** On <html> while any animation of the page runs. */
export const PAGE_ANIMATING_CLASS = 'ba-page-animating';
/** On the block whose animation runs. */
export const CURRENT_CLASS = 'ba-animating-current';
/** On a block with a printed starting style (includes/render.php). */
export const START_CLASS = 'ba-has-start';

export class Stage {
	constructor() {
		/** @type {Set<BlockPlayer>} */
		this.players = new Set();
		/** @type {Set<BlockPlayer>} */
		this.running = new Set();
		/**
		 * The devices that are off ("Play animations on", 0.6.10).
		 *
		 * @type {?MediaQueryList}
		 */
		this.offDevices = null;
	}

	/**
	 * @param {HTMLElement}                                   element
	 * @param {import('../shared/model/types').BlockAnimator} data
	 * @return {BlockPlayer} Player for the block.
	 */
	add(element, data) {
		this.watchDevices(data.offDevices);
		const player = new BlockPlayer(this, element, data);
		this.players.add(player);
		// Added while the page animates (blocks are added one by one and
		// start their load animations as they come): it gets the class too.
		if (this.running.size > 0) {
			element.classList.toggle(ANIMATING_CLASS, true);
		}
		return player;
	}

	/**
	 * Follow the width: the setting is the site's, so every block has the
	 * same list, and one listener serves them all.
	 *
	 * @param {string[]} [devices] The devices that are off.
	 */
	watchDevices(devices) {
		if (this.offDevices) return;
		this.offDevices = matchDevices(devices);
		this.offDevices?.addEventListener('change', ({ matches }) =>
			this.players.forEach((player) =>
				matches ? player.deviceOff() : player.deviceOn()
			)
		);
	}

	/** @return {boolean} True on a device that's off. */
	isDeviceOff() {
		return !!this.offDevices?.matches;
	}

	/**
	 * @param {BlockPlayer} player
	 * @param {boolean}     isRunning
	 */
	setRunning(player, isRunning) {
		// Blocks waiting for "on view" inside it move with it (B31).
		setMoving(player.element, isRunning);
		const wasAny = this.running.size > 0;
		if (isRunning) this.running.add(player);
		else this.running.delete(player);
		const any = this.running.size > 0;
		// Class writes (and style recalcs) only when the page starts or
		// stops animating, not at each animation's start and end.
		if (any === wasAny) return;
		document.documentElement.classList.toggle(PAGE_ANIMATING_CLASS, any);
		this.players.forEach((p) =>
			p.element.classList.toggle(ANIMATING_CLASS, any)
		);
	}
}

/**
 * @param {import('../shared/model/types').Animation} animation
 * @return {boolean} True for an endless load animation: no trigger will
 *                   start it again.
 */
const isLoadLoop = (animation) =>
	animation.trigger.type === 'load' && isEndless(animation);

/**
 * Whether a running animation gives way to a new one of the same block
 * (otherwise one at a time: the new one is ignored):
 * - a load animation that repeats (a number of times or endlessly), to a
 *   click or hover animation (O5, decided 2026-10-28: a finite loop of up
 *   to 10 cycles blocked them until it ended); one that plays once still
 *   runs to its end;
 * - a hover animation, to a click animation, with "Start immediately" only
 *   (below); with "Let it finish" the click waits for the end of the
 *   hover's cycle (`waitsForCycle()`, 1.1.1). A hover doesn't interrupt a
 *   click.
 *
 * - any animation, to the block's load animation (0.6.10): it plays once
 *   per page, and a block entering from `opacity: 0` would stay invisible
 *   without it. A block that lands under a still pointer (an anchor link, a
 *   reload mid-page) starts its hover before the scroll that starts the
 *   entrance, and the entrance isn't tried again.
 *
 * With "When a new animation triggers while one runs: Start immediately"
 * (0.6.10, Settings › General) any running animation gives way to another
 * one of the block. An animation never gives way to itself.
 *
 * @param {import('../shared/model/types').Animation} running
 * @param {import('../shared/model/types').Animation} next
 * @param {boolean}                                   [startImmediately] The site's setting.
 * @return {boolean} True to interrupt `running` and play `next`.
 */
export const givesWay = (running, next, startImmediately = false) => {
	if (running === next) return false;
	const type = running?.trigger.type;
	const nextType = next.trigger.type;
	if (startImmediately || nextType === 'load') return true;
	if (type === 'load' && getPlayback(running).repeat !== 0) {
		return ['click', 'hover'].includes(nextType);
	}
	return false;
};

/**
 * Whether a new animation waits for the running one's cycle to end, then
 * plays (it's queued, never dropped): a click during a hover of the same
 * block, with "Let it finish" (1.1.1, user 2026-12-16). Until 1.1.0 the
 * click cut the hover at once (B29, 0.5.3), and a spin stopped halfway left
 * the block tilted under the click's animation. The hover's loop (a number
 * of repeats, ∞ or "repeat while over") ends with that cycle. B29's case
 * still plays both: a pointer arriving and clicking at once gets the
 * hover's first cycle, then the click. With "Start immediately" the click
 * cuts the hover (`givesWay()`).
 *
 * @param {import('../shared/model/types').Animation} running
 * @param {import('../shared/model/types').Animation} next
 * @param {boolean}                                   [startImmediately] The site's setting.
 * @return {boolean} True to queue `next` until `running`'s cycle ends.
 */
export const waitsForCycle = (running, next, startImmediately = false) =>
	!startImmediately &&
	running !== next &&
	running?.trigger.type === 'hover' &&
	next.trigger.type === 'click';

/*
 * Endless loops pause while their block is off-screen (CQ-20): the loop is
 * cosmetic, and it kept the frame loop and its style writes going for as
 * long as the page was open (phones pay in battery). Off-screen is decided
 * on the block's place in the layout, not where its loop has moved it
 * (onscreen.js).
 */

/**
 * Watch the block of a player whose run is endless.
 *
 * @param {BlockPlayer} player
 */
const watchVisibility = (player) =>
	watchOnScreen(player.element, (isOnScreen) => {
		const run = player.timeline;
		if (!run) return;
		if (isOnScreen) run.resume?.();
		else run.pause?.();
	});

/**
 * Stop watching a player's block (its endless run ended).
 *
 * @param {BlockPlayer} player
 */
const unwatchVisibility = (player) => unwatchOnScreen(player.element);

export class BlockPlayer {
	/**
	 * @param {Stage}                                         stage
	 * @param {HTMLElement}                                   element
	 * @param {import('../shared/model/types').BlockAnimator} data
	 */
	constructor(stage, element, data) {
		this.stage = stage;
		this.element = element;
		this.data = data;
		if (data.startStyle) claimStyle(element, data.startStyle);
		this.isRunning = false;
		/** Values where the last played animation ended (null: none yet). */
		this.lastValues = null;
		/** Id of the animation that played last (null: none yet). */
		this.lastPlayed = null;
		/** The running animation and its run (engine.js). */
		this.current = null;
		this.timeline = null;
		/** A hover loop "while over" told to stop at the end of its cycle. */
		this.finishing = false;
		/** An endless load animation to start when the device is on again. */
		this.waitingLoop = null;
		/** A click waiting for the running hover's cycle (`waitsForCycle()`). */
		this.queued = null;
	}

	/**
	 * Back to the block's place in the layout, as with reduced motion: not
	 * where an animation ended, nor the printed starting style, which would
	 * come back with the device and hold the block there.
	 */
	toLayout() {
		clearValues(this.element);
		this.element.classList.remove(START_CLASS);
		this.lastValues = null;
	}

	/** The device turned off (a rotation): stop, whatever runs. */
	deviceOff() {
		this.queued = null;
		if (this.isRunning) {
			if (isLoadLoop(this.current)) this.waitingLoop = this.current;
			this.timeline.stop();
			this.finishRun();
		}
		this.toLayout();
	}

	/** The device is on again: an endless load animation goes on. */
	deviceOn() {
		const loop = this.waitingLoop;
		this.waitingLoop = null;
		if (loop) this.play(loop);
	}

	/** End of a run (completed, interrupted or killed). */
	finishRun() {
		unwatchVisibility(this);
		this.isRunning = false;
		this.current = null;
		this.timeline = null;
		this.finishing = false;
		this.element.classList.remove(CURRENT_CLASS);
		this.element.removeAttribute('aria-busy');
		this.stage.setRunning(this, false);
	}

	/**
	 * The pointer left the block (hover "while over"): the running loop
	 * finishes its current cycle and stops at its end.
	 *
	 * @param {import('../shared/model/types').Animation} animation
	 */
	finish(animation) {
		if (this.current !== animation || !this.timeline) return;
		if (this.timeline.finishCycle()) {
			this.finishing = true;
		}
	}

	/**
	 * Play one animation of the block. Ignored while another animation of
	 * the block runs (unless the running one gives way: `givesWay()`), and
	 * for a "play only once" animation that was itself the last one played
	 * on the block: it replays only after another animation of the block
	 * has played (the editor's help text). Its first play always happens:
	 * until 0.6.6 it was skipped when the block already sat where it ends,
	 * e.g. after a load animation ending at the same place.
	 *
	 * @param {import('../shared/model/types').Animation} animation
	 */
	play(animation) {
		if (!animation?.keyframes?.length || !isPlayable(animation)) return;
		// The setting may have been switched on while the page is open.
		if (prefersReducedMotion()) return;
		// Before everything else: no setting plays on a device that's off.
		if (this.stage.isDeviceOff()) {
			if (isLoadLoop(animation)) this.waitingLoop = animation;
			this.toLayout();
			return;
		}

		if (this.isRunning) {
			// The pointer came back while a hover loop was finishing: go on
			// (not when a click waits for the end of the cycle).
			if (this.current === animation && this.finishing) {
				if (this.queued) return;
				this.timeline.keepRepeating();
				this.finishing = false;
				return;
			}
			const running = this.current;
			const { startImmediately } = this.data;
			// A click during a hover: after the hover's cycle.
			if (waitsForCycle(running, animation, startImmediately)) {
				this.queued = animation;
				if (this.timeline.finishCycle()) this.finishing = true;
				return;
			}
			// The running animation gives way: the block continues from where
			// it was.
			if (!givesWay(running, animation, startImmediately)) {
				return;
			}
			this.queued = null;
			this.lastValues = readValues(
				this.element,
				getEndValues(running, this.lastValues)
			);
			this.timeline.stop();
			this.finishRun();
		}

		if (animation.trigger.options.once && this.lastPlayed === animation.id)
			return;

		const endValues = getEndValues(animation, this.lastValues);
		const moves = !this.lastValues || runMoves(animation, this.lastValues);

		// Set now, not in onStart (next frame): two triggers in the same
		// frame must not start two animations.
		this.isRunning = true;

		this.current = animation;
		this.lastPlayed = animation.id;
		this.timeline = buildTimeline(this.element, animation, {
			startValues: getStartValues(animation, this.lastValues),
			callbacks: {
				onStart: () => {
					if (moves) {
						this.element.classList.add(CURRENT_CLASS);
						this.element.setAttribute('aria-busy', 'true');
					}
					this.stage.setRunning(this, true);
				},
				onComplete: () => {
					// A loop stopped early ends wherever its last cycle did.
					this.lastValues = this.finishing
						? readValues(this.element, endValues)
						: endValues;
					this.finishRun();
					// A click that waited for this cycle plays now.
					const next = this.queued;
					this.queued = null;
					if (next) this.play(next);
				},
				onInterrupt: () => this.finishRun(),
			},
		});
		this.timeline.play();
		if (isEndless(animation)) watchVisibility(this);
	}
}
