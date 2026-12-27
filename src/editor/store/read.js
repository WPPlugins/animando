/**
 * The editor's view of a stored `blockAnimator` attribute: `migrate()`,
 * then animations whose saved preset was deleted shown as keyframe
 * animations (0.6.5, `keepDeletedPresetsAsKeyframes()`), and more repeats
 * than can be chosen shown as the most (10 repeats saved before 1.1.0 show
 * as 10×, `limitRepeats()`; release check 1.1.0, round 3).
 *
 * A read-time view, like the v3 migration (CQ-58): showing a block writes
 * nothing (it made the post unsaved, with an undo step and no edit). The
 * view is stored with the block's next real edit (`updateBlockAnimator`
 * starts from it).
 *
 * The same stored value gives the same result object (selectors read it
 * on every render).
 */
/** @import { BlockAnimator } from '../../shared/model/types' */
import { migrate } from '../../shared/model/migrate';
import {
	keepDeletedPresetsAsKeyframes,
	limitRepeats,
} from '../../shared/model/animations';

/** Views by migrated value. */
const views = new WeakMap();

/**
 * @param {Object|null|undefined} stored The attribute as stored.
 * @return {BlockAnimator|null} The block's data as the editor shows it.
 */
export const readBlockAnimator = (stored) => {
	const migrated = migrate(stored);
	if (!migrated) return null;
	if (!views.has(migrated)) {
		views.set(
			migrated,
			limitRepeats(keepDeletedPresetsAsKeyframes(migrated))
		);
	}
	return views.get(migrated);
};
