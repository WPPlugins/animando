// WP
import { __ } from '@wordpress/i18n';
import {
	PanelRow,
	SelectControl,
	Button,
	VisuallyHidden,
} from '@wordpress/components';
import { useDispatch } from '@wordpress/data';
// Others
import { TbKeyframe } from 'react-icons/tb';
// Block Animator
import { store } from '../../store';
import { EASE_OPTIONS } from '../../easeOptions';
import PropertyFields from '../fields/PropertyFields';
import FallbackNumberControl from '../fields/FallbackNumberControl';
import { DEFAULT_KEYFRAME_TIMING } from '../../../shared/model/animations';
import PanelHeader from '../PanelHeader';
import { keyframeSummary, SEPARATOR } from '../../helpers/summaries';

/**
 * One keyframe: timing (duration, delay, ease), the properties it sets,
 * and duplicate / delete. Closed, its title lists what it sets.
 *
 * @param {Object}     props
 * @param {string}     props.clientId
 * @param {string}     props.animationId
 * @param {Object}     props.keyframe
 * @param {number}     props.number      1-based position.
 * @param {boolean}    props.canDelete   More than one keyframe: any of them,
 *                                       the first too, can be deleted.
 * @param {boolean}    props.isOpen
 * @param {() => void} props.onToggle
 * @return {JSX.Element} Panel.
 */
export default function KeyframePanel({
	clientId,
	animationId,
	keyframe,
	number,
	canDelete,
	isOpen,
	onToggle,
}) {
	const { updateKeyframeTiming, duplicateKeyframe, removeKeyframe } =
		useDispatch(store);
	const setTiming = (changes) =>
		updateKeyframeTiming(clientId, animationId, keyframe.id, changes);
	// Closed: what it sets, on its own line below "Keyframe #2" (0.6.12;
	// read as "Keyframe #2 · Move Y, Opacity").
	const sets = isOpen ? '' : keyframeSummary(keyframe.values);

	return (
		<div className={`keyframe-panel ${isOpen ? 'is-selected' : ''}`}>
			<PanelHeader
				className="subtitle-keyframe"
				chevronPosition="right"
				icon={TbKeyframe}
				isOpen={isOpen}
				onToggle={onToggle}
			>
				<span className="keyframe-title">
					<span>
						{__('Keyframe', 'animando')}{' '}
						<span className="el">#{number}</span>
					</span>
					{sets && (
						<span className="keyframe-sets">
							<VisuallyHidden>{SEPARATOR}</VisuallyHidden>
							{sets}
						</span>
					)}
				</span>
			</PanelHeader>
			<div
				className={`keyframe-subpanel-toggle ${isOpen ? 'panel-active' : ''}`}
			>
				<div className="keyframe-subpanel-content">
					<div className="parameter-keyframe">
						<PanelRow className="has-cols two-cols">
							<FallbackNumberControl
								label={__('Duration', 'animando')}
								min={0}
								step={0.1}
								value={keyframe.duration}
								fallback={DEFAULT_KEYFRAME_TIMING.duration}
								placeholder={__('seconds', 'animando')}
								onChange={(duration) => setTiming({ duration })}
								__next40pxDefaultSize
								__nextHasNoMarginBottom
							/>
							<FallbackNumberControl
								label={__('Delay', 'animando')}
								min={0}
								step={0.1}
								value={keyframe.delay}
								fallback={DEFAULT_KEYFRAME_TIMING.delay}
								placeholder={__('seconds', 'animando')}
								onChange={(delay) => setTiming({ delay })}
								__next40pxDefaultSize
								__nextHasNoMarginBottom
							/>
						</PanelRow>
						<PanelRow className="has-cols">
							<SelectControl
								label={__('Easing', 'animando')}
								value={keyframe.ease}
								onChange={(ease) => setTiming({ ease })}
								options={EASE_OPTIONS}
								__next40pxDefaultSize
								__nextHasNoMarginBottom
							/>
						</PanelRow>
					</div>

					<PropertyFields
						clientId={clientId}
						animationId={animationId}
						keyframeId={keyframe.id}
					/>

					<div className="keyframes-footer">
						<PanelRow className="has-cols two-cols">
							<Button
								className="duplicate"
								onClick={() =>
									duplicateKeyframe(
										clientId,
										animationId,
										keyframe.id
									)
								}
							>
								{__('Duplicate', 'animando')}
							</Button>
							{canDelete && (
								<Button
									className="delete justify-content-end"
									onClick={() =>
										removeKeyframe(
											clientId,
											animationId,
											keyframe.id
										)
									}
								>
									{__('Delete', 'animando')}
								</Button>
							)}
						</PanelRow>
					</div>
				</div>
			</div>
		</div>
	);
}
