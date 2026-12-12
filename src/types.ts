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

export type BrandPaletteName =
	| "redis"
	| "valkey"
	| "rabbitmq"
	| "kafka"
	| "redpanda"
	| "nats"
	| "postgres"
	| "mysql"
	| "mongodb"
	| "clickhouse"
	| "nginx"
	| "traefik"
	| "caddy"
	| "minio"
	| "elastic"
	| "grafana"
	| "prometheus"
	| "memcached"
	| "supabase"
	| "cloudflare";

export type AxonPaletteName =
	| BuiltInPaletteName
	| BrandPaletteName
	| (string & {});

export type AxonNodeShape =
	| "cube"
	| "cylinder"
	| "stack"
	| "shard"
	| "cluster";

export type AxonShapeCount = 2 | 3 | 4;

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
	/** Architectural isometric silhouette (default: "cube") */
	shape?: AxonNodeShape;
	/** Repetition count for "stack" wafers, "shard" slices, or "cluster" sub-nodes (2 | 3 | 4, default: 3) */
	count?: AxonShapeCount;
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

export type AxonPipeTransport = "tcp" | "udp" | "stream" | "packet";

export type AxonPacketShape = "sphere" | "cube";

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
	/** Transport visualization mode: persistent stream ("tcp" | "stream", default) or periodic datagram packets ("udp" | "packet") */
	transport?: AxonPipeTransport;
	/** Interval in milliseconds between periodic packet launches for UDP/packet pipes (default: 2200) */
	packetIntervalMs?: number;
	/** Travel duration in milliseconds for each UDP/packet payload from source to destination (default: 1100) */
	packetDurationMs?: number;
	/** Number of staggered packets launched per periodic burst (1–4, default: 1) */
	packetCount?: number;
	/** Custom fill color for UDP/packet payloads (defaults to pipe color) */
	packetColor?: string;
	/** Geometric silhouette for periodic UDP/packet payloads ("sphere" | "cube", default: "sphere") */
	packetShape?: AxonPacketShape;
	/** Organic timing & pitch randomness factor (0–1, default: 0) so packets feel less metronomic */
	packetJitter?: number;
	/** Enable animated packet dashes or payloads (default: true when active) */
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
	/** Node IDs transitioning to deprecated/legacy state (muted palette + subtle diagonal top hatch) */
	legacyNodes?: string[];
	/** Node IDs rendered in danger palette to highlight bottlenecks/risk */
	dangerNodes?: string[];
	/** Node IDs decommissioned in this stage (triggers destroy effect from visible state, then leaves a dashed ghost footprint) */
	destroyedNodes?: string[];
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

export type BuiltInThemeName = "light" | "dark" | "print";

/**
 * Custom color token surface for theming an Axon diagram via scoped CSS variables.
 */
export interface AxonThemeTokens {
	/** Primary canvas paper / backdrop fill */
	paper: string;
	/** Primary foreground ink, text, and prism stroke color */
	ink: string;
	/** Muted secondary ink for subtitles and metric labels */
	inkMuted: string;
	/** Isometric 2:1 diamond grid stroke color */
	grid: string;
	/** Elevated card, control rail, and inspector surface fill */
	surface: string;
	/** Structural border color */
	border: string;
	/** Primary interactive accent & active highlight color */
	accent: string;
	/** Grounded cast shadow & card elevation color */
	shadow: string;
}

export type AxonTheme = BuiltInThemeName | Partial<AxonThemeTokens>;

export type AxonAnimationPreset = "crisp" | "smooth" | "dramatic" | "none";

export type AxonDestroyEffect = "shatter" | "collapse" | "dissolve";

/**
 * Configurable animation timing, easing, lifecycle transitions, and spotlight choreography.
 * Always respects `prefers-reduced-motion: reduce`.
 */
export interface AxonAnimationConfig {
	/** Enable or disable diagram animations (default: true) */
	enabled?: boolean;
	/** Built-in motion choreography preset (default: "crisp") */
	preset?: AxonAnimationPreset;
	/** Stage prism drop-in duration in milliseconds (default: 420) */
	dropDurationMs?: number;
	/** Stagger delay between entering prisms in milliseconds (default: 45) */
	dropStaggerMs?: number;
	/** Vertical drop distance for entering/hidden prisms in pixels (default: 22) */
	dropDistancePx?: number;
	/** CSS easing curve (default: exponential ease-out "cubic-bezier(0.16, 1, 0.3, 1)") */
	easing?: string;
	/** Base duration in seconds for animated packet flow along active pipes (default: 1.4) */
	pipeFlowSpeedSec?: number;
	/** Duration in milliseconds for directional pipe connect draw-in animation (default: 520) */
	connectDurationMs?: number;
	/** Decommission animation style when a visible node enters destroyedNodes (default: "shatter") */
	destroyEffect?: AxonDestroyEffect;
	/** Duration in milliseconds for the node decommission animation (default: 560) */
	destroyDurationMs?: number;
	/** Opacity applied to dimmed nodes during hover/click spotlight (0–1, default: 0.24) */
	spotlightDimOpacity?: number;
}

