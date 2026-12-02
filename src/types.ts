/**
 * Risograph 3-face isometric shading palette for an Axon prism node.
 */
export interface RisographPalette {
	/** Top horizontal diamond face fill */
	top: string;
	/** Left vertical face fill (mid-tone) */
	left: string;
	/** Right vertical face fill (deep shadow tone) */
	right: string;
	/** Title label ink color rendered on the top face */
	titleColor: string;
	/** Pill badge background fill */
	tagBg: string;
	/** Pill badge text ink color */
	tagText: string;
}

export type BuiltInPaletteName =
	| "vermilion"
	| "cobalt"
	| "emerald"
	| "plum"
	| "amber"
	| "ink"
	| "danger"
	| "standby";

export type AxonPaletteName = BuiltInPaletteName | (string & {});

export interface AxonNode {
	/** Unique identifier referenced by pipes and stages */
	id: string;
	/** Primary label rendered on the top isometric face */
	title: string;
	/** Optional mono subtitle rendered cleanly below the prism */
	subtitle?: string;
	/** Optional pill badge rendered above the prism */
	badge?: string;
	/** Built-in Risograph palette name or custom palette key */
	palette: AxonPaletteName;
	/** Isometric grid X (U-axis, travels down-right) */
	x: number;
	/** Isometric grid Y (V-axis, travels down-left) */
	y: number;
	/** Optional prism half-width in SVG units (default: 74) */
	width?: number;
	/** Optional prism half-depth in SVG units (default: width / 2 for 2:1 iso) */
	depth?: number;
	/** Optional prism extrusion height in SVG units (default: 28) */
	height?: number;
	/** Detailed description shown in the node inspector on hover/focus */
	details?: string;
	/** Key-value telemetry pairs shown in the node inspector */
	metrics?: Record<string, string>;
}

export type AxonPipeKind = "flow" | "redirect" | "sync";

export interface AxonPipe {
	/** Unique identifier referenced by stage.activePipes */
	id: string;
	/** Source node ID */
	from: string;
	/** Destination node ID */
	to: string;
	/** Optional floating pill label placed along the pipe */
	label?: string;
	/** Visual routing style: orthogonal flow, elevated curved redirect arc, or side sync */
	kind?: AxonPipeKind;
	/** Enable animated packet dashes (default: true when active) */
	animated?: boolean;
	/** Custom stroke hex/CSS color override */
	color?: string;
}

export type AxonMetricTone = "good" | "warn" | "neutral";

export interface AxonStageMetric {
	label: string;
	value: string;
	tone?: AxonMetricTone;
}

export interface AxonStage {
	/** Unique stage identifier */
	id: string;
	/** Short stepper tab label (e.g. "01 Legacy") */
	label: string;
	/** Narrative headline displayed for this stage */
	headline: string;
	/** Concise story summary explaining what changes in this stage */
	summary: string;
	/** Node IDs rendered prominently in full palette */
	activeNodes: string[];
	/** Node IDs rendered muted in standby Risograph palette */
	standbyNodes?: string[];
	/** Node IDs rendered in danger palette to highlight bottlenecks/risk */
	dangerNodes?: string[];
	/** Pipe IDs currently transmitting in this stage */
	activePipes: string[];
	/** Optional stage highlight / architectural decision note */
	callout?: string;
	/** Optional KPI strip summarizing stage impact */
	metrics?: AxonStageMetric[];
}

export interface AxonViewBoxObject {
	x: number;
	y: number;
	width: number;
	height: number;
}

export type AxonViewBox = AxonViewBoxObject | string;

export interface AxonSpec {
	/** Architecture map title */
	title: string;
	/** Optional subtitle displayed in the header bar */
	subtitle?: string;
	/** Optional SVG viewBox override (auto-computed cleanly from nodes if omitted) */
	viewBox?: AxonViewBox;
	/** Optional custom Risograph palette definitions or preset overrides */
	palettes?: Record<string, Partial<RisographPalette>>;
	/** Isometric nodes placed on the 2:1 grid */
	nodes: AxonNode[];
	/** Directional pipes connecting nodes */
	pipes: AxonPipe[];
	/** Ordered storytelling stages */
	stages: AxonStage[];
}

export interface AxonParseResult {
	spec?: AxonSpec;
	error?: string;
}

export type AxonSoundEvent =
	| "hover-tick"
	| "stage-drop"
	| "switch"
	| "zoom-in"
	| "zoom-out";

export type AxonNodeStatus = "active" | "standby" | "danger" | "hidden";

export interface AxonMapProps {
	/** Parsed AxonSpec object or raw YAML / JSON specification string */
	spec: AxonSpec | string;
	/** Initial stage ID or 0-based index (uncontrolled mode) */
	initialStage?: string | number;
	/** Controlled active stage ID or 0-based index */
	stage?: string | number;
	/** Called whenever the active stage changes */
	onStageChange?: (stageId: string, index: number) => void;
	/** Called when a user selects/focuses or clears a node */
	onNodeSelect?: (node: AxonNode | null) => void;
	/** Optional audio hook — plugs straight into Web Audio engines like Tono */
	onSoundEvent?: (event: AxonSoundEvent) => void;
	/** Optional extra CSS class on the root container */
	className?: string;
	/** Show stage stepper and zoom toolbar (default: true) */
	showControls?: boolean;
	/** Show stage narrative card and metrics strip (default: true) */
	showNarrative?: boolean;
	/** Allow hover spotlight, click-to-focus, zoom, and pan (default: true) */
	interactive?: boolean;
}
