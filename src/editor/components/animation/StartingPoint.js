// WP
import { __ } from '@wordpress/i18n';
import { CheckboxControl } from '@wordpress/components';
import { useDispatch } from '@wordpress/data';
// Others
import { TbFlag3 } from 'react-icons/tb';
// Block Animator
import { store, START_PANEL } from '../../store';
import { TRIGGERS } from '../../../shared/triggers';
import { listsStartValues } from '../../../shared/model/start';
import PropertyFields from '../fields/PropertyFields';
import PanelHeader from '../PanelHeader';

/**
 * "Start from…" panel: custom starting values, or (for triggers that allow
 * it) wherever the block's last animation ended. Only shown when the
 * starting point is switched on (see KeyframeList). The two exclude each
 * other (1.1.1, user): with "Last animation" ticked, the properties and
 * "Add property" are hidden; while properties are listed, the
 * "Last animation" box is (`listsStartValues()`).
 *
 * @param {Object}     props
 * @param {string}     props.clientId
 * @param {Object}     props.animation
 * @param {boolean}    props.isOpen
 * @param {() => void} props.onToggle
 * @return {JSX.Element} Panel.
 */
export default function StartingPoint({
	clientId,
	animation,
	isOpen,
	onToggle,
}) {
	const { setStartMode } = useDispatch(store);
	const mode = animation.from.mode;
	const showLast =
		TRIGGERS[animation.trigger.type].allowPreviousStart &&
		(mode === 'previous' || !listsStartValues(animation.from));

	return (
		<div
			className={`keyframe-panel start-from-keyframe ${isOpen ? 'is-selected' : ''}`}
		>
			<PanelHeader
				className="subtitle-keyframe"
				chevronPosition="right"
				icon={TbFlag3}
				isOpen={isOpen}
				onToggle={onToggle}
			>
				{__('Start from…', 'animando')}
			</PanelHeader>
			<div
				className={`keyframe-subpanel-toggle ${isOpen ? 'panel-active' : ''}`}
			>
				<div className="keyframe-subpanel-content">
					{showLast && (
						// A div, not a p: the checkbox is made of divs.
						<div className="start-last-animation">
							<CheckboxControl
								label={__('Last animation', 'animando')}
								checked={mode === 'previous'}
								onChange={(previous) =>
									setStartMode(
										clientId,
										animation.id,
										previous ? 'previous' : 'custom'
									)
								}
								className="controller-start"
								__nextHasNoMarginBottom
							/>
						</div>
					)}
					{/* Custom values are irrelevant when starting from the last animation. */}
					{mode !== 'previous' && (
						<PropertyFields
							clientId={clientId}
							animationId={animation.id}
							keyframeId={START_PANEL}
						/>
					)}
				</div>
			</div>
		</div>
	);
}
