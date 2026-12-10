// WP
import {
	RangeControl,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- The field of Styles › Dimensions (Padding, Margin); unchanged since WordPress 6.7.
	__experimentalUnitControl as UnitControl,
} from '@wordpress/components';
// Block Animator
import { PROPERTIES } from '../../../shared/properties';
import { convertValue } from '../../../shared/units';
import { measureCanvas } from '../../helpers/canvas';
import { useNumberInput, parseNumberInput } from '../../hooks/useNumberInput';

/**
 * A property with a unit (0.6.12, the user's UI round): the number with
 * the unit inside (`UnitControl`, as Styles › Dimensions › Padding), next to
 * a slider, as Styles' custom value. Each property offers its own units
 * (Move X: %, px, vw; Move Y: %, px, vh; the rotations: deg; Blur: px; one
 * unit shows as a label). Changing the unit converts the value, with the
 * block measured in the canvas, so the block stays where it is. An empty
 * box falls back to the default when it loses focus.
 *
 * @param {Object}   props
 * @param {string}   props.clientId Block (for the conversion's sizes).
 * @param {string}   props.property Property name.
 * @param {string}   props.label    Label (visually hidden: the row shows it).
 * @param {Object}   [props.value]  Stored `{ value, unit }` (default if unset).
 * @param {Function} props.onChange `( { value, unit } ) => void`.
 * @return {JSX.Element} Field.
 */
export default function UnitField({
	clientId,
	property,
	label,
	value,
	onChange,
}) {
	const schema = PROPERTIES[property];
	const current = value ?? schema.default;
	const setNumber = (n) => {
		if (n !== current.value) onChange({ value: n, unit: current.unit });
	};
	const { onBlur, key } = useNumberInput({
		value: current.value,
		fallback: schema.default.value,
		onChange: setNumber,
	});
	const px = current.unit === 'px' && schema.pxLimit;
	const units = schema.units.map((unit) => ({ value: unit, label: unit }));

	return (
		<div className="ba-unit-field">
			<UnitControl
				key={key}
				className="ba-unit-field-input"
				label={label}
				hideLabelFromVision
				value={`${current.value}${current.unit}`}
				units={units}
				min={px ? -schema.pxLimit : schema.min}
				max={px ? schema.pxLimit : schema.max}
				step={schema.step}
				// The number only; a unit switch converts (onUnitChange).
				onChange={(next) => {
					const n = parseNumberInput(parseFloat(next));
					if (n !== null) setNumber(n);
				}}
				onUnitChange={(unit) => {
					if (unit !== current.unit) {
						onChange(
							convertValue(
								property,
								current,
								unit,
								measureCanvas(clientId)
							)
						);
					}
				}}
				// UnitControl gives onBlur to its unit select too: only the
				// number box falls back (the select's value is a unit).
				onBlur={(event) => {
					const { target } = event;
					if (
						target instanceof HTMLInputElement &&
						target.type === 'number'
					)
						onBlur(target.value);
				}}
				__next40pxDefaultSize
			/>
			<RangeControl
				className="ba-unit-field-range"
				label={label}
				hideLabelFromVision
				withInputField={false}
				min={schema.min}
				max={schema.max}
				step={schema.step}
				value={current.value}
				onChange={(n) => {
					if (Number.isFinite(n)) setNumber(n);
				}}
				__next40pxDefaultSize
				__nextHasNoMarginBottom
			/>
		</div>
	);
}
