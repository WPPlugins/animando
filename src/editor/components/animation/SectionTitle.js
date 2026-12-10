// WP
import { useId } from '@wordpress/element';
// Block Animator
import PanelHeader from '../PanelHeader';

/**
 * Title of a collapsible section of an animation panel (Repeat, trigger
 * options): the whole title is the button (`aria-expanded`), with the same
 * chevron as the keyframe panels. While collapsed, a muted line sums up
 * the section's custom values (cut to one line; the full text in `title`
 * and in the button's description).
 *
 * @param {Object}                         props
 * @param {import('react-icons').IconType} props.icon
 * @param {string}                         props.title
 * @param {boolean}                        props.isOpen
 * @param {() => void}                     props.onToggle
 * @param {string}                         [props.summary] Custom values; '' or none: no line.
 * @return {JSX.Element} Title.
 */
export default function SectionTitle({
	icon,
	title,
	isOpen,
	onToggle,
	summary,
}) {
	const summaryId = useId();
	const showSummary = !isOpen && !!summary;
	return (
		<>
			<PanelHeader
				className="panel-title section-title"
				chevronPosition="right"
				icon={icon}
				isOpen={isOpen}
				onToggle={onToggle}
				describedBy={showSummary ? summaryId : undefined}
			>
				<span className="panel-title-text">{title}</span>
			</PanelHeader>
			{showSummary && (
				<p id={summaryId} className="section-summary" title={summary}>
					{summary}
				</p>
			)}
		</>
	);
}
