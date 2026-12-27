// WP
import { __ } from '@wordpress/i18n';
import { addFilter } from '@wordpress/hooks';
// Block Animator
import { ATTRIBUTE } from '../store/constants';
import { createId } from '../../shared/model/ids';

/**
 * Animations kept on "Transform to" (1.1.0; spec: docs/ROADMAP.md › "Keep
 * the animations when a block is transformed", decisions of 2026-12-14).
 *
 * "Transform to" makes new blocks, without the `blockAnimator` attribute.
 * `blocks.switchToBlockType.transformedBlock` runs once per result block,
 * so the whole transform is planned once (cached per results array) and
 * each result takes its part:
 *
 * 1. A source whose data is already in the results (wrapping copies the
 *    blocks with `cloneBlock`: Group, Columns) keeps it there.
 * 2. Wrapping in a new container (Quote, Details): a source goes to the
 *    first free inner block of its own type (the user animated the
 *    paragraph, so the paragraph keeps them).
 * 3. Unwrapping (List → Paragraphs; release check 1.1.0, round 1): each
 *    inner block (list item) whose animations it has goes to the result it
 *    became, one to one. The source's own animations go to the first
 *    result, unless that one already has its inner block's: those are
 *    kept, the source's are not (snackbar "not kept").
 * 4. Into new child blocks (Paragraphs → List): source N → child N (list
 *    item N); a single source → the first child.
 * 5. Otherwise the results replace the sources:
 *    - one-to-one and N-to-N: source N → result N;
 *    - one-to-many: the first result only (nothing is lost, so no notice);
 *    - many-to-one: the first source that has animations; if others had
 *      some, a snackbar says they weren't kept (never merged);
 *    - many-to-fewer: source N → result N; a source past the last result
 *      isn't kept (the same snackbar).
 *
 * Only data with animations is carried, never the on/off switch alone.
 *
 * Kept animations get new ids. The block id stays (the source is
 * replaced). A target type that's off in Settings keeps the data, as any
 * block whose type is turned off (the attribute is registered in PHP for
 * every block that isn't hard-denied, B30).
 *
 * The snackbar is not shown here: the block switcher also runs transforms
 * for its previews. It waits until the result is in the editor
 * (`takeTransformNotices()`, TransformNotices.js).
 */

/** Snackbar texts. */
export const NOTICES = {
	/** Many-to-one: other blocks had animations too. */
	notKept: () =>
		__('Animations from other blocks were not kept.', 'animando'),
	/** Wrapping without an inner block of the source's type. */
	dropped: () =>
		__('The transformed block’s animations were not kept.', 'animando'),
	/** Ungroup of a block that had animations (TransformNotices.js). */
	ungrouped: () => __('The group’s animations were removed.', 'animando'),
};

/**
 * @param {Object} block
 * @return {Object|undefined} Its stored animator data.
 */
const dataOf = (block) => block?.attributes?.[ATTRIBUTE];

/**
 * @param {Object|undefined} data
 * @return {boolean} It has at least one animation.
 */
const hasAnimations = (data) =>
	Array.isArray(data?.animations) && data.animations.length > 0;

/**
 * The data with new animation ids.
 *
 * @param {Object} data
 * @return {Object} Copy.
 */
const withNewIds = (data) =>
	Array.isArray(data.animations)
		? {
				...data,
				animations: data.animations.map((animation) => ({
					...animation,
					id: createId('animation'),
				})),
			}
		: data;

/**
 * Every block below `block` (not itself), in document order, with its
 * path of inner-block indexes.
 *
 * @param {Object}   block
 * @param {number[]} [path]
 * @return {{block: Object, path: number[]}[]} Descendants.
 */
const descendants = (block, path = []) =>
	(block.innerBlocks ?? []).flatMap((inner, i) => [
		{ block: inner, path: [...path, i] },
		...descendants(inner, [...path, i]),
	]);

/**
 * The inner blocks of `source` that became the results, one each, in
 * document order (List → Paragraphs: the list items, nested ones too, as
 * core flattens them): the first block type among its descendants with as
 * many blocks as there are results. Null when none matches.
 *
 * @param {Object} source
 * @param {number} count  Results.
 * @return {?Object[]} Blocks, or null.
 */
const itemsBecomingResults = (source, count) => {
	const byType = new Map();
	for (const { block } of descendants(source)) {
		byType.set(block.name, [...(byType.get(block.name) ?? []), block]);
	}
	return (
		[...byType.values()].find((blocks) => blocks.length === count) ?? null
	);
};

/**
 * Plan a transform: which data goes where, and the notice. Only data with
 * animations is carried: never the on/off switch alone (release check
 * 1.1.0, round 1).
 *
 * @param {Object[]} sources
 * @param {Object[]} results
 * @return {{assign: {index: number, path: number[], data: Object}[], notice: ?string}} Plan.
 */
