/**
 * Whether an animation plays anything (0.6.5). Kept apart from
 * animations.js so the frontend can use it without the preset library.
 *
 * @typedef {import('./types').Animation} Animation
 */

/**
 * An animation in the Presets tab with no preset chosen yet ("Select a
 * preset", 0.6.5): it plays nothing. PHP prints no start style and no site
 * data for it (includes/render.php), the frontend skips it, Preview is off.
 *
 * @param {Animation} anim
 * @return {boolean} True when it waits for a preset.
 */
export const hasNoPreset = (anim) => anim?.mode === 'preset' && !anim.preset;

/**
 * Whether an animation plays (on the site, in Preview).
 *
 * @param {Animation} anim
 * @return {boolean} True unless it waits for a preset.
 */
export const isPlayable = (anim) => !!anim && !hasNoPreset(anim);
