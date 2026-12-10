<?php
/**
 * Blocks of a block plugin installed later (user, 2026-11-16; 0.6.11).
 *
 * Once the Blocks tab is saved, its list is kept as it is: a block plugin
 * installed or activated afterwards adds block types that stay off (found
 * on the remote site: CoBlocks, GenerateBlocks and Essential Blocks). So
 * Settings keeps the list of block types it knew at the last save of the
 * Blocks tab (`block_animator_known_blocks`). When block types appear
 * later and some are compatible (or compatible, see the tip), a notice
 * asks, per plugin: "Kadence Blocks has 40 compatible blocks that are
 * off. [Turn them on] [Keep them off]", in Settings › Blocks and on the
 * Plugins screen (dismissible). Turning them on turns on only those; the
 * limited, untested and incompatible ones stay off. Either answer adds
 * the plugin's new block types to the known list, so the notice doesn't
 * come back for them; block types the admin saw and left off are never
 * asked about. Reset and uninstall delete the known list (it is one of
 * BLOCK_ANIMATOR_OPTIONS).
 *
 * @package block-animator
 */

defined( 'ABSPATH' ) || exit;

/** The option: block names known at the last save of the Blocks tab. */
const BLOCK_ANIMATOR_KNOWN_BLOCKS_OPTION = 'block_animator_known_blocks';

/** The admin-post action of the notice's buttons. */
const BLOCK_ANIMATOR_NEW_BLOCKS_ACTION = 'block_animator_new_blocks';

/**
 * The known list, or null when there is none (the Blocks tab never saved
 * since 0.6.11, or reset).
 *
 * @return string[]|null Block names.
 */
function block_animator_get_known_blocks() {
	$known = get_option( BLOCK_ANIMATOR_KNOWN_BLOCKS_OPTION, null );
	return is_array( $known ) ? array_values( array_filter( $known, 'is_string' ) ) : null;
}

/**
 * Add block names to the known list.
 *
 * @param string[] $names Block names.
 */
function block_animator_add_known_blocks( array $names ) {
	$known = array_values( array_unique( array_merge( (array) block_animator_get_known_blocks(), $names ) ) );
	sort( $known );
	update_option( BLOCK_ANIMATOR_KNOWN_BLOCKS_OPTION, $known, false );
}

/**
 * Sanitize the known list: block names only.
 *
 * @param mixed $values Saved value.
 * @return string[]
 */
function block_animator_sanitize_known_blocks( $values ) {
	return array_values( array_unique( array_filter( array_map( 'sanitize_text_field', array_filter( (array) $values, 'is_string' ) ) ) ) );
}

/**
 * The Blocks tab's form save: remember every block type it listed. Hooked
 * after the form guard (block_animator_refuse_cut_short_form()): a save
 * it refuses changes nothing, so nothing is remembered either.
 *
 * @param mixed $value New value of `block_animator_allowed_blocks`.
 * @return mixed The value, unchanged.
 */
function block_animator_remember_known_blocks( $value ) {
	$nonce = isset( $_POST['_wpnonce'] ) ? sanitize_text_field( wp_unslash( $_POST['_wpnonce'] ) ) : '';
	if (
		! wp_verify_nonce( $nonce, block_animator_option_group( 'blocks' ) . '-options' )
		|| ! isset( $_POST[ BLOCK_ANIMATOR_FORM_END_FIELD ] )
		|| block_animator_block_rows_refused()
	) {
		return $value;
	}
	block_animator_add_known_blocks( array_keys( block_animator_get_known_block_types() ) );
	return $value;
}
add_filter( 'pre_update_option_block_animator_allowed_blocks', 'block_animator_remember_known_blocks', 20 );

/**
 * A site whose Blocks tab was saved before 0.6.11 has no known list: it is
 * made once, from what Settings lists now, leaving out the compatible
 * blocks of block plugins that are off. Those are the blocks this check
 * exists for (a plugin installed after the save), so the notice asks about
 * them once; core's blocks and every other block type count as seen.
 */
