// WP
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useDispatch, useSelect } from '@wordpress/data';
import { Notice, TabPanel } from '@wordpress/components';
// Others
import { TbKeyframes, TbSettingsAutomation } from 'react-icons/tb';
// Block Animator
import { store } from '../../store';
import { getMode, getTab } from '../../../shared/model/animations';
import Icon from '../Icon';
import PresetFields from './PresetFields';
import KeyframeList from './KeyframeList';
import PlaybackRow from './PlaybackRow';
import TriggerOptions from './TriggerOptions';

/**
 * Presets / Keyframes tabs of an animation (spec: docs/ROADMAP.md ›
 * Presets › Editor). Clicking a tab only changes the view; the tab that
 * plays on the site carries "● Plays on the site", and the other one starts
 * with a bar offering "Use this one". The Repeat section and the trigger
 * options below it are shared; both start collapsed, and stay as they are
 * when the tab changes (the tab's content is drawn again: the state lives
 * here).
 *
 * @param {Object} props
 * @param {string} props.clientId
 * @param {Object} props.animation
 * @return {JSX.Element} Tabs.
 */
export default function AnimationTabs({ clientId, animation }) {
	const viewed = useSelect(
		(select) => select(store).getViewedTab(clientId, animation.id),
		[clientId, animation.id]
	);
	const { setActiveTab, setMode } = useDispatch(store);
	// TabPanel is uncontrolled: remount it (new key) only when the code
	// switches the tab ("Edit as keyframes"), not on clicks (keeps focus).
	const [switches, setSwitches] = useState(0);
	const [open, setOpen] = useState({ playback: false, trigger: false });
	const toggle = (section) =>
		setOpen((o) => ({ ...o, [section]: !o[section] }));
	const playing = getMode(animation);

	/**
	 * Tab title: icon, label, and the "plays on the site" mark. TabPanel
	 * renders any node; its types only say string.
	 *
	 * @param {string}                         tab
	 * @param {import('react-icons').IconType} icon
	 * @param {string}                         label
	 * @return {any} Title.
	 */
	const title = (tab, icon, label) => (
		<span className="tab-title">
			<span className="text-icon-button">
				<Icon icon={icon} />
				<span>{label}</span>
			</span>
			{playing === tab && (
				<span className="plays-on-site">
					{__('● Plays on the site', 'animando')}
				</span>
			)}
		</span>
	);

	return (
		<TabPanel
			key={switches}
			className="animation-tabs"
			initialTabName={viewed}
			onSelect={(tab) => tab !== viewed && setActiveTab(tab)}
			tabs={[
				{
					name: 'preset',
					title: title(
						'preset',
						TbSettingsAutomation,
						__('Presets', 'animando')
					),
				},
				{
					name: 'keyframes',
					title: title(
						'keyframes',
						TbKeyframes,
						__('Keyframes', 'animando')
					),
				},
			]}
		>
			{(tab) => {
				const notice = tab.name !== playing && (
					<Notice
						status="info"
						isDismissible={false}
						className="not-playing-notice"
						actions={[
							{
								label: __('Use this one', 'animando'),
								onClick: () =>
									setMode(clientId, animation.id, tab.name),
								variant: 'primary',
							},
						]}
					>
						{__(
							'This animation isn’t playing on the site.',
							'animando'
						)}
					</Notice>
				);
				return (
					<div className={`animation-tab animation-tab-${tab.name}`}>
						{tab.name === 'preset' ? (
							<div className="presets-subpanel subpanel">
								{notice}
								<PresetFields
									clientId={clientId}
									animation={animation}
									onEditAsKeyframes={() => {
										setActiveTab('keyframes');
										setSwitches((n) => n + 1);
									}}
								/>
							</div>
						) : (
							<KeyframeList
								clientId={clientId}
								animation={getTab(animation, 'keyframes')}
							>
								{notice}
							</KeyframeList>
						)}
						<PlaybackRow
							clientId={clientId}
							animation={animation}
							isOpen={open.playback}
							onToggle={() => toggle('playback')}
						/>
						<TriggerOptions
							clientId={clientId}
							animation={animation}
							isOpen={open.trigger}
							onToggle={() => toggle('trigger')}
							onOpen={() =>
								setOpen((o) => ({ ...o, trigger: true }))
							}
						/>
					</div>
				);
			}}
		</TabPanel>
	);
}
