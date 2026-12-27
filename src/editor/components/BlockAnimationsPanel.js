// WP
import { __ } from '@wordpress/i18n';
import { createInterpolateElement, useMemo } from '@wordpress/element';
import {
	PanelBody,
	PanelRow,
	ToggleControl,
	Button,
	Slot,
} from '@wordpress/components';
import { useSelect, useDispatch, useRegistry } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
// Others
import { TbPencil, TbPlayerPlay, TbPlayerStop } from 'react-icons/tb';
// Block Animator
import { store } from '../store';
import {
	isAllowedBlock,
	isDisabled,
	isOffInSettings,
	settingsUrl,
} from '../settings';
import { EDITOR_TRIGGERS } from '../triggers';
import { usePreview } from '../hooks/usePreview';
import { hasNoPreset } from '../../shared/model/playable';
import PlaybackToggle from './PlaybackToggle';
import Icon from './Icon';
import { NEW_ANIMATION_PANEL, newAnimationTriggers } from './NewAnimationForm';

/** The Animando sidebar (`registerPlugin('block-animator')` + `PluginSidebar` name). */
export const SIDEBAR_ID = 'block-animator/block-animator/sidebar';

/**
 * Name of the panel's Slot (1.1.0; `docs/DEVELOPMENT.md` › Add-on rules):
 * an add-on adds to the panel with
 * `<Fill name="AnimandoBlockAnimations">{ ({ clientId }) => … }</Fill>`,
 * shown under the animations while Animando is on for the block.
 */
export const BLOCK_ANIMATIONS_SLOT = 'AnimandoBlockAnimations';

/**
 * Open the Animando sidebar (the same area as the block inspector; the
 * post and site editors share the `core` scope since WordPress 6.6).
 *
 * @param {any} registry `useRegistry()` (typed as a bare Function).
 */
const openSidebar = (registry) =>
	registry
		.dispatch('core/interface')
		.enableComplementaryArea('core', SIDEBAR_ID);

/**
 * "Block Animations" in the block's Settings tab (1.1.0; option D of
 * `docs/analysis/2026-11-11-animator-in-block-settings.md`): a summary,
 * the editor stays in the sidebar. Starts collapsed. On a block type
 * that's off in Settings, a link to Settings; on one that can't be
 * animated, nothing.
 *
 * @param {Object} props
 * @param {string} props.clientId
 * @param {string} props.blockName
 * @return {JSX.Element|null} Panel.
 */
export default function BlockAnimationsPanel({ clientId, blockName }) {
	const off = isOffInSettings(blockName);
	if (!off && !isAllowedBlock(blockName)) return null;
	return (
		<PanelBody
			title={__('Block Animations', 'animando')}
			initialOpen={false}
			className="block-animator-inspector"
		>
			{off ? (
				<p className="block-animations-off">
					{createInterpolateElement(
						__(
							'Animations are off for this block type. Turn them on in <a>Settings › Animando</a>.',
							'animando'
						),
						// eslint-disable-next-line jsx-a11y/anchor-has-content -- the text comes from the translation
						{ a: <a href={settingsUrl} /> }
					)}
				</p>
			) : (
				<Summary clientId={clientId} />
			)}
		</PanelBody>
	);
}

/**
 * The on/off switch, Playing/Paused (or "Stopped"), the animations, the
 * add-ons' Fills, "Create new animation".
 *
 * @param {Object} props
 * @param {string} props.clientId
 * @return {JSX.Element} Summary.
 */
