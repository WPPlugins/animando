// WP
import { __ } from '@wordpress/i18n';
import { useDispatch } from '@wordpress/data';
import { Button, PanelRow, SelectControl } from '@wordpress/components';
// Block Animator
import { store } from '../../store';
import {
	offeredPresets,
	offersStartFrom,
	DISTANCE_UNITS,
	resolvePresetOptions,
} from '../../../shared/presets';
import { TRIGGERS } from '../../../shared/triggers';
import { getKeyframesTab } from '../../../shared/model/animations';
import { EASE_OPTIONS } from '../../easeOptions';
import FallbackNumberControl from '../fields/FallbackNumberControl';
import PresetPicker from './PresetPicker';

/**
 * Whether the Keyframes tab holds anything beyond a plain new animation
 * (then "Edit as keyframes" asks before replacing it).
 *
 * @param {Object} animation
 * @return {boolean} True if it has hand-made content.
 */
const hasHandMadeKeyframes = (animation) => {
	const { from, keyframes } = getKeyframesTab(animation);
	return (
		from.mode !== 'default' ||
		keyframes.length > 1 ||
		keyframes.some((kf) => Object.keys(kf.values ?? {}).length > 0)
	);
};

/**
 * Presets tab: the preset list (grouped), its options and "Edit as
 * keyframes".
 *
 * @param {Object}   props
 * @param {string}   props.clientId
 * @param {Object}   props.animation
 * @param {Function} props.onEditAsKeyframes Called after copying (shows the
 *                                           Keyframes tab).
 * @return {JSX.Element} Fields.
 */
export default function PresetFields({
	clientId,
	animation,
	onEditAsKeyframes,
}) {
	const { setPreset, editAsKeyframes } = useDispatch(store);
	const { preset } = animation;
	const set = (changes) => setPreset(clientId, animation.id, changes);

	// No preset chosen yet (0.6.5): only the list, on "Select a preset";
	// the options and "Edit as keyframes" come with a preset.
	if (!preset) {
		return (
			<div className="preset-fields">
				<PresetPicker value="" onChange={(name) => set({ name })} />
			</div>
		);
	}

	const options = resolvePresetOptions(preset.name, preset.options);
	// What an emptied box saves: the preset's own option.
	const defaults = resolvePresetOptions(preset.name);
	// A retired preset in use (Bounce In) keeps its options too.
	const hasDistance = offeredPresets(preset.name).find(
		(p) => p.name === preset.name
	)?.hasDistance;
	const setOption = (key, value) => set({ options: { [key]: value } });

	const editAsKeyframesClick = () => {
		if (
			hasHandMadeKeyframes(animation) &&
			// eslint-disable-next-line no-alert -- a plain confirmation is enough here
			!window.confirm(
				__(
					'Replace the keyframes in the Keyframes tab with this preset?',
					'animando'
				)
			)
		) {
			return;
		}
		editAsKeyframes(clientId, animation.id);
		onEditAsKeyframes();
	};

	return (
		<div className="preset-fields">
			<PresetPicker
				value={preset.name}
				onChange={(name) => set({ name })}
			/>
			{TRIGGERS[animation.trigger.type]?.allowPreviousStart &&
				offersStartFrom(preset.name) && (
					<SelectControl
						className="preset-start-from"
						label={__('Start from', 'animando')}
						value={
							preset.options.start === 'previous'
								? 'previous'
								: ''
						}
						options={[
							{
								label: __('Normal position', 'animando'),
								value: '',
							},
							{
								label: __('Last animation', 'animando'),
								value: 'previous',
							},
						]}
						onChange={(start) =>
							setOption('start', start || undefined)
						}
						help={__(
							'For more, use “Edit as keyframes” and set “Start from…” there.',
							'animando'
						)}
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>
				)}
			<PanelRow className="has-cols two-cols">
				<FallbackNumberControl
					label={__('Duration', 'animando')}
					min={0}
					step={0.1}
					value={options.duration}
					fallback={defaults.duration}
					onChange={(v) => setOption('duration', v)}
					__next40pxDefaultSize
					__nextHasNoMarginBottom
				/>
				<FallbackNumberControl
					label={__('Delay', 'animando')}
					min={0}
					step={0.1}
					value={options.delay}
					fallback={defaults.delay}
					onChange={(v) => setOption('delay', v)}
					__next40pxDefaultSize
					__nextHasNoMarginBottom
				/>
			</PanelRow>
			<SelectControl
				label={__('Easing', 'animando')}
				value={preset.options.ease ?? ''}
				options={[
					{
						label: __('Preset default', 'animando'),
						value: '',
					},
					...EASE_OPTIONS,
				]}
				onChange={(ease) => setOption('ease', ease || undefined)}
				__next40pxDefaultSize
				__nextHasNoMarginBottom
			/>
			{hasDistance && (
				<PanelRow className="has-cols two-cols">
					<FallbackNumberControl
						label={__('Distance', 'animando')}
						step={1}
						value={options.distance.value}
						fallback={defaults.distance?.value}
						onChange={(v) =>
							setOption('distance', {
								...options.distance,
								value: v,
							})
						}
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>
					<SelectControl
						label={__('Unit', 'animando')}
						value={options.distance.unit}
						options={DISTANCE_UNITS.map((unit) => ({
							label: unit,
							value: unit,
						}))}
						onChange={(unit) =>
							setOption('distance', { ...options.distance, unit })
						}
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>
				</PanelRow>
			)}
			<Button
				variant="secondary"
				onClick={editAsKeyframesClick}
				className="edit-as-keyframes"
			>
				{__('Edit as keyframes', 'animando')}
			</Button>
		</div>
	);
}
