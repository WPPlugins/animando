// WP
import { __ } from '@wordpress/i18n';

/**
 * WordPress' dismissible admin notice (the markup of "Settings saved."),
 * for the React parts of Settings (Presets, 0.6.5; Remove all animations,
 * 0.6.6).
 *
 * @param {Object}     props
 * @param {string}     props.status    `success`, `warning` or `error`.
 * @param {string}     props.message
 * @param {() => void} props.onDismiss
 * @return {JSX.Element} Notice.
 */
const AdminNotice = ({ status, message, onDismiss }) => (
	<div className={`notice notice-${status} is-dismissible ba-notice`}>
		<p>{message}</p>
		<button type="button" className="notice-dismiss" onClick={onDismiss}>
			<span className="screen-reader-text">
				{__('Dismiss this notice.', 'animando')}
			</span>
		</button>
	</div>
);

export default AdminNotice;
