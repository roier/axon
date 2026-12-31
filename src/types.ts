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

export type AxonProjection = "iso" | "2d";

export type AxonLayoutMode = "auto" | "compact" | "preserve";

export type AxonNodeShape =
	| "cube"
	| "cylinder"
	| "stack"
	| "shard"
	| "cluster";

export type AxonNodeKind = "box" | "pill" | "milestone" | "emphasis";

export type AxonShapeCount = 2 | 3 | 4;

export interface AxonNode {
	/** Unique identifier referenced by pipes and stages */
	id: string;
	/** Primary label rendered on the top isometric face (or inside 2D card) */
	title: string;
	/** Optional mono subtitle rendered cleanly below the prism (or second line in 2D) */
	subtitle?: string;
	/** Optional pill badge rendered above the prism */
	badge?: string;
	/** Built-in Risograph palette name or custom palette key */
	palette: AxonPaletteName;
	/** Architectural isometric silhouette (default: "cube") */
	shape?: AxonNodeShape;
	/** Optional 2D editorial card style (ignored cleanly in "iso" projection) */
	kind?: AxonNodeKind;
	/** Optional 2D swimlane label rendered to the left of a row (e.g. "agent 1") */
	lane?: string;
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

export type AxonPipeCurve = "orthogonal" | "elbow" | "arc" | "rework";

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
	/** Optional 2D connector curve style ("orthogonal" | "elbow" | "arc" | "rework"; ignored in "iso") */
	curve?: AxonPipeCurve;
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

export type AxonRingStatus =
	| "active"
	| "canary"
	| "promoting"
	| "standby"
	| "danger"
	| "rollback"
	| "gated";

export type AxonRingBorderStyle = "solid" | "dashed" | "dotted";

export interface AxonRing {
	id: string;
	label: string;
	subtitle?: string;
	/** Outer radius in isometric grid units (e.g. 1.35, 2.55, 3.85) */
	radius: number;
	/** Optional inner radius in isometric grid units for annular ring band */
	innerRadius?: number;
	/** Optional isometric center coordinate (defaults to { x: 0, y: 0 }) */
	center?: { x: number; y: number };
	/** Optional node IDs logically belonging to this ring (highlighted on hover) */
	nodes?: string[];
	/** Optional Risograph palette name */
	palette?: AxonPaletteName;
	/** Optional custom accent CSS color override */
	color?: string;
	/** Ring rim stroke style ("solid" | "dashed" | "dotted", default: "dashed") */
	borderStyle?: AxonRingBorderStyle;
	/** Optional callout pill angle in degrees around the isometric ellipse (0 = right, 90 = bottom, 180 = left, 270 = top) */
	labelAngleDeg?: number;
	/** Optional default rollout/traffic percentage (0-100) */
	trafficPercent?: number;
	/** Optional detailed description shown in inspector on hover/click */
	details?: string;
}

export interface AxonRingStageState {
	status?: AxonRingStatus;
	/** 0-100 percentage of traffic shifted to Green/Canary on this ring */
	trafficPercent?: number;
	/** Optional short stage pill badge override (e.g. "10% GREEN", "100% GA", "ROLLED BACK") */
	badge?: string;
	/** Optional custom stroke/fill tint override for this stage */
	color?: string;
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
	/** Concise single-line editorial caption for 2D mode bottom caption bar (falls back to headline) */
	caption?: string;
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
	/** Optional per-ring rollout status and traffic-split overrides for this stage */
	rings?: Record<string, AxonRingStageState>;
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
	/** Optional tinted header strip rendered inside a 2D zone (ignored in "iso") */
	banner?: string;
	/** Optional flag adding a color dot + zone name to the 2D header legend bar (ignored in "iso") */
	legend?: boolean;
}

export interface AxonSpec {
	/** Architecture map title */
	title: string;
	/** Optional subtitle displayed in the header bar */
	subtitle?: string;
	/** Rendering projection mode: 3D isometric ("iso", default) or 2D editorial flow ("2d") */
	projection?: AxonProjection;
	/** Isometric node compaction mode ("auto" default, "compact" tighter, "preserve" raw coordinates) */
	layout?: AxonLayoutMode;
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
	/** Optional concentric isometric deployment rings (e.g. Ring 0 Canary -> Ring 1 Early Adopters -> Ring 2 GA) */
	rings?: AxonRing[];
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

export type AxonLiveConnectionStatus =
	| "idle"
	| "connecting"
	| "connected"
	| "reconnecting"
	| "disconnected"
	| "error";

export interface AxonLivePulsePayload {
	/** Optional short label shown in the live event ticker (e.g. "WA +1", "$49.00", "200 OK") */
	label?: string;
	/** Custom fill color for the traveling pulse payload (defaults to pipe packet/stroke color) */
	color?: string;
	/** Geometric silhouette for the traveling pulse payload ("sphere" | "cube") */
	shape?: AxonPacketShape;
	/** Travel duration in milliseconds from source to destination (default: 780) */
	durationMs?: number;
	/** Number of staggered packets launched for this pulse (1–4, default: 1) */
	count?: number;
	/** Optional shorthand to update the destination node's live badge on this pulse */
	targetBadge?: string;
	/** Optional shorthand to update the destination node's live status on this pulse */
	targetState?: AxonNodeStatus;
	/** Optional shorthand to merge metrics into the destination node on this pulse */
	targetMetrics?: Record<string, string>;
	/** Optional pitch multiplier passed to `onSoundEvent` ("packet-send" / "packet-arrive") */
	pitch?: number;
	/** Optional arbitrary metadata attached to the pulse event */
	meta?: Record<string, string | number | boolean>;
}

export interface AxonLivePulseEvent {
	/** Monotonically increasing pulse sequence ID */
	id: number;
	/** Target pipe ID from `AxonSpec.pipes` */
	pipeId: string;
	/** Unix epoch timestamp in milliseconds */
	timestamp: number;
	/** Normalized pulse payload options */
	payload: AxonLivePulsePayload;
}

export interface AxonLiveNodeOverride {
	/** Optional node lifecycle/health state override */
	state?: AxonNodeStatus;
	/** Optional live node pill badge override (pass `null` or `""` to clear) */
	badge?: string | null;
	/** Optional merged live metrics dictionary */
	metrics?: Record<string, string>;
	/** Unix epoch timestamp of the latest update */
	updatedAt: number;
}

export interface AxonLiveWidget {
	/** Stable identifier for updating or removing the telemetry pill */
	id: string;
	/** Short uppercase telemetry label (e.g. "QUEUE", "P99", "THROUGHPUT") */
	label: string;
	/** Formatted telemetry value (e.g. "12", "18ms", "142/s") */
	value: string;
	/** Semantic visual tone */
	tone?: AxonMetricTone;
}

export interface AxonLiveClockOptions {
	enabled?: boolean;
	/** Optional label prefix (default: "CLOCK") */
	label?: string;
	/** Optional IANA timezone (e.g. "UTC", "America/Mexico_City") */
	timeZone?: string;
	/** Use 12-hour format instead of 24-hour format (default: false) */
	hour12?: boolean;
}

export interface AxonLiveUptimeOptions {
	enabled?: boolean;
	/** Optional label prefix (default: "UPTIME") */
	label?: string;
	/** Custom start epoch timestamp in ms (defaults to controller startedAt) */
	startedAt?: number;
}

export interface AxonLiveWidgetsConfig {
	/** Enable or disable the live telemetry bar when `live` is provided (default: true) */
	enabled?: boolean;
	/** Show live clock widget (default: true) */
	clock?: boolean | AxonLiveClockOptions;
	/** Show live uptime & event counter widget (default: true) */
	uptime?: boolean | AxonLiveUptimeOptions;
	/** Show latest pulse ticker pill (default: true) */
	ticker?: boolean;
}

export interface AxonLiveSnapshot {
	/** Active connector transport status */
	status: AxonLiveConnectionStatus;
	/** Optional status detail or error summary */
	statusDetail?: string;
	/** Epoch ms when the live controller started */
	startedAt: number;
	/** Total number of pulses dispatched */
	pulseCount: number;
	/** Most recent pulse event */
	lastPulse: AxonLivePulseEvent | null;
	/** Recent pulse history (newest last) */
	recentPulses: readonly AxonLivePulseEvent[];
	/** Per-node live overrides keyed by node ID */
	nodes: Readonly<Record<string, AxonLiveNodeOverride>>;
	/** Custom live telemetry widgets */
	widgets: readonly AxonLiveWidget[];
}

/**
 * Structural interface accepted by `<AxonMap live={...} />` so both untyped
 * and strictly narrowed `AxonLiveController<NodeIds, PipeIds>` instances assign cleanly.
 */
export interface AxonLiveSource {
	getSnapshot(): AxonLiveSnapshot;
	subscribe(listener: () => void): () => void;
	onPulse(listener: (event: AxonLivePulseEvent) => void): () => void;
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
	/** Rendering projection override ("iso" | "2d", overrides spec.projection) */
	projection?: AxonProjection;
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
	/** Optional imperative live controller from `createAxonLive()` for real-time pulses, badges, metrics, and telemetry widgets */
	live?: AxonLiveSource;
	/** Configure or toggle the live telemetry widget strip when `live` is attached */
	liveWidgets?: boolean | AxonLiveWidgetsConfig;
}
