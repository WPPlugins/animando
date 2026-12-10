/**
 * Id generation for blocks, animations and keyframes.
 *
 * Ids are short random strings with a type prefix (`ba-`, `an-`, `kf-`), so
 * they are readable in the saved markup and safe to use as CSS classes.
 * `Date.now()` is not used: two items created in the same millisecond
 * would collide.
 */

/** Prefixes per id type. */
export const ID_PREFIX = Object.freeze({
	block: 'ba',
	animation: 'an',
	keyframe: 'kf',
});

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
const LENGTH = 8; // 36^8 ≈ 2.8e12 combinations per prefix

/**
 * Random characters from `ALPHABET`, using the Web Crypto API when present.
 *
 * @param {number} length
 * @return {string} Random string.
 */
const randomString = (length) => {
	const bytes = new Uint8Array(length);
	if (globalThis.crypto?.getRandomValues) {
		globalThis.crypto.getRandomValues(bytes);
	} else {
		for (let i = 0; i < length; i++) {
			bytes[i] = Math.floor(Math.random() * 256);
		}
	}
	return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
};

/**
 * Create a new id, e.g. `an-k3j2h1x0`.
 *
 * @param {'block'|'animation'|'keyframe'} type
 * @return {string} New id.
 */
export const createId = (type) => `${ID_PREFIX[type]}-${randomString(LENGTH)}`;
