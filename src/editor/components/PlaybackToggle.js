// WP
import { __ } from '@wordpress/i18n';
import { Button } from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
// Others
import { TbPlayerPlay, TbPlayerPause } from 'react-icons/tb';
// Block Animator
import { store } from '../store';
import Icon from './Icon';

/**
 * Whether the block's animations run on the site (`blockAnimator.enabled`).
 * Shows the current state — "Playing" / "Paused" — and, on hover or
 * keyboard focus, the action a click does — "Pause" / "Play" (CSS swaps the
 * two texts). The accessible label says the action (no `aria-pressed`:
 * WordPress' Button would then render it in its dark "pressed" style).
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
