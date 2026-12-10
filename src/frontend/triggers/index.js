/**
 * Frontend side of the trigger registry (metadata: shared/triggers.js;
 * editor: block-animator/triggers). To add a trigger, add a module here:
 *
 *   attach( { element, options, play } ) => detach
 *   - element: the block element
 *   - options: the animation's `trigger.options`
 *   - play:    plays the animation (the player ignores calls while the
 *              block is animating)
 *   - returns a function that removes the listeners/observers
 */
import attachLoad from './load';
import { attachClick, attachHover } from './pointer';

export const TRIGGERS = {
	load: attachLoad,
	click: attachClick,
	hover: attachHover,
};
