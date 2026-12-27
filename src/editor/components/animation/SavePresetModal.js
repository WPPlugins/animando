// WP
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useDispatch } from '@wordpress/data';
import {
	Button,
	Flex,
	Modal,
	Notice,
	TextControl,
} from '@wordpress/components';
// Block Animator
import { store } from '../../store';

/** Longest preset name (includes/presets.php, BLOCK_ANIMATOR_PRESET_NAME_MAX_LENGTH). */
const NAME_MAX_LENGTH = 60;

/**
 * "Save as preset…" (0.6.5, administrators): asks for the name, then saves
 * the animation's Keyframes tab as a preset of the site ("My presets").
 * Errors from the server (a name already used, the limit reached) show in
 * the dialog.
 *
 * @param {Object}     props
 * @param {string}     props.clientId
 * @param {Object}     props.animation
 * @param {() => void} props.onClose
 * @return {JSX.Element} Dialog.
 */
export default function SavePresetModal({ clientId, animation, onClose }) {
	const { saveAsPreset } = useDispatch(store);
	const [name, setName] = useState(animation.name);
	const [isBusy, setBusy] = useState(false);
	const [error, setError] = useState('');

	const save = async (event) => {
		event.preventDefault();
		if (!name.trim() || isBusy) return;
		setBusy(true);
		setError('');
		try {
			await saveAsPreset(clientId, animation.id, name.trim());
			onClose();
		} catch (e) {
			setError(
				e?.message || __('The preset couldn’t be saved.', 'animando')
			);
			setBusy(false);
		}
	};

	return (
		<Modal
			title={__('Save as preset', 'animando')}
			onRequestClose={onClose}
			className="save-preset-modal"
			size="small"
		>
			<form onSubmit={save}>
				<p className="description">
					{__(
						'Saves the Keyframes tab (starting point and keyframes) as a preset of this site, in “My presets”.',
						'animando'
					)}
				</p>
				{error && (
					<Notice status="error" isDismissible={false}>
						{error}
					</Notice>
				)}
				<TextControl
					className="save-preset-name"
					label={__('Preset name', 'animando')}
					value={name}
					maxLength={NAME_MAX_LENGTH}
					onChange={setName}
					__next40pxDefaultSize
					__nextHasNoMarginBottom
				/>
				<Flex justify="flex-end" className="save-preset-actions">
					<Button variant="tertiary" onClick={onClose}>
						{__('Cancel', 'animando')}
					</Button>
					<Button
						variant="primary"
						type="submit"
						isBusy={isBusy}
						disabled={!name.trim() || isBusy}
						accessibleWhenDisabled
					>
						{__('Save preset', 'animando')}
					</Button>
				</Flex>
			</form>
		</Modal>
	);
}