export const planTransform = (sources, results) => {
	const assign = [];
	const carried = new Set(
		results
			.flatMap((r) => [r, ...descendants(r).map((d) => d.block)])
			.map((b) => dataOf(b)?.id)
			.filter(Boolean)
	);
	const toCarry = (data) => hasAnimations(data) && !carried.has(data.id);
	const pending = sources
		.map((source, i) => ({ source, i, data: dataOf(source) }))
		.filter(({ data }) => toCarry(data));

	const sourceTypes = new Set(sources.map((s) => s.name));
	const inner = results.flatMap((result, index) =>
		descendants(result).map((d) => ({ ...d, index }))
	);
	const isWrapping = inner.some(({ block }) => sourceTypes.has(block.name));

	// Unwrapping (List → Paragraphs): each inner block's animations to the
	// result it became.
	const items =
		!isWrapping && sources.length === 1
			? itemsBecomingResults(sources[0], results.length)
			: null;
	const fromItems = (items ?? [])
		.map((item, index) => ({ index, path: [], data: dataOf(item) }))
		.filter(({ data }) => toCarry(data));

	if (!pending.length && !fromItems.length) return { assign, notice: null };

	let notice = null;
	if (isWrapping) {
		const used = new Set();
		for (const { source, data } of pending) {
			const slot = inner.find(
				(d) =>
					!used.has(d) &&
					d.block.name === source.name &&
					!dataOf(d.block)
			);
			if (slot) {
				used.add(slot);
				assign.push({ index: slot.index, path: slot.path, data });
			} else {
				notice = NOTICES.dropped();
			}
		}
		return { assign, notice };
	}

	if (items) {
		// The source's own animations to the first result, unless its first
		// inner block's are there: those are kept, the source's are not.
		assign.push(...fromItems);
		if (pending.length) {
			if (fromItems.some((a) => a.index === 0)) {
				notice = NOTICES.notKept();
			} else {
				assign.push({ index: 0, path: [], data: pending[0].data });
			}
		}
		return { assign, notice };
	}

	// Into new child blocks (Paragraphs → List): one result whose inner
	// blocks are all of one other type: source N → child N; a single
	// source (a paragraph split at its line breaks) → the first child.
	const children = results.length === 1 ? (results[0].innerBlocks ?? []) : [];
	const intoChildren =
		children.length > 0 &&
		children.every((c) => c.name === children[0].name && !dataOf(c)) &&
		(children.length === sources.length || sources.length === 1);
	if (intoChildren) {
		for (const { i, data } of pending) {
			assign.push({ index: 0, path: [i], data });
		}
		return { assign, notice };
	}

	if (sources.length === 1) {
		// One-to-one, one-to-many: the first result.
		assign.push({ index: 0, path: [], data: pending[0].data });
		return { assign, notice };
	}
	if (results.length === 1) {
		// Many-to-one: the first source that has animations.
		const [first, ...others] = pending;
		assign.push({ index: 0, path: [], data: first.data });
		return { assign, notice: others.length ? NOTICES.notKept() : null };
	}
	// N-to-N: source N → result N. Many-to-fewer: the same, and a source
	// past the last result is not kept.
	for (const { i, data } of pending) {
		if (i < results.length) {
			assign.push({ index: i, path: [], data });
		} else {
			notice = NOTICES.notKept();
		}
	}
	return { assign, notice };
};

/** Plans by results array (the filter runs once per result). */
const plans = new WeakMap();

/** Notices waiting for their result block to be in the editor. */
const waiting = new Map();
const MAX_WAITING = 20;

/**
 * The notices whose result block is now in the editor (each once).
 *
 * @param {(clientId: string) => boolean} exists
 * @return {string[]} Notice texts.
 */
export const takeTransformNotices = (exists) => {
	const due = [];
	for (const [clientId, notice] of waiting) {
		if (exists(clientId)) {
			due.push(notice);
			waiting.delete(clientId);
		}
	}
	return due;
};

/** @return {string[]} The client ids with a waiting notice. */
export const waitingNoticeIds = () => [...waiting.keys()];

/**
 * Set `data` on the block at `path` under `block` (immutably).
 *
 * @param {Object}   block
 * @param {number[]} path
 * @param {Object}   data
 * @return {Object} New block.
 */
const setAt = (block, path, data) => {
	if (!path.length) {
		return {
			...block,
			attributes: { ...block.attributes, [ATTRIBUTE]: data },
		};
	}
	const [i, ...rest] = path;
	const innerBlocks = [...block.innerBlocks];
	innerBlocks[i] = setAt(innerBlocks[i], rest, data);
	return { ...block, innerBlocks };
};

/**
 * `blocks.switchToBlockType.transformedBlock`.
 *
 * @param {Object}   result
 * @param {Object[]} sources
 * @param {number}   index
 * @param {Object[]} results
 * @return {Object} The result, with the animations it takes.
 */
export const carryAnimations = (result, sources, index, results) => {
	if (!Array.isArray(sources) || !Array.isArray(results)) return result;
	let plan = plans.get(results);
	if (!plan) {
		const { assign, notice } = planTransform(sources, results);
		plan = {
			assign: assign.map((a) => ({ ...a, data: withNewIds(a.data) })),
		};
		plans.set(results, plan);
		const key = results[0]?.clientId;
		if (notice && key) {
			waiting.set(key, notice);
			if (waiting.size > MAX_WAITING) {
				waiting.delete(waiting.keys().next().value);
			}
		}
	}
	return plan.assign
		.filter((a) => a.index === index)
		.reduce((block, a) => setAt(block, a.path, a.data), result);
};

addFilter(
	'blocks.switchToBlockType.transformedBlock',
	'block-animator/transforms',
	carryAnimations
);
