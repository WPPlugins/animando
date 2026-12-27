/**
 * WordPress APIs that aren't stable yet (CQ-60), in one place, each with a
 * fallback, so a WordPress release that renames or removes one doesn't
 * break the editor:
 *
 * - `UnitControl` (`__experimentalUnitControl`, the field of Styles ›
 *   Dimensions; unchanged since WordPress 6.7): the stable name first if
 *   WordPress adds one, then the experimental one, then a plain number box
 *   with a unit select.
 * - `markNextChangeAsNotPersistent()` (`__unstableMarkNextChangeAsNotPersistent`
 *   of `core/block-editor`): a change that isn't an undo step (a duplicated
 *   block's new animator id, B2). Without it the change is an undo step,
 *   nothing worse.
 *
 * A run on each WordPress release candidate catches a change (tester).
 */
// WP
import * as components from '@wordpress/components';
import { useInstanceId } from '@wordpress/compose';

/**
 * A number with a unit select, for WordPress versions without
 * `UnitControl`: the props `UnitField` gives (`value` as "50%").
 *
 * @param {Object}                                      props
 * @param {string}                                      props.value                 Number and unit, e.g. "50%".
 * @param {Array<{value: string, label: string}>}       props.units
 * @param {string}                                      props.label
 * @param {boolean}                                     [props.hideLabelFromVision]
 * @param {number}                                      [props.min]
 * @param {number}                                      [props.max]
 * @param {number}                                      [props.step]
 * @param {string}                                      [props.className]
 * @param {(value: string) => void}                     props.onChange              The number, as text.
 * @param {(unit: string) => void}                      props.onUnitChange
 * @param {(event: import('react').FocusEvent) => void} [props.onBlur]
 * @return {JSX.Element} Field.
 */
export function FallbackUnitControl({
	value,
	units,
	label,
	hideLabelFromVision,
	min,
	max,
	step,
	className,
	onChange,
	onUnitChange,
	onBlur,
}) {
	const id = useInstanceId(FallbackUnitControl, 'ba-unit-control');
	const number = parseFloat(value);
	const unit = String(value).replace(/^[-+\d.eE]+/, '');
	return (
		<div className={['ba-unit-control-fallback', className].join(' ')}>
			<label
				htmlFor={id}
				className={
					hideLabelFromVision ? 'screen-reader-text' : undefined
				}
			>
				{label}
			</label>
			<input
				id={id}
				type="number"
				value={Number.isFinite(number) ? number : ''}
				min={min}
				max={max}
				step={step}
				onChange={(event) => onChange(event.target.value)}
				onBlur={onBlur}
			/>
			{units.length > 1 ? (
				<select
					aria-label={label}
					value={unit}
					onChange={(event) => onUnitChange(event.target.value)}
				>
					{units.map((u) => (
						<option key={u.value} value={u.value}>
							{u.label}
						</option>
					))}
				</select>
			) : (
				<span>{unit}</span>
			)}
		</div>
	);
}

/**
 * The unit field to use: WordPress' (stable name first), else the
 * fallback.
 *
 * @param {Object} [lib] `@wordpress/components` (tests give their own).
 * @return {import('react').ComponentType<any>} Component.
 */
export const pickUnitControl = (lib = components) =>
	lib.UnitControl ?? lib.__experimentalUnitControl ?? FallbackUnitControl;

export const UnitControl = pickUnitControl();

/**
 * Mark the next block-editor change as not an undo step, where WordPress
 * can (stable name first); else nothing.
 *
 * @param {Object} blockEditor `registry.dispatch( blockEditorStore )`.
 * @return {boolean} Whether it could.
 */
export const markNextChangeAsNotPersistent = (blockEditor) => {
	const mark =
		blockEditor?.markNextChangeAsNotPersistent ??
		blockEditor?.__unstableMarkNextChangeAsNotPersistent;
	if (typeof mark !== 'function') return false;
	mark();
	return true;
};
