// WP
import { __, sprintf } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
import {
	Button,
	Notice,
	DropdownMenu,
	MenuGroup,
	MenuItem,
} from '@wordpress/components';
import { moreVertical } from '@wordpress/icons';
// Others
import {
	TbBolt,
	TbClipboardPlus,
	TbCopy,
	TbEdit,
	TbPlayerPlay,
	TbPlayerStop,
	TbSettingsPlus,
	TbTrash,
} from 'react-icons/tb';
// Block Animator
import { store } from '../../store';
import { EDITOR_TRIGGERS } from '../../triggers';
import { usePreview } from '../../hooks/usePreview';
import { canManagePresets, getAllowedTriggers } from '../../settings';
import { hasNoPreset } from '../../../shared/model/playable';
import AnimationTabs from './AnimationTabs';
import SavePresetModal from './SavePresetModal';
import RenameModal from './RenameModal';
import ChangeTriggerModal from './ChangeTriggerModal';
import Icon from '../Icon';
import PanelHeader from '../PanelHeader';

/**
 * One animation of the selected block: header (name, menu, delete), and
 * when open: the tabs (keyframes or preset, then Playback and the trigger
 * options) and the "Preview" footer.
 *
 * @param {Object} props
 * @param {string} props.clientId
 * @param {string} props.animationId
 * @return {JSX.Element|null} Panel.
 */
export default function AnimationPanel({ clientId, animationId }) {
	const { animation, viewedTab, isOpen, blockName, copied } = useSelect(
		(select) => {
			const s = select(store);
			return {
				animation: s.getAnimation(clientId, animationId),
				viewedTab: s.getViewedTab(clientId, animationId),
				copied: s.getCopiedAnimation(),
				isOpen: s.getActiveAnimationId() === animationId,
				blockName: select(blockEditorStore).getBlockName(clientId),
			};
		},
		[clientId, animationId]
	);
	const { setActiveAnimation, removeAnimation, copyAnimation, pasteMotion } =
		useDispatch(store);
	const { preview, isEndlessPlaying } = usePreview(clientId, animationId);
	// Which confirmation shows under the header: 'delete', 'paste' or null.
	const [confirming, setConfirming] = useState(null);
	// Which dialog is open: 'savePreset', 'rename', 'trigger' or null.
	const [dialog, setDialog] = useState(null);

	if (!animation) return null;

	// The viewed tab is the Presets tab with no preset chosen (0.6.5):
	// nothing to preview.
	const noPreset = viewedTab === 'preset' && hasNoPreset(animation);

	const { tag, label } = EDITOR_TRIGGERS[animation.trigger.type];
	// Trigger turned off for this block type after the animation was made:
	// kept in the data, not played on the site (includes/render.php).
	const isTriggerOff = !getAllowedTriggers(blockName).includes(
		animation.trigger.type
	);

	return (
		<div
			className={`animation-panel block-animate-${tag} ${isOpen ? 'is-selected' : ''}`}
		>
			<div className="panel-toggler">
				<div className="panel-toggler-header">
					<MoreMenu
						onCopy={() => copyAnimation(clientId, animationId)}
						onPaste={copied ? () => setConfirming('paste') : null}
						onSavePreset={
							canManagePresets
								? () => setDialog('savePreset')
								: null
						}
						onRename={() => setDialog('rename')}
						onChangeTrigger={() => setDialog('trigger')}
						onDelete={() => setConfirming('delete')}
					/>
					<PanelHeader
						className={`components-panel-body-title flex-direction-row toggle-animation-panel ${
							isOpen ? 'is-active' : ''
						}`}
						isOpen={isOpen}
						onToggle={() =>
							setActiveAnimation(isOpen ? null : animationId)
						}
					>
						<strong>{animation.name}</strong>{' '}
						<span className="trigger-tag">{tag}</span>
						{isTriggerOff && (
							<span className="trigger-off">
								{__('off', 'animando')}
							</span>
						)}
					</PanelHeader>
				</div>
				{confirming === 'delete' && (
					<div className="alert confirm-msg">
						<Button
							onClick={() =>
								removeAnimation(clientId, animationId)
							}
							className="delete"
						>
							{__('Delete animation', 'animando')}
						</Button>
						<Button onClick={() => setConfirming(null)}>
							{__('Cancel', 'animando')}
						</Button>
					</div>
				)}
				{confirming === 'paste' && copied && (
					<div className="alert confirm-msg confirm-paste">
						<p>
							{sprintf(
								/* translators: %s: name of the copied animation. */
								__(
									'Replace this animation’s motion with “%s”?',
									'animando'
								),
								copied.name
							)}
						</p>
						<Button
							onClick={() => {
								pasteMotion(clientId, animationId);
								setConfirming(null);
							}}
							className="replace"
						>
							{__('Replace', 'animando')}
						</Button>
						<Button onClick={() => setConfirming(null)}>
							{__('Cancel', 'animando')}
						</Button>
					</div>
				)}
				{dialog === 'savePreset' && (
					<SavePresetModal
						clientId={clientId}
						animation={animation}
						onClose={() => setDialog(null)}
					/>
				)}
				{dialog === 'rename' && (
					<RenameModal
						clientId={clientId}
						animation={animation}
						onClose={() => setDialog(null)}
					/>
				)}
				{dialog === 'trigger' && (
					<ChangeTriggerModal
						clientId={clientId}
						animation={animation}
						onClose={() => setDialog(null)}
					/>
				)}
			</div>

			<div className={`panel-toggler-target ${isOpen ? 'd-block' : ''}`}>
				{isTriggerOff && (
					<Notice
						status="warning"
						isDismissible={false}
						className="trigger-off-notice"
					>
						{sprintf(
							/* translators: %s: trigger name, e.g. "On Mouse Hover". */
							__(
								'%s is turned off for this block type (Settings › Animando). This animation is kept, but does not play on the site.',
								'animando'
							),
							label
						)}
					</Notice>
				)}
				<AnimationTabs clientId={clientId} animation={animation} />

				<Button
					onClick={preview}
					className="btn-action action-preview"
					variant="primary"
					aria-pressed={isEndlessPlaying || undefined}
					disabled={noPreset}
					accessibleWhenDisabled
					aria-describedby={
						noPreset ? `${animationId}-preview-hint` : undefined
					}
				>
					{isEndlessPlaying
						? __('Stop', 'animando')
						: __('Preview', 'animando')}
					<span className="text-icon-button">
						<Icon
							icon={
								isEndlessPlaying ? TbPlayerStop : TbPlayerPlay
							}
						/>
					</span>
				</Button>
				{noPreset && (
					<p
						className="preview-hint"
						id={`${animationId}-preview-hint`}
					>
						{__('Select a preset first', 'animando')}
					</p>
				)}
			</div>
		</div>
	);
}

