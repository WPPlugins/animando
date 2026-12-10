import { addFilter } from '@wordpress/hooks';
import { isAllowedBlock } from '../settings';
import { ATTRIBUTE } from '../store/constants';
import { savesClasses } from '../../shared/model/animations';

/**
 * Adds `block-animate--this <block id>` to the saved markup of blocks saved
 * with version 1 data: their output must stay identical to what is saved
 * (otherwise the editor reports the block as invalid). Current data saves
 * no classes: includes/render.php puts them on the block's root element on
 * the site (`savesClasses()`).
 *
 * @param {Object} props      Save props.
 * @param {Object} blockType  Block type.
 * @param {Object} attributes Block attributes.
 * @return {Object} Props with the animator classes.
 */
const addAnimatorClasses = (props, blockType, attributes) => {
	if (!isAllowedBlock(blockType.name)) return props;

	const ba = attributes[ATTRIBUTE];
	if (!ba?.id || !savesClasses(ba)) return props;

	return {
		...props,
		className:
			`${props.className || ''}  block-animate--this ${ba.id}`.trim(),
	};
};

addFilter(
	'blocks.getSaveContent.extraProps',
	'block-animator/save-classes',
	addAnimatorClasses
);
