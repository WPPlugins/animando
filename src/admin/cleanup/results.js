/**
 * "Find animations" results, sorted for the list (manager, 2026-11-11):
 * published pages are listed; everything else the search finds (drafts,
 * private posts, patterns, templates…) is summed up by kind in one line
 * that opens to show them. The removal still covers all of them.
 */
// WP
import { __, _n, sprintf } from '@wordpress/i18n';

/**
 * The kinds, in the order the summary names them: by status for what
 * isn't published, by post type for what is.
 *
 * @type {Array<{key: string, match: (post: Object) => boolean, count: (n: number) => string}>}
 */
const KINDS = [
	{
		key: 'draft',
		match: (p) => p.status === 'draft' || p.status === 'pending',
		count: (n) =>
			sprintf(
				/* translators: %d: number of drafts. */
				_n('%d draft', '%d drafts', n, 'animando'),
				n
			),
	},
	{
		key: 'future',
		match: (p) => p.status === 'future',
		count: (n) =>
			sprintf(
				/* translators: %d: number of scheduled posts. */
				_n('%d scheduled', '%d scheduled', n, 'animando'),
				n
			),
	},
	{
		key: 'private',
		match: (p) => p.status === 'private',
		count: (n) =>
			sprintf(
				/* translators: %d: number of private posts or pages. */
				_n('%d private', '%d private', n, 'animando'),
				n
			),
	},
	{
		key: 'trash',
		match: (p) => p.status === 'trash',
		count: (n) =>
			sprintf(
				/* translators: %d: number of posts in the trash. */
				_n('%d in the trash', '%d in the trash', n, 'animando'),
				n
			),
	},
	{
		key: 'post',
		match: (p) => p.status === 'publish' && p.type === 'post',
		count: (n) =>
			sprintf(
				/* translators: %d: number of published posts. */
				_n('%d post', '%d posts', n, 'animando'),
				n
			),
	},
	{
		key: 'wp_block',
		match: (p) => p.type === 'wp_block',
		count: (n) =>
			sprintf(
				/* translators: %d: number of patterns. */
				_n('%d pattern', '%d patterns', n, 'animando'),
				n
			),
	},
	{
		key: 'wp_template',
		match: (p) => p.type === 'wp_template',
		count: (n) =>
			sprintf(
				/* translators: %d: number of templates. */
				_n('%d template', '%d templates', n, 'animando'),
				n
			),
	},
	{
		key: 'wp_template_part',
		match: (p) => p.type === 'wp_template_part',
		count: (n) =>
			sprintf(
				/* translators: %d: number of template parts. */
				_n('%d template part', '%d template parts', n, 'animando'),
				n
			),
	},
	{
		key: 'other',
		match: () => true,
		count: (n) =>
			sprintf(
				/* translators: %d: number of other items (navigation menus, custom post types…). */
				_n('%d other', '%d others', n, 'animando'),
				n
			),
	},
];

/**
 * Whether a found post is listed: a published page.
 *
 * @param {Object} post
 * @return {boolean} Listed.
 */
export const isListed = (post) =>
	post.type === 'page' && post.status === 'publish';

/**
 * Split the found posts: the listed pages, and the others by kind.
 *
 * @param {Object[]} posts Found posts (`type`, `status`).
 * @return {{pages: Object[], others: Array<{key: string, label: string, posts: Object[]}>}} The pages,
 *         and each kind that has some, with its count ("3 drafts").
 */
export const splitResults = (posts) => {
	const pages = [];
	const byKind = new Map(KINDS.map((kind) => [kind.key, []]));
	for (const post of posts) {
		if (isListed(post)) {
			pages.push(post);
		} else {
			byKind.get(KINDS.find((kind) => kind.match(post)).key).push(post);
		}
	}
	const others = KINDS.filter((kind) => byKind.get(kind.key).length).map(
		(kind) => ({
			key: kind.key,
			label: kind.count(byKind.get(kind.key).length),
			posts: byKind.get(kind.key),
		})
	);
	return { pages, others };
};

/**
 * The summary line of the others: "Also: 3 drafts, 2 templates".
 *
 * @param {Array<{label: string}>} others
 * @return {string} Line.
 */
export const othersLine = (others) =>
	sprintf(
		/* translators: %s: a list of counts, e.g. "3 drafts, 2 templates". */
		__('Also: %s', 'animando'),
		others.map((kind) => kind.label).join(', ')
	);