function block_animator_init_known_blocks() {
	if ( null === get_option( 'block_animator_allowed_blocks', null ) || null !== block_animator_get_known_blocks() ) {
		return;
	}
	$allowed = block_animator_get_allowed_blocks()['set'];
	$known   = [];
	foreach ( array_keys( block_animator_get_known_block_types() ) as $name ) {
		$name = (string) $name;
		if ( 0 !== strpos( $name, 'core/' ) && ! isset( $allowed[ $name ] ) && block_animator_could_turn_on( $name ) ) {
			continue;
		}
		$known[] = $name;
	}
	block_animator_add_known_blocks( $known );
}
add_action( 'admin_init', 'block_animator_init_known_blocks', 20 );

/**
 * Whether a block type is one the notice offers to turn on: compatible
 * (or compatible, see the tip), and neither hard-denied nor locked.
 *
 * @param string $name Block name.
 * @return bool
 */
function block_animator_could_turn_on( $name ) {
	return in_array( block_animator_get_block_status( $name )['status'], [ 'compatible', 'suggestion' ], true )
		&& ! block_animator_is_hard_denied_block( $name )
		&& ! block_animator_is_locked_block( $name );
}

/**
 * The new compatible block types that are off, by plugin: block types
 * Settings lists that the known list doesn't have. Nothing while the
 * Blocks tab was never saved (the defaults turn compatible blocks on).
 *
 * @return array<string, array{name: string, blocks: string[]}> Key (the
 *         integration's slug, or the namespace) => the plugin's name and
 *         its new blocks.
 */
function block_animator_get_new_blocks() {
	$known = block_animator_get_known_blocks();
	if ( null === $known || null === get_option( 'block_animator_allowed_blocks', null ) ) {
		return [];
	}
	$known   = array_flip( $known );
	$allowed = block_animator_get_allowed_blocks()['set'];
	$groups  = [];
	foreach ( array_keys( block_animator_get_known_block_types() ) as $name ) {
		$name = (string) $name;
		if ( isset( $known[ $name ] ) || isset( $allowed[ $name ] ) || ! block_animator_could_turn_on( $name ) ) {
			continue;
		}
		$integration = block_animator_get_block_integration( $name );
		$key         = $integration ? (string) $integration['slug'] : strtok( $name, '/' );
		if ( ! isset( $groups[ $key ] ) ) {
			$groups[ $key ] = [
				'name'   => $integration ? (string) ( $integration['name'] ?? $integration['slug'] ) : $key,
				'blocks' => [],
			];
		}
		$groups[ $key ]['blocks'][] = $name;
	}
	ksort( $groups );
	return $groups;
}

/**
 * The notices, one per plugin.
 *
 * @param bool $dismissible On the Plugins screen: WordPress' × button, which
 *                          keeps them off like "Keep them off".
 */
