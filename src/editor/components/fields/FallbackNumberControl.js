// WP
import { TextControl } from '@wordpress/components';
// Block Animator
import { useNumberInput } from '../../hooks/useNumberInput';

/**
 * @typedef {Object} FallbackProps
 * @property {number}              value    Saved number.
 * @property {number}              fallback The field's default.
 * @property {(n: number) => void} onChange Called with the new number.
 */

/**
 * A number box (TextControl type="number") that, left empty, falls back to
 * `fallback` when it loses focus (useNumberInput). Before, an emptied box
 * saved 0 at once: an emptied Duration made the keyframe jump.
 *
 * Other props go to the WordPress control.
 *
 * @param {FallbackProps & Object<string, *>} props
 * @return {JSX.Element} Field.
 */
export default function FallbackNumberControl({
	value,
	fallback,
	onChange,
	...props
}) {
	const { text, onTextChange, onBlur, key } = useNumberInput({
		value,
		fallback,
		onChange,
	});
	return (
		<TextControl
			key={key}
			{...props}
			type="number"
			value={text}
			onChange={onTextChange}
			onBlur={(event) => onBlur(event.target.value)}
		/>
	);
}
