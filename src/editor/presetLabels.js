/**
 * Labels of the presets and their groups (translatable; the library in
 * src/shared/presets.js has no WordPress code).
 */
import { __, sprintf } from '@wordpress/i18n';
import { isRetiredPreset } from '../shared/presets';

/** Preset name → label. */
export const PRESET_LABELS = {
	fadeIn: __('Fade in', 'animando'),
	fadeInUp: __('Fade in Up', 'animando'),
	fadeInDown: __('Fade in Down', 'animando'),
	fadeInLeft: __('Fade in Left', 'animando'),
	fadeInRight: __('Fade in Right', 'animando'),
	zoomIn: __('Zoom In', 'animando'),
	zoomOut: __('Zoom Out', 'animando'),
	slideInUp: __('Slide In Up', 'animando'),
	slideInDown: __('Slide In Down', 'animando'),
	slideInLeft: __('Slide In Left', 'animando'),
	slideInRight: __('Slide In Right', 'animando'),
	flipX: __('Flip X', 'animando'),
	flipY: __('Flip Y', 'animando'),
	bounceIn: __('Bounce In', 'animando'),
	rotateIn: __('Rotate In', 'animando'),
	spin: __('Spin', 'animando'),
	pulse: __('Pulse', 'animando'),
	shake: __('Shake', 'animando'),
	bounce: __('Bounce', 'animando'),
};

/** Group → label. */
export const PRESET_GROUP_LABELS = {
	entrance: __('Entrance', 'animando'),
	attention: __('Attention', 'animando'),
};

/**
 * A built-in preset's label; a retired one says so ("Bounce In (retired)",
 * 2026-11-11), since it shows only for an animation that uses it.
 *
 * @param {string} name Preset name.
 * @return {string} Label.
 */
export const builtInPresetLabel = (name) => {
	const label = PRESET_LABELS[name] ?? name;
	return isRetiredPreset(name)
		? sprintf(
				/* translators: %s: preset name, e.g. "Bounce In". */
				__('%s (retired)', 'animando'),
				label
			)
		: label;
};

/**
 * Built-in presets in alphabetical order of their translated labels
 * (manager, 2026-11-11): the editor's preset list, within each group.
 *
 * @template {{name: string}} T
 * @param {T[]} presets
 * @return {T[]} A sorted copy.
 */
export const sortByLabel = (presets) =>
	[...presets].sort((a, b) =>
		builtInPresetLabel(a.name).localeCompare(builtInPresetLabel(b.name))
	);
