/**
 * Helpers for block markup.
 */
import schema from '../../../config/schema.json';

/** Tags a block may print before its root element (shared with PHP). */
const NON_ROOT_TAGS = schema.nonRootTags;

/**
 * Attribute names of the root element of some block markup: the first
 * element that is not a <style>, <script>… Parsed in a <template>, so
 * nothing in it runs or loads.
 *
 * @param {string} html Block markup.
 * @return {string[]} Attribute names (lowercase); [] without a root element.
 */
export const getRootAttributeNames = (html) => {
	const template = document.createElement('template');
	template.innerHTML = html || '';
	const root = [...template.content.children].find(
		(el) => !NON_ROOT_TAGS.includes(el.tagName)
	);
	return root ? root.getAttributeNames() : [];
};