/**
 * "⋮" menu: "Copy animation" (0.6.4; pasted from another block's "New
 * Animation" panel), "Paste animation" while something is copied (replaces
 * this animation's motion; the panel asks first), "Save as preset…" for
 * administrators (0.6.5), "Rename…" and "Change trigger…" (0.6.7, each a
 * small dialog) and "Delete" (asks too). One Tabler outline icon
 * set (0.6.5). WordPress' DropdownMenu: closes on Esc and on clicks outside
 * (also in the canvas iframe), and manages the focus.
 *
 * @param {Object}        props
 * @param {() => void}    props.onCopy          Called when "Copy animation" is chosen.
 * @param {?(() => void)} props.onPaste         Called when "Paste animation" is chosen; null hides it.
 * @param {?(() => void)} props.onSavePreset    Called when "Save as preset…" is chosen; null hides it.
 * @param {() => void}    props.onRename        Called when "Rename…" is chosen.
 * @param {() => void}    props.onChangeTrigger Called when "Change trigger…" is chosen.
 * @param {() => void}    props.onDelete        Called when "Delete" is chosen.
 * @return {JSX.Element} Menu.
 */
function MoreMenu({
	onCopy,
	onPaste,
	onSavePreset,
	onRename,
	onChangeTrigger,
	onDelete,
}) {
	return (
		<DropdownMenu
			icon={moreVertical}
			label={__('More', 'animando')}
			className="float-menu"
			toggleProps={{ className: 'float-menu-more', size: 'small' }}
			popoverProps={{ placement: 'bottom-start' }}
		>
			{({ onClose }) => (
				<MenuGroup>
					<MenuItem
						icon={<Icon icon={TbCopy} />}
						iconPosition="left"
						onClick={() => {
							onCopy();
							onClose();
						}}
						className="float-menu-copy"
					>
						{__('Copy animation', 'animando')}
					</MenuItem>
					{onPaste && (
						<MenuItem
							icon={<Icon icon={TbClipboardPlus} />}
							iconPosition="left"
							onClick={() => {
								onPaste();
								onClose();
							}}
							className="float-menu-paste"
						>
							{__('Paste animation', 'animando')}
						</MenuItem>
					)}
					{onSavePreset && (
						<MenuItem
							icon={<Icon icon={TbSettingsPlus} />}
							iconPosition="left"
							onClick={() => {
								onSavePreset();
								onClose();
							}}
							className="float-menu-save-preset"
						>
							{__('Save as preset…', 'animando')}
						</MenuItem>
					)}
					<MenuItem
						icon={<Icon icon={TbEdit} />}
						iconPosition="left"
						onClick={() => {
							onRename();
							onClose();
						}}
						className="float-menu-rename"
					>
						{__('Rename…', 'animando')}
					</MenuItem>
					<MenuItem
						icon={<Icon icon={TbBolt} />}
						iconPosition="left"
						onClick={() => {
							onChangeTrigger();
							onClose();
						}}
						className="float-menu-change-trigger"
					>
						{__('Change trigger…', 'animando')}
					</MenuItem>
					<MenuItem
						icon={<Icon icon={TbTrash} />}
						iconPosition="left"
						onClick={() => {
							onDelete();
							onClose();
						}}
						className="float-menu-delete"
						isDestructive
					>
						{__('Delete', 'animando')}
					</MenuItem>
				</MenuGroup>
			)}
		</DropdownMenu>
	);
}
