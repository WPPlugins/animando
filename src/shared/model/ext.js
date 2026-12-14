/**
 * Add-on data (CQ-65): a reserved field `ext` on animations and keyframes,
 * `{ [addon]: { … } }`, one object per add-on (e.g. `ext.pro`). The free
 * plugin never reads inside it and keeps it as it is: `migrate()`, every
 * model function, copy and paste, saved presets and PHP (`render.php`
 * prints it with the data). The engine ignores it. So a site where an
 * add-on was deactivated keeps the add-on's settings through edits made
 * without it.
 *
 * Pure: no WordPress code (the site uses the model too).
 */

/**
 * A copy of add-on data that shares nothing with the original (it is JSON
 * data: a block attribute).
 *
 * @param {*} ext `ext` as stored.
 * @return {*} A deep copy; undefined stays undefined.
 */
export const cloneExt = (ext) =>
	ext === undefined ? undefined : JSON.parse(JSON.stringify(ext));

/**
 * `target` with a copy of `source.ext`, when `source` has one.
 *
 * @template {Object} T
 * @param {T}      target
 * @param {Object} source Animation or keyframe.
 * @return {T} `target`, or a new object with `ext`.
 */
export const withExt = (target, source) =>
	source && 'ext' in source
		? Object.assign({}, target, { ext: cloneExt(source.ext) })
		: target;

/**
 * `[]`: an empty object after a PHP round trip.
 *
 * @param {*} v
 * @return {boolean} True for an empty array.
 */
const isEmptyList = (v) => Array.isArray(v) && v.length === 0;

/**
 * `ext` printed by PHP: an empty object becomes `[]` in a PHP round trip
 * (`parse_blocks()` → `serialize_blocks()`). Repairs `ext` itself and each
 * add-on's object, only when empty (anything else is kept as it is);
 * deeper levels are the add-on's own data.
 *
 * @param {*} ext
 * @return {*} The same value when nothing needs fixing.
 */
export const fixExt = (ext) => {
	if (!isBrokenExt(ext)) return ext;
	if (isEmptyList(ext)) return {};
	return Object.fromEntries(
		Object.entries(ext).map(([addon, data]) => [
			addon,
			isEmptyList(data) ? {} : data,
		])
	);
};

/**
 * Whether `ext` needs fixExt().
 *
 * @param {*} ext
 * @return {boolean} True if PHP turned an object into `[]`.
 */
export const isBrokenExt = (ext) =>
	isEmptyList(ext) ||
	(!!ext &&
		typeof ext === 'object' &&
		!Array.isArray(ext) &&
		Object.values(ext).some(isEmptyList));
