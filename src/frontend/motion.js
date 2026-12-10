/**
 * Visitor preference: "reduce motion" (operating system / browser setting).
 *
 * When it is on, the player is off — exactly as if the block were "Paused":
 * no triggers are attached, and the frontend stylesheet cancels the starting
 * style PHP printed (style.scss), so blocks stay where the Gutenberg layout
 * puts them. The editor Preview is not affected.
 *
 * @return {boolean} True when the visitor prefers reduced motion.
 */
export const prefersReducedMotion = () =>
	window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Global flag read by the inline <head> script (includes/assets.php): if the
 * runtime never sets it, that script removes `html.ba-js` and the stylesheet
 * cancels the starting styles (blocks are not left off-screen/invisible).
 */
export const READY_FLAG = 'blockAnimatorReady';
