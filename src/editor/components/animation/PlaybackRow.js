// WP
import { __, sprintf } from '@wordpress/i18n';
import { useDispatch } from '@wordpress/data';
import {
	CheckboxControl,
	PanelRow,
	SelectControl,
} from '@wordpress/components';
// Block Animator
import { TbRepeat } from 'react-icons/tb';
import { store } from '../../store';
import SectionTitle from './SectionTitle';
import { repeatSummary } from '../../helpers/summaries';
import {
	getPlayback,
	allowsEndless,
	ENDLESS,
	MAX_REPEAT,
	DEFAULT_PLAYBACK,
} from '../../../shared/playback';
import FallbackNumberControl from '../fields/FallbackNumberControl';

/**
 * Repeat section (the `playback` data), shared by both tabs: repeat (0–10, or ∞ for load and
 * hover), pause between repeats, back and forth, and for hover "Repeat
 * while the pointer is over the block" (locked on with ∞). Collapsible,
 * collapsed by default (AnimationTabs keeps the state).
 *
 * @param {Object}     props
 * @param {string}     props.clientId
 * @param {Object}     props.animation
 * @param {boolean}    props.isOpen
 * @param {() => void} props.onToggle
 * @return {JSX.Element} Row.
 */
export default function PlaybackRow({ clientId, animation, isOpen, onToggle }) {
	const { setPlayback } = useDispatch(store);
	const playback = getPlayback(animation);
	const isHover = animation.trigger.type === 'hover';
	const set = (changes) => setPlayback(clientId, animation.id, changes);

	const repeatOptions = [
		{ label: __('No repeat', 'animando'), value: '0' },
		...Array.from({ length: MAX_REPEAT }, (_, i) => ({
			/* translators: %d: number of repeats. */
			label: sprintf(__('%d ×', 'animando'), i + 1),
			value: String(i + 1),
		})),
		// Hover: ∞ is always offered (it turns "while over" on, below).
		...(allowsEndless(animation.trigger) || isHover
			? [
					{
						label: __('Endless (∞)', 'animando'),
						value: String(ENDLESS),
					},
				]
			: []),
	];

	return (
		<div className="playback-subpanel subpanel">
			<SectionTitle
				icon={TbRepeat}
				title={__('Repeat', 'animando')}
				isOpen={isOpen}
				onToggle={onToggle}
				summary={repeatSummary(
					animation,
					document.documentElement.lang
				)}
			/>
			{isOpen && (
				<PlaybackFields
					clientId={clientId}
					animation={animation}
					playback={playback}
					repeatOptions={repeatOptions}
					set={set}
				/>
			)}
		</div>
	);
}

/**
 * The Repeat section's fields (when expanded).
 *
 * @param {Object}                           props
 * @param {string}                           props.clientId
 * @param {Object}                           props.animation
 * @param {Object}                           props.playback      Resolved playback.
 * @param {{label: string, value: string}[]} props.repeatOptions
 * @param {(changes: Object) => void}        props.set           Saves playback changes.
 * @return {JSX.Element} Fields.
 */
function PlaybackFields({ clientId, animation, playback, repeatOptions, set }) {
	const { setTriggerOptions } = useDispatch(store);
	const isHover = animation.trigger.type === 'hover';
	const endless = playback.repeat === ENDLESS;

	return (
		<>
			<PanelRow className="has-cols two-cols">
				<SelectControl
					label={__('Repeat', 'animando')}
					value={String(playback.repeat)}
					options={repeatOptions}
					onChange={(repeat) => set({ repeat: Number(repeat) })}
					__next40pxDefaultSize
					__nextHasNoMarginBottom
				/>
				{playback.repeat !== 0 && (
					<FallbackNumberControl
						// Short, so both labels fit on one line (half the sidebar each).
						label={__('Pause(s)', 'animando')}
						min={0}
						step={0.1}
						value={playback.repeatDelay}
						fallback={DEFAULT_PLAYBACK.repeatDelay}
						placeholder={__('seconds', 'animando')}
						onChange={(repeatDelay) => set({ repeatDelay })}
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>
				)}
			</PanelRow>
			{isHover && playback.repeat !== 0 && (
				<CheckboxControl
					label={__(
						'Repeat while the pointer is over the block',
						'animando'
					)}
					checked={endless || !!animation.trigger.options.whileOver}
					disabled={endless}
					onChange={(whileOver) =>
						setTriggerOptions(clientId, animation.id, { whileOver })
					}
					help={
						endless
							? __(
									'Endless: it stops when the pointer leaves, after the current cycle.',
									'animando'
								)
							: __(
									'When the pointer leaves, it stops after the current cycle.',
									'animando'
								)
					}
					__nextHasNoMarginBottom
				/>
			)}
			{playback.repeat !== 0 && (
				<CheckboxControl
					label={__('Back and forth', 'animando')}
					checked={playback.yoyo}
					onChange={(yoyo) => set({ yoyo })}
					__nextHasNoMarginBottom
				/>
			)}
		</>
	);
}
