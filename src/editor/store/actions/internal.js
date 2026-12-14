/**
 * Editor store actions (CQ-61: split by area from actions.js, mirroring
 * shared/model; the rules in actions/index.js apply). Helpers shared by the
 * actions' files (not exported by actions/index.js, so not registered as
 * actions).
 *
 * @typedef {(api: Object) => any} Thunk Thunk action: `@wordpress/data` calls it with `{ select, dispatch, registry }`.
 */
/** @import { BlockAnimator } from '../../../shared/model/types' */
import { updateBlockAnimator } from './update';

/**
 * Turn a model function `( ba, ...args ) => ba` into an action
 * `( clientId, ...args )`.
 *
 * @param {(ba: Object, ...args: any[]) => Object} fn Function from shared/model/animations.js.
 * @return {(clientId: string, ...args: any[]) => Thunk} Action creator.
 */
export const modelAction =
	(fn) =>
	(clientId, ...args) =>
		updateBlockAnimator(clientId, (ba) => fn(ba, ...args));
