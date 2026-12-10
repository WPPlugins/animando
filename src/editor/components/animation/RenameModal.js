// WP
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useDispatch } from '@wordpress/data';
import { Button, Flex, Modal, TextControl } from '@wordpress/components';
// Block Animator
import { store } from '../../store';

/**
 * "Rename…" (0.6.7): the animation's name, in a small dialog like "Save as
 * preset…". An empty name can't be saved.
 *
 * @param {Object}     props
 * @param {string}     props.clientId
 * @param {Object}     props.animation
 * @param {() => void} props.onClose
 * @return {JSX.Element} Dialog.
 */
export default function RenameModal({ clientId, animation, onClose }) {
	const { renameAnimation } = useDispatch(store);
	const [name, setName] = useState(animation.name);

	const save = (event) => {
		event.preventDefault();
		if (!name.trim()) return;
		renameAnimation(clientId, animation.id, name);
		onClose();
	};

	return (
		<Modal
			title={__('Rename animation', 'animando')}
			onRequestClose={onClose}
			className="rename-animation-modal"
			size="small"
		>
			<form onSubmit={save}>
				<TextControl
					label={__('Name', 'animando')}
					value={name}
					onChange={setName}
					__next40pxDefaultSize
					__nextHasNoMarginBottom
				/>
				<Flex justify="flex-end" className="modal-actions">
					<Button variant="tertiary" onClick={onClose}>
						{__('Cancel', 'animando')}
					</Button>
					<Button
						variant="primary"
						type="submit"
						disabled={!name.trim()}
						accessibleWhenDisabled
					>
						{__('Rename', 'animando')}
					</Button>
				</Flex>
			</form>
		</Modal>
	);
}
