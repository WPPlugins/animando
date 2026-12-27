// WP
import { addFilter } from '@wordpress/hooks';
import { createHigherOrderComponent } from '@wordpress/compose';
import { useEffect } from '@wordpress/element';
import { useSelect, useDispatch } from '@wordpress/data';
// Block Animator
import { isAllowedBlock } from '../settings';
import { store } from '../store';
import { resolveValues } from '../../shared/properties';
import { toCssStyle } from '../../shared/units';
import { blockSelector, setBlockStyle } from '../helpers/canvas';
import { useCanvasSize } from '../hooks/useCanvasSize';

/**
 * Canvas behaviour of animatable blocks (filter `editor.BlockListBlock`):
 *
 * - While an animated block is selected, its wrapper gets the
 *   `ba-editor-block <id>` classes and — when a keyframe or the starting
 *   point is open in the sidebar — those values as inline style, so editing
 *   is WYSIWYG. Passed as `wrapperProps`, and also as a small stylesheet
 *   for that block (`!important`): some blocks replace the wrapper's inline
 *   style with their own (Otter Posts Grid, B23).
 *   Not the site's class: other plugins' editor rules look for `-anim` in
 *   class names and hold the block still with `!important` (Spectra Blocks:
 *   `[class*="-anim"]`, also `-fade`, `-reveal`, `animate`), which no inline
 *   style can beat, so no class of the canvas has those words.
 * - On mount, a duplicated or pasted block gets its own animator id (B2).
 *
 * @param {Object}                             props
 * @param {import('react').ComponentType<any>} props.BlockListBlock Original component.
 * @param {string}                             props.clientId
 * @param {boolean}                            props.isSelected
 * @param {Object}                             [props.wrapperProps]
 * @return {JSX.Element} Block.
 */
function AnimatedBlockListBlock({ BlockListBlock, ...props }) {
	const { clientId, isSelected, wrapperProps = {} } = props;
	const { ensureUniqueBlockId } = useDispatch(store);
	// Measured outside the selector, and only for the selected block: a
	// measurement in the callback ran on every editor change (CQ-57).
	const canvasSize = useCanvasSize(isSelected ? clientId : null);

	// Every animatable block of the canvas runs this: only the selected one
	// reads the preview values.
	const { id, previewValues } = useSelect(
		(select) => {
			const s = select(store);
			return {
				id: s.getBlockAnimator(clientId)?.id,
				// The block measured in the canvas: a unit change inside a
				// span (0.6.12).
				previewValues: isSelected
					? s.getPreviewValues(clientId, canvasSize)
					: null,
			};
		},
		[clientId, isSelected, canvasSize]
	);

	useEffect(() => {
		if (id) ensureUniqueBlockId(clientId);
	}, [id, clientId, ensureUniqueBlockId]);

	const preview =
		id && isSelected && previewValues
			? toCssStyle(resolveValues(previewValues))
			: null;
	const css = preview
		? // Not while "Preview" plays (usePreview marks the block).
			`${blockSelector(clientId)}:not([data-ba-previewing]){transform:${
				preview.transform || 'none'
			} !important;opacity:${preview.opacity} !important${
				// Only with blur: a filter changes stacking (units.js).
				preview.filter ? `;filter:${preview.filter} !important` : ''
			}}`
		: null;

	// No DOM work for blocks without a preview; the cleanup removes the
	// stylesheet when the preview ends or the block unmounts.
	useEffect(() => {
		if (!css) return;
		setBlockStyle(clientId, css);
		return () => setBlockStyle(clientId, null);
	}, [clientId, css]);

	if (!id || !isSelected) return <BlockListBlock {...props} />;

	return (
		<BlockListBlock
			{...props}
			wrapperProps={{
				...wrapperProps,
				className: [wrapperProps.className, 'ba-editor-block', id]
					.filter(Boolean)
					.join(' '),
				style: preview
					? {
							...wrapperProps.style,
							transform: preview.transform,
							opacity: preview.opacity,
							filter: preview.filter || undefined,
						}
					: wrapperProps.style,
			}}
		/>
	);
}

const withAnimatorCanvas = createHigherOrderComponent(
	(BlockListBlock) => (props) =>
		isAllowedBlock(props.name) ? (
			<AnimatedBlockListBlock
				BlockListBlock={BlockListBlock}
				{...props}
			/>
		) : (
			<BlockListBlock {...props} />
		),
	'withAnimatorCanvas'
);

addFilter(
	'editor.BlockListBlock',
	'block-animator/canvas-preview',
	withAnimatorCanvas
);
