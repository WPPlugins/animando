/**
 * Editor store actions (CQ-61: split by area from actions.js, mirroring
 * shared/model; the rules in actions/index.js apply). The starting point
 * ("Start from…").
 */
/** @import { BlockAnimator } from '../../../shared/model/types' */
/** @import { Thunk } from './internal' */
import * as model from '../../../shared/model/animations';
import { START_PANEL } from '../constants';
import { setActiveKeyframe } from './ui';
import { modelAction } from './internal';

export const setStartMode = modelAction(model.setStartMode);

export const setStartValue = modelAction(model.setStartValue);

export const addStartValue = modelAction(model.addStartValue);

export const removeStartValue = modelAction(model.removeStartValue);

/**
 * Open "Start from…" and switch the starting point on/off
 * (`custom` ⇄ `default`).
 *
 * @param {string}  clientId
 * @param {string}  animationId
 * @param {boolean} on
 * @return {Thunk} Thunk.
 */
export const toggleStartingPoint =
	(clientId, animationId, on) =>
	({ dispatch }) => {
		dispatch(
			setStartMode(clientId, animationId, on ? 'custom' : 'default')
		);
		dispatch(setActiveKeyframe(on ? START_PANEL : null));
	};
