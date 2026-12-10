// WP
import { __ } from '@wordpress/i18n';
import { useSelect } from '@wordpress/data';
import { useInstanceId } from '@wordpress/compose';
import {
	Button,
	Dropdown,
	MenuGroup,
	MenuItemsChoice,
	NavigableMenu,
} from '@wordpress/components';
import { chevronDown } from '@wordpress/icons';
// Others
import { TbSettingsAutomation, TbSettingsHeart } from 'react-icons/tb';
// Block Animator
import { store } from '../../store';
import { offeredPresets } from '../../../shared/presets';
import { isHiddenPreset } from '../../settings';
import {
	PRESET_LABELS,
	PRESET_GROUP_LABELS,
	builtInPresetLabel,
	sortByLabel,
} from '../../presetLabels';
import Icon from '../Icon';

/**
 * Heading of a preset group, with its marker (0.6.5): a gear for the
 * built-in presets (as the Presets tab), a gear with a heart for the saved
 * ones. Markers only, never buttons.
 *
 * @param {import('react-icons').IconType} icon
 * @param {string}                         label
 * @return {any} Heading.
 */
const groupHeading = (icon, label) =>
	/** @type {any} MenuGroup renders any node; its types only say string. */ (
		(
			<span className="preset-group-heading">
				<Icon icon={icon} size={18} />
				{label}
			</span>
		)
	);

const noop = () => {};

/**
 * A choice's label; the hidden preset in use gets a "Hidden" tag.
 *
 * @param {string}  label
 * @param {boolean} isHidden
 * @return {any} Label.
 */
const choiceLabel = (label, isHidden) =>
	isHidden ? (
		<>
			{label}
			<span className="preset-hidden-tag">
				{__('Hidden', 'animando')}
			</span>
		</>
	) : (
		label
	);

/**
 * The preset list of the Presets tab (0.6.5): a menu of radio items in two
 * groups, "My presets" (saved presets) first, then "Presets" (the
 * built-ins, by kind). Presets hidden in Settings › Presets are left out,
 * except the one in use, which gets a "Hidden" tag (as in Settings; it
 * keeps playing). A retired built-in (Bounce In, 0.6.10) is listed only
 * for the animation that uses it, labelled "(retired)" (offeredPresets()),
 * and leaves the list once another preset is picked. A native select can't
 * show the groups' markers.
 * Without a preset the button reads "Select a preset": a placeholder, not
 * a preset (no default preset).
 *
 * @param {Object}                 props
 * @param {string}                 props.value    Preset name; '' for none.
 * @param {(name: string) => void} props.onChange Called with the chosen preset.
 * @return {JSX.Element} Picker.
 */
export default function PresetPicker({ value, onChange }) {
	const saved = useSelect((select) => select(store).getSavedPresets(), []);
	const id = useInstanceId(PresetPicker, 'preset-picker');
	const shown = (name) => !isHiddenPreset(name) || name === value;
	const builtIns = offeredPresets(value);
	const savedName = saved.find((p) => p.id === value)?.name;
	/** @type {string} */
	let label = __('Select a preset', 'animando');
	if (PRESET_LABELS[value]) {
		label = builtInPresetLabel(value);
	} else if (value) {
		label = savedName ?? value;
	}
	const savedChoices = saved
		.filter((p) => shown(p.id))
		.map((p) => ({
			value: p.id,
			label: choiceLabel(p.name, isHiddenPreset(p.id)),
		}));
	const hasBuiltIns = builtIns.some((p) => shown(p.name));
	// Alphabetical within each group, by the translated label (2026-11-11).
	const builtInChoices = (group) =>
		sortByLabel(
			builtIns.filter((p) => p.group === group && shown(p.name))
		).map((p) => ({
			value: p.name,
			label: choiceLabel(
				builtInPresetLabel(p.name),
				isHiddenPreset(p.name)
			),
		}));

	return (
		<div className="preset-picker">
			<span id={`${id}-label`} className="preset-picker-label">
				{__('Preset', 'animando')}
			</span>
			<Dropdown
				popoverProps={{ placement: 'bottom-start' }}
				contentClassName="preset-picker-menu"
				renderToggle={({ isOpen, onToggle }) => (
					<Button
						className={`preset-picker-toggle${
							value ? '' : ' is-placeholder'
						}`}
						onClick={onToggle}
						aria-expanded={isOpen}
						aria-haspopup="true"
						aria-labelledby={`${id}-label ${id}-value`}
						icon={chevronDown}
						iconPosition="right"
						__next40pxDefaultSize
					>
						<span id={`${id}-value`}>{label}</span>
					</Button>
				)}
				renderContent={({ onClose }) => {
					const select = (name) => {
						onChange(name);
						onClose();
					};
					return (
						<NavigableMenu
							role="menu"
							aria-labelledby={`${id}-label`}
						>
							{savedChoices.length > 0 && (
								<MenuGroup
									className="preset-group-saved"
									label={groupHeading(
										TbSettingsHeart,
										__('My presets', 'animando')
									)}
								>
									<MenuItemsChoice
										choices={savedChoices}
										value={value}
										onSelect={select}
										onHover={noop}
									/>
								</MenuGroup>
							)}
							{hasBuiltIns && (
								<MenuGroup
									className="preset-group-built-in"
									label={groupHeading(
										TbSettingsAutomation,
										__('Presets', 'animando')
									)}
								>
									{Object.entries(PRESET_GROUP_LABELS).map(
										([group, groupLabel]) =>
											builtInChoices(group).length >
												0 && (
												<MenuGroup
													key={group}
													label={groupLabel}
													className="preset-kind"
												>
													<MenuItemsChoice
														choices={builtInChoices(
															group
														)}
														value={value}
														onSelect={select}
														onHover={noop}
													/>
												</MenuGroup>
											)
									)}
								</MenuGroup>
							)}
						</NavigableMenu>
					);
				}}
			/>
		</div>
	);
}
