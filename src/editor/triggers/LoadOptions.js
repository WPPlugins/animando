// WP
import { __ } from '@wordpress/i18n';
import { CheckboxControl } from '@wordpress/components';

/**
 * Options of the "load" trigger.
 *
 * @param {Object}   props
 * @param {Object}   props.options  `{ onView }`.
 * @param {Function} props.onChange `( changes ) => void`.
 * @return {JSX.Element} Options.
 */
export default function LoadOptions({ options, onChange }) {
	return (
		<div className="panel-field">
			<CheckboxControl
				label={__('Animate on view', 'animando')}
				checked={!!options.onView}
				onChange={(onView) => onChange({ onView })}
				className="controller-element"
				__nextHasNoMarginBottom
			/>
		</div>
	);
}