export interface ResolvedAxonAnimation {
	enabled: boolean;
	preset: AxonAnimationPreset;
	dropDurationMs: number;
	dropStaggerMs: number;
	dropDistancePx: number;
	easing: string;
	pipeFlowSpeedSec: number;
	connectDurationMs: number;
	destroyEffect: AxonDestroyEffect;
	destroyDurationMs: number;
	spotlightDimOpacity: number;
}

export type AxonZoneBorderStyle = "dashed" | "solid" | "dotted" | "fade";

export type AxonZoneShape = "plate" | "cloud" | "organic";

export interface AxonZone {
	/** Unique zone identifier */
	id: string;
	/** Label displayed on the isometric zone floor plate (e.g. "Edge PoP", "VPC us-east-1") */
	label: string;
	/** Optional secondary CIDR, region, or tier note shown alongside the zone label */
	subtitle?: string;
	/** Node IDs grouped onto this isometric floor plate */
	nodes: string[];
	/** Optional Risograph palette name used to tint the zone plate and label */
	palette?: AxonPaletteName;
	/** Optional custom stroke/accent CSS color override */
	color?: string;
	/** Floor plate border style ("dashed" | "solid" | "dotted" | "fade", default: "dashed") */
	borderStyle?: AxonZoneBorderStyle;
	/** Floor zone contour silhouette ("plate" | "cloud" | "organic", default: "plate") */
	shape?: AxonZoneShape;
	/** Corner rounding radius in SVG px for isometric plates (0–80, default: 22) */
	cornerRadius?: number;
	/** Isometric floor padding around enclosed nodes in grid units (default: 0.48) */
	padding?: number;
}

export interface AxonSpec {
	/** Architecture map title */
	title: string;
	/** Optional subtitle displayed in the header bar */
	subtitle?: string;
	/** Optional SVG viewBox override (auto-computed cleanly from nodes if omitted) */
	viewBox?: AxonViewBox;
	/** Optional visual theme preset ("light" | "dark" | "print") or custom token overrides */
	theme?: AxonTheme;
	/** Optional animation preset and timing overrides */
	animation?: AxonAnimationConfig;
	/** Optional custom Risograph palette definitions or preset overrides */
	palettes?: Record<string, Partial<RisographPalette>>;
	/** Isometric nodes placed on the 2:1 grid */
	nodes: AxonNode[];
	/** Optional labeled isometric floor plates grouping nodes (e.g. VPC, Edge PoP, AZ) */
	zones?: AxonZone[];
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
	| "zoom-out"
	| "packet-send"
	| "packet-arrive";

export interface AxonSoundEventDetail {
	/** Pipe ID associated with a packet sound event */
	pipeId?: string;
	/** Source node ID for packet sound events */
	from?: string;
	/** Destination node ID for packet sound events */
	to?: string;
	/** Packet payload shape ("sphere" | "cube") */
	shape?: AxonPacketShape;
	/** Suggested randomized pitch multiplier (around 1.0) for organic variation */
	pitch?: number;
}

export type AxonNodeStatus =
	| "active"
	| "standby"
	| "legacy"
	| "danger"
	| "destroyed"
	| "hidden";

export type AxonStageUrlMode = "query" | "hash";

export interface AxonStageUrlOptions {
	/** Where to store the active stage ID ("query" -> ?stage=id, "hash" -> #stage=id). Default: "query" */
	mode?: AxonStageUrlMode;
	/** Parameter key used in query/hash (default: "stage"; pass "" with mode: "hash" for bare #stageId) */
	param?: string;
	/** Browser history method used when syncing URL changes (default: "replace") */
	historyMode?: "replace" | "push";
}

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
	onSoundEvent?: (event: AxonSoundEvent, detail?: AxonSoundEventDetail) => void;
	/** Optional extra CSS class on the root container */
	className?: string;
	/** Visual theme preset ("light" | "dark" | "print") or custom theme tokens (overrides spec.theme) */
	theme?: AxonTheme;
	/** Animation preset and timing configuration (overrides spec.animation) */
	animation?: AxonAnimationConfig;
	/** Show stage stepper and zoom toolbar (default: true) */
	showControls?: boolean;
	/** Show stage narrative card and metrics strip (default: true) */
	showNarrative?: boolean;
	/** Allow hover spotlight, click-to-focus, zoom, and pan (default: true) */
	interactive?: boolean;
	/** Automatic walkthrough interval in milliseconds (pausable presentation mode). Disabled when undefined or <= 0 */
	autoPlayMs?: number;
	/** Loop walkthrough back to the first stage after reaching the end (default: true) */
	autoPlayLoop?: boolean;
	/** Controlled pause state for walkthrough mode */
	autoPlayPaused?: boolean;
	/** Initial pause state for uncontrolled walkthrough mode (overridden to paused when prefers-reduced-motion: reduce is active) */
	defaultAutoPlayPaused?: boolean;
	/** Called whenever walkthrough play/pause state changes */
	onAutoPlayChange?: (paused: boolean) => void;
	/** Optional URL query/hash stage synchronization (`true` syncs `?stage=<id>` via history.replaceState) */
	syncUrl?: boolean | AxonStageUrlOptions;
}
