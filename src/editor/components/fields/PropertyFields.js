// WP
import { __, sprintf } from '@wordpress/i18n';
import { Button, Dropdown, MenuGroup, MenuItem } from '@wordpress/components';
import { useRegistry } from '@wordpress/data';
// Others
import {
	TbArrowsHorizontal,
	TbArrowsVertical,
	TbRotate2,
	TbRotate360,
	TbResize,
	TbProgress,
	TbBlur,
	TbPlus,
	TbX,
} from 'react-icons/tb';
// Block Animator
import { PROPERTIES } from '../../../shared/properties';
import { setsProperty } from '../../../shared/tracks';
import { store, START_PANEL } from '../../store';
import { usePanelValues } from '../../hooks/usePanelValues';
import { useCanvasSize } from '../../hooks/useCanvasSize';
import { PROPERTY_ORDER, propertyLabel } from '../../propertyLabels';
import UnitField from './UnitField';
import RangeField from './RangeField';

/** Property name → icon. */
const ICONS = {
	x: TbArrowsHorizontal,
	y: TbArrowsVertical,
	rotation: TbRotate2,
	rotationX: TbRotate360,
	rotationY: TbRotate360,
	scale: TbResize,
	opacity: TbProgress,
	blur: TbBlur,
};

/**
 * Whether a property has a unit (Size and Opacity have none: a number box
 * and a slider).
 *
 * @param {string} key
 * @return {boolean} True with a unit.
 */
const hasUnit = (key) => PROPERTIES[key].units.some((unit) => unit !== '');

/**
 * The properties a keyframe (or the starting point) sets, 0.6.12: one row
 * per added property, with × to remove it, and "Add property" offering the
 * others. A property a keyframe doesn't set passes through it (rule 3); one
 * the starting point doesn't set is at its default. An added property
 * starts at the value it has there (in a keyframe, the one it passes
 * through, converted with the block measured in the canvas), so adding it
 * doesn't move the block; removing it is the reset.
 *
 * @param {Object} props
 * @param {string} props.clientId
 * @param {string} props.animationId
 * @param {string} props.keyframeId  Keyframe id or `START_PANEL`.
 * @return {JSX.Element} Fields.
 */
export default function PropertyFields({ clientId, animationId, keyframeId }) {
	const { values, setValue, addValue, removeValue } = usePanelValues(
		clientId,
		animationId,
		keyframeId
	);
	// @wordpress/data types useRegistry() as a bare Function.
	const registry = /** @type {any} */ (useRegistry());
	// For unit conversions: measured once here, not by each field (CQ-57).
	const canvasSize = useCanvasSize(clientId);
	const added = PROPERTY_ORDER.filter((key) => setsProperty(values, key));
	const available = PROPERTY_ORDER.filter((key) => !added.includes(key));

	/** @param {string} key */
	const add = (key) => {
		const shown =
			keyframeId === START_PANEL
				? null
				: registry
						.select(store)
						.getKeyframeShownValues(
							clientId,
							animationId,
							keyframeId,
							canvasSize
						);
		addValue(key, shown?.[key] ?? PROPERTIES[key].default);
	};

	return (
		<div className="ui-fields">
			{!added.length && (
				<p className="no-properties">
					{keyframeId === START_PANEL
						? __(
								'Every property starts at its default. Add the ones the animation starts from.',
								'animando'
							)
						: __(
								'This keyframe sets nothing: the block passes through it. Add the properties it sets.',
								'animando'
							)}
				</p>
			)}
			{added.map((key) => {
				const label = propertyLabel(key);
				const Icon = ICONS[key];
				const onChange = (v) => setValue(key, v);
				return (
					<div
						key={key}
						className={`ui-property property-${key}`}
						role="group"
						aria-label={label}
					>
						<div className="ui-property-header">
							<span className="text-icon-button">
								{Icon && <Icon size={22} strokeWidth={1} />}
								<span>{label}</span>
							</span>
							<Button
								className="ba-remove-property"
								icon={<TbX size={16} />}
								size="small"
								label={sprintf(
									// translators: %s: a property, e.g. "Move X".
									__('Remove %s', 'animando'),
									label
								)}
								onClick={() => removeValue(key)}
							/>
						</div>
						<div className={`fields-wrapper fields-${key}`}>
							{hasUnit(key) ? (
								<UnitField
									canvasSize={canvasSize}
									property={key}
									label={label}
									value={values[key]}
									onChange={onChange}
								/>
							) : (
								<RangeField
									property={key}
									label={label}
									value={values[key]}
									onChange={onChange}
								/>
							)}
						</div>
					</div>
				);
			})}
			{available.length > 0 && (
				<Dropdown
					className="add-property"
					contentClassName="ba-add-property-menu"
					popoverProps={{ placement: 'bottom-start' }}
					renderToggle={({ isOpen, onToggle }) => (
						<Button
							className="ba-add-property-button"
							variant="secondary"
							icon={<TbPlus size={18} />}
							onClick={onToggle}
							aria-expanded={isOpen}
							__next40pxDefaultSize
						>
							{__('Add property', 'animando')}
						</Button>
					)}
					renderContent={({ onClose }) => (
						<MenuGroup label={__('Add property', 'animando')}>
							{available.map((key) => {
								const Icon = ICONS[key];
								return (
									<MenuItem
										key={key}
										icon={
											Icon ? (
												<Icon
													size={20}
													strokeWidth={1}
												/>
											) : undefined
										}
										iconPosition="left"
										onClick={() => {
											add(key);
											onClose();
										}}
									>
										{propertyLabel(key)}
									</MenuItem>
								);
							})}
						</MenuGroup>
					)}
				/>
			)}
		</div>
	);
}
