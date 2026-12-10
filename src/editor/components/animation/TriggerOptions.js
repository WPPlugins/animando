// WP
import { __, _n, sprintf } from '@wordpress/i18n';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect } from '@wordpress/element';
import { Notice } from '@wordpress/components';
// Others
import { TbBolt } from 'react-icons/tb';
// Block Animator
import { store } from '../../store';
import { EDITOR_TRIGGERS } from '../../triggers';
import {
	sameTriggerAnimations,
	targetClassName,
} from '../../../shared/triggers';
import { getBlockWrapper } from '../../helpers/canvas';
import { useBlockCheck } from '../../hooks/useBlockCheck';
import SectionTitle from './SectionTitle';
import { triggerSummary } from '../../helpers/summaries';

/**
 * Elements that open, close or switch something on click (accordions, tabs,
 * details, form fields). Plain links and buttons are not listed: animating a
 * button on click is a normal use.
 */
const OWN_CLICK_SELECTOR =
	'details, summary, input, select, textarea, [aria-expanded], [role="tab"]';

/**
 * Whether the block contains elements that react to clicks themselves.
 * Catches blocks the settings don't know (see Settings › Block Animator).
 *
 * @param {Object} block
 * @param {string} clientId
 * @return {boolean} True if found in the editor canvas.
 */
const hasOwnClickBehaviour = (block, clientId) =>
	!!getBlockWrapper(clientId)?.querySelector(OWN_CLICK_SELECTOR);

/**
 * The same-trigger warning (0.6.11): another animation of the block has
 * the same trigger on the same element.
 *
 * @param {string}   type  'click' or 'hover'.
 * @param {string[]} names The other animations' names.
 * @return {string} Text.
 */
const sameTriggerText = (type, names) => {
	const list = names.map((name) => `“${name}”`).join(', ');
	return type === 'click'
		? sprintf(
				/* translators: %s: the other animations' names, in quotes. */
				_n(
					'Another animation of this block, %s, also plays on a click of the same element: one click starts both, and only one of them plays. Choose another trigger element or trigger for one of them.',
					'Other animations of this block, %s, also play on a click of the same element: one click starts them all, and only one of them plays. Choose another trigger element or trigger for them.',
					names.length,
					'animando'
				),
				list
			)
		: sprintf(
				/* translators: %s: the other animations' names, in quotes. */
				_n(
					'Another animation of this block, %s, also plays on hover of the same element: the pointer starts both, and only one of them plays. Choose another trigger element or trigger for one of them.',
					'Other animations of this block, %s, also play on hover of the same element: the pointer starts them all, and only one of them plays. Choose another trigger element or trigger for them.',
					names.length,
					'animando'
				),
				list
			);
};

/**
 * Options of the animation's trigger, rendered by the trigger's own
 * component (see triggers/index.js). Below the Repeat section; collapsible,
 * collapsed by default (AnimationTabs keeps the state). The warnings (the
 * block's own clickable parts; the same trigger on the same element as
 * another of its animations, 0.6.11) show either way. While the
 * same-trigger warning shows, the options stay open: its fix, "Trigger
 * element", is there. The warning opens the section for good (B37): it
 * stays open once the conflict is fixed, until the user closes it.
 *
 * @param {Object}     props
 * @param {string}     props.clientId
 * @param {Object}     props.animation
 * @param {boolean}    props.isOpen
 * @param {() => void} props.onToggle
 * @param {() => void} props.onOpen
 * @return {JSX.Element} Section.
 */
export default function TriggerOptions({
	clientId,
	animation,
	isOpen,
	onToggle,
	onOpen,
}) {
	const { setTriggerOptions } = useDispatch(store);
	const { type, options } = animation.trigger;
	const { optionsTitle, Options } = EDITOR_TRIGGERS[type];
	// A string, so the panel re-renders only when the conflict changes.
	const sameTrigger = useSelect(
		(select) =>
			sameTriggerAnimations(
				animation,
				select(store).getBlockAnimator(clientId)?.animations
			)
				.map((other) => other.name)
				.join('\n'),
		[clientId, animation]
	);
	// The same-trigger warning keeps the options open, and opens the
	// section's own state, so they stay open once it's fixed (B37).
	const open = isOpen || !!sameTrigger;
	useEffect(() => {
		if (sameTrigger && !isOpen) {
			onOpen();
		}
	}, [sameTrigger, isOpen, onOpen]);
	// Only when the block itself is the trigger (no "Trigger element").
	const showClickWarning = useBlockCheck(
		clientId,
		type === 'click' && !targetClassName(options.target),
		hasOwnClickBehaviour
	);

	return (
		<div className="event-subpanel subpanel">
			<div className="event-options">
				<SectionTitle
					icon={TbBolt}
					title={optionsTitle}
					isOpen={open}
					onToggle={onToggle}
					summary={triggerSummary(animation.trigger)}
				/>
				{showClickWarning && (
					<Notice
						status="info"
						isDismissible={false}
						className="own-click-notice"
					>
						{__(
							'This block has its own clickable parts (toggles, tabs or form fields): clicking them also plays this animation.',
							'animando'
						)}
					</Notice>
				)}
				{sameTrigger && (
					<Notice
						status="warning"
						isDismissible={false}
						className="same-trigger-notice"
					>
						{sameTriggerText(type, sameTrigger.split('\n'))}
					</Notice>
				)}
				{open && (
					<div className="controller-event panel-ui-event">
						<Options
							options={options}
							onChange={(changes) =>
								setTriggerOptions(
									clientId,
									animation.id,
									changes
								)
							}
						/>
					</div>
				)}
			</div>
		</div>
	);
}
