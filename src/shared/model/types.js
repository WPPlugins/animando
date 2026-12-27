/**
 * Block Animator data model (version 2) — type definitions only.
 *
 * The whole model for one block lives in a single block attribute,
 * `blockAnimator`. Everything that changes it goes through the pure
 * functions in `./animations.js`, so the shape is defined in one place.
 *
 * Rules:
 * - No derived data is stored (no CSS class names, no block name).
 * - Animated values are `{ value, unit }`. A starting point's missing
 *   values are the property defaults in `../properties.js`; a property a
 *   keyframe leaves out passes through it (model 3, 0.6.12: rule 3,
 *   `../tracks.js`).
 * - Ids are generated (`./ids.js`); names are free-text labels.
 *
 * This file has no runtime code; it is imported only for JSDoc types.
 */

/**
 * An animated value, e.g. `{ value: -50, unit: '%' }` or `{ value: 1, unit: '' }`.
 *
 * @typedef {Object} AnimValue
 * @property {number} value Numeric amount.
 * @property {string} unit  CSS unit ('%', 'px', 'vw', 'vh', 'deg') or '' for unitless.
 */

/**
 * Values keyed by property name (see `PROPERTIES`). Sparse: only changed
 * properties are stored.
 *
 * @typedef {Object<string, AnimValue>} AnimValues
 */

/**
 * Add-on data (CQ-65): one object per add-on, keyed by its name (e.g.
 * `pro`). Reserved for add-ons: the free plugin keeps it as it is, through
 * every edit, copy and paste, saved presets and the site's data, and never
 * reads inside it; the engine ignores it (`./ext.js`).
 *
 * @typedef {Object<string, Object>} Ext
 */
/**
 * @typedef {Object} Keyframe
 * @property {string}     id       Generated id.
 * @property {number}     duration Seconds.
 * @property {number}     delay    Seconds before this keyframe starts.
 * @property {string}     ease     Ease name as stored, GSAP's names (see `EASINGS`, `easeFunction()`).
 * @property {AnimValues} values   The values this keyframe sets; the
 *                                 others pass through it (model 3).
 *                                 Older keyframes get the defaults they
 *                                 played (`migrate()`).
 * @property {Ext}        [ext]    Add-on data (CQ-65).
 */

/**
 * Where an animation starts from.
 * - `default`:  the property defaults (the block's natural position).
 * - `custom`:   `values`.
 * - `previous`: wherever the block's last played animation ended.
 *
 * @typedef {Object} StartingPoint
 * @property {'default'|'custom'|'previous'} mode   See the list above.
 * @property {AnimValues}                    values Used when mode is `custom`.
 */

/**
 * @typedef {Object} Trigger
 * @property {string} type    A key of `TRIGGERS` ('load', 'click', 'hover', …).
 * @property {Object} options Trigger-specific options (see `TRIGGERS[type].defaults`).
 */

/**
 * How an animation repeats (optional; missing = plays once). Applied by
 * `buildTimeline()`; rules per trigger in `../playback.js`.
 *
 * @typedef {Object} Playback
 * @property {number}  repeat      Extra cycles: 0–9 (2–10 plays; 10 saved
 *                                 before 1.1.0 plays as saved), or −1 = endless.
 * @property {boolean} yoyo        Back and forth (else each cycle restarts).
 * @property {number}  repeatDelay Seconds between cycles.
 */

/**
 * @typedef {Object} Animation
 * @property {string}                                       id         Generated id (`an-…`).
 * @property {string}                                       name       Label shown in the UI.
 * @property {Trigger}                                      trigger    When it plays.
 * @property {StartingPoint}                                from       Where it starts.
 * @property {Keyframe[]}                                   keyframes  At least one. `from` and `keyframes` are
 *                                                                     what PLAYS (the preset's output while
 *                                                                     `mode` is 'preset').
 * @property {Playback}                                     [playback] Repeat, yoyo, pause (optional).
 * @property {'preset'|'keyframes'}                         [mode]     Which editor tab plays on the site
 *                                                                     (missing = 'keyframes', all
 *                                                                     animations made before 0.5.0).
 * @property {{name: string, options: Object}}              [preset]   The chosen preset and
 *                                                                     its options, kept whichever tab plays.
 * @property {{from: StartingPoint, keyframes: Keyframe[]}} [manual]   The
 *                                                                     Keyframes tab, kept while the preset
 *                                                                     plays.
 * @property {Ext}                                          [ext]      Add-on data (CQ-65).
 */

/**
 * Value of the `blockAnimator` block attribute.
 *
 * @typedef {Object} BlockAnimator
 * @property {number}      version            Data format version (`MODEL_VERSION`).
 * @property {string}      id                 Stable block id, unique in the post. Used as CSS class
 *                                            on the frontend and referenced by future timelines.
 * @property {boolean}     enabled            Play on the site (was `enabledOnSite`).
 * @property {Animation[]} animations         Ordered list.
 * @property {boolean}     [startImmediately] Site data (PHP, 0.6.10): any animation gives way to another of the block.
 * @property {string[]}    [offDevices]       Site data (PHP, 0.6.10): devices that don't play.
 * @property {string}      [startStyle]       Site data (PHP, 0.6.10): the printed starting style.
 */

export {};
