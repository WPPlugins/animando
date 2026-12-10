/**
 * Store constants.
 */

/** Store name, used with `useSelect` / `useDispatch` / `select()`. */
export const STORE_NAME = 'block-animator/editor';

/** Block attribute that holds the animation data (see shared/model/types.js). */
export const ATTRIBUTE = 'blockAnimator';

/**
 * Pseudo keyframe id for the "Start from…" panel, so the starting point can
 * be the active panel like any keyframe.
 */
export const START_PANEL = 'from';

/** Shared empty values object (stable reference for `useSelect`). */
export const NO_VALUES = Object.freeze({});
