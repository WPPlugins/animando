/** Stylesheets imported for webpack (type checking only, CQ-25). */
declare module '*.scss';

/** SVG files imported for webpack: a component (@svgr/webpack), and the URL. */
declare module '*.svg' {
	export const ReactComponent: import('react').FunctionComponent<
		import('react').SVGProps<SVGSVGElement>
	>;
	const url: string;
	export default url;
}

/*
 * The two WordPress packages used only through globals (wp.editor,
 * wp.plugins): the signatures we import, copied from their own types
 * (@wordpress/editor 14.34, @wordpress/plugins 7.34). Installing them would
 * pull a newer Gutenberg tree (core-data 7.54 and up) into node_modules.
 */
declare module '@wordpress/editor' {
	export function PluginSidebar(props: {
		name: string;
		title: string;
		children?: import('react').ReactNode;
		className?: string;
		isPinnable?: boolean;
		icon?: any;
	}): import('react').JSX.Element;
}

declare module '@wordpress/plugins' {
	export function registerPlugin(
		name: string,
		settings: {
			render: import('react').ComponentType;
			icon?: import('@wordpress/components').IconType;
			scope?: string;
		}
	): object | null;
}
