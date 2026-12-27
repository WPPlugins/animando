<?php
/**
 * Settings › Block Animator page. Included by block_animator_render_settings_page(),
 * which then calls block_animator_print_settings_page(): the page's variables
 * are local to that function.
 *
 * @package block-animator
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Print the page.
 */
function block_animator_print_settings_page() {
	$groups = block_animator_get_settings_block_groups( block_animator_get_known_block_types() );

	$group_labels = [
		'enabled'      => __( 'Active blocks', 'animando' ),
		'tested'       => __( 'Tested blocks', 'animando' ),
		'untested'     => __( 'Not tested', 'animando' ),
		'incompatible' => __( 'Incompatible', 'animando' ),
	];

	$status_labels = [
		'compatible'   => __( 'Compatible', 'animando' ),
		'suggestion'   => __( 'Compatible, see the tip', 'animando' ),
		'limited'      => __( 'Limited', 'animando' ),
		'incompatible' => __( 'Incompatible', 'animando' ),
		'untested'     => __( 'Not tested', 'animando' ),
	];

	// Legend: only the statuses the blocks on this page have (e.g. no
	// "Compatible, see the tip" while no block is marked so).
	$used_statuses = [];
	foreach ( $groups as $list ) {
		foreach ( array_keys( $list ) as $name ) {
			$used_statuses[ block_animator_get_shown_block_status( $name )['status'] ] = true;
		}
	}
	$legend = array_intersect_key( $status_labels, $used_statuses );

	/**
	 * Status icon (includes/status-icons.php) with its label for screen readers
	 * and as tooltip.
	 *
	 * @param string $status
	 * @return string HTML.
	 */
	$status_icon = static function ( $status ) use ( $status_labels ) {
		return '<span class="ba-status ba-status--' . esc_attr( $status ) . '" role="img" aria-label="' . esc_attr( $status_labels[ $status ] ) . '" title="' . esc_attr( $status_labels[ $status ] ) . '">'
			. BLOCK_ANIMATOR_STATUS_ICONS[ $status ]
			. '</span>';
	};

	$trigger_labels = [
		'load'  => __( 'Load', 'animando' ),
		'click' => __( 'Click', 'animando' ),
		'hover' => __( 'Hover', 'animando' ),
	];

	/**
	 * One block row (0.6.5: the list layout of the Presets tab, `.ba-list`):
	 * the status icon in a narrow column; the "allowed" checkbox and the
	 * name, the compatibility tip, and "Tested with" below; the trigger
	 * checkboxes on the right. The trigger boxes are printed only for blocks already enabled
	 * (saved); unticking a block hides them at once (src/admin/admin.scss).
	 *
	 * @param string        $name
	 * @param object        $block_type Block type, or a JavaScript-only block's stand-in.
	 * @param bool          $is_allowed
	 */
	$render_block_row = static function ( $name, $block_type, $is_allowed ) use ( $trigger_labels, $status_icon ) {
		$label    = $block_type->title ? $block_type->title : $name;
		$triggers = block_animator_get_block_triggers( $name );
		$field    = 'block_animator_block_triggers[' . $name . '][]';
		$status   = block_animator_get_shown_block_status( $name );
		$locked   = block_animator_is_locked_block( $name );
		?>
		<div class="ba-list-row ba-block-row<?php echo $locked ? ' is-locked' : ''; ?>">
			<span class="ba-list-icon"><?php echo wp_kses( $status_icon( $status['status'] ), block_animator_icon_allowed_html() ); ?></span>
			<div class="ba-list-main">
				<label>
					<input
						type="checkbox"
						class="ba-block-allowed"
						name="block_animator_allowed_blocks[]"
						value="<?php echo esc_attr( $name ); ?>"
						<?php disabled( $locked ); ?>
						<?php checked( $is_allowed ); ?> />
					<strong><?php echo esc_html( $label ); ?></strong>
					<span class="ba-block-name"> (<?php echo esc_html( $name ); ?>)</span>
				</label>
				<?php
				$tip = block_animator_get_block_tip( $name ); // the note, and why a trigger is off (F5, COMPAT-10)
				if ( $tip !== '' ) :
					$tip_id = 'ba-tip-' . sanitize_html_class( str_replace( '/', '-', $name ) );
					?>
					<?php // Compatibility note: a balloon above the info icon on hover, focus or tap (src/admin/). Next to the name, outside the label, so a click on it doesn't tick the box (2026-11-11). The text stays in the row, so the search finds it. ?>
					<span class="ba-tip">
						<button type="button" class="ba-tip-icon" aria-label="<?php esc_attr_e( 'Compatibility note', 'animando' ); ?>" aria-describedby="<?php echo esc_attr( $tip_id ); ?>">
							<?php echo wp_kses( BLOCK_ANIMATOR_SETTINGS_ICONS['info'], block_animator_icon_allowed_html() ); ?>
						</button>
						<span class="ba-block-note" role="tooltip" id="<?php echo esc_attr( $tip_id ); ?>"><?php echo esc_html( $tip ); ?></span>
					</span>
				<?php endif; ?>
				<?php $tested_with = block_animator_get_tested_with( $name ); // 0.6.9: integrated plugins' blocks; its own line (2026-11-11) ?>
				<?php if ( $tested_with ) : ?>
					<span class="ba-tested-with"><?php echo esc_html( $tested_with ); ?></span>
				<?php endif; ?>
			</div>
			<?php // data-colname: its column's name, shown before the boxes when the row stacks on a phone (as WordPress' list tables). ?>
			<div class="ba-list-actions" data-colname="<?php esc_attr_e( 'Triggers', 'animando' ); ?>">
				<?php if ( $is_allowed ) : // shown once the block is enabled and saved ?>
				<span class="ba-block-triggers" role="group" aria-label="<?php /* translators: %s: block title. */ echo esc_attr( sprintf( __( 'Triggers for %s', 'animando' ), $label ) ); ?>">
					<input type="hidden" name="<?php echo esc_attr( $field ); ?>" value="" />
					<?php foreach ( $trigger_labels as $type => $trigger_label ) : ?>
						<label>
							<input
								type="checkbox"
								name="<?php echo esc_attr( $field ); ?>"
								value="<?php echo esc_attr( $type ); ?>"
								aria-label="<?php /* translators: 1: block title, 2: trigger (Load, Click, Hover). */ echo esc_attr( sprintf( __( '%1$s: %2$s', 'animando' ), $label, $trigger_label ) ); ?>"
								<?php checked( in_array( $type, $triggers, true ) ); ?> />
							<?php echo esc_html( $trigger_label ); ?>
						</label>
					<?php endforeach; ?>
				</span>
				<?php endif; ?>
			</div>
		</div>
		<?php
	};
	?>

	<?php
	$tab        = block_animator_get_settings_tab();
	$tab_labels = [
		'general'  => __( 'General', 'animando' ),
		'blocks'   => __( 'Blocks', 'animando' ),
		'presets'  => __( 'Presets', 'animando' ),
		'advanced' => __( 'Advanced', 'animando' ),
	];
	?>
	<?php // Layout of core's Privacy and Site Health pages (0.6.8): a white header with the title and the tabs, the content centred below. The plugin's own classes, core's values (src/admin/admin.scss). ?>
	<div class="ba-settings-header">
		<div class="ba-settings-title-section">
			<?php // The logo is the visible title (user, 2026-11-11); the h1 keeps the title for screen readers. ?>
			<h1>
				<?php echo wp_kses( block_animator_get_settings_logo(), block_animator_icon_allowed_html() ); ?>
				<span class="screen-reader-text"><?php esc_html_e( 'Animando Settings', 'animando' ); ?></span>
			</h1>
		</div>
		<?php // One tab shown at a time, `?tab=…` in the URL (0.6.5). ?>
		<nav class="ba-settings-tabs" aria-label="<?php esc_attr_e( 'Animando settings', 'animando' ); ?>">
			<?php foreach ( $tab_labels as $key => $tab_label ) : ?>
				<a
					href="<?php echo esc_url( block_animator_settings_tab_url( $key ) ); ?>"
					class="ba-settings-tab<?php echo $key === $tab ? ' is-active' : ''; ?>"
					<?php echo $key === $tab ? 'aria-current="page"' : ''; ?>><?php echo esc_html( $tab_label ); ?></a>
			<?php endforeach; ?>
		</nav>
	</div>
	<?php // WordPress moves the admin notices here, below the header and above the content. ?>
	<hr class="wp-header-end" />

	<div class="wrap ba-settings ba-settings-body ba-settings-body--<?php echo esc_attr( $tab ); ?>">
		<?php echo wp_kses( BLOCK_ANIMATOR_ICON_SPRITE, block_animator_icon_allowed_html() ); ?>

		<?php if ( 'general' === $tab ) : ?>
			<?php // Each tab's form posts only its own settings group (block_animator_option_group()). ?>
			<?php block_animator_render_page_builder_note(); // 0.6.11, when a page builder is active ?>
		<form method="post" action="options.php" class="ba-tab-general">
			<?php settings_fields( block_animator_option_group( 'general' ) ); ?>

			<table class="form-table" role="presentation">
				<tbody>
					<tr>
						<th scope="row"><?php esc_html_e( 'Disable Animando', 'animando' ); ?></th>
						<td>
							<input type="hidden" name="block_animator_disabled" value="0" />
							<label>
								<input
									type="checkbox"
									name="block_animator_disabled"
									value="1"
									<?php checked( block_animator_is_disabled() ); ?> />
								<?php esc_html_e( 'Turn off all animations on the site', 'animando' ); ?>
							</label>
							<p class="description"><?php esc_html_e( 'Animations and settings are kept; uncheck to turn them back on.', 'animando' ); ?></p>
						</td>
					</tr>
					<?php
					$overflow_mode    = block_animator_get_overflow_mode();
					$overflow_choices = [
						'content' => [
							__( 'Content area (recommended)', 'animando' ),
							__( 'Hides what sticks out sideways of the post content or template part that contains animated blocks. Block themes only.', 'animando' ),
						],
						'page'    => [
							__( 'Whole page', 'animando' ),
							__( 'Hides what sticks out sideways of the page, on pages with animated blocks. Use it with classic themes (they show the content of posts and pages made in the block editor too, but have no block content area to clip), or when "Content area" is not enough.', 'animando' ),
						],
						'off'     => [
							__( 'Off', 'animando' ),
							__( 'Blocks animated from outside the screen may add a horizontal scrollbar.', 'animando' ),
						],
					];
					?>
					<?php
					$touch_hover_mode    = block_animator_get_touch_hover();
					$touch_hover_choices = [
						'tap' => [
							__( 'Play on tap (default)', 'animando' ),
							__( 'A tap plays the hover animation, unless the block also has a click animation: then the tap plays only the click.', 'animando' ),
						],
						'off' => [
							__( 'Off', 'animando' ),
							__( 'Hover animations never play on touch screens. Load and click animations are unaffected.', 'animando' ),
						],
					];
					?>
					<?php
					$while_running_mode    = block_animator_get_while_running();
					$while_running_choices = [
						'finish' => [
							__( 'Let it finish (default)', 'animando' ),
							__( 'The running animation completes and the new one is ignored, not queued. Exceptions: a load animation always plays, a click or hover stops a repeating load animation, and a click stops a hover animation.', 'animando' ),
						],
						'start'  => [
							__( 'Start immediately', 'animando' ),
							__( 'The running animation stops and the new one starts from its own starting point, so the block can jump. The same animation triggered again is still ignored while it runs.', 'animando' ),
						],
					];
					?>
					<?php // Lines between the sections (user, 2026-11-11). ?>
					<tr class="ba-section-rule"><td colspan="2"><hr /></td></tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'When a new animation triggers while one runs', 'animando' ); ?></th>
						<td>
							<fieldset>
								<legend class="screen-reader-text"><?php esc_html_e( 'When a new animation triggers while one runs', 'animando' ); ?></legend>
								<?php foreach ( $while_running_choices as $value => [$label, $help] ) : ?>
									<label class="ba-overflow-choice ba-while-running-choice">
										<input
											type="radio"
											name="block_animator_while_running"
											value="<?php echo esc_attr( $value ); ?>"
											<?php checked( $while_running_mode, $value ); ?> />
										<?php echo esc_html( $label ); ?>
										<span class="description"><?php echo esc_html( $help ); ?></span>
									</label>
								<?php endforeach; ?>
							</fieldset>
						</td>
					</tr>
					<?php
					$devices_on     = block_animator_get_devices();
					$device_widths  = block_animator_get_schema()['devices'];
					$device_choices = [
						'desktop' => sprintf(
							/* translators: %d: screen width in pixels. */
							__( 'Desktop (%d px and wider)', 'animando' ),
							$device_widths['desktop']['min']
						),
						'tablet'  => sprintf(
							/* translators: 1: smallest screen width in pixels, 2: largest. */
							__( 'Tablet (%1$d to %2$d px)', 'animando' ),
							$device_widths['tablet']['min'],
							floor( $device_widths['tablet']['max'] )
						),
						'mobile'  => sprintf(
							/* translators: %d: screen width in pixels. */
							__( 'Mobile (up to %d px)', 'animando' ),
							floor( $device_widths['mobile']['max'] )
						),
					];
					?>
					<?php // Lines between the sections (user, 2026-11-11). ?>
					<tr class="ba-section-rule"><td colspan="2"><hr /></td></tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'Play animations on', 'animando' ); ?></th>
						<td>
							<fieldset>
								<legend class="screen-reader-text"><?php esc_html_e( 'Play animations on', 'animando' ); ?></legend>
								<?php // Always posted: with no box ticked the option must still save. ?>
								<input type="hidden" name="block_animator_devices[]" value="" />
								<?php foreach ( $device_choices as $value => $label ) : ?>
									<label class="ba-overflow-choice ba-device-choice">
										<input
											type="checkbox"
											name="block_animator_devices[]"
											value="<?php echo esc_attr( $value ); ?>"
											<?php checked( in_array( $value, $devices_on, true ) ); ?> />
										<?php echo esc_html( $label ); ?>
									</label>
								<?php endforeach; ?>
								<p class="description ba-note"><?php esc_html_e( 'By screen width, not by device: a large tablet held sideways counts as Desktop, and the setting follows when a device is rotated. On a device that is off, blocks stay in their normal position. The editor and Preview are not affected.', 'animando' ); ?></p>
								<?php if ( [] === $devices_on ) : ?>
									<p class="description ba-note ba-devices-none"><?php esc_html_e( 'No device is selected: no animation plays on the site, and its script is not loaded.', 'animando' ); ?></p>
								<?php endif; ?>
							</fieldset>
						</td>
					</tr>
					<?php // Lines between the sections (user, 2026-11-11). ?>
					<tr class="ba-section-rule"><td colspan="2"><hr /></td></tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'Hover animations on touch screens', 'animando' ); ?></th>
						<td>
							<fieldset>
								<legend class="screen-reader-text"><?php esc_html_e( 'Hover animations on touch screens', 'animando' ); ?></legend>
								<?php foreach ( $touch_hover_choices as $value => [$label, $help] ) : ?>
									<label class="ba-overflow-choice ba-touch-hover-choice">
										<input
											type="radio"
											name="block_animator_touch_hover"
											value="<?php echo esc_attr( $value ); ?>"
											<?php checked( $touch_hover_mode, $value ); ?> />
										<?php echo esc_html( $label ); ?>
										<span class="description"><?php echo esc_html( $help ); ?></span>
									</label>
								<?php endforeach; ?>
								<p class="description ba-note"><?php esc_html_e( '“Repeat while the pointer is over the block” plays one cycle per tap.', 'animando' ); ?></p>
								<p class="description ba-note"><?php esc_html_e( 'With Mobile off under “Play animations on”, this has no effect on phones.', 'animando' ); ?></p>
							</fieldset>
						</td>
					</tr>
					<?php // Lines between the sections (user, 2026-11-11). ?>
					<tr class="ba-section-rule"><td colspan="2"><hr /></td></tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'Prevent scrollbars caused by animations', 'animando' ); ?></th>
						<td>
							<fieldset>
								<legend class="screen-reader-text"><?php esc_html_e( 'Prevent scrollbars caused by animations', 'animando' ); ?></legend>
								<?php foreach ( $overflow_choices as $value => [$label, $help] ) : ?>
									<label class="ba-overflow-choice">
										<input
											type="radio"
											name="block_animator_prevent_overflow"
											value="<?php echo esc_attr( $value ); ?>"
											<?php checked( $overflow_mode, $value ); ?> />
										<?php echo esc_html( $label ); ?>
										<span class="description"><?php echo esc_html( $help ); ?></span>
									</label>
								<?php endforeach; ?>
							</fieldset>
						</td>
					</tr>
				</tbody>
			</table>

			<?php // Last field of the form: see block_animator_refuse_cut_short_form(). ?>
			<input type="hidden" name="<?php echo esc_attr( BLOCK_ANIMATOR_FORM_END_FIELD ); ?>" value="1" />
			<?php submit_button(); ?>
		</form>

		<?php elseif ( 'blocks' === $tab ) : ?>
			<?php
			// Compatible blocks of plugins installed after the last save
			// (0.6.11): outside the form, they have forms of their own.
			block_animator_render_new_blocks_notices();
			?>
			<?php // data-rows-field: the rows go in that one field on submit (src/admin/blocksForm.js). ?>
		<form method="post" action="options.php" class="ba-tab-blocks" data-rows-field="<?php echo esc_attr( BLOCK_ANIMATOR_BLOCK_ROWS_FIELD ); ?>">
			<?php settings_fields( block_animator_option_group( 'blocks' ) ); ?>

			<h2><?php esc_html_e( 'Animatable Block Types', 'animando' ); ?></h2>

			<?php
			// IMPORTANT: allow "no blocks" by always posting the field.
			?>
			<input type="hidden" name="block_animator_allowed_blocks[]" value="" />

			<p class="ba-status-legend">
				<?php foreach ( $legend as $status => $status_label ) : ?>
					<span><?php echo wp_kses( $status_icon( $status ), block_animator_icon_allowed_html() ); ?><?php echo esc_html( $status_label ); ?></span>
				<?php endforeach; ?>
			</p>
			<p class="ba-block-search">
				<label for="ba-block-search"><?php esc_html_e( 'Find a block', 'animando' ); ?></label>
				<input type="search" id="ba-block-search" class="regular-text" placeholder="<?php esc_attr_e( 'e.g. flip, core/, themeisle', 'animando' ); ?>" autocomplete="off" />
			</p>

			<div class="ba-block-list">
				<?php
				foreach ( $groups as $group => $list ) :
					if ( empty( $list ) ) {
						continue;
					}
					$title = sprintf( '%s (%d)', $group_labels[ $group ], count( $list ) );
					?>
					<?php // An accordion: one group open at a time, all closed at first; admin.js opens the one left open. Each group scrolls on its own; its title and column header stay above its rows. ?>
					<details class="ba-block-group" data-group="<?php echo esc_attr( $group ); ?>">
						<summary><strong><?php echo esc_html( $title ); ?></strong></summary>
						<?php if ( 'untested' === $group ) : // COMPAT-9: the fallback, in words ?>
							<p class="description ba-block-group-description"><?php esc_html_e( 'Not tested: if it misbehaves, wrap it in a Group and animate the Group.', 'animando' ); ?></p>
						<?php endif; ?>
						<div class="ba-list">
							<?php // A header row naming the columns, as WordPress' list tables (manager, 2026-11-11). ?>
							<div class="ba-list-head">
								<span class="ba-list-icon" aria-hidden="true"><?php esc_html_e( 'Status', 'animando' ); ?></span>
								<span class="ba-list-main">
									<?php // Select all (0.6.8): ticks or unticks the shown rows of this group that can be changed (admin.js); not posted. ?>
									<label class="hide-if-no-js">
										<input
											type="checkbox"
											class="ba-block-select-all"
											aria-label="<?php /* translators: %s: group name (Enabled, Tested, …). */ echo esc_attr( sprintf( __( 'Select all shown blocks in %s', 'animando' ), $group_labels[ $group ] ) ); ?>" />
									</label>
									<span aria-hidden="true"><?php esc_html_e( 'Block', 'animando' ); ?></span>
								</span>
								<span class="ba-list-actions" aria-hidden="true"><?php echo 'enabled' === $group ? esc_html__( 'Triggers', 'animando' ) : ''; ?></span>
							</div>
							<div class="ba-list-rows">
								<?php
								foreach ( $list as $name => $block_type ) {
									$render_block_row( $name, $block_type, $group === 'enabled' );
								}
								?>
							</div>
						</div>
					</details>
				<?php endforeach; ?>
				<p class="ba-block-no-match" hidden><?php esc_html_e( 'No block matches.', 'animando' ); ?></p>
			</div>

			<p class="description">
				<?php esc_html_e( 'On first use, the plugin uses its built-in defaults.', 'animando' ); ?>
				<br />
				<?php esc_html_e( 'Load / Click / Hover (shown after saving): the triggers the editor offers for each block type. Blocks that react to clicks or hovers themselves (accordions, tabs, flip cards) start without them. Animations on a trigger you turn off are kept, but do not play on the site.', 'animando' ); ?>
			</p>

			<?php // Only when it can unlock a block (0.6.8): not saved without the field, the option goes back to off, which changes nothing then. ?>
			<?php if ( block_animator_has_unlockable_blocks( array_keys( block_animator_get_known_block_types() ) ) ) : ?>
			<p>
				<input type="hidden" name="block_animator_allow_incompatible" value="0" />
				<label>
					<input
						type="checkbox"
						name="block_animator_allow_incompatible"
						value="1"
						<?php checked( block_animator_allows_incompatible() ); ?> />
					<?php esc_html_e( 'Allow blocks marked incompatible (advanced)', 'animando' ); ?>
				</label>
			</p>
			<p class="description"><?php esc_html_e( 'Incompatible blocks were tested and break with Animando (see the note next to each). Enable them only if you know the limitation does not affect your site. Save to unlock them.', 'animando' ); ?></p>
			<?php endif; ?>

			<?php // Last field of the form: see block_animator_refuse_cut_short_form(). ?>
			<input type="hidden" name="<?php echo esc_attr( BLOCK_ANIMATOR_FORM_END_FIELD ); ?>" value="1" />
			<?php submit_button(); ?>
		</form>

		<?php elseif ( 'presets' === $tab ) : ?>
			<?php // Saved presets and built-ins (0.6.5): changes save at once (REST), no form. Its notices (admin.js) show at the top of the tab. ?>
		<div id="ba-presets-notices" aria-live="polite"></div>
		<h2 id="ba-presets-title"><?php esc_html_e( 'Presets', 'animando' ); ?></h2>
		<p class="description">
			<?php esc_html_e( 'Save a preset from an animation’s Keyframes tab in the editor (Save as preset…, below the keyframes). Hidden presets leave the editor’s list, but keep playing in the animations that use them. Changes are saved at once.', 'animando' ); ?>
		</p>
		<div id="ba-presets-settings" class="ba-presets-settings" aria-labelledby="ba-presets-title">
			<p class="description"><?php esc_html_e( 'Loading…', 'animando' ); ?></p>
		</div>

		<?php else : ?>
			<?php // Laid out as General (user, 2026-11-11): each section's title on the left, its content on the right, lines between them. Not a form table: the sections are separate forms and a React tool. ?>
		<div class="ba-sections">
			<section class="ba-section">
				<?php // Remove all animations (0.6.6): batches through REST (includes/cleanup.php); admin.js runs it. ?>
				<h2 id="ba-cleanup-title" class="ba-section-title"><?php esc_html_e( 'Remove all animations', 'animando' ); ?></h2>
				<div class="ba-section-content">
					<p class="description">
						<?php esc_html_e( 'Removes every animation from the site’s posts, pages, patterns and templates, and the classes Animando added to their blocks. Nothing else in the content changes. Each changed post is saved as a new revision, so you can restore it. Settings and saved presets are kept. On large sites, the WP-CLI command wp animando cleanup does the same.', 'animando' ); ?>
					</p>
					<div id="ba-cleanup-tool" class="ba-cleanup-tool" aria-labelledby="ba-cleanup-title">
						<p class="description"><?php esc_html_e( 'Loading…', 'animando' ); ?></p>
					</div>
				</div>
			</section>
			<hr class="ba-section-rule" />
			<section class="ba-section">
				<h2 class="ba-section-title"><?php esc_html_e( 'Uninstall', 'animando' ); ?></h2>
				<form method="post" action="options.php" class="ba-tab-advanced ba-section-content">
					<?php settings_fields( block_animator_option_group( 'advanced' ) ); ?>
					<input type="hidden" name="block_animator_delete_data_on_uninstall" value="0" />
					<p>
						<label>
							<input
								type="checkbox"
								name="block_animator_delete_data_on_uninstall"
								value="1"
								<?php checked( (bool) get_option( 'block_animator_delete_data_on_uninstall', false ) ); ?> />
							<?php esc_html_e( 'Delete all animation data when the plugin is uninstalled', 'animando' ); ?>
						</label>
					</p>
					<p class="description">
						<?php esc_html_e( 'When you delete the plugin, everything it saved is removed: the animations in your content (as with “Remove all animations”), the settings and the saved presets. Off, nothing is removed, and reinstalling the plugin finds everything as it was. Uninstalling runs in one request: on very large sites, remove the animations first with the button above or with WP-CLI.', 'animando' ); ?>
					</p>
					<?php // Last field of the form: see block_animator_refuse_cut_short_form(). ?>
					<input type="hidden" name="<?php echo esc_attr( BLOCK_ANIMATOR_FORM_END_FIELD ); ?>" value="1" />
					<?php submit_button(); ?>
				</form>
			</section>
			<hr class="ba-section-rule" />
			<section class="ba-section">
				<h2 class="ba-section-title"><?php esc_html_e( 'Reset', 'animando' ); ?></h2>
				<div class="ba-section-content">
					<p class="description">
						<?php esc_html_e( 'This will remove your saved settings (general options, allowed blocks, triggers, hidden presets, the uninstall option) and revert to the plugin defaults. Your saved presets are kept.', 'animando' ); ?>
					</p>
					<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
						<?php wp_nonce_field( 'block_animator_reset_defaults', 'block_animator_reset_nonce' ); ?>
						<input type="hidden" name="action" value="block_animator_reset_defaults" />
						<?php
						submit_button(
							__( 'Reset to defaults', 'animando' ),
							'delete',
							'submit',
							false,
							[
								'onclick' => "return confirm('" . esc_js( __( 'Reset Animando settings to defaults?', 'animando' ) ) . "');",
							]
						);
						?>
					</form>
				</div>
			</section>
		</div>
		<?php endif; ?>
		<?php
		// "Rate Animando" (1.1.0): a plain, fixed link on every tab. Never a
		// notice: not dismissible, not counted or repeated, no incentive
		// (WordPress.org guidelines).
		?>
		<p class="ba-settings-footer">
			<a href="<?php echo esc_url( BLOCK_ANIMATOR_REVIEW_URL ); ?>" target="_blank" rel="noopener noreferrer">
				<?php esc_html_e( 'Rate Animando on WordPress.org', 'animando' ); ?>
				<span class="screen-reader-text"><?php esc_html_e( '(opens in a new tab)', 'animando' ); ?></span>
			</a>
		</p>
	</div>
	<?php
}
