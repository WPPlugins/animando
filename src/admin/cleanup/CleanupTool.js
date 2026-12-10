/**
 * Settings › Advanced › Remove all animations (0.6.6): first "Find
 * animations" lists what holds animation data (a dry run), then "Remove
 * all animations" takes it out, after a confirmation. Both run in batches
 * through `POST block-animator/v1/cleanup` (includes/cleanup.php), each
 * request a few posts, so large sites don't time out; progress shows as
 * they go. After a search, each item has its own "Remove animations"
 * (0.6.11): the same route with the post's `id`.
 */
// WP
import { __, _n, sprintf } from '@wordpress/i18n';
import { createInterpolateElement, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { Button } from '@wordpress/components';
// Block Animator
import AdminNotice from '../AdminNotice';
import { othersLine, splitResults } from './results';

const PATH = '/block-animator/v1/cleanup';

/**
 * Every batch, one after the other.
 *
 * @param {boolean}                   dryRun
 * @param {(posts: Object[]) => void} onBatch Called with each batch's posts.
 * @return {Promise<void>} Done.
 */
const runAll = async (dryRun, onBatch) => {
	let after = 0;
	do {
		const result = await apiFetch({
			path: PATH,
			method: 'POST',
			data: { after, dry_run: dryRun },
		});
		onBatch(result.posts);
		after = result.next;
	} while (after !== null);
};

/**
 * What a search found: posts, and blocks in them.
 *
 * @param {Object[]} posts
 * @return {string} Summary.
 */
const summary = (posts) =>
	posts.length === 0
		? __('No animations in the content.', 'animando')
		: sprintf(
				/* translators: 1: number of posts, pages, patterns or templates, 2: number of blocks. */
				_n(
					'Found %1$d post with animations (animated blocks: %2$d).',
					'Found %1$d posts with animations (animated blocks: %2$d).',
					posts.length,
					'animando'
				),
				posts.length,
				posts.reduce((sum, p) => sum + p.blocks, 0)
			);

/**
 * @typedef {Object} RowActions "Remove animations" on one item (0.6.11).
 * @property {(post: Object) => void} onRemove Remove that post's animations.
 * @property {number|null}            busyId   The post being removed.
 * @property {boolean}                disabled No removal now (another runs).
 */

/**
 * One found post: "Title (#ID)" opening on the site (or, for patterns and
 * templates, in their editor) in a new tab, its title in bold; then its
 * number of animated blocks, in bold too, and after a search "Remove
 * animations" (0.6.11); once removed, the row says so.
 *
 * @param {Object}     props
 * @param {Object}     props.post      Found post (`id`, `title`, `url`, `blocks`, `error`, `removed`).
 * @param {RowActions} [props.actions] Only after a search.
 * @return {JSX.Element} Row.
 */
const ResultRow = ({ post, actions }) => {
	const title = post.title || __('(no title)', 'animando');
	const name = createInterpolateElement(
		sprintf(
			/* translators: %d: post id. <title /> is the post's title. */
			__('<title /> (#%d)', 'animando'),
			post.id
		),
		{ title: <strong>{title}</strong> }
	);
	return (
		<div className="ba-list-row" role="listitem" data-post={post.id}>
			<div className="ba-list-main">
				<span>
					{post.url ? (
						// Each post opens on the site, its title as a tip
						// (user, 2026-11-10, note 7.3), in a new tab
						// (manager, 2026-11-11).
						<a
							href={post.url}
							title={post.title}
							target="_blank"
							rel="noopener noreferrer"
						>
							{name}
							<span className="screen-reader-text">
								{__('(opens in a new tab)', 'animando')}
							</span>
						</a>
					) : (
						name
					)}
					{post.error && (
						<span className="ba-cleanup-error">
							{' — '}
							{post.error}
						</span>
					)}
				</span>
			</div>
			<div
				className="ba-list-actions"
				data-colname={__('Animations', 'animando')}
			>
				<strong>{post.removed ? 0 : post.blocks}</strong>
				{post.removed && (
					<span className="ba-cleanup-row-done">
						{__('Removed, saved as a new revision', 'animando')}
					</span>
				)}
				{actions && !post.removed && (
					<Button
						variant="link"
						isDestructive
						className="ba-cleanup-remove-one"
						onClick={() => actions.onRemove(post)}
						isBusy={actions.busyId === post.id}
						disabled={actions.disabled}
						accessibleWhenDisabled
						aria-label={sprintf(
							/* translators: %s: post title. */
							__('Remove animations from “%s”', 'animando'),
							title
						)}
					>
						{__('Remove animations', 'animando')}
					</Button>
				)}
			</div>
		</div>
	);
};

/**
 * Rows in a list laid out like Presets' (`.ba-list`), with its header.
 *
 * @param {Object}     props
 * @param {Object[]}   props.posts
 * @param {string}     props.label     For screen readers: what the list holds.
 * @param {string}     props.head      The first column's name.
 * @param {RowActions} [props.actions] Per-item removal.
 * @return {JSX.Element} List.
 */
const ResultList = ({ posts, label, head, actions }) => (
	<div className="ba-list ba-cleanup-list">
		<div className="ba-list-head" aria-hidden="true">
			<span className="ba-list-main">{head}</span>
			<span className="ba-list-actions">
				{__('Animations', 'animando')}
			</span>
		</div>
		<div className="ba-list-rows" role="list" aria-label={label}>
			{posts.map((post) => (
				<ResultRow key={post.id} post={post} actions={actions} />
			))}
		</div>
	</div>
);

/**
 * What a search found (manager, 2026-11-11): the published pages listed,
 * everything else summed up in one line ("Also: 3 drafts, 2 templates"),
 * then one accordion per kind, titled with its count, each opening on its
 * own (tester, 9.6, 2026-11-13).
 *
 * @param {Object}     props
 * @param {Object[]}   props.posts     Found (or removed) posts.
 * @param {RowActions} [props.actions] Per-item removal.
 * @return {JSX.Element} Results.
 */
const Results = ({ posts, actions }) => {
	const { pages, others } = splitResults(posts);
	return (
		<div className="ba-cleanup-results">
			{pages.length > 0 && (
				<ResultList
					posts={pages}
					label={__('Published pages', 'animando')}
					head={__('Page', 'animando')}
					actions={actions}
				/>
			)}
			{others.length > 0 && (
				<div className="ba-cleanup-others">
					<p className="ba-cleanup-others-line">
						{othersLine(others)}
					</p>
					{others.map((kind) => (
						<details
							key={kind.key}
							className="ba-cleanup-kind"
							data-kind={kind.key}
						>
							<summary>{kind.label}</summary>
							<ResultList
								posts={kind.posts}
								label={kind.label}
								head={__('Title', 'animando')}
								actions={actions}
							/>
						</details>
					))}
				</div>
			)}
		</div>
	);
};

/**
 * The tool.
 *
 * @return {JSX.Element} Tool.
 */
export default function CleanupTool() {
	// idle → finding → found → removing → done
	const [phase, setPhase] = useState('idle');
	const [found, setFound] = useState([]);
	const [removed, setRemoved] = useState([]);
	const [notice, setNotice] = useState(null);
	// The post whose animations "Remove animations" is taking out (0.6.11).
	const [busyId, setBusyId] = useState(null);
	const busy = phase === 'finding' || phase === 'removing' || busyId !== null;
	// What still has animations: the totals leave out removed items.
	const left = found.filter((post) => !post.removed);

	const fail = (e) => {
		setNotice({
			status: 'error',
			message:
				e?.message || __('The request failed. Try again.', 'animando'),
		});
	};

	const find = async () => {
		setPhase('finding');
		setNotice(null);
		setFound([]);
		setRemoved([]);
		const posts = [];
		try {
			await runAll(true, (batch) => {
				posts.push(...batch);
				setFound([...posts]);
			});
			setPhase('found');
		} catch (e) {
			fail(e);
			setPhase('idle');
		}
	};

	const remove = async () => {
		if (
			// eslint-disable-next-line no-alert -- a plain confirmation, like "Reset to defaults"
			!window.confirm(
				__(
					'Remove all animations from the site’s content? Each changed post is saved as a new revision, so you can restore it.',
					'animando'
				)
			)
		) {
			return;
		}
		setPhase('removing');
		setNotice(null);
		const posts = [];
		try {
			await runAll(false, (batch) => {
				posts.push(...batch);
				setRemoved([...posts]);
			});
			const failed = posts.filter((p) => p.error);
			const saved = posts.length - failed.length;
			setNotice(
				failed.length
					? {
							status: 'warning',
							message: sprintf(
								/* translators: 1: posts saved, 2: posts not saved. */
								_n(
									'Animations removed from %1$d posts; %2$d could not be saved (listed below).',
									'Animations removed from %1$d posts; %2$d could not be saved (listed below).',
									failed.length,
									'animando'
								),
								saved,
								failed.length
							),
						}
					: {
							status: 'success',
							message: sprintf(
								/* translators: %d: number of posts. */
								_n(
									'Animations removed from %d post.',
									'Animations removed from %d posts.',
									saved,
									'animando'
								),
								saved
							),
						}
			);
			setPhase('done');
		} catch (e) {
			fail(e);
			setPhase('found');
		}
	};

	/**
	 * "Remove animations" on one item (user, 2026-11-13; 0.6.11), after a
	 * confirmation; the row then says it's done, and the totals update.
	 *
	 * @param {Object} post
	 */
	const removeOne = async (post) => {
		const title = post.title || __('(no title)', 'animando');
		if (
			// eslint-disable-next-line no-alert -- a plain confirmation, like "Remove all animations"
			!window.confirm(
				sprintf(
					/* translators: %s: post title. */
					__(
						'Remove the animations from “%s”? It is saved as a new revision, so you can restore it.',
						'animando'
					),
					title
				)
			)
		) {
			return;
		}
		setBusyId(post.id);
		setNotice(null);
		try {
			const result = await apiFetch({
				path: PATH,
				method: 'POST',
				data: { id: post.id },
			});
			const row = result.posts[0];
			const update = row.error
				? { error: row.error }
				: { removed: true, error: undefined };
			setFound((posts) =>
				posts.map((p) => (p.id === post.id ? { ...p, ...update } : p))
			);
			setNotice(
				row.error
					? { status: 'error', message: row.error }
					: {
							status: 'success',
							message: sprintf(
								/* translators: %s: post title. */
								__('Animations removed from “%s”.', 'animando'),
								title
							),
						}
			);
		} catch (e) {
			fail(e);
		} finally {
			setBusyId(null);
		}
	};

	const list = phase === 'removing' || phase === 'done' ? removed : found;

	return (
		<>
			{notice && (
				<AdminNotice {...notice} onDismiss={() => setNotice(null)} />
			)}
			<p className="ba-cleanup-actions">
				<Button
					variant="secondary"
					onClick={find}
					isBusy={phase === 'finding'}
					disabled={busy}
					accessibleWhenDisabled
					__next40pxDefaultSize
				>
					{__('Find animations', 'animando')}
				</Button>
				<Button
					variant="primary"
					isDestructive
					onClick={remove}
					isBusy={phase === 'removing'}
					// After a search that found something still there.
					disabled={busy || phase !== 'found' || !left.length}
					accessibleWhenDisabled
					__next40pxDefaultSize
				>
					{__('Remove all animations', 'animando')}
				</Button>
			</p>
			<div className="ba-cleanup-status" role="status">
				{phase === 'finding' && __('Searching…', 'animando')}
				{phase === 'removing' &&
					sprintf(
						/* translators: 1: posts done, 2: posts in all. */
						__('Removing… %1$d of %2$d', 'animando'),
						removed.length,
						found.length
					)}
				{phase === 'found' && summary(left)}
			</div>
			{list.length > 0 && (
				<Results
					posts={list}
					actions={
						phase === 'found'
							? {
									onRemove: removeOne,
									busyId,
									disabled: busy,
								}
							: undefined
					}
				/>
			)}
		</>
	);
}
