/**
 * Devices by screen width (config/schema.json `devices`, fixed widths; PHP:
 * `block_animator_device_query()`). No detection of the device itself: a
 * media query follows the width, so page caches and rotation both work.
 *
 * Any list of devices works, so a narrower setting can use the same check;
 * the site-wide "Play animations on" (0.6.10) always wins.
 */
import schema from '../../config/schema.json';

/** @type {Object<string, {min?: number, max?: number}>} */
const WIDTHS = schema.devices;

/**
 * @param {string[]} devices Device names.
 * @return {string} Media query, `(max-width: 767.98px)`; '' for none.
 */
export const deviceQuery = (devices) =>
	Object.entries(WIDTHS)
		.filter(([name]) => devices.includes(name))
		.map(([, { min, max }]) =>
			[
				min !== undefined && `(min-width: ${min}px)`,
				max !== undefined && `(max-width: ${max}px)`,
			]
				.filter(Boolean)
				.join(' and ')
		)
		.join(', ');

/**
 * @param {string[]} [devices] Device names.
 * @return {?MediaQueryList} The devices' media query; null for none.
 */
export const matchDevices = (devices) => {
	const query = deviceQuery(devices ?? []);
	return query ? window.matchMedia(query) : null;
};
