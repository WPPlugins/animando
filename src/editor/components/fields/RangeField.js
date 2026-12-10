// Block Animator
import { PROPERTIES } from '../../../shared/properties';
import FallbackRangeControl from './FallbackRangeControl';

/**
 * One property as a slider + number input. Range, step and unit come from
 * the property schema. The label is visually hidden (the property's row
 * shows it) but read by screen readers.
 *
 * @param {Object}   props
 * @param {string}   props.property Property name.
 * @param {string}   props.label    Label.
 * @param {Object}   [props.value]  Stored `{ value, unit }` (default if unset).
 * @param {Function} props.onChange `( { value, unit } ) => void`.
 * @return {JSX.Element} Field.
 */
export default function RangeField({ property, label, value, onChange }) {
	const schema = PROPERTIES[property];
	const current = value ?? schema.default;

	return (
		<FallbackRangeControl
			label={label}
			hideLabelFromVision
			min={schema.min}
			max={schema.max}
			step={schema.step}
			value={current.value}
			fallback={schema.default.value}
			onChange={(v) => onChange({ value: v, unit: current.unit })}
			__next40pxDefaultSize
			__nextHasNoMarginBottom
		/>
	);
}
