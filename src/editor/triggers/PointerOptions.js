// WP
import { __ } from '@wordpress/i18n';
import { CheckboxControl, TextControl, Tooltip } from '@wordpress/components';
// Block Animator
import { targetClassName } from '../../shared/triggers';

/**
 * Options of pointer triggers ("click", "hover"): which element triggers
 * the animation, and whether repeated triggers replay it.
 *
 * @param {Object}   props
 * @param {Object}   props.options  `{ target, once }` (hover's `whileOver`
 *                                  is in the Playback row).
 * @param {Function} props.onChange `( changes ) => void`.
 * @return {JSX.Element} Options.
 */
export default function PointerOptions({ options, onChange }) {
	return (
		<>
			<div className="panel-field">
				<Tooltip
					text={__(
						"Leave empty to trigger the animation from this block. Or enter a class from another block's Advanced panel > Additional CSS Class(es).",
						'animando'
					)}
				>
					<TextControl
						label={__('Trigger element', 'animando')}
						placeholder="css-class"
						value={options.target ?? ''}
						onChange={(target) => onChange({ target })}
						className="controller-element"
						help={
							targetClassName(options.target) === null &&
							__(
								'Not one class name: ignored, this block triggers the animation. Enter a single class, without spaces or commas.',
								'animando'
							)
						}
						__nextHasNoMarginBottom
						__next40pxDefaultSize
					/>
				</Tooltip>
			</div>
			<div className="panel-field">
				<Tooltip
					text={__(
						'Repeated triggers of the same event won’t replay the animation.',
						'animando'
					)}
				>
					<CheckboxControl
						label={__('Play only once', 'animando')}
						checked={!!options.once}
						onChange={(once) => onChange({ once })}
						className="controller-element"
						__nextHasNoMarginBottom
						help={__(
							'Replays only after another animation on this block has played.',
							'animando'
						)}
					/>
				</Tooltip>
			</div>
		</>
	);
}
