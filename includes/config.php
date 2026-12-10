<?php
/**
 * Configuration read from the plugin's JSON files: the animation schema
 * shared with the JavaScript (config/schema.json) and the defaults that
 * depend on the block ecosystem (config/block-animator-settings.json): hard
 * deny, other animation systems, scrollbars, clip containers.
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The animation schema shared with the JavaScript (config/schema.json):
 * animatable properties (src/shared/properties.js) and trigger types
 * (src/shared/triggers.js). Read once per request.
 *
 * `limitsAtUse`: values are played and printed within `factor` × each
 * property's min/max (`pxLimit` for px positions), durations and delays
 * within `maxSeconds` (CQ-17; src/shared/properties.js).
 * `nonRootTags`: tags a block may print before its root element; they are
 * never the root (render.php, src/editor/helpers/markup.js).
 *
 * @return array{devices: array<string, array{min?: int, max?: float}>, transformPerspective: int, limitsAtUse: array{factor: float, maxSeconds: float}, nonRootTags: string[], properties: array<string, array>, triggers: array<string, array>}
 */
function block_animator_get_schema() {
	static $schema = null;
	if ( null === $schema ) {
		$json   = file_get_contents( __DIR__ . '/../config/schema.json' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- local file
		$data   = is_string( $json ) ? json_decode( $json, true ) : null;
		$schema = [
			'transformPerspective' => (int) ( $data['transformPerspective'] ?? 800 ),
			'limitsAtUse'          => [
				'factor'     => (float) ( $data['limitsAtUse']['factor'] ?? 10 ),
				'maxSeconds' => (float) ( $data['limitsAtUse']['maxSeconds'] ?? 60 ),
			],
			'nonRootTags'          => is_array( $data['nonRootTags'] ?? null ) ? array_values( array_filter( $data['nonRootTags'], 'is_string' ) ) : [],
			'properties'           => is_array( $data['properties'] ?? null ) ? $data['properties'] : [],
			'devices'              => is_array( $data['devices'] ?? null ) ? $data['devices'] : [],
			'triggers'             => is_array( $data['triggers'] ?? null ) ? $data['triggers'] : [],
		];
	}
	return $schema;
}

/**
 * Trigger types, in the schema's order (load, click, hover). Per block type,
 * the admin chooses which ones the editor offers and the site plays.
 *
 * @return string[]
 */
function block_animator_get_trigger_types() {
	return array_keys( block_animator_get_schema()['triggers'] );
}

/**
 * Whether a plugin is active, by its folder (slug): on this site, or
 * network-wide. Without loading wp-admin/includes/plugin.php.
 *
 * @param string $slug Plugin folder, e.g. `otter-blocks`.
 * @return bool
 */
function block_animator_is_plugin_slug_active( $slug ) {
	$active = (array) get_option( 'active_plugins', [] );
	if ( is_multisite() ) {
		$active = array_merge( $active, array_keys( (array) get_site_option( 'active_sitewide_plugins', [] ) ) );
	}
	foreach ( $active as $file ) {
		if ( is_string( $file ) && 0 === strpos( $file, $slug . '/' ) ) {
			return true;
		}
	}
	return false;
}

/**
 * Integrations (0.6.9): one data file per block plugin,
 * `integrations/<plugin slug>.json`, read only while that plugin is
 * active. Each holds the plugin's `slug`, `name`, block `namespaces`, the
 * `testedVersion`, and data in the main config's format (`blockStatus`,
 * `blockTriggers`, `hardDenyBlocks`, `otherAnimationClasses`,
 * `otherAnimationAttributes`, `otherAnimationBlockAttributes`), which block_animator_get_settings_config()
 * adds to the main config's, so it reaches the public filters like the
 * built-in data. No per-plugin code. Read once per request.
 *
 * @return array<string, array> Plugin slug => its file's data.
 */
function block_animator_get_integrations() {
	static $integrations = null;
	if ( null !== $integrations ) {
		return $integrations;
	}
	$integrations = [];
	$files        = glob( __DIR__ . '/../integrations/*.json' );
	foreach ( is_array( $files ) ? $files : [] as $file ) {
		$json = file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- local file
		$data = is_string( $json ) ? json_decode( $json, true ) : null;
		if ( ! is_array( $data ) || empty( $data['slug'] ) || ! is_string( $data['slug'] ) ) {
			continue;
		}
		if ( block_animator_is_plugin_slug_active( $data['slug'] ) ) {
			$integrations[ $data['slug'] ] = $data;
		}
	}
	/**
	 * The active integrations, slug => data (internal: the e2e tests add
	 * one for their test blocks; may change before it is documented).
	 *
	 * @param array<string, array> $integrations
	 */
	$integrations = apply_filters( 'block_animator_integrations', $integrations );
	$integrations = is_array( $integrations ) ? array_filter( $integrations, 'is_array' ) : [];
	ksort( $integrations );
	return $integrations;
}

/**
 * The active integration a block belongs to, by its namespace.
 *
 * @param string $block_name Block name.
 * @return array|null The integration's data, or null (core, other plugins).
 */
function block_animator_get_block_integration( $block_name ) {
	$namespace = strtok( (string) $block_name, '/' );
	foreach ( block_animator_get_integrations() as $integration ) {
		if ( in_array( $namespace, (array) ( $integration['namespaces'] ?? [] ), true ) ) {
			return $integration;
		}
	}
	return null;
}

/**
 * Version of an installed plugin, by its folder (slug): read from the
 * plugin's header (get_plugins(), admin only; cached by WordPress).
 *
 * @param string $slug Plugin folder.
 * @return string Version, or '' when unknown.
 */
function block_animator_get_plugin_version( $slug ) {
	if ( ! function_exists( 'get_plugins' ) ) {
		if ( ! is_admin() ) {
			return '';
		}
		require_once ABSPATH . 'wp-admin/includes/plugin.php';
	}
	foreach ( get_plugins() as $file => $data ) {
		if ( 0 === strpos( $file, $slug . '/' ) && ! empty( $data['Version'] ) ) {
			return (string) $data['Version'];
		}
	}
	return '';
}

/**
 * Whether the installed version of a block's integrated plugin has another
 * major version than the tested one (1.x → 2.x; user, 2026-11-10): then the
 * tested status says nothing, and Settings shows the block as "Not tested".
 * False when nothing is known (core blocks, no tested version, outside the
 * admin).
 *
 * @param string $block_name Block name.
 * @return bool
 */
function block_animator_major_version_differs( $block_name ) {
	$integration = block_animator_get_block_integration( $block_name );
	if ( ! $integration || empty( $integration['testedVersion'] ) ) {
		return false;
	}
	$installed = block_animator_get_plugin_version( (string) $integration['slug'] );
	return '' !== $installed && (int) $installed !== (int) $integration['testedVersion'];
}

/**
 * "Tested with <plugin> <version>" for a block of an integrated plugin
 * (Settings, 0.6.9): only for blocks its file gives a tested status (not
 * "untested"), with "; you have <version>" when the installed version
 * differs (user, 2026-11-10: no "not retested yet", no colour).
 *
 * @param string $block_name Block name.
 * @return string|null Null: nothing to say.
 */
function block_animator_get_tested_with( $block_name ) {
	$integration = block_animator_get_block_integration( $block_name );
	if ( ! $integration || empty( $integration['testedVersion'] ) ) {
		return null;
	}
	$entry = $integration['blockStatus'][ $block_name ] ?? null;
	if ( ! is_array( $entry ) || 'untested' === ( $entry['status'] ?? 'untested' ) ) {
		return null;
	}
	$name   = (string) ( $integration['name'] ?? $integration['slug'] );
	$tested = (string) $integration['testedVersion'];
	/* translators: 1: plugin name, 2: version. */
	$text      = sprintf( __( 'Tested with %1$s %2$s', 'animando' ), $name, $tested );
	$installed = block_animator_get_plugin_version( (string) $integration['slug'] );
	if ( '' !== $installed && $installed !== $tested ) {
		/* translators: 1: "Tested with <plugin> <version>", 2: the installed version. */
		$text = sprintf( __( '%1$s; you have %2$s', 'animando' ), $text, $installed );
	}
	return $text;
}

/**
 * Read block-animator-settings.json once and cache, with the active
 * integrations' data added (block_animator_get_integrations()).
 */
function block_animator_get_settings_config() {
	static $cfg = null;
	if ( $cfg !== null ) {
		return $cfg;
	}

	$cfg = [
		'hardDenyBlocks'                => [],
		'hardDenyPrefixes'              => [],
		'blockTriggers'                 => [],
		'clipContainers'                => [],
		'preventOverflow'               => '',
		'otherAnimationClasses'         => [],
		'otherAnimationAttributes'      => [],
		'otherAnimationBlockAttributes' => [],
		'blockStatus'                   => [],
	];

	$config_file = realpath( __DIR__ . '/../config/block-animator-settings.json' );
	$json        = $config_file ? file_get_contents( $config_file ) : false; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- local file
	$data        = is_string( $json ) ? json_decode( $json, true ) : null;

	if ( is_array( $data ) ) {
		$cfg = block_animator_add_config_data( $cfg, $data );
		foreach ( [ 'hardDenyPrefixes', 'clipContainers' ] as $k ) {
			if ( ! empty( $data[ $k ] ) && is_array( $data[ $k ] ) ) {
				$cfg[ $k ] = array_values( array_unique( array_filter( array_map( 'sanitize_text_field', $data[ $k ] ) ) ) );
			}
		}
		if ( isset( $data['preventOverflow'] ) && is_string( $data['preventOverflow'] ) ) {
			$cfg['preventOverflow'] = $data['preventOverflow'];
		}
	}

	// Block plugins' data: only what an integration may hold (not the
	// defaults of the whole site: scrollbars).
	foreach ( block_animator_get_integrations() as $integration ) {
		$cfg = block_animator_add_config_data( $cfg, $integration );
	}

	return $cfg;
}

/**
 * Add a config file's block data to the config: statuses, default
 * triggers, hard-denied blocks, other animation systems' classes, HTML
 * attributes and block attributes. The main config first, then each integration.
 *
 * @param array $cfg  Config so far.
 * @param array $data A file's data.
 * @return array Config.
 */
function block_animator_add_config_data( array $cfg, array $data ) {
	foreach ( [ 'hardDenyBlocks', 'otherAnimationClasses', 'otherAnimationAttributes', 'otherAnimationBlockAttributes' ] as $k ) {
		if ( ! empty( $data[ $k ] ) && is_array( $data[ $k ] ) ) {
			$list      = array_merge( $cfg[ $k ], array_map( 'sanitize_text_field', array_filter( $data[ $k ], 'is_string' ) ) );
			$cfg[ $k ] = array_values( array_unique( array_filter( $list ) ) );
		}
	}

	if ( ! empty( $data['blockStatus'] ) && is_array( $data['blockStatus'] ) ) {
		$cfg['blockStatus'] = array_merge( $cfg['blockStatus'], $data['blockStatus'] );
	}

	if ( ! empty( $data['blockTriggers'] ) && is_array( $data['blockTriggers'] ) ) {
		foreach ( $data['blockTriggers'] as $name => $triggers ) {
			$cfg['blockTriggers'][ sanitize_text_field( $name ) ] = block_animator_sanitize_trigger_list( $triggers );
		}
	}

	return $cfg;
}

/**
 * Whether a block type is hard-denied (never animatable).
 *
 * @param string $block_name Block name.
 * @return bool
 */
function block_animator_is_hard_denied_block( $block_name ) {
	$cfg = block_animator_get_settings_config();

	if ( in_array( $block_name, $cfg['hardDenyBlocks'], true ) ) {
		return true;
	}

	foreach ( $cfg['hardDenyPrefixes'] as $prefix ) {
		if ( is_string( $prefix ) && $prefix !== '' && strpos( $block_name, $prefix ) === 0 ) {
			return true;
		}
	}

	return false;
}

/**
 * Remove hard-denied blocks from a list: sanitized names, without empties
 * or duplicates.
 *
 * @param mixed $blocks Block names.
 * @return string[]
 */
function block_animator_apply_hard_deny( $blocks ) {
	$blocks = is_array( $blocks ) ? $blocks : [];
	$out    = [];

	foreach ( $blocks as $b ) {
		$b = sanitize_text_field( $b );
		if ( ! $b ) {
			continue;
		}
		if ( block_animator_is_hard_denied_block( $b ) ) {
			continue;
		}
		$out[] = $b;
	}

	return array_values( array_unique( $out ) );
}

/**
 * Class names other animation systems put on a block (Animate.css
 * `animated`; Otter "Animations" `o-anim-*`, in its integration). Their CSS animations override
 * Block Animator's transforms on the same element, so the editor warns
 * (B22). A name ending with "-" matches as a prefix.
 *
 * @return string[]
 */
function block_animator_get_other_animation_classes() {
	/**
	 * Class names (or prefixes ending with "-") of other animation systems.
	 *
	 * @param string[] $classes
	 */
	$classes = apply_filters( 'block_animator_other_animation_classes', block_animator_get_settings_config()['otherAnimationClasses'] );
	return is_array( $classes ) ? array_values( array_filter( $classes, 'is_string' ) ) : [];
}

/**
 * Attributes other animation systems put on a block's root element instead
 * of classes (AOS: `data-aos`). Same conflict as the classes (B22); the
 * editor checks the block's saved markup and its element in the canvas. A
 * name ending with "-" matches as a prefix.
 *
 * @return string[] Lowercase attribute names.
 */
function block_animator_get_other_animation_attributes() {
	/**
	 * Attribute names (or prefixes ending with "-") of other animation
	 * systems.
	 *
	 * @param string[] $attributes
	 */
	$attributes = apply_filters( 'block_animator_other_animation_attributes', block_animator_get_settings_config()['otherAnimationAttributes'] );
	return is_array( $attributes ) ? array_values( array_map( 'strtolower', array_filter( $attributes, 'is_string' ) ) ) : [];
}

/**
 * Block attributes in which other animation systems keep a block's
 * animation (0.6.9), from the integrations: an attribute (Spectra
 * `UAGAnimationType`, Kadence Pro `kadenceAnimation`, CoBlocks `animation`)
 * or a dotted path into an object attribute (Essential Blocks
 * `animationData.style`). Spectra adds its `data-aos` only when the page is
 * rendered, so neither the saved markup nor the canvas shows it: the editor
 * reads the block's attributes instead. A block whose value isn't empty or
 * "none" gets the same notice as for the classes (B22).
 *
 * @return string[] Attribute names or paths.
 */
function block_animator_get_other_animation_block_attributes() {
	/**
	 * Block attribute names of other animation systems, or dotted paths
	 * into an object attribute (`animationData.style`).
	 *
	 * @param string[] $attributes
	 */
	$attributes = apply_filters( 'block_animator_other_animation_block_attributes', block_animator_get_settings_config()['otherAnimationBlockAttributes'] );
	return is_array( $attributes ) ? array_values( array_filter( $attributes, 'is_string' ) ) : [];
}

/**
 * The active integrated plugins that have an animation of their own
 * (manager, 2026-11-11): each one's name, where to turn its animation off
 * (`otherAnimationTurnOff` in its integration file, a clause such as "set
 * it to None in the block's Animations panel"), and its markers. The
 * editor's warning names the plugin whose marker a block has; markers not
 * tied to one plugin (the main config's `animated`, `data-aos`) and those
 * the filters add keep the general text. Detection still uses the full
 * lists (block_animator_get_other_animation_classes() and the others).
 * `shared` (`otherAnimationSharedMarkers`): those of its markers other
 * systems write too (Otter's `animated`, also older Animate.css); found
 * only by one of them, the warning says "probably from" (2026-11-13).
 *
 * @return array<int, array{name: string, turnOff: string, classes: string[], attributes: string[], blockAttributes: string[], shared: string[]}>
 */
function block_animator_get_other_animation_plugins() {
	$strings = static function ( $values ) {
		return array_values( array_map( 'sanitize_text_field', array_filter( (array) $values, 'is_string' ) ) );
	};
	$plugins = [];
	foreach ( block_animator_get_integrations() as $integration ) {
		$name     = is_string( $integration['name'] ?? null ) ? sanitize_text_field( $integration['name'] ) : '';
		$turn_off = is_string( $integration['otherAnimationTurnOff'] ?? null ) ? sanitize_text_field( $integration['otherAnimationTurnOff'] ) : '';
		$plugin   = [
			'name'            => $name,
			'turnOff'         => $turn_off,
			'classes'         => $strings( $integration['otherAnimationClasses'] ?? [] ),
			'attributes'      => array_map( 'strtolower', $strings( $integration['otherAnimationAttributes'] ?? [] ) ),
			'blockAttributes' => $strings( $integration['otherAnimationBlockAttributes'] ?? [] ),
			'shared'          => $strings( $integration['otherAnimationSharedMarkers'] ?? [] ),
		];
		if ( $name !== '' && $turn_off !== '' && ( $plugin['classes'] || $plugin['attributes'] || $plugin['blockAttributes'] ) ) {
			$plugins[] = $plugin;
		}
	}
	return $plugins;
}

/**
 * Default "prevent scrollbars" mode: config `preventOverflow`, or "content".
 *
 * @return string One of BLOCK_ANIMATOR_OVERFLOW_MODES.
 */
function block_animator_get_default_overflow_mode() {
	$mode = block_animator_get_settings_config()['preventOverflow'];
	return in_array( $mode, BLOCK_ANIMATOR_OVERFLOW_MODES, true ) ? $mode : 'content';
}

/**
 * Block types whose element gets `ba-clip-x` in "content" mode: containers
 * that are full width in block themes (config `clipContainers`, filter).
 *
 * @return string[] Block names.
 */
function block_animator_get_clip_containers() {
	static $containers = null;
	if ( $containers === null ) {
		/**
		 * Containers that clip horizontal overflow of animated blocks in
		 * "Content area" mode. Add a theme's or page builder's full-width
		 * section blocks here.
		 *
		 * @param string[] $containers Block names.
		 */
		$containers = apply_filters( 'block_animator_clip_containers', block_animator_get_settings_config()['clipContainers'] );
		$containers = is_array( $containers ) ? array_values( array_filter( $containers, 'is_string' ) ) : [];
	}
	return $containers;
}
