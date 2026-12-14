/**
 * Actions, split by area (CQ-61): ui, update, edits, triggers, start,
 * keyframes, presets, copyPaste, integrity (internal.js: shared helpers,
 * not exported, so not registered as actions).
 *
 * - Plain actions change UI state (open panels, cache).
 * - Thunks change animation data: they read the block attribute, apply a
 *   pure function from `shared/model/animations.js`, and write the result
 *   back with `updateBlockAttributes` (so it is saved with the post and
 *   undoable like any block edit).
 */
export * from './ui';
export * from './update';
export * from './edits';
export * from './triggers';
export * from './start';
export * from './keyframes';
export * from './presets';
export * from './copyPaste';
export * from './integrity';
