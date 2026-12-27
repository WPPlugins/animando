// WP
import { __ } from '@wordpress/i18n';
import { Button } from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
// Others
import { TbPlayerPlay, TbPlayerPause, TbPlayerStop } from 'react-icons/tb';
// Block Animator
import { store } from '../store';
import { isDisabled } from '../settings';
import Icon from './Icon';

/**
 * Whether the block's animations run on the site (`blockAnimator.enabled`).
 * Shows the current state — "Playing" / "Paused" — and, on hover or
 * keyboard focus, the action a click does — "Pause" / "Play" (CSS swaps the
 * two texts). The accessible label says the action (no `aria-pressed`:
 * WordPress' Button would then render it in its dark "pressed" style).
 *
 * With Animando disabled in Settings nothing plays on the site: the button
 * shows "Stopped", greyed, with no action (1.1.0). Disabled but focusable
 * (`accessibleWhenDisabled`), so its label can say why. The block's own
 * Playing/Paused value is kept, and shows again when Animando is enabled.
 *
 * @param {Object} props
 * @param {string} props.clientId
 * @return {JSX.Element} Toggle button.
 */
export default function PlaybackToggle({ clientId }) {
	const isPlaying = useSelect(
		(select) => select(store).getBlockAnimator(clientId)?.enabled ?? false,
		[clientId]
	);
	const { setEnabled } = useDispatch(store);

	if (isDisabled) {
		return (
			<Button
				className="component-button playback-toggle is-stopped"
				label={__(
					'Stopped: Animando is disabled in Settings',
					'animando'
				)}
				showTooltip
				disabled
				accessibleWhenDisabled
			>
				<span className="text-icon-button">
					<span className="playback-state">
						{__('Stopped', 'animando')}
					</span>
					<Icon icon={TbPlayerStop} />
				</span>
			</Button>
		);
	}

	return (
		<Button
			onClick={() => setEnabled(clientId, !isPlaying)}
			className="component-button playback-toggle"
			label={
				isPlaying
					? __('Pause the animations on the site', 'animando')
					: __('Play the animations on the site', 'animando')
			}
			showTooltip
		>
			<span className="text-icon-button">
				<span className="playback-state">
					{isPlaying
						? __('Playing', 'animando')
						: __('Paused', 'animando')}
				</span>
				<span className="playback-action" aria-hidden="true">
					{isPlaying
						? __('Pause', 'animando')
						: __('Play', 'animando')}
				</span>
				<Icon icon={isPlaying ? TbPlayerPause : TbPlayerPlay} />
			</span>
		</Button>
	);
}
