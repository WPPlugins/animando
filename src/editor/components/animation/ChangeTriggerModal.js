// WP
import { __, sprintf } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useDispatch, useSelect } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { Button, Flex, Modal, Notice } from '@wordpress/components';
// Block Animator
import { store } from '../../store';
import { EDITOR_TRIGGERS } from '../../triggers';
import { getAllowedTriggers } from '../../settings';
import { TRIGGER_TYPES } from '../../../shared/triggers';
import {
	triggerChangeBlocker,
	triggerChangeEffects,
} from '../../../shared/model/animations';

/**
 * "Change trigger…" (0.6.7): the triggers the block allows; the others are
 * disabled with the reason, as in the New Animation panel. The name and
 * the motion stay; the trigger options start at the new trigger's
 * defaults. What the new trigger doesn't allow is said before the change
 * (`triggerChangeEffects`): the dialog is the confirmation.
 *
 * @param {Object}     props
 * @param {string}     props.clientId
 * @param {Object}     props.animation
 * @param {() => void} props.onClose
 * @return {JSX.Element} Dialog.
 */
export default function ChangeTriggerModal({ clientId, animation, onClose }) {
	const { changeTrigger } = useDispatch(store);
	const { blockAnimator, blockName } = useSelect(
		(select) => ({
			blockAnimator: select(store).getBlockAnimator(clientId),
			blockName: select(blockEditorStore).getBlockName(clientId),
		}),
		[clientId]
	);
	const allowed = getAllowedTriggers(blockName);
	const [type, setType] = useState('');
	const effects = type ? triggerChangeEffects(animation, type) : [];

	const reasonOf = (blocker, label) =>
		({
			same: __('Current trigger', 'animando'),
			off: sprintf(
				/* translators: %s: trigger name, e.g. "On Mouse Hover". */
				__('%s is turned off for this block type.', 'animando'),
				label
			),
			full: __('This block already has its Load animation.', 'animando'),
		})[blocker];

	const effectText = {
		previous: __(
			'“Start from previous animation” becomes the default start: nothing plays before a Load animation.',
			'animando'
		),
		endless: __(
			'∞ (endless) becomes 10 repeats: this trigger can’t repeat endlessly.',
			'animando'
		),
	};

	const save = (event) => {
		event.preventDefault();
		if (!type) return;
		changeTrigger(clientId, animation.id, type);
		onClose();
	};

	return (
		<Modal
			title={__('Change trigger', 'animando')}
			onRequestClose={onClose}
			className="change-trigger-modal"
			size="small"
		>
			<form onSubmit={save}>
				<p className="description">
					{__(
						'The name and the motion stay; the trigger options start at the new trigger’s defaults.',
						'animando'
					)}
				</p>
				<fieldset className="change-trigger-choices">
					<legend className="screen-reader-text">
						{__('Trigger', 'animando')}
					</legend>
					{TRIGGER_TYPES.map((t) => {
						const { label } = EDITOR_TRIGGERS[t];
						const blocker = triggerChangeBlocker(
							blockAnimator,
							animation.id,
							t,
							allowed
						);
						const inputId = `${animation.id}-trigger-${t}`;
						const reasonId = `${inputId}-reason`;
						return (
							<div
								key={t}
								className={`change-trigger-choice${
									blocker ? ' is-disabled' : ''
								}`}
							>
								<label htmlFor={inputId}>
									<input
										id={inputId}
										type="radio"
										name={`${animation.id}-trigger`}
										value={t}
										checked={type === t}
										disabled={!!blocker}
										onChange={() => setType(t)}
										aria-describedby={
											blocker ? reasonId : undefined
										}
									/>
									{label}
								</label>
								{blocker && (
									<span
										className="change-trigger-reason"
										id={reasonId}
									>
										{reasonOf(blocker, label)}
									</span>
								)}
							</div>
						);
					})}
				</fieldset>
				{effects.length > 0 && (
					<Notice
						status="warning"
						isDismissible={false}
						className="change-trigger-effects"
					>
						<p>{__('This also changes:', 'animando')}</p>
						<ul>
							{effects.map((e) => (
								<li key={e}>{effectText[e]}</li>
							))}
						</ul>
					</Notice>
				)}
				<Flex justify="flex-end" className="modal-actions">
					<Button variant="tertiary" onClick={onClose}>
						{__('Cancel', 'animando')}
					</Button>
					<Button
						variant="primary"
						type="submit"
						disabled={!type}
						accessibleWhenDisabled
					>
						{__('Change trigger', 'animando')}
					</Button>
				</Flex>
			</form>
		</Modal>
	);
}
