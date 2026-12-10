import { addFilter } from '@wordpress/hooks';
import { isAllowedBlock } from '../settings';
import { ATTRIBUTE } from '../store/constants';

/** Attribute added to animatable blocks: all animation data (shared/model/types.js). */
const ATTRIBUTES = {
	[ATTRIBUTE]: { type: 'object' },
};

/**
 * @param {Object} settings Block type settings.
 * @param {string} name     Block type name.
 * @return {Object} Settings with the animator attributes.
 */
const addAnimatorAttributes = (settings, name) =>
	isAllowedBlock(name)
		? {
				...settings,
				attributes: { ...settings.attributes, ...ATTRIBUTES },
			}
		: settings;

addFilter(
	'blocks.registerBlockType',
	'block-animator/attributes',
	addAnimatorAttributes
);
