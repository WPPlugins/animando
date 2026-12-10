// WP
import { useSelect, useDispatch } from '@wordpress/data';
// Block Animator
import { store, START_PANEL, NO_VALUES } from '../store';

/**
 * Read/write the animated values of one panel: a keyframe, or the starting
 * point when `keyframeId === START_PANEL`. Fields don't need to know which.
 *
 * @param {string} clientId
 * @param {string} animationId
 * @param {string} keyframeId  Keyframe id or `START_PANEL`.
 * @return {{values: Object, setValue: Function, addValue: Function, removeValue: Function}}
 *         Sparse values, a setter `( key, { value, unit } ) => void`,
 *         `addValue` with the same arguments for "Add property" (0.6.12:
 *         at the start it also adds the property to the first keyframe at
 *         its default, `addStartValue()`), and `( key ) => void` to remove
 *         one (a keyframe passes it through, the starting point is at its
 *         default).
 */
export function usePanelValues(clientId, animationId, keyframeId) {
	const values = useSelect(
		(select) =>
			select(store).getPanelValues(clientId, animationId, keyframeId) ??
			NO_VALUES,
		[clientId, animationId, keyframeId]
	);
	const {
		setStartValue,
		addStartValue,
		setKeyframeValue,
		removeStartValue,
		removeKeyframeValue,
	} = useDispatch(store);

	const setValue = (key, value) =>
		keyframeId === START_PANEL
			? setStartValue(clientId, animationId, key, value)
			: setKeyframeValue(clientId, animationId, keyframeId, key, value);

	const addValue = (key, value) =>
		keyframeId === START_PANEL
			? addStartValue(clientId, animationId, key, value)
			: setKeyframeValue(clientId, animationId, keyframeId, key, value);

	const removeValue = (key) =>
		keyframeId === START_PANEL
			? removeStartValue(clientId, animationId, key)
			: removeKeyframeValue(clientId, animationId, keyframeId, key);

	return { values, setValue, addValue, removeValue };
}