function block_animator_render_new_blocks_notices( $dismissible = false ) {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$groups = block_animator_get_new_blocks();
	if ( ! $groups ) {
		return;
	}
	$back = isset( $_SERVER['REQUEST_URI'] ) ? esc_url_raw( wp_unslash( $_SERVER['REQUEST_URI'] ) ) : '';
	foreach ( $groups as $key => $group ) {
		$count = count( $group['blocks'] );
		?>
		<div class="notice notice-info ba-new-blocks<?php echo $dismissible ? ' is-dismissible' : ' inline'; ?>" data-ba-group="<?php echo esc_attr( $key ); ?>">
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<p>
					<?php
					echo esc_html(
						sprintf(
							/* translators: 1: plugin name, e.g. "Kadence Blocks"; 2: number of blocks. */
							_n( '%1$s has %2$d compatible block that is off.', '%1$s has %2$d compatible blocks that are off.', $count, 'animando' ),
							$group['name'],
							$count
						)
					);
					?>
				</p>
				<p>
					<input type="hidden" name="action" value="<?php echo esc_attr( BLOCK_ANIMATOR_NEW_BLOCKS_ACTION ); ?>" />
					<input type="hidden" name="group" value="<?php echo esc_attr( $key ); ?>" />
					<input type="hidden" name="back" value="<?php echo esc_attr( $back ); ?>" />
					<?php wp_nonce_field( BLOCK_ANIMATOR_NEW_BLOCKS_ACTION, 'block_animator_new_blocks_nonce' ); ?>
					<button type="submit" name="choice" value="on" class="button button-primary"><?php echo esc_html( _n( 'Turn it on', 'Turn them on', $count, 'animando' ) ); ?></button>
					<button type="submit" name="choice" value="off" class="button"><?php echo esc_html( _n( 'Keep it off', 'Keep them off', $count, 'animando' ) ); ?></button>
				</p>
			</form>
		</div>
		<?php
	}//end foreach
	if ( $dismissible ) {
		// WordPress' × only hides the notice: send "Keep them off" too. The
		// URL by getAttribute(): `f.action` is the form's field named action.
		wp_print_inline_script_tag(
			"document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.ba-new-blocks .notice-dismiss');if(!b){return;}var f=b.closest('.ba-new-blocks').querySelector('form');var d=new FormData(f);d.set('choice','off');fetch(f.getAttribute('action'),{method:'POST',body:d,credentials:'same-origin'});});"
		);
	}
}

/**
 * The Plugins screen's notice: there only (WordPress.org guidelines: no
 * notice on every admin page).
 */
function block_animator_plugins_screen_new_blocks_notice() {
	$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	if ( $screen && 'plugins' === $screen->id ) {
		block_animator_render_new_blocks_notices( true );
	}
}
add_action( 'admin_notices', 'block_animator_plugins_screen_new_blocks_notice' );

/**
 * "Turn them on" / "Keep them off" (admin-post.php): the plugin's new
 * compatible blocks on or left off; either way they join the known list.
 * Back to the page the notice was on.
 */
function block_animator_handle_new_blocks() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'You are not allowed to do this.', 'animando' ) );
	}
	check_admin_referer( BLOCK_ANIMATOR_NEW_BLOCKS_ACTION, 'block_animator_new_blocks_nonce' );
	$key    = isset( $_POST['group'] ) ? sanitize_text_field( wp_unslash( $_POST['group'] ) ) : '';
	$choice = isset( $_POST['choice'] ) ? sanitize_key( wp_unslash( $_POST['choice'] ) ) : '';
	block_animator_answer_new_blocks( $key, 'on' === $choice );

	$back = isset( $_POST['back'] ) ? esc_url_raw( wp_unslash( $_POST['back'] ) ) : '';
	wp_safe_redirect( $back ? $back : admin_url( 'plugins.php' ) );
	exit;
}
add_action( 'admin_post_' . BLOCK_ANIMATOR_NEW_BLOCKS_ACTION, 'block_animator_handle_new_blocks' );

/**
 * One plugin's answer.
 *
 * @param string $key     The group (block_animator_get_new_blocks()).
 * @param bool   $turn_on Turn them on, or keep them off.
 * @return string[] The group's blocks ([] when there is no such group).
 */
function block_animator_answer_new_blocks( $key, $turn_on ) {
	$groups = block_animator_get_new_blocks();
	if ( ! isset( $groups[ $key ] ) ) {
		return [];
	}
	$blocks = $groups[ $key ]['blocks'];
	if ( $turn_on ) {
		$allowed = get_option( 'block_animator_allowed_blocks', [] );
		update_option( 'block_animator_allowed_blocks', block_animator_apply_hard_deny( array_merge( is_array( $allowed ) ? $allowed : [], $blocks ) ) );
	}
	block_animator_add_known_blocks( $blocks );
	return $blocks;
}
