// WP
import { __ } from '@wordpress/i18n';
import { createInterpolateElement } from '@wordpress/element';
import { PluginSidebar } from '@wordpress/editor';
import { PanelBody, Notice } from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
// Block Animator
import {
	allowedBlocks,
	isAllowedBlock,
	isDisabled,
	isOffInSettings,
	settingsUrl,
} from '../settings';
import BlockPanel from './BlockPanel';

/**
 * The "Block Animator" sidebar: the animator for the selected block, or a
 * hint when no animatable block is selected.
 *
 * @return {JSX.Element} Sidebar.
 */
export default function Sidebar() {
	// Only id + name: selecting the whole block would re-render the sidebar
	// on every keystroke in the block.
	const { clientId, blockName } = useSelect((select) => {
		const be = select(blockEditorStore);
		const id = be.getSelectedBlockClientId();
		return { clientId: id, blockName: id ? be.getBlockName(id) : null };
	}, []);

	// What to say when the sidebar can't show an animator (0.6.1).
	let hint;
	if (!allowedBlocks.length) {
		hint = __(
			'No block types can be animated. Activate some at Settings › Animando.',
			'animando'
		);
	} else if (!clientId) {
		hint = __('Select a block to animate it.', 'animando');
	} else if (isOffInSettings(blockName)) {
		hint = createInterpolateElement(
			__(
				'Animations are off for this block type. Turn them on in <a>Settings › Animando</a>.',
				'animando'
			),
			// eslint-disable-next-line jsx-a11y/anchor-has-content -- the text comes from the translation
			{ a: <a href={settingsUrl} /> }
		);
	} else {
		hint = __(
			"This block can't be animated. Select another one.",
			'animando'
		);
	}

	return (
		<PluginSidebar
			name="block-animator/sidebar"
			title={__('Animando', 'animando')}
		>
			{isDisabled && (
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
			)}
			{clientId && isAllowedBlock(blockName) ? (
				// key: a new block gets a fresh panel (and closes the old one's panels)
				<BlockPanel key={clientId} clientId={clientId} />
			) : (
				<PanelBody>{hint}</PanelBody>
			)}
		</PluginSidebar>
	);
}
