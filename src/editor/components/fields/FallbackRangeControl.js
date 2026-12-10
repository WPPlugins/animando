// WP
import { RangeControl } from '@wordpress/components';
// Block Animator
import { useNumberInput } from '../../hooks/useNumberInput';

/**
 * @typedef {Object} FallbackProps
 * @property {number}              value    Saved number.
 * @property {number}              fallback The field's default.
 * @property {(n: number) => void} onChange Called with the new number.
 */

/**
 * WordPress' RangeControl (slider + number box, no Reset button) whose
 * number box, left empty, falls back to `fallback` when it loses focus
 * (useNumberInput). RangeControl saves nothing for an empty box, so before
 * this the box showed empty while the animation kept the last number.
 *
 * Other props go to the WordPress control.
 *
 * @param {FallbackProps & Object<string, *>} props
 * @return {JSX.Element} Field.
 */
export default function FallbackRangeControl({
	value,
	fallback,
	onChange,
	...props
}) {
	const { onBlur, key } = useNumberInput({ value, fallback, onChange });
	return (
		<div
			className="ba-range-field"
			onBlur={(event) => {
				const { target } = event;
				if (
					target instanceof HTMLInputElement &&
					target.type === 'number'
				)
					onBlur(target.value);
			}}
		>
			<RangeControl
				key={key}
				{...props}
				value={value}
				withInputField
				allowReset={false}
				onChange={(v) => {
					if (Number.isFinite(v)) onChange(v);
				}}
			/>
		</div>
	);
}
