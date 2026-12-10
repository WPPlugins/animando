/**
 * Reads the animation data PHP prints on each animated block
 * (`data-block-animator`, includes/render.php). Only blocks set to play on
 * the site get the attribute.
 */
import { migrate } from '../shared/model/migrate';
import { isPlayable } from '../shared/model/playable';

/** Selector of every block with animation data. */
export const DATA_SELECTOR = '[data-block-animator]';

/**
 * @param {HTMLElement} element Block element.
 * @return {import('../shared/model/types').BlockAnimator|null} Data, or null
 *         when missing or malformed (the block then stays static). An
 *         animation waiting for a preset (0.6.5; PHP leaves it out) is
 *         skipped.
 */
export function readBlockData(element) {
	try {
		const data = migrate(JSON.parse(element.dataset.blockAnimator));
		return data && Array.isArray(data.animations)
			? { ...data, animations: data.animations.filter(isPlayable) }
			: data;
	} catch {
		return null;
	}
}
