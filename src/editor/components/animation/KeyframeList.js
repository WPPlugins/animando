// WP
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { Button, CheckboxControl } from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
// Others
import { TbCirclePlus, TbSettingsPlus } from 'react-icons/tb';
// Block Animator
import { store, START_PANEL } from '../../store';
import { canManagePresets } from '../../settings';
import { isEmptyTab } from '../../../shared/savedPresets';
import StartingPoint from './StartingPoint';
import Icon from '../Icon';
import KeyframePanel from './KeyframePanel';
import SavePresetModal from './SavePresetModal';

/**
 * "Keyframes" section: the starting-point switch, the "Start from…" panel
 * and one panel per keyframe. Only one panel is open at a time (store:
 * `activeKeyframeId`); the open one is what the canvas previews.
 *
 * Below the list, for administrators: "Save as preset…" (1.1.1, user; in
 * the ⋮ menu before, where it saved the Keyframes tab even while the
 * Presets tab played, which looked like nothing). It saves this tab; it's
 * off, with the reason, while the tab has nothing to save.
 *
 * @param {Object}                    props
 * @param {string}                    props.clientId
 * @param {Object}                    props.animation
 * @param {import('react').ReactNode} [props.children] Shown under the title (the "isn't playing" bar).
 * @return {JSX.Element} Section.
 */
export default function KeyframeList({ clientId, animation, children }) {
	const activeKeyframeId = useSelect(
		(select) => select(store).getActiveKeyframeId(),
		[]
	);
	const { setActiveKeyframe, toggleStartingPoint, addKeyframe } =
		useDispatch(store);
	const [isSaving, setSaving] = useState(false);
	const nothingToSave = isEmptyTab(animation);
	const hintId = `${animation.id}-save-preset-hint`;

	const hasStartingPoint = animation.from.mode !== 'default';
	const toggle = (id) =>
		setActiveKeyframe(activeKeyframeId === id ? null : id);

	return (
		<div className="keyframes-subpanel subpanel">
			{children}
			<div className="set-starting-point">
				<div className="set-starting-point-toggler">
					<CheckboxControl
						label={__('Set starting point', 'animando')}
						checked={hasStartingPoint}
						onChange={(on) =>
							toggleStartingPoint(clientId, animation.id, on)
						}
						className="controller-start"
						__nextHasNoMarginBottom
					/>
				</div>
			</div>

			<div className="keyframes-list">
				{hasStartingPoint && (
					<StartingPoint
						clientId={clientId}
						animation={animation}
						isOpen={activeKeyframeId === START_PANEL}
						onToggle={() => toggle(START_PANEL)}
					/>
				)}
				{animation.keyframes.map((keyframe, i) => (
					<KeyframePanel
						key={keyframe.id}
						clientId={clientId}
						animationId={animation.id}
						keyframe={keyframe}
						number={i + 1}
						canDelete={animation.keyframes.length > 1}
						isOpen={activeKeyframeId === keyframe.id}
						onToggle={() => toggle(keyframe.id)}
					/>
				))}
			</div>
			<Button
				onClick={() => addKeyframe(clientId, animation.id)}
				className="add-keyframe"
			>
				{__('Add Keyframe', 'animando')}
				<span className="text-icon-button">
					<Icon icon={TbCirclePlus} />
				</span>
			</Button>
			{canManagePresets && (
				<div className="save-preset">
					<Button
						variant="link"
						className="save-preset-link"
						onClick={() => setSaving(true)}
						disabled={nothingToSave}
						accessibleWhenDisabled
						aria-describedby={nothingToSave ? hintId : undefined}
					>
						<Icon icon={TbSettingsPlus} />
						{__('Save as preset…', 'animando')}
					</Button>
					{nothingToSave && (
						<p className="save-preset-hint" id={hintId}>
							{__('Set a value in a keyframe first.', 'animando')}
						</p>
					)}
				</div>
			)}
			{isSaving && (
				<SavePresetModal
					clientId={clientId}
					animation={animation}
					onClose={() => setSaving(false)}
				/>
			)}
		</div>
	);
}
