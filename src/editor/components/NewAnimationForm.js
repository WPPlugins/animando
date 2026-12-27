// WP
import { __, sprintf } from '@wordpress/i18n';
import { lineSolid, plus } from '@wordpress/icons';
import { SelectControl, Button, TextControl } from '@wordpress/components';
import { useState, useMemo, useId } from '@wordpress/element';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
// Block Animator
import { store } from '../store';
import { TRIGGER_TYPES } from '../../shared/triggers';
import { canAddAnimation, pasteBlocker } from '../../shared/model/animations';
import { EDITOR_TRIGGERS } from '../triggers';
import { getAllowedTriggers } from '../settings';
import { defaultAnimationName } from '../helpers/animationName';

/** `activeAnimationId` value while the "New Animation" panel is open. */
export const NEW_ANIMATION_PANEL = 'newAnimation';

/**
 * The triggers a new animation of the block may use: those that still fit
 * on it (e.g. no second "load") and aren't turned off for its block type
 * (Settings › Animando). None: the block can't get another animation (B21).
 *
 * @param {Object|null|undefined} blockAnimator The block's data.
 * @param {string|null}           blockName
 * @return {string[]} Trigger types, in list order.
 */
export const newAnimationTriggers = (blockAnimator, blockName) => {
	const allowed = getAllowedTriggers(blockName);
	return TRIGGER_TYPES.filter((type) =>
		canAddAnimation(blockAnimator, type, allowed)
	);
};

/**
 * Collapsible "New Animation" panel: choose a trigger and a name, create.
 * Triggers that no longer fit on the block (e.g. a second "load") or are
 * turned off for its block type (Settings › Block Animator) are not offered.
 * After "Copy animation" (0.6.4) it also offers to paste the copy, or says
 * why this block can't take it.
 *
 * @param {Object} props
 * @param {string} props.clientId
 * @return {JSX.Element} Panel.
 */
export default function NewAnimationForm({ clientId }) {
	const { isOpen, blockAnimator, blockName, copied } = useSelect(
		(select) => {
			const s = select(store);
			return {
				isOpen: s.getActiveAnimationId() === NEW_ANIMATION_PANEL,
				copied: s.getCopiedAnimation(),
				blockAnimator: s.getBlockAnimator(clientId),
				blockName: select(blockEditorStore).getBlockName(clientId),
			};
		},
		[clientId]
	);
	const { addAnimation, setActiveAnimation } = useDispatch(store);

	const triggerOptions = useMemo(
		() => newAnimationTriggers(blockAnimator, blockName),
		[blockAnimator, blockName]
	);

	// Form input (local until submitted).
	const [name, setName] = useState('');
	const [triggerType, setTriggerType] = useState('');

	// No trigger left (limits, or triggers turned off for this block type):
	// nothing to create (B21), and nothing to paste either.
	if (!triggerOptions.length && !copied) return null;

	// The placeholder, and the name when the field is left empty (it
	// follows the trigger).
	const defaultName = defaultAnimationName(
		blockAnimator?.animations,
		triggerType
	);

	const onSubmit = (e) => {
		e.preventDefault();
		addAnimation(clientId, {
			name: name.trim() || defaultName,
			triggerType,
		});
		setName('');
		setTriggerType('');
	};

	return (
		<div
			className={`toggle-panel new-animation-panel ${isOpen ? 'is-selected' : ''}`}
		>
			<div className="panel-toggler">
				<div className="panel-toggler-header">
					<Button
						icon={isOpen ? lineSolid : plus}
						onClick={() =>
							setActiveAnimation(
								isOpen ? null : NEW_ANIMATION_PANEL
							)
						}
						className={`components-panel-body-title new-animation-panel-toggler  flex-direction-row-reverse ${
							isOpen ? 'is-active' : ''
						}`}
						aria-expanded={isOpen}
					>
						<strong>{__('New Animation', 'animando')}</strong>
					</Button>
				</div>
			</div>
			<div className={`panel-toggler-target ${isOpen ? 'd-block' : ''}`}>
				<div className="subpanel">
					{triggerOptions.length > 0 && (
						<form onSubmit={onSubmit}>
							<div className="panel-field">
								<SelectControl
									label={__('Trigger', 'animando')}
									hideLabelFromVision
									value={triggerType}
									onChange={setTriggerType}
									options={[
										{
											label: __(
												'Select trigger',
												'animando'
											),
											value: '',
										},
										...triggerOptions.map((type) => ({
											label: EDITOR_TRIGGERS[type].label,
											value: type,
										})),
									]}
									required
									__next40pxDefaultSize
									__nextHasNoMarginBottom
								/>
							</div>
							<div className="panel-field">
								<TextControl
									label={__('Name', 'animando')}
									hideLabelFromVision
									value={name}
									onChange={setName}
									placeholder={defaultName}
									maxLength={23}
									__next40pxDefaultSize
									__nextHasNoMarginBottom
								/>
							</div>
							<div className="panel-field">
								<Button
									type="submit"
									variant="primary"
									className="create-new-animation"
								>
									{__('Create', 'animando')}
								</Button>
							</div>
						</form>
					)}
					{copied && triggerOptions.length > 0 && (
						<p className="paste-or">
							<span aria-hidden="true">— </span>
							{__('or', 'animando')}
							<span aria-hidden="true"> —</span>
						</p>
					)}
					{copied && (
						<PasteAnimation
							clientId={clientId}
							copied={copied}
							blocker={pasteBlocker(
								blockAnimator,
								copied.trigger.type,
								getAllowedTriggers(blockName)
							)}
						/>
					)}
				</div>
			</div>
		</div>
	);
}

/**
 * "Paste "<name>" (<trigger>)": adds the copied animation to this block, or,
 * disabled, says why it can't (0.6.4).
 *
 * @param {Object}            props
 * @param {string}            props.clientId
 * @param {Object}            props.copied   The copied animation.
 * @param {'off'|'full'|null} props.blocker  See `pasteBlocker`.
 * @return {JSX.Element} Paste button.
 */
function PasteAnimation({ clientId, copied, blocker }) {
	const { pasteAnimation } = useDispatch(store);
	const reasonId = useId();
	const { label } = EDITOR_TRIGGERS[copied.trigger.type] ?? {};
	const reason = {
		off: sprintf(
			/* translators: %s: trigger name, e.g. "On Mouse Hover". */
			__('%s is turned off for this block type.', 'animando'),
			label
		),
		full: __('This block already has its Load animation.', 'animando'),
	}[blocker];

	return (
		<div className="panel-field paste-animation">
			<Button
				variant="secondary"
				className="paste-animation-button"
				onClick={() => pasteAnimation(clientId)}
				disabled={!!blocker}
				accessibleWhenDisabled
				aria-describedby={reason ? reasonId : undefined}
				__next40pxDefaultSize
			>
				{sprintf(
					/* translators: 1: animation name, 2: trigger name, e.g. "On Page Load". */
					__('Paste “%1$s” (%2$s)', 'animando'),
					copied.name,
					label
				)}
			</Button>
			{reason && (
				<p id={reasonId} className="paste-animation-reason">
					{reason}
				</p>
			)}
		</div>
	);
}
