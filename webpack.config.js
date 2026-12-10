/**
 * Three bundles, built from the default WordPress config:
 * - editor:   src/editor/index.js   → build/editor.js, build/editor.css
 * - frontend: src/frontend/index.js → build/frontend.js, build/style-frontend.css
 * - admin:    src/admin/index.js    → build/admin.js, build/admin.css
 *             (Settings › Block Animator only)
 * Each also gets a `*.asset.php` (dependencies + version) used by
 * includes/assets.php.
 */
const defaultConfig = require('@wordpress/scripts/config/webpack.config');

module.exports = {
	...defaultConfig,
	entry: {
		editor: './src/editor/index.js',
		frontend: './src/frontend/index.js',
		admin: './src/admin/index.js',
	},
};
