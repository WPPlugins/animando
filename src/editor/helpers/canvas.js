/**
 * Helpers for the editor canvas DOM.
 */

/**
 * The editor canvas iframe (block themes / WP 7), or null.
 *
 * @return {HTMLIFrameElement|null} Iframe.
 */
const editorCanvas = () =>
	/** @type {HTMLIFrameElement|null} */ (
		document.querySelector('iframe[name="editor-canvas"]')
	);

/**
 * CSS selector of a block's wrapper in the canvas. Only the wrapper:
 * the List View's rows carry the same `data-block`, in the admin document
 * (B40), and so may other editor UI.
 *
 * @param {string} clientId
 * @return {string} Selector.
 */
export const blockSelector = (clientId) =>
	`.block-editor-block-list__block[data-block="${clientId}"]`;

/**
 * Find a block's wrapper element in the editor canvas.
 * Block themes / WP 7 render the canvas inside an iframe, so the admin
 * document alone may not contain it (bug B17); the canvas is searched first,
 * then the admin document (a canvas without an iframe).
 *
 * @param {string} clientId
 * @return {HTMLElement|null} Block wrapper (`[data-block]`).
 */
export const getBlockWrapper = (clientId) => {
	const selector = blockSelector(clientId);
	return (
		/** @type {HTMLElement|null} */ (
			editorCanvas()?.contentDocument?.querySelector(selector) ||
				document.querySelector(selector)
		) || null
	);
};

/**
 * Set (or remove, with `css` null) a stylesheet for one block in the editor
 * canvas. Used for the keyframe preview: some blocks replace their wrapper's
 * inline style with their own (Otter Posts Grid, B23), so the preview can't
 * rely on `wrapperProps.style` alone.
 *
 * @param {string}      clientId
 * @param {string|null} css      Rules, or null to remove.
 */
export const setBlockStyle = (clientId, css) => {
	const id = `ba-preview-${clientId}`;
	const canvas = editorCanvas();
	[document, canvas?.contentDocument].forEach((doc) =>
		doc?.getElementById(id)?.remove()
	);
	const doc = getBlockWrapper(clientId)?.ownerDocument;
	if (!css || !doc) return;
	const style = doc.createElement('style');
	style.id = id;
	style.textContent = css;
	doc.head.appendChild(style);
};

/**
 * What a unit conversion uses in the editor: the block's untransformed size
 * in the canvas, and the canvas window (viewport units). The unit switch
 * of Move X / Y, and the values a keyframe passes through (a unit change
 * inside a span: rule 3, 0.6.12).
 *
 * @param {string} clientId
 * @return {{size: ?Object, viewport: ?Object}} Sizes in px (null if unknown).
 */
export const measureCanvas = (clientId) => {
	const el = getBlockWrapper(clientId);
	const win = el?.ownerDocument?.defaultView;
	return {
		size: el ? { width: el.offsetWidth, height: el.offsetHeight } : null,
		viewport: win
			? { width: win.innerWidth, height: win.innerHeight }
			: null,
	};
};
