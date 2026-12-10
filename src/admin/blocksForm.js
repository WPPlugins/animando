/**
 * The Blocks tab's save (0.6.10): its rows are about 4 fields per enabled
 * block, and PHP's `max_input_vars` (1000 by default) stops at about 198
 * blocks. So the rows go in one field, as JSON (`block_animator_read_block_rows()`,
 * includes/settings.php), whatever the number of blocks.
 *
 * In the `formdata` event: it changes what is posted, not the page, so
 * coming back to the page finds the form as it was. Without JavaScript, or
 * in a browser without the event, the plain fields are posted, and the
 * form guard still protects a save that is cut short.
 */

const ALLOWED = 'block_animator_allowed_blocks[]';
const TRIGGERS = /^block_animator_block_triggers\[(.+)\]\[\]$/;

/**
 * The form's rows, from its fields, exactly what the plain form posts:
 * unticked boxes and disabled fields aren't in the entries, and each
 * enabled block's triggers keep their empty field, so "no trigger" stays
 * a choice.
 *
 * @param {Iterable<[string, string|File]>} entries Name, value.
 * @return {{rows: {allowed: string[], triggers: Object<string, string[]>}, names: Set<string>}} The rows, and the field names they replace.
 */
export const readBlockRows = (entries) => {
	/** @type {{allowed: string[], triggers: Object<string, string[]>}} */
	const rows = { allowed: [], triggers: {} };
	const names = new Set();
	for (const [name, value] of entries) {
		if (typeof value !== 'string') continue;
		const trigger = TRIGGERS.exec(name);
		if (name === ALLOWED) {
			rows.allowed.push(value);
		} else if (trigger) {
			(rows.triggers[trigger[1]] ??= []).push(value);
		} else {
			continue;
		}
		names.add(name);
	}
	return { rows, names };
};

/**
 * The rows as JSON that survives `sanitize_text_field()` on the server
 * unchanged: tags, percent signs and non-ASCII characters (in block names)
 * are `\uXXXX` escapes.
 *
 * @param {Object} rows `readBlockRows()` rows.
 * @return {string} JSON, ASCII only.
 */
export const encodeBlockRows = (rows) =>
	JSON.stringify(rows).replace(
		/[<>%\u007f-\uffff]/g,
		(character) =>
			`\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`
	);

/**
 * Post the rows in one field.
 *
 * @param {HTMLFormElement} form The Blocks tab's form.
 */
export const initBlocksForm = (form) => {
	const field = form.dataset.rowsField;
	if (!field) return;
	form.addEventListener('formdata', ({ formData }) => {
		const { rows, names } = readBlockRows(formData.entries());
		names.forEach((name) => formData.delete(name));
		formData.set(field, encodeBlockRows(rows));
	});
};
