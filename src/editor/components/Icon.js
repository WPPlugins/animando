/**
 * Tabler icon (react-icons/tb) at the sidebar's size and stroke.
 *
 * @param {Object}                         props
 * @param {import('react-icons').IconType} props.icon   Icon component, e.g. `TbKeyframe`.
 * @param {number}                         [props.size] Pixels (22, the sidebar's).
 * @return {JSX.Element} Icon.
 */
export default function Icon({ icon: TablerIcon, size = 22 }) {
	return (
		<TablerIcon
			size={size}
			strokeWidth={1}
			strokeLinejoin="miter"
			aria-hidden="true"
			focusable="false"
		/>
	);
}
