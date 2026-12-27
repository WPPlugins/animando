// WP
import { addFilter } from '@wordpress/hooks';
import { createHigherOrderComponent } from '@wordpress/compose';
import { InspectorControls } from '@wordpress/block-editor';
// Block Animator
import BlockAnimationsPanel from '../components/BlockAnimationsPanel';

/**
 * Adds "Block Animations" to the Settings tab of the selected block
 * (1.1.0). Only the selected block renders it: unselected blocks pay
 * nothing.
 *
 * @param {import('react').ComponentType<any>} BlockEdit Original component.
 * @return {import('react').ComponentType<any>} Wrapped component.
 */
export const withBlockAnimationsPanel = createHigherOrderComponent(
	(BlockEdit) =>
		function BlockEditWithAnimations(props) {
			return (
				<>
					<BlockEdit {...props} />
					{props.isSelected && (
						<InspectorControls>
							<BlockAnimationsPanel
								clientId={props.clientId}
								blockName={props.name}
							/>
						</InspectorControls>
					)}
				</>
			);
		},
	'withBlockAnimationsPanel'
);

addFilter(
	'editor.BlockEdit',
	'block-animator/block-animations-panel',
	withBlockAnimationsPanel
);
