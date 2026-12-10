/**
 * Globals the plugin's JavaScript reads (type checking only, CQ-25):
 * printed by PHP (includes/assets.php) or set by the runtime.
 */
export {};

declare global {
	interface Window {
		/** The editor's settings, printed by includes/assets.php. */
		blockAnimatorSettings?: {
			allowedBlocks?: string[];
			blockTriggers?: Record<string, string[]>;
			otherAnimationClasses?: string[];
			otherAnimationAttributes?: string[];
			disabled?: boolean;
			offBlocks?: string[];
			settingsUrl?: string;
			/** Saved presets (includes/presets.php; src/shared/savedPresets.js). */
			savedPresets?: import('../shared/savedPresets').SavedPreset[];
			/** Built-in presets hidden in Settings › Presets. */
			hiddenPresets?: string[];
			/** Whether the user may save presets (administrators). */
			canManagePresets?: boolean;
		};
		/** Settings › Presets: the page's current lists (includes/assets.php). */
		blockAnimatorPresets?: {
			saved?: import('../shared/savedPresets').SavedPreset[];
			hidden?: string[];
		};
		/** Set by the frontend runtime when it starts (motion.js). */
		blockAnimatorReady?: boolean;
	}
}
