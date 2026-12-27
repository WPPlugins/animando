// WP
import { __ } from '@wordpress/i18n';
import { Notice } from '@wordpress/components';
// Block Animator
import { isDisabled } from '../settings';

/**
 * "Animando is disabled in Settings": the animations are kept, none plays
 * on the site. At the top of the sidebar, above the block's on/off row
 * (release check 1.1.0, round 3, as before round 2). "Block Animations"
 * has a one-line version (BlockAnimationsPanel.js). Nothing while Animando
 * is enabled.
 *
 * @return {JSX.Element|null} Notice.
 */
export default function DisabledNotice() {
	if (!isDisabled) return null;
	return (
		<Notice
			status="warning"
			isDismissible={false}
			className="disabled-notice"
		>
			{__(
				'Animando is disabled in Settings › Animando: animations are kept, but none plays on the site.',
				'animando'
			)}
		</Notice>
	);
}
