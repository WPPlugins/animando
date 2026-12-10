/**
 * Editor side of the trigger registry (behaviour: shared/triggers.js;
 * frontend: src/frontend/triggers/). To add a trigger, add an entry here with its
 * labels and options component.
 */
import { __ } from '@wordpress/i18n';
import LoadOptions from './LoadOptions';
import PointerOptions from './PointerOptions';

/**
 * @type {Object<string, {
 *   label: string,
 *   optionsTitle: string,
 *   tag: string,
 *   Options: import('react').ComponentType<any>,
 * }>}
 * - `label`:        option in the "New Animation" select.
 * - `optionsTitle`: title of the options section in an animation panel.
 * - `tag`:          short tag next to the animation name (also a CSS class suffix).
 * - `Options`:      component `( { options, onChange } )`.
 */
export const EDITOR_TRIGGERS = {
	load: {
		label: __('On Page Load', 'animando'),
		optionsTitle: __('Load options', 'animando'),
		tag: 'onload',
		Options: LoadOptions,
	},
	click: {
		label: __('On Click', 'animando'),
		optionsTitle: __('Click options', 'animando'),
		tag: 'onclick',
		Options: PointerOptions,
	},
	hover: {
		label: __('On Mouse Hover', 'animando'),
		optionsTitle: __('Hover options', 'animando'),
		tag: 'onhover',
		Options: PointerOptions,
	},
};
