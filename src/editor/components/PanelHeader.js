// WP
import { Button } from '@wordpress/components';
import { chevronDown, chevronUp } from '@wordpress/icons';
// Block Animator
import Icon from './Icon';

/**
 * Header button of a collapsible panel: chevron, optional icon, title.
 *
 * @param {Object}                         props
 * @param {boolean}                        props.isOpen
 * @param {() => void}                     props.onToggle
 * @param {string}                         props.className
 * @param {'left'|'right'}                 [props.chevronPosition] 'left' (default) or 'right'.
 * @param {import('react-icons').IconType} [props.icon]            Tabler icon before the title.
 * @param {import('react').ReactNode}      props.children          Title.
 * @param {string}                         [props.describedBy]     Id of an element that describes the button (`aria-describedby`).
 * @return {JSX.Element} Button.
 */
export default function PanelHeader({
	isOpen,
	onToggle,
	className,
	chevronPosition = 'left',
	icon,
	children,
	describedBy,
}) {
	return (
		<Button
			className={className}
			icon={isOpen ? chevronUp : chevronDown}
			iconPosition={chevronPosition}
			onClick={onToggle}
			aria-expanded={isOpen}
			aria-describedby={describedBy}
		>
			{icon ? (
				<span className="text-icon-button">
					<Icon icon={icon} />
					{children}
				</span>
			) : (
				children
			)}
		</Button>
	);
}