function Summary({ clientId }) {
	const { blockAnimator, blockName } = useSelect(
		(select) => ({
			blockAnimator: select(store).getBlockAnimator(clientId),
			blockName: select(blockEditorStore).getBlockName(clientId),
		}),
		[clientId]
	);
	const animations = blockAnimator?.animations;
	// The new-animation form's limits (B21): a trigger left to add.
	const canAdd = useMemo(
		() =>
			!!blockAnimator &&
			newAnimationTriggers(blockAnimator, blockName).length > 0,
		[blockAnimator, blockName]
	);
	const { enableAnimator, disableAnimator, setActiveAnimation } =
		useDispatch(store);
	const registry = useRegistry();
	const isOn = !!animations;

	const edit = (animationId) => {
		setActiveAnimation(animationId);
		openSidebar(registry);
	};

	return (
		<div className="block-animations-summary">
			{isDisabled && (
				// One line above the on/off row (release check 1.1.0, rounds 3
				// and 4); the sidebar has the full notice.
				<p className="block-animations-disabled">
					{createInterpolateElement(
						__(
							'Animando is disabled in <a>Settings</a>.',
							'animando'
						),
						// eslint-disable-next-line jsx-a11y/anchor-has-content -- the text comes from the translation
						{ a: <a href={settingsUrl} /> }
					)}
				</p>
			)}
			<PanelRow className="block-animations-switch">
				<ToggleControl
					checked={isOn}
					label={
						isOn
							? __('Enabled', 'animando')
							: __('Disabled', 'animando')
					}
					onChange={() =>
						isOn
							? disableAnimator(clientId)
							: enableAnimator(clientId)
					}
					__nextHasNoMarginBottom
				/>
				{isOn && <PlaybackToggle clientId={clientId} />}
			</PanelRow>
			{isOn && (
				<>
					{animations.length ? (
						<ul className="block-animations-list">
							{[...animations].reverse().map((animation) => (
								<AnimationLine
									key={animation.id}
									clientId={clientId}
									animation={animation}
									onEdit={() => edit(animation.id)}
								/>
							))}
						</ul>
					) : (
						<p className="block-animations-none">
							{__('No animations yet.', 'animando')}
						</p>
					)}
					{canAdd && (
						<Button
							variant="secondary"
							className="block-animations-create"
							onClick={() => edit(NEW_ANIMATION_PANEL)}
							__next40pxDefaultSize
						>
							{__('Create new animation', 'animando')}
						</Button>
					)}
					<Slot
						name={BLOCK_ANIMATIONS_SLOT}
						fillProps={{ clientId }}
					/>
				</>
			)}
		</div>
	);
}

/**
 * One animation: its name with the trigger below it, then two icon
 * buttons (release check 1.1.0, round 2): Edit (opens the sidebar on it)
 * and Preview / Stop (plays it on the canvas, as the sidebar's button: the
 * tab being viewed). Their labels show as tooltips and are what screen
 * readers say; the animation's name is their description.
 *
 * @param {Object}     props
 * @param {string}     props.clientId
 * @param {Object}     props.animation
 * @param {() => void} props.onEdit
 * @return {JSX.Element} List item.
 */
function AnimationLine({ clientId, animation, onEdit }) {
	const viewedTab = useSelect(
		(select) => select(store).getViewedTab(clientId, animation.id),
		[clientId, animation.id]
	);
	const { preview, isPlaying } = usePreview(clientId, animation.id);
	const noPreset = viewedTab === 'preset' && hasNoPreset(animation);
	const trigger = EDITOR_TRIGGERS[animation.trigger.type]?.label ?? '';

	return (
		<li className="block-animations-item">
			<span className="block-animations-name">
				<strong>{animation.name}</strong>
				<span className="block-animations-trigger">{trigger}</span>
			</span>
			<span className="block-animations-actions">
				<Button
					size="small"
					icon={<Icon icon={TbPencil} />}
					onClick={onEdit}
					label={__('Edit', 'animando')}
					describedBy={animation.name}
					showTooltip
				/>
				<Button
					size="small"
					icon={
						<Icon icon={isPlaying ? TbPlayerStop : TbPlayerPlay} />
					}
					onClick={preview}
					disabled={noPreset}
					accessibleWhenDisabled
					label={
						isPlaying
							? __('Stop', 'animando')
							: __('Preview', 'animando')
					}
					describedBy={animation.name}
					showTooltip
				/>
			</span>
		</li>
	);
}
