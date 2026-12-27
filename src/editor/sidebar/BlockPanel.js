// WP
import { __, sprintf } from '@wordpress/i18n';
import { useEffect, useMemo } from '@wordpress/element';
import { getBlockContent } from '@wordpress/blocks';
import { useDispatch, useSelect } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { ToggleControl, PanelRow, Notice } from '@wordpress/components';
// Block Animator
import { store } from '../store';
import PlaybackToggle from '../components/PlaybackToggle';
import NewAnimationForm, {
	NEW_ANIMATION_PANEL,
} from '../components/NewAnimationForm';
import AnimationPanel from '../components/animation/AnimationPanel';
import {
	findOtherAnimationPlugin,
	hasOtherAnimation,
	hasOtherAnimationAttribute,
	hasOtherAnimationBlockAttribute,
} from '../settings';
import { getBlockWrapper } from '../helpers/canvas';
import { getRootAttributeNames } from '../helpers/markup';
import { useBlockCheck } from '../hooks/useBlockCheck';

/**
 * The attribute names on the root element of the block's saved markup
 * (attributes other plugins add on save). Serializes the block, so it runs
 * on selection and save only (CQ-64).
 *
 * @param {Object} block
 * @return {string} Names, space-separated (a string: the same value
 *         doesn't re-render the panel).
 */
const savedAttributeNames = (block) => {
	try {
		return getRootAttributeNames(getBlockContent(block)).join(' ');
	} catch {
		return ''; // a block whose save() fails in the editor
	}
};

/**
 * The attribute names of the block's element in the editor canvas
 * (attributes added in the editor).
 *
 * @param {Object} block
 * @param {string} clientId
 * @return {string} Names, space-separated.
 */
const canvasAttributeNames = (block, clientId) =>
	(getBlockWrapper(clientId)?.getAttributeNames() || []).join(' ');

/**
 * Whether the block has another animation system's attribute (AOS
 * `data-aos`, B22) on its root element, in its saved markup or in the
 * editor canvas.
 *
 * @param {string[]} attributeNames Both lists.
 * @return {import('../settings').OtherAnimationPlugin|boolean} The
 *         integrated plugin it belongs to (2026-11-11), else whether found.
 */
const hasOtherAttribute = (attributeNames) =>
	findOtherAnimationPlugin({ attributeNames }) ||
	hasOtherAnimationAttribute(attributeNames);

/**
 * The other-animation warning: naming the plugin, with where to turn its
 * animation off (2026-11-11); "probably" when only a marker it shares with
 * other systems was found (2026-11-13); else the general text.
 *
 * @param {import('../settings').OtherAnimationPlugin|null} plugin
 * @return {string} Text.
 */
const otherAnimationText = (plugin) => {
	if (!plugin) {
		return __(
			'This block also has an animation from another plugin (e.g. Otter "Animations", AOS). It overrides Animando on this block: remove one of them, or put the block in a Group and animate the Group.',
			'animando'
		);
	}
	if (plugin.probable) {
		return sprintf(
			/* translators: 1: plugin name, e.g. "Otter Blocks"; 2: where to turn its animation off, e.g. "set it to None in the block's Animations panel". */
			__(
				'This block also has an animation, probably from %1$s. It overrides Animando on this block: %2$s, or put the block in a Group and animate the Group.',
				'animando'
			),
			plugin.name,
			plugin.turnOff
		);
	}
	return sprintf(
		/* translators: 1: plugin name, e.g. "Otter Blocks"; 2: where to turn its animation off, e.g. "set it to None in the block's Animations panel". */
		__(
			'This block also has an animation from %1$s. It overrides Animando on this block: %2$s, or put the block in a Group and animate the Group.',
			'animando'
		),
		plugin.name,
		plugin.turnOff
	);
};

/**
 * Animator UI for the selected block: on/off switch, "Playing/Paused",
 * the "New Animation" form and one panel per animation (newest first).
 *
 * @param {Object} props
 * @param {string} props.clientId
 * @return {JSX.Element} Panel.
 */
export default function BlockPanel({ clientId }) {
	const { blockAnimator, className, otherBlockAttribute, otherPlugin } =
		useSelect(
			(select) => {
				const attributes =
					select(blockEditorStore).getBlockAttributes(clientId);
				return {
					blockAnimator: select(store).getBlockAnimator(clientId),
					// Attributes are `unknown` in block-editor 20's types.
					className: /** @type {string|undefined} */ (
						attributes?.className
					),
					// A boolean: the whole attributes object would re-render
					// the panel on every change of the block.
					otherBlockAttribute:
						hasOtherAnimationBlockAttribute(attributes),
					// The integrated plugin whose animation it is (an object of
					// the printed settings, so the same one each time), or null.
					otherPlugin: findOtherAnimationPlugin({
						className: /** @type {string|undefined} */ (
							attributes?.className
						),
						attributes,
					}),
				};
			},
			[clientId]
		);
	const {
		enableAnimator,
		disableAnimator,
		setActiveAnimation,
		resetPanels,
		noticeDeletedPresets,
	} = useDispatch(store);

	// Open panels belong to this block: close them when it is deselected or
	// the sidebar closes (both unmount this component).
	useEffect(
		() => () => {
			resetPanels();
		},
		[resetPanels]
	);

	// A saved preset deleted in Settings: its animations show as keyframe
	// animations (a view, stored with the next edit; CQ-58), with a notice
	// (0.6.5).
	useEffect(() => {
		noticeDeletedPresets(clientId);
	}, [blockAnimator, clientId, noticeDeletedPresets]);

	const isOn = !!blockAnimator;
	// Only while the animator is on. The saved markup on selection and
	// save (serializing on every change cost a `getBlockContent()` per
	// keystroke, CQ-64); the canvas on every change.
	const saved = useBlockCheck(clientId, isOn, savedAttributeNames, {
		onSelectAndSave: true,
	});
	const canvas = useBlockCheck(clientId, isOn, canvasAttributeNames);
	const otherAttribute = useMemo(
		() =>
			hasOtherAttribute(
				`${saved || ''} ${canvas || ''}`.split(' ').filter(Boolean)
			),
		[saved, canvas]
	);
	const namedPlugin =
		otherPlugin ||
		(typeof otherAttribute === 'object' ? otherAttribute : null);

	const onToggle = () => {
		if (isOn) {
			disableAnimator(clientId);
		} else {
			enableAnimator(clientId);
			setActiveAnimation(NEW_ANIMATION_PANEL);
		}
	};

	return (
		<div className="block-animator">
			<div className="animator-toggler">
				<PanelRow className="has-cols two-cols">
					<ToggleControl
						checked={isOn}
						label={
							isOn
								? __('Enabled', 'animando')
								: __('Disabled', 'animando')
						}
						onChange={onToggle}
						className="animator-toggle"
						__nextHasNoMarginBottom
					/>
					{isOn && <PlaybackToggle clientId={clientId} />}
				</PanelRow>
			</div>

			{isOn &&
				(hasOtherAnimation(className) ||
					otherAttribute ||
					otherBlockAttribute) && (
					<Notice
						status="warning"
						isDismissible={false}
						className="other-animation-notice"
					>
						{otherAnimationText(namedPlugin)}
					</Notice>
				)}

			{isOn && (
				<>
					<NewAnimationForm clientId={clientId} />
					{[...blockAnimator.animations]
						.reverse()
						.map((animation) => (
							<AnimationPanel
								key={animation.id}
								clientId={clientId}
								animationId={animation.id}
							/>
						))}
				</>
			)}
		</div>
	);
}
