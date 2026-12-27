/**
 * Settings › Presets (0.6.5): one list of the saved presets (rename,
 * delete) and the built-ins, both of which can be hidden from the editor's
 * list and shown again (a hidden preset keeps working in the animations
 * that use it; at least one preset, of either kind, stays visible).
 * Changes save at once through the REST routes of includes/presets.php;
 * the page prints the current lists (`window.blockAnimatorPresets`).
 * Bulk actions (Hide, Show, Delete) work on the checked rows, as in
 * WordPress' list tables; the same rules hold, and Delete skips the
 * built-ins. Successes show as WordPress' green notice at the top of the
 * tab (`#ba-presets-notices`), like "Settings saved.".
 *
 * Rows are the same div layout as the Blocks tab's (src/admin/admin.scss
 * `.ba-list`): a narrow marker column, the name, the buttons on the right.
 * Markers (never buttons): a gear for the built-ins, a gear with a heart
 * for the saved presets (from the page's icon sprite).
 */
// WP
import { __, _n, sprintf } from '@wordpress/i18n';
import { createPortal, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { Button, Notice, TextControl } from '@wordpress/components';
// Block Animator
import { PRESETS } from '../../shared/presets';
import { PRESET_LABELS } from '../../editor/presetLabels';
import AdminNotice from '../AdminNotice';

const PATH = '/block-animator/v1/presets';

/**
 * Row marker: an icon of the page's sprite (includes/status-icons.php,
 * CQ-10: the page draws each icon once), with its kind for screen readers.
 *
 * @param {Object} props
 * @param {string} props.icon  Sprite key: `preset-built-in` or `preset-saved`.
 * @param {string} props.label For screen readers.
 * @return {JSX.Element} Marker.
 */
const Marker = ({ icon, label }) => (
	<span className="ba-list-icon ba-preset-marker">
		<svg width="20" height="20" aria-hidden="true" focusable="false">
			<use href={`#ba-icon-${icon}`} />
		</svg>
		<span className="screen-reader-text">{label}</span>
	</span>
);

/**
 * One preset's row.
 *
 * @param {Object}                          props
 * @param {string}                          props.id             Name (built-in) or id (saved).
 * @param {string}                          props.label
 * @param {boolean}                         props.isSaved
 * @param {boolean}                         props.isHidden
 * @param {boolean}                         props.isLastVisible  Hiding or deleting it would leave none visible.
 * @param {boolean}                         props.isSelected     Checked for a bulk action.
 * @param {(checked: boolean) => void}      props.onSelect
 * @param {boolean}                         props.isBusy         A change of this row is saving.
 * @param {boolean}                         props.isLocked       Any change is saving.
 * @param {() => void}                      props.onToggleHidden
 * @param {(name: string) => Promise<void>} [props.onRename]
 * @param {() => void}                      [props.onDelete]
 * @return {JSX.Element} Row.
 */
function PresetRow({
	id,
	label,
	isSaved,
	isHidden,
	isLastVisible,
	isSelected,
	onSelect,
	isBusy,
	isLocked,
	onToggleHidden,
	onRename,
	onDelete,
}) {
	const [name, setName] = useState(null); // null: not renaming
	const save = async (event) => {
		event.preventDefault();
		if (!name.trim()) return;
		try {
			await onRename(name.trim());
			setName(null);
		} catch {} // the error shows above the list
	};
	const toggleLabel = isHidden
		? sprintf(
				/* translators: %s: preset name. */
				__('Show “%s”', 'animando'),
				label
			)
		: sprintf(
				/* translators: %s: preset name. */
				__('Hide “%s”', 'animando'),
				label
			);

	return (
		<div
			className={`ba-list-row ba-preset-row ${
				isSaved ? 'is-saved' : 'is-built-in'
			} ${isHidden ? 'is-hidden' : ''}`}
			data-preset={id}
			role="listitem"
		>
			<input
				type="checkbox"
				className="ba-preset-select"
				checked={isSelected}
				onChange={(event) => onSelect(event.target.checked)}
				disabled={isLocked}
				aria-label={sprintf(
					/* translators: %s: preset name. */
					__('Select “%s”', 'animando'),
					label
				)}
			/>
			<Marker
				icon={isSaved ? 'preset-saved' : 'preset-built-in'}
				label={
					isSaved
						? __('Saved preset', 'animando')
						: __('Built-in preset', 'animando')
				}
			/>
			<div className="ba-list-main ba-preset-name">
				{name === null ? (
					<>
						{label}
						{isHidden && (
							<span className="ba-preset-hidden-tag">
								{__('Hidden', 'animando')}
							</span>
						)}
					</>
				) : (
					<form className="ba-preset-rename" onSubmit={save}>
						<TextControl
							label={sprintf(
								/* translators: %s: preset name. */
								__('New name for “%s”', 'animando'),
								label
							)}
							hideLabelFromVision
							value={name}
							maxLength={60}
							onChange={setName}
							__next40pxDefaultSize
							__nextHasNoMarginBottom
						/>
						<Button
							variant="primary"
							type="submit"
							isBusy={isBusy}
							disabled={!name.trim() || isBusy}
							accessibleWhenDisabled
						>
							{__('Save', 'animando')}
						</Button>
						<Button
							variant="tertiary"
							onClick={() => setName(null)}
						>
							{__('Cancel', 'animando')}
						</Button>
					</form>
				)}
			</div>
			<div
				className="ba-list-actions ba-preset-actions"
				data-colname={__('Actions', 'animando')}
			>
				{name === null && (
					<>
						<Button
							variant="link"
							onClick={onToggleHidden}
							isBusy={isBusy}
							// The last visible one stays.
							disabled={isLocked || (!isHidden && isLastVisible)}
							accessibleWhenDisabled
							aria-label={toggleLabel}
						>
							{isHidden
								? __('Show', 'animando')
								: __('Hide', 'animando')}
						</Button>
						{isSaved && (
							<>
								<Button
									variant="link"
									onClick={() => setName(label)}
									disabled={isLocked}
									aria-label={sprintf(
										/* translators: %s: preset name. */
										__('Rename “%s”', 'animando'),
										label
									)}
								>
									{__('Rename', 'animando')}
								</Button>
								<Button
									variant="link"
									isDestructive
									onClick={onDelete}
									disabled={
										isLocked || (!isHidden && isLastVisible)
									}
									accessibleWhenDisabled
									aria-label={sprintf(
										/* translators: %s: preset name. */
										__('Delete “%s”', 'animando'),
										label
									)}
								>
									{__('Delete', 'animando')}
								</Button>
							</>
						)}
					</>
				)}
			</div>
		</div>
	);
}

/**
 * The Presets tab.
 *
 * @param {Object}      props
 * @param {Object[]}    props.initialSaved  Saved presets.
 * @param {string[]}    props.initialHidden Hidden presets (built-in names, saved ids).
 * @param {HTMLElement} [props.noticeRoot]  Where the notices show (the top of the tab).
 * @return {JSX.Element} Section.
 */
export default function PresetsSettings({
	initialSaved,
	initialHidden,
	noticeRoot,
}) {
	const [saved, setSaved] = useState(initialSaved);
	const [hidden, setHidden] = useState(initialHidden);
	const [busy, setBusy] = useState(null); // what is saving: a name or id, or 'bulk'
	const [error, setError] = useState('');
	const [notices, setNotices] = useState([]); // { status, message }
	const [selected, setSelected] = useState([]);
	const [bulkAction, setBulkAction] = useState('');
	// Saved presets first, as in the editor's list.
	const rows = [
		...saved.map((p) => ({ id: p.id, label: p.name, isSaved: true })),
		...PRESETS.map(({ name }) => ({
			id: name,
			label: PRESET_LABELS[name] ?? name,
			isSaved: false,
		})),
	];
	const ids = rows.map((r) => r.id);
	const visibleCount = rows.filter((r) => !hidden.includes(r.id)).length;
	const isVisibleLeft = (nextHidden, without = []) =>
		ids.some((id) => !nextHidden.includes(id) && !without.includes(id));
	const checked = selected.filter((id) => ids.includes(id));
	const allChecked = checked.length === ids.length;

	/**
	 * Run a REST call; errors show above the list (and are rethrown).
	 *
	 * @param {string}   key  What is saving.
	 * @param {Function} call Returns a promise.
	 * @return {Promise<any>} The call's result.
	 */
	const run = async (key, call) => {
		setBusy(key);
		setError('');
		setNotices([]);
		try {
			return await call();
		} catch (e) {
			setError(
				e?.message || __('The change couldn’t be saved.', 'animando')
			);
			throw e;
		} finally {
			setBusy(null);
		}
	};

	const saveHidden = async (next) => {
		const result = await apiFetch({
			path: `${PATH}/hidden`,
			method: 'POST',
			data: { hidden: next },
		});
		setHidden(result.hidden);
	};

	const toggleHidden = (id) =>
		run(id, () =>
			saveHidden(
				hidden.includes(id)
					? hidden.filter((n) => n !== id)
					: [...hidden, id]
			)
		).catch(() => {});

	const rename = (id, name) =>
		run(id, async () => {
			const result = await apiFetch({
				path: `${PATH}/${id}`,
				method: 'POST',
				data: { name },
			});
			setSaved((list) => list.map((p) => (p.id === id ? result : p)));
		});

	/**
	 * The existing confirmation: names the preset, or how many.
	 *
	 * @param {Object[]} list Rows to delete.
	 * @return {boolean} Confirmed.
	 */
	const confirmDelete = (list) =>
		// eslint-disable-next-line no-alert -- a plain confirmation, like "Reset to defaults"
		window.confirm(
			list.length === 1
				? sprintf(
						/* translators: %s: preset name. */
						__(
							'Delete “%s”? Animations that use this preset keep playing as they are, and become keyframe animations the next time their page is edited.',
							'animando'
						),
						list[0].label
					)
				: sprintf(
						/* translators: %d: number of presets. */
						_n(
							'Delete %d preset? Animations that use these presets keep playing as they are, and become keyframe animations the next time their page is edited.',
							'Delete %d presets? Animations that use these presets keep playing as they are, and become keyframe animations the next time their page is edited.',
							list.length,
							'animando'
						),
						list.length
					)
		);

	const deletedNotice = (count) => ({
		status: 'success',
		message:
			count === 1
				? __('Preset deleted.', 'animando')
				: sprintf(
						/* translators: %d: number of presets. */
						_n(
							'%d preset deleted.',
							'%d presets deleted.',
							count,
							'animando'
						),
						count
					),
	});

	/**
	 * Delete saved presets (all or none), after the confirmation.
	 *
	 * @param {Object[]} list    Rows to delete (saved presets).
	 * @param {string}   key     What is saving.
	 * @param {Object[]} [extra] Notices to show with the success.
	 */
	const removeRows = (list, key, extra = []) => {
		if (!confirmDelete(list)) {
			return;
		}
		const gone = list.map((r) => r.id);
		run(key, async () => {
			await apiFetch(
				gone.length === 1
					? { path: `${PATH}/${gone[0]}`, method: 'DELETE' }
					: {
							path: `${PATH}/delete`,
							method: 'POST',
							data: { ids: gone },
						}
			);
			setSaved((items) => items.filter((p) => !gone.includes(p.id)));
			setHidden((items) => items.filter((n) => !gone.includes(n)));
			setSelected((items) =>
				key === 'bulk' ? [] : items.filter((n) => !gone.includes(n))
			);
			setNotices([deletedNotice(gone.length), ...extra]);
		}).catch(() => {});
	};

	const remove = (row) => removeRows([row], row.id);

	const mustStayVisible = () => {
		setNotices([]);
		setError(
			__(
				'At least one preset must stay visible: leave one unselected.',
				'animando'
			)
		);
	};

	const applyBulk = () => {
		const list = rows.filter((r) => checked.includes(r.id));
		if (!list.length || !bulkAction) {
			return;
		}
		if (bulkAction === 'delete') {
			const deletable = list.filter((r) => r.isSaved);
			const skipped = list.length - deletable.length;
			const skippedNotice = skipped
				? [
						{
							status: 'warning',
							message: sprintf(
								/* translators: %d: number of presets. */
								_n(
									'Built-in presets can’t be deleted: %d skipped.',
									'Built-in presets can’t be deleted: %d skipped.',
									skipped,
									'animando'
								),
								skipped
							),
						},
					]
				: [];
			if (!deletable.length) {
				setError('');
				setNotices(skippedNotice);
				return;
			}
			if (
				!isVisibleLeft(
					hidden,
					deletable.map((r) => r.id)
				)
			) {
				mustStayVisible();
				return;
			}
			removeRows(deletable, 'bulk', skippedNotice);
			return;
		}
		const hide = bulkAction === 'hide';
		const changed = list
			.map((r) => r.id)
			.filter((id) => hidden.includes(id) !== hide);
		const next = hide
			? [...hidden, ...changed]
			: hidden.filter((n) => !changed.includes(n));
		if (!isVisibleLeft(next)) {
			mustStayVisible();
			return;
		}
		run('bulk', async () => {
			if (changed.length) {
				await saveHidden(next);
			}
			setSelected([]);
			setNotices([
				{
					status: 'success',
					message: hide
						? sprintf(
								/* translators: %d: number of presets. */
								_n(
									'%d preset hidden.',
									'%d presets hidden.',
									changed.length,
									'animando'
								),
								changed.length
							)
						: sprintf(
								/* translators: %d: number of presets. */
								_n(
									'%d preset shown.',
									'%d presets shown.',
									changed.length,
									'animando'
								),
								changed.length
							),
				},
			]);
		}).catch(() => {});
	};

	const noticeList = notices.map((notice, i) => (
		<AdminNotice
			key={`${notice.status}-${i}`}
			{...notice}
			onDismiss={() =>
				setNotices((list) => list.filter((n) => n !== notice))
			}
		/>
	));

	return (
		<>
			{noticeRoot ? createPortal(noticeList, noticeRoot) : noticeList}
			{error && (
				<Notice
					status="error"
					onRemove={() => setError('')}
					className="ba-presets-error"
				>
					{error}
				</Notice>
			)}
			<div className="tablenav top ba-presets-bulk">
				<div className="alignleft actions bulkactions">
					<label
						htmlFor="ba-presets-bulk-action"
						className="screen-reader-text"
					>
						{__('Select bulk action', 'animando')}
					</label>
					<select
						id="ba-presets-bulk-action"
						value={bulkAction}
						onChange={(event) => setBulkAction(event.target.value)}
						disabled={!checked.length || busy !== null}
					>
						<option value="">
							{__('Bulk actions', 'animando')}
						</option>
						<option value="hide">{__('Hide', 'animando')}</option>
						<option value="show">{__('Show', 'animando')}</option>
						<option value="delete">
							{__('Delete', 'animando')}
						</option>
					</select>
					<button
						type="button"
						className="button action"
						onClick={applyBulk}
						disabled={
							!checked.length || !bulkAction || busy !== null
						}
					>
						{__('Apply', 'animando')}
					</button>
				</div>
			</div>
			<div className="ba-list ba-presets-list">
				<div className="ba-list-head">
					<input
						type="checkbox"
						className="ba-preset-select-all"
						checked={allChecked}
						onChange={(event) =>
							setSelected(event.target.checked ? ids : [])
						}
						disabled={busy !== null}
						aria-label={__('Select all', 'animando')}
					/>
					<span className="ba-list-icon" aria-hidden="true">
						{__('Type', 'animando')}
					</span>
					<span className="ba-list-main" aria-hidden="true">
						{__('Preset', 'animando')}
					</span>
					<span className="ba-list-actions" aria-hidden="true">
						{__('Actions', 'animando')}
					</span>
				</div>
				<div
					className="ba-list-rows"
					role="list"
					aria-label={__('Presets', 'animando')}
				>
					{rows.map((row) => {
						const isHidden = hidden.includes(row.id);
						return (
							<PresetRow
								key={row.id}
								{...row}
								isHidden={isHidden}
								isLastVisible={!isHidden && visibleCount <= 1}
								isSelected={checked.includes(row.id)}
								onSelect={(on) =>
									setSelected((list) =>
										on
											? [...list, row.id]
											: list.filter((n) => n !== row.id)
									)
								}
								isBusy={busy === row.id}
								isLocked={busy !== null}
								onToggleHidden={() => toggleHidden(row.id)}
								onRename={
									row.isSaved
										? (name) => rename(row.id, name)
										: undefined
								}
								onDelete={
									row.isSaved ? () => remove(row) : undefined
								}
							/>
						);
					})}
				</div>
			</div>
			{saved.length === 0 && (
				<p className="description ba-presets-none">
					{__(
						'No saved presets yet: save one from an animation’s Keyframes tab in the editor (Save as preset…, below the keyframes).',
						'animando'
					)}
				</p>
			)}
		</>
	);
}
