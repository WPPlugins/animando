/**
 * `block-animator/editor` store.
 *
 * Holds editor UI state; animation data lives in the `blockAnimator` block
 * attribute and is read/written through this store's selectors and
 * actions. See reducer.js, selectors.js and actions.js.
 *
 * Usage:
 *   const ba = useSelect( ( s ) => s( store ).getBlockAnimator( clientId ), [ clientId ] );
 *   const { setKeyframeValue } = useDispatch( store );
 */
import { createReduxStore, register } from '@wordpress/data';
import reducer from './reducer';
import * as selectors from './selectors';
import * as actions from './actions';
import { STORE_NAME } from './constants';

export const store = createReduxStore(STORE_NAME, {
	reducer,
	selectors,
	actions,
});

register(store);

export * from './constants';
