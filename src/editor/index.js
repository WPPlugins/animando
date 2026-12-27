/**
 * Block Animator — editor entry point.
 *
 * - store/       UI state + actions over the `blockAnimator` block attribute
 * - filters/     block attributes, saved classes, canvas preview
 * - sidebar/     the "Block Animator" plugin sidebar (Sidebar → BlockPanel)
 * - components/  panels and fields used by the sidebar
 * - triggers/    editor labels + options component per trigger
 * - hooks/       usePanelValues (read/write a keyframe), usePreview
 * - ../shared/   data model, properties, units, timeline engine (also used
 *                by the frontend: ../frontend/)
 *
 * Built as `build/editor.js` + `build/editor.css` (webpack.config.js),
 * loaded by includes/assets.php.
 */
// WP
import { registerPlugin } from '@wordpress/plugins';
// Block Animator
import './store';
import './filters/attributes';
import './filters/saveClasses';
import './filters/canvasPreview';
import './filters/inspectorPanel';
import './filters/transforms';
import Sidebar from './sidebar/Sidebar';
import ListViewIcons from './components/ListViewIcons';
import TransformNotices from './components/TransformNotices';
// The plugin's icon (user, 2026-11-11). Its path sets no colour: it takes
// the button's text colour (`currentColor`), so it turns white when the
// toolbar button is highlighted.
import { ReactComponent as BaIcon } from '../../assets/images/ba-icon.svg';
import './editor.scss';

registerPlugin('block-animator', {
	render: () => (
		<>
			<Sidebar />
			<ListViewIcons />
			<TransformNotices />
		</>
	),
	icon: <BaIcon width={24} height={24} fill="currentColor" />,
});
