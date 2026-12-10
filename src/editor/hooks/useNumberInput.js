// WP
import { useState } from '@wordpress/element';

/**
 * The number in a number box, or null when it is empty or not a number.
 *
 * @param {string|number} text What the box holds.
 * @return {number|null} Number.
 */
export const parseNumberInput = (text) => {
	if (typeof text === 'number') {
		return Number.isFinite(text) ? text : null;
	}
	const trimmed = String(text ?? '').trim();
	if (trimmed === '') return null;
	const number = Number(trimmed);
	return Number.isFinite(number) ? number : null;
};

/**
 * A number box that falls back to its own default (the property's, the
 * keyframe's, the preset's…) when it is left empty. While typing, only a
 * number is saved, so the box can be cleared and a new number typed; when
 * the box loses focus empty (or not a number), the default is saved and
 * shown.
 *
 * - A `TextControl type="number"`: `value={ text }`, `onChange={ onTextChange }`,
 *   `onBlur={ ( e ) => onBlur( e.target.value ) }`.
 * - A `RangeControl` (FallbackRangeControl): it saves numbers itself and
 *   nothing for an empty box; `onBlur` on its number box saves the default,
 *   `key` redraws it so the box shows it.
 *
 * @param {Object}              args
 * @param {number}              args.value    Saved number.
 * @param {number}              args.fallback The field's default.
 * @param {(n: number) => void} args.onChange
 * @return {{text: (string|number), onTextChange: (next: string) => void, onBlur: (text: string) => void, key: number}} Props.
 */
export function useNumberInput({ value, fallback, onChange }) {
	// What the box holds while it is being edited; null: show `value`.
	const [text, setText] = useState(null);
	const [version, setVersion] = useState(0);
	return {
		text: text ?? value ?? '',
		onTextChange: (next) => {
			setText(next);
			const number = parseNumberInput(next);
			if (number !== null) onChange(number);
		},
		onBlur: (current) => {
			if (parseNumberInput(current) === null) {
				onChange(fallback);
				setVersion((v) => v + 1);
			}
			setText(null);
		},
		key: version,
	};
}
