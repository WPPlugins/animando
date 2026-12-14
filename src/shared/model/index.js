/**
 * Pure functions that create, read and update a block's animation data,
 * split by concern (CQ-61): factories, queries, edits, triggers, start,
 * keyframes, presets, copyPaste (internal.js: shared helpers, not exported).
 *
 * Every update function:
 * - takes the current `BlockAnimator` and returns a NEW one (never mutates),
 * - addresses animations/keyframes by id (no array indexes, no magic -1),
 * - returns the input unchanged when the target does not exist or the
 *   change is not allowed, so callers never need to guard.
 *
 * The editor store (src/editor/store/actions.js) calls these and writes the
 * result to the block attribute.
 *
 */
export * from './factories';
export * from './queries';
export * from './edits';
export * from './triggers';
export * from './start';
export * from './keyframes';
export * from './presets';
export * from './copyPaste';
