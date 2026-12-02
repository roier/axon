import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
	getAnimationCssVars,
	resolveAnimationConfig,
} from "./animations.js";
import {
	type AxonRect,
	type IsoPoint,
	type PipeLabelPlacement,
	type PipeRouteGeometry,
	type PrismGeometry,
	computePipeRoute,
	computePrismGeometry,
	expandViewBoxForRects,
	resolvePipeLabelPlacements,
	resolveViewBox,
	sortNodesIsometric,
} from "./geometry.js";
import { RISOGRAPH_PALETTES, resolvePalette } from "./palettes.js";
import { parseAxonSpec } from "./parser.js";
import { type ResolvedAxonTheme, resolveTheme } from "./themes.js";
import type {
	AxonAnimationConfig,
	AxonMapProps,
	AxonNode,
	AxonNodeStatus,
	AxonPipe,
	AxonPipeTransport,
	AxonSoundEvent,
	AxonSpec,
	AxonStage,
	AxonTheme,
	RisographPalette,
} from "./types.js";

const SVG_SANS_FONT =
	"'Instrument Sans', 'DM Sans', 'Avenir Next', -apple-system, BlinkMacSystemFont, sans-serif";
const SVG_MONO_FONT =
	"'JetBrains Mono', 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

function isPacketTransport(transport?: AxonPipeTransport): boolean {
	return transport === "udp" || transport === "packet";
}

function ChevronLeftIcon() {
	return (
		<svg
			width="13"
			height="13"
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
		>
			<polyline
				points="10 3.5 5.5 8 10 12.5"
				stroke="currentColor"
				strokeWidth="1.9"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

function ChevronRightIcon() {
	return (
		<svg
			width="13"
			height="13"
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
		>
			<polyline
				points="6 3.5 10.5 8 6 12.5"
				stroke="currentColor"
				strokeWidth="1.9"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

function MinusIcon() {
	return (
		<svg
			width="12"
			height="12"
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
		>
			<line
				x1="3.5"
				y1="8"
				x2="12.5"
				y2="8"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
			/>
		</svg>
	);
}

function PlusIcon() {
	return (
		<svg
			width="12"
			height="12"
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
		>
			<line
				x1="8"
				y1="3.5"
				x2="8"
				y2="12.5"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
			/>
			<line
				x1="3.5"
				y1="8"
				x2="12.5"
				y2="8"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
			/>
		</svg>
	);
}

function CloseIcon() {
	return (
		<svg
			width="11"
			height="11"
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
		>
			<line
				x1="4"
				y1="4"
				x2="12"
				y2="12"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
			/>
			<line
				x1="12"
				y1="4"
				x2="4"
				y2="12"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
			/>
		</svg>
	);
}

function InspectIcon() {
	return (
		<svg
			width="13"
			height="13"
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
		>
			<polygon
				points="8 2 14 5.2 8 8.4 2 5.2"
				stroke="currentColor"
				strokeWidth="1.4"
				strokeLinejoin="round"
			/>
			<polyline
				points="2 8.2 8 11.4 14 8.2"
				stroke="currentColor"
				strokeWidth="1.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
			<polyline
				points="2 11.2 8 14.4 14 11.2"
				stroke="currentColor"
				strokeWidth="1.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

function PortSocket({
	pt,
	color,
	active = true,
}: {
	pt: IsoPoint;
	color: string;
	active?: boolean;
}) {
	return (
		<g aria-hidden="true">
			<circle
				cx={pt.x}
				cy={pt.y}
				r={active ? 4.2 : 3.2}
				fill="var(--axon-paper, #FFF9D9)"
				stroke={color}
				strokeWidth={active ? 2 : 1.4}
			/>
			<circle cx={pt.x} cy={pt.y} r={active ? 1.8 : 1.2} fill={color} />
		</g>
	);
}

function resolveStageIndex(
	stages: AxonStage[],
	selector: string | number | undefined,
): number {
	if (stages.length === 0) return 0;
	if (typeof selector === "number") {
		return Math.max(0, Math.min(stages.length - 1, Math.floor(selector)));
	}
	if (typeof selector === "string") {
		const idx = stages.findIndex((s) => s.id === selector);
		if (idx >= 0) return idx;
	}
	return 0;
}

function getNodeStatus(stage: AxonStage, nodeId: string): AxonNodeStatus {
	if (stage.dangerNodes?.includes(nodeId)) return "danger";
	if (stage.activeNodes.includes(nodeId)) return "active";
	if (stage.standbyNodes?.includes(nodeId)) return "standby";
	return "hidden";
}

function getStageTone(stage: AxonStage): "danger" | "good" | "accent" | "ink" {
	if (stage.dangerNodes && stage.dangerNodes.length > 0) {
		return "danger";
	}
	if (stage.metrics?.some((m) => m.tone === "good")) {
		return "good";
	}
	return "accent";
}

function resolvePipeColor(
	pipe: AxonPipe,
	fromPalette: RisographPalette,
	themeName: ResolvedAxonTheme["name"],
): string {
	if (pipe.color) return pipe.color;
	if (themeName === "print") {
		if (pipe.kind === "sync") return "#3A3A3A";
		return "#111111";
	}
	if (themeName === "dark") {
		if (pipe.kind === "redirect") return "#FBBF24";
		if (pipe.kind === "sync") return "#C084FC";
		if (fromPalette.left === "#273745") return "#94A3B8";
		if (fromPalette.left === "#D93B12") return "#FF6B4A";
		return fromPalette.left;
	}
	if (pipe.kind === "redirect") return "#B45309";
	if (pipe.kind === "sync") return "#6F2C8C";
	return fromPalette.right;
}

function RisographPrism({
	prism,
	palette,
	status,
	highlighted,
	dimmed,
	entering,
	enterDelayMs,
	interactive,
	shadowFilterId,
	shadowActiveFilterId,
	onHover,
	onSelect,
}: {
	prism: PrismGeometry;
	palette: RisographPalette;
	status: AxonNodeStatus;
	highlighted: boolean;
	dimmed: boolean;
	entering: boolean;
	enterDelayMs: number;
	interactive: boolean;
	shadowFilterId: string;
	shadowActiveFilterId: string;
	onHover: (id: string | null) => void;
	onSelect: (prism: PrismGeometry) => void;
}) {
	const { node, center, w, d, h } = prism;
	const cx = center.x;
	const cy = center.y;

	const topFace = `M ${cx} ${cy - d} L ${cx + w} ${cy} L ${cx} ${cy + d} L ${cx - w} ${cy} Z`;
	const leftFace = `M ${cx - w} ${cy} L ${cx} ${cy + d} L ${cx} ${cy + d + h} L ${cx - w} ${cy + h} Z`;
	const rightFace = `M ${cx} ${cy + d} L ${cx + w} ${cy} L ${cx + w} ${cy + h} L ${cx} ${cy + d + h} Z`;
	const floorShadow = `M ${cx + 5} ${cy + h - d + 2} L ${cx + w + 5} ${cy + h + 2} L ${cx + 5} ${cy + d + h + 2} L ${cx - w + 5} ${cy + h + 2} Z`;
	const aoContact = `M ${cx} ${cy + h - d + 1} L ${cx + w + 1} ${cy + h + 1} L ${cx} ${cy + d + h + 1.5} L ${cx - w - 1} ${cy + h + 1} Z`;

	const strokeColor = highlighted
		? "var(--axon-accent, #FE5226)"
		: "var(--axon-prism-stroke, #1E120D)";
	const badgeWidth = node.badge
		? Math.max(76, node.badge.length * 6.0 + 18)
		: 0;
	const subtitleBridgeWidth = node.subtitle
		? Math.max(w * 1.4, node.subtitle.length * 6.0 + 16)
		: 0;

	const titleFontSize =
		node.title.length > 18 ? "9.8" : node.title.length > 14 ? "10.5" : "11.4";

	const enterStyle = entering
		? ({ "--axon-enter-delay": `${enterDelayMs}ms` } as CSSProperties)
		: undefined;

	return (
		<g className="axon-node-shell" data-status={status} data-node-id={node.id}>
			<g className={entering ? "axon-node-enter" : undefined} style={enterStyle}>
				<g
					className={interactive ? "axon-node-interactive" : undefined}
					role={interactive ? "button" : undefined}
					tabIndex={interactive && status !== "hidden" ? 0 : undefined}
					aria-label={
						node.subtitle ? `${node.title} — ${node.subtitle}` : node.title
					}
					onMouseEnter={interactive ? () => onHover(node.id) : undefined}
					onMouseLeave={interactive ? () => onHover(null) : undefined}
					onFocus={interactive ? () => onHover(node.id) : undefined}
					onBlur={interactive ? () => onHover(null) : undefined}
					onClick={interactive ? () => onSelect(prism) : undefined}
					onKeyDown={
						interactive
							? (e) => {
									if (e.key === "Enter" || e.key === " ") {
										e.preventDefault();
										onSelect(prism);
									}
								}
							: undefined
					}
				>
					<g className="axon-spotlight" data-dimmed={dimmed ? "true" : "false"}>
						{/* Invisible hover bridges prevent flicker between prism, badge, and subtitle */}
						{node.badge ? (
							<rect
								x={cx - badgeWidth / 2}
								y={cy - d - 26}
								width={badgeWidth}
								height={28}
								fill="transparent"
							/>
						) : null}
						{node.subtitle ? (
							<rect
								x={cx - subtitleBridgeWidth / 2}
								y={cy + d + h - 4}
								width={subtitleBridgeWidth}
								height={30}
								fill="transparent"
							/>
						) : null}

						{/* Grounded cast shadow & ambient occlusion */}
						<path
							d={floorShadow}
							fill="var(--axon-ink, #1E120D)"
							filter={
								highlighted
									? `url(#${shadowActiveFilterId})`
									: `url(#${shadowFilterId})`
							}
						/>
						<path
							d={aoContact}
							fill="var(--axon-ink, #1E120D)"
							opacity="0.16"
						/>

						{/* 3-face Risograph isometric prism */}
						<path
							className="axon-face"
							d={leftFace}
							fill={palette.left}
							stroke={strokeColor}
							strokeWidth={highlighted ? 2.1 : 1.75}
							strokeLinejoin="round"
						/>
						<path
							className="axon-face"
							d={rightFace}
							fill={palette.right}
							stroke={strokeColor}
							strokeWidth={highlighted ? 2.1 : 1.75}
							strokeLinejoin="round"
						/>
						<path
							className="axon-face axon-face-top"
							d={topFace}
							fill={palette.top}
							stroke={strokeColor}
							strokeWidth={highlighted ? 2.1 : 1.75}
							strokeLinejoin="round"
						/>

						{/* Floating pill badge */}
						{node.badge ? (
							<g transform={`translate(${cx}, ${cy - d - 16})`}>
								<rect
									x={-badgeWidth / 2}
									y="-9"
									width={badgeWidth}
									height="16"
									rx="8"
									fill={palette.tagBg}
									stroke="var(--axon-prism-stroke, #1E120D)"
									strokeWidth="1.3"
								/>
								<text
									x="0"
									y="2.2"
									textAnchor="middle"
									fontFamily={SVG_MONO_FONT}
									fontSize="8.6"
									fontWeight="700"
									fill={palette.tagText}
								>
									{node.badge}
								</text>
							</g>
						) : null}

						{/* Crisp top-face node title */}
						<text
							x={cx}
							y={cy + 4}
							textAnchor="middle"
							fontFamily={SVG_SANS_FONT}
							fontSize={titleFontSize}
							fontWeight="800"
							letterSpacing="0.015em"
							fill={palette.titleColor}
						>
							{node.title}
						</text>

						{/* Grounded subtitle with paper halo */}
						{node.subtitle ? (
							<text
								x={cx}
								y={cy + d + h + 18}
								textAnchor="middle"
								fontFamily={SVG_MONO_FONT}
								fontSize="9.4"
								fontWeight="700"
								fill="var(--axon-ink, #1E120D)"
								paintOrder="stroke"
								stroke="var(--axon-paper, #FFF9D9)"
								strokeWidth="4.2"
								strokeLinejoin="round"
							>
								{node.subtitle}
							</text>
						) : null}
					</g>
				</g>
			</g>
		</g>
	);
}

function AxonMapCanvas({
	spec,
	initialStage,
	controlledStage,
	onStageChange,
	onNodeSelect,
	onSoundEvent,
	className,
	theme,
	animation,
	showControls,
	showNarrative,
	interactive,
}: {
	spec: AxonSpec;
	initialStage?: string | number;
	controlledStage?: string | number;
	onStageChange?: (stageId: string, index: number) => void;
	onNodeSelect?: (node: AxonNode | null) => void;
	onSoundEvent?: (event: AxonSoundEvent) => void;
	className?: string;
	theme?: AxonTheme;
	animation?: AxonAnimationConfig;
	showControls: boolean;
	showNarrative: boolean;
	interactive: boolean;
}) {
	const rawId = useId();
	const svgPrefix = useMemo(
		() => `axon_${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`,
		[rawId],
	);

	const resolvedTheme = useMemo(
		() => resolveTheme(theme, spec.theme),
		[theme, spec.theme],
	);
	const resolvedAnimation = useMemo(
		() => resolveAnimationConfig(animation, spec.animation),
		[animation, spec.animation],
	);

	const [internalStageIndex, setInternalStageIndex] = useState<number>(() =>
		resolveStageIndex(spec.stages, initialStage),
	);

	const stageIndex =
		controlledStage !== undefined
			? resolveStageIndex(spec.stages, controlledStage)
			: Math.min(internalStageIndex, Math.max(0, spec.stages.length - 1));

	const currentStage = spec.stages[stageIndex] ?? spec.stages[0];

	// Track newly entering nodes across stage transitions for crisp drop-in animation
	const prevVisibleRef = useRef<Set<string> | null>(null);
	const prevStageIdRef = useRef<string>(currentStage.id);
	const [enteringNodeIds, setEnteringNodeIds] = useState<Set<string>>(
		() => new Set(),
	);

	const visibleNodeSet = useMemo(() => {
		const set = new Set<string>(currentStage.activeNodes);
		for (const id of currentStage.standbyNodes ?? []) set.add(id);
		for (const id of currentStage.dangerNodes ?? []) set.add(id);
		return set;
	}, [currentStage]);

	useEffect(() => {
		if (prevVisibleRef.current === null) {
			prevVisibleRef.current = new Set(visibleNodeSet);
			prevStageIdRef.current = currentStage.id;
			return;
		}
		if (prevStageIdRef.current !== currentStage.id) {
			const newlyEntered = new Set<string>();
			for (const id of visibleNodeSet) {
				if (!prevVisibleRef.current.has(id)) {
					newlyEntered.add(id);
				}
			}
			setEnteringNodeIds(newlyEntered);
			prevVisibleRef.current = new Set(visibleNodeSet);
			prevStageIdRef.current = currentStage.id;
		}
	}, [currentStage.id, visibleNodeSet]);

	const activePipeSet = useMemo(
		() => new Set(currentStage.activePipes),
		[currentStage.activePipes],
	);

	// Track pipes transitioning inactive -> active (plus initial mount) for directional draw-in
	const prevActivePipesRef = useRef<Set<string> | null>(null);
	const [connectingPipeIds, setConnectingPipeIds] = useState<Set<string>>(
		() =>
			resolvedAnimation.enabled
				? new Set(currentStage.activePipes)
				: new Set(),
	);
	const [pipeConnectSeq, setPipeConnectSeq] = useState<Record<string, number>>(
		() => {
			const initial: Record<string, number> = {};
			for (const id of currentStage.activePipes) {
				initial[id] = 1;
			}
			return initial;
		},
	);

	useEffect(() => {
		if (!resolvedAnimation.enabled) {
			prevActivePipesRef.current = new Set(activePipeSet);
			setConnectingPipeIds(new Set());
			return;
		}

		const clearDelayMs = Math.max(240, resolvedAnimation.connectDurationMs + 140);

		if (prevActivePipesRef.current === null) {
			prevActivePipesRef.current = new Set(activePipeSet);
			const timer = window.setTimeout(() => {
				setConnectingPipeIds(new Set());
			}, clearDelayMs);
			return () => window.clearTimeout(timer);
		}

		const newlyConnected = new Set<string>();
		for (const id of activePipeSet) {
			if (!prevActivePipesRef.current.has(id)) {
				newlyConnected.add(id);
			}
		}
		prevActivePipesRef.current = new Set(activePipeSet);

		if (newlyConnected.size > 0) {
			setPipeConnectSeq((prev) => {
				const next = { ...prev };
				for (const id of newlyConnected) {
					next[id] = (next[id] ?? 0) + 1;
				}
				return next;
			});
			setConnectingPipeIds(newlyConnected);
			const timer = window.setTimeout(() => {
				setConnectingPipeIds(new Set());
			}, clearDelayMs);
			return () => window.clearTimeout(timer);
		}
		setConnectingPipeIds(new Set());
		return undefined;
	}, [activePipeSet, resolvedAnimation.connectDurationMs, resolvedAnimation.enabled]);

	const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
	const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
	const [zoom, setZoom] = useState<number>(1);
	const [pan, setPan] = useState<IsoPoint>({ x: 0, y: 0 });
	const [isDragging, setIsDragging] = useState<boolean>(false);

	const viewportRef = useRef<HTMLDivElement | null>(null);
	const dragRef = useRef({
		active: false,
		moved: false,
		startX: 0,
		startY: 0,
		originPanX: 0,
		originPanY: 0,
	});

	const soundRef = useRef(onSoundEvent);
	soundRef.current = onSoundEvent;
	const emitSound = useCallback((event: AxonSoundEvent) => {
		soundRef.current?.(event);
	}, []);

	const sortedNodes = useMemo(() => sortNodesIsometric(spec.nodes), [spec.nodes]);

	const prismMap = useMemo(() => {
		const map = new Map<string, PrismGeometry>();
		for (const node of sortedNodes) {
			map.set(node.id, computePrismGeometry(node));
		}
		return map;
	}, [sortedNodes]);

	const allPrisms = useMemo(
		() =>
			sortedNodes
				.map((n) => prismMap.get(n.id))
				.filter((p): p is PrismGeometry => p !== undefined),
		[prismMap, sortedNodes],
	);

	const visiblePrisms = useMemo(
		() => allPrisms.filter((p) => visibleNodeSet.has(p.node.id)),
		[allPrisms, visibleNodeSet],
	);

	const pipeRoutes = useMemo(() => {
		const map = new Map<string, PipeRouteGeometry>();
		const obstacles = visiblePrisms.length > 0 ? visiblePrisms : allPrisms;
		for (const pipe of spec.pipes) {
			const fromPrism = prismMap.get(pipe.from);
			const toPrism = prismMap.get(pipe.to);
			if (!fromPrism || !toPrism) continue;
			map.set(pipe.id, computePipeRoute(pipe, fromPrism, toPrism, obstacles));
		}
		return map;
	}, [allPrisms, prismMap, spec.pipes, visiblePrisms]);

	const pipeLabelPlacements = useMemo(() => {
		const activePipes = spec.pipes.filter((p) => activePipeSet.has(p.id));
		const inactivePipes = spec.pipes.filter((p) => !activePipeSet.has(p.id));
		const obstacles = visiblePrisms.length > 0 ? visiblePrisms : allPrisms;
		const activePlacements = resolvePipeLabelPlacements(
			activePipes,
			pipeRoutes,
			obstacles,
		);
		if (inactivePipes.length === 0) return activePlacements;

		const inactivePlacements = resolvePipeLabelPlacements(
			inactivePipes,
			pipeRoutes,
			allPrisms,
		);
		const combined = new Map<string, PipeLabelPlacement>(activePlacements);
		for (const [id, placement] of inactivePlacements) {
			combined.set(id, placement);
		}
		return combined;
	}, [activePipeSet, allPrisms, pipeRoutes, spec.pipes, visiblePrisms]);

	// Compute stable viewBox across all stages, accounting for redirect arcs and labels
	const viewBox = useMemo(() => {
		const base = resolveViewBox(spec.viewBox, spec.nodes);
		if (spec.viewBox) return base;

		const extraRects: AxonRect[] = [];
		const staticRoutes = new Map<string, PipeRouteGeometry>();
		for (const pipe of spec.pipes) {
			const fromPrism = prismMap.get(pipe.from);
			const toPrism = prismMap.get(pipe.to);
			if (!fromPrism || !toPrism) continue;
			const r = computePipeRoute(pipe, fromPrism, toPrism, allPrisms);
			staticRoutes.set(pipe.id, r);
			if (pipe.kind === "redirect") {
				extraRects.push({
					x: r.midPoint.x - 16,
					y: r.midPoint.y - 16,
					width: 32,
					height: 32,
				});
			}
		}
		const staticLabels = resolvePipeLabelPlacements(
			spec.pipes,
			staticRoutes,
			allPrisms,
		);
		for (const placement of staticLabels.values()) {
			extraRects.push(placement.rect);
		}
		return expandViewBoxForRects(base, extraRects, 28);
	}, [allPrisms, prismMap, spec.nodes, spec.pipes, spec.viewBox]);

	const vbCenterX = viewBox.x + viewBox.width / 2;
	const vbCenterY = viewBox.y + viewBox.height / 2;

	const nodeMap = useMemo(() => {
		const map = new Map<string, AxonNode>();
		for (const node of spec.nodes) {
			map.set(node.id, node);
		}
		return map;
	}, [spec.nodes]);

	const clampPan = useCallback(
		(x: number, y: number, z: number): IsoPoint => {
			if (z <= 1) return { x: 0, y: 0 };
			const maxX = Math.max(0, (viewBox.width / 2) * (z - 1));
			const maxY = Math.max(0, (viewBox.height / 2) * (z - 1));
			return {
				x: Math.max(-maxX, Math.min(maxX, x)),
				y: Math.max(-maxY, Math.min(maxY, y)),
			};
		},
		[viewBox.width, viewBox.height],
	);

	// Ctrl/Cmd + Wheel zoom inside viewport
	useEffect(() => {
		if (!interactive) return;
		const el = viewportRef.current;
		if (!el) return;

		const handleWheel = (e: WheelEvent) => {
			if (!e.metaKey && !e.ctrlKey) return;
			e.preventDefault();
			const delta = e.deltaY < 0 ? 0.15 : -0.15;
			emitSound(delta > 0 ? "zoom-in" : "zoom-out");
			setZoom((prev) => {
				const next = Math.min(
					2.4,
					Math.max(1, Number((prev + delta).toFixed(2))),
				);
				setPan((p) => clampPan(p.x, p.y, next));
				if (next <= 1) {
					setSelectedNodeId(null);
					onNodeSelect?.(null);
				}
				return next;
			});
		};

		el.addEventListener("wheel", handleWheel, { passive: false });
		return () => el.removeEventListener("wheel", handleWheel);
	}, [clampPan, emitSound, interactive, onNodeSelect]);

	// Escape clears focused node and resets view
	useEffect(() => {
		if (!interactive || !selectedNodeId) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				setSelectedNodeId(null);
				setZoom(1);
				setPan({ x: 0, y: 0 });
				onNodeSelect?.(null);
				emitSound("zoom-out");
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [emitSound, interactive, onNodeSelect, selectedNodeId]);

	const selectStage = useCallback(
		(nextIndex: number, viaNavButton = false) => {
			const clamped = Math.max(0, Math.min(spec.stages.length - 1, nextIndex));
			if (clamped === stageIndex) return;
			emitSound(viaNavButton ? "switch" : "stage-drop");
			if (controlledStage === undefined) {
				setInternalStageIndex(clamped);
			}
			setSelectedNodeId(null);
			setHoveredNodeId(null);
			setZoom(1);
			setPan({ x: 0, y: 0 });
			onNodeSelect?.(null);
			onStageChange?.(spec.stages[clamped].id, clamped);
		},
		[
			controlledStage,
			emitSound,
			onNodeSelect,
			onStageChange,
			spec.stages,
			stageIndex,
		],
	);

	const handleNodeHover = useCallback(
		(id: string | null) => {
			setHoveredNodeId((prev) => {
				if (id !== null && id !== prev) {
					emitSound("hover-tick");
				}
				return id;
			});
		},
		[emitSound],
	);

	const handleNodeSelect = useCallback(
		(prism: PrismGeometry) => {
			if (dragRef.current.moved) return;
			if (selectedNodeId === prism.node.id) {
				emitSound("zoom-out");
				setSelectedNodeId(null);
				setZoom(1);
				setPan({ x: 0, y: 0 });
				onNodeSelect?.(null);
			} else {
				emitSound("switch");
				const targetZoom = 1.55;
				setSelectedNodeId(prism.node.id);
				setZoom(targetZoom);
				setPan(
					clampPan(
						(vbCenterX - prism.center.x) * targetZoom,
						(vbCenterY - prism.center.y) * targetZoom,
						targetZoom,
					),
				);
				onNodeSelect?.(prism.node);
			}
		},
		[clampPan, emitSound, onNodeSelect, selectedNodeId, vbCenterX, vbCenterY],
	);

	const handleZoomIn = () => {
		emitSound("zoom-in");
		setZoom((prev) => {
			const next = Math.min(2.4, Number((prev + 0.25).toFixed(2)));
			setPan((p) => clampPan(p.x, p.y, next));
			return next;
		});
	};

	const handleZoomOut = () => {
		emitSound("zoom-out");
		setZoom((prev) => {
			const next = Math.max(1, Number((prev - 0.25).toFixed(2)));
			setPan((p) => clampPan(p.x, p.y, next));
			if (next <= 1) {
				setSelectedNodeId(null);
				onNodeSelect?.(null);
			}
			return next;
		});
	};

	const handleZoomReset = () => {
		if (zoom === 1 && pan.x === 0 && pan.y === 0 && !selectedNodeId) return;
		emitSound("zoom-out");
		setSelectedNodeId(null);
		setZoom(1);
		setPan({ x: 0, y: 0 });
		onNodeSelect?.(null);
	};

	const handleDoubleClick = useCallback(
		(e: MouseEvent<HTMLDivElement>) => {
			if (!interactive) return;
			const rect = viewportRef.current?.getBoundingClientRect();
			if (!rect) return;
			emitSound("zoom-in");
			const clickSvgX =
				viewBox.x + ((e.clientX - rect.left) / rect.width) * viewBox.width;
			const clickSvgY =
				viewBox.y + ((e.clientY - rect.top) / rect.height) * viewBox.height;

			setZoom((prevZoom) => {
				const nextZoom = Math.min(2.4, Number((prevZoom + 0.35).toFixed(2)));
				setPan((prevPan) => {
					const worldX =
						(clickSvgX - vbCenterX - prevPan.x) / prevZoom + vbCenterX;
					const worldY =
						(clickSvgY - vbCenterY - prevPan.y) / prevZoom + vbCenterY;
					return clampPan(
						(vbCenterX - worldX) * nextZoom,
						(vbCenterY - worldY) * nextZoom,
						nextZoom,
					);
				});
				return nextZoom;
			});
		},
		[clampPan, emitSound, interactive, vbCenterX, vbCenterY, viewBox],
	);

	const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
		if (!interactive || e.button !== 0) return;
		dragRef.current = {
			active: true,
			moved: false,
			startX: e.clientX,
			startY: e.clientY,
			originPanX: pan.x,
			originPanY: pan.y,
		};
	};

	const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
		if (!interactive || !dragRef.current.active) return;
		const rawDx = e.clientX - dragRef.current.startX;
		const rawDy = e.clientY - dragRef.current.startY;
		if (Math.hypot(rawDx, rawDy) > 4) {
			dragRef.current.moved = true;
			if (!isDragging) setIsDragging(true);
		}
		if (!dragRef.current.moved) return;
		setPan(
			clampPan(
				dragRef.current.originPanX + rawDx * 1.15,
				dragRef.current.originPanY + rawDy * 1.15,
				zoom,
			),
		);
	};

	const handlePointerUp = () => {
		dragRef.current.active = false;
		if (isDragging) setIsDragging(false);
	};

	// Hover / Selection Spotlight adjacency set
	const spotlightNodeId = hoveredNodeId ?? selectedNodeId;
	const connectedNodeIds = useMemo(() => {
		if (!spotlightNodeId) return null;
		const set = new Set<string>([spotlightNodeId]);
		for (const pipe of spec.pipes) {
			if (!activePipeSet.has(pipe.id)) continue;
			if (pipe.from === spotlightNodeId) set.add(pipe.to);
			if (pipe.to === spotlightNodeId) set.add(pipe.from);
		}
		return set;
	}, [activePipeSet, spec.pipes, spotlightNodeId]);

	const inspectedNode = spotlightNodeId
		? (nodeMap.get(spotlightNodeId) ?? null)
		: null;

	const inspectedPalette = inspectedNode
		? getNodeStatus(currentStage, inspectedNode.id) === "danger"
			? resolvePalette("danger", spec.palettes)
			: getNodeStatus(currentStage, inspectedNode.id) === "standby"
				? resolvePalette("standby", spec.palettes)
				: resolvePalette(inspectedNode.palette, spec.palettes)
		: null;

	const stageTone = getStageTone(currentStage);

	const regularPipes = useMemo(
		() => spec.pipes.filter((p) => p.kind !== "redirect"),
		[spec.pipes],
	);
	const redirectPipes = useMemo(
		() => spec.pipes.filter((p) => p.kind === "redirect"),
		[spec.pipes],
	);

	const shadowFilterId = `${svgPrefix}_shadow`;
	const shadowActiveFilterId = `${svgPrefix}_shadow_active`;
	const gridPatternId = `${svgPrefix}_grid`;
	const gridGradId = `${svgPrefix}_grid_grad`;
	const gridMaskId = `${svgPrefix}_grid_mask`;

	const renderPipe = (pipe: AxonPipe) => {
		const fromPrism = prismMap.get(pipe.from);
		const route = pipeRoutes.get(pipe.id);
		if (!fromPrism || !route) return null;

		const isActive = activePipeSet.has(pipe.id);
		const isDimmed =
			isActive &&
			spotlightNodeId !== null &&
			pipe.from !== spotlightNodeId &&
			pipe.to !== spotlightNodeId;

		const fromPalette = resolvePalette(fromPrism.node.palette, spec.palettes);
		const strokeColor = resolvePipeColor(pipe, fromPalette, resolvedTheme.name);
		const kind = pipe.kind ?? "flow";
		const isPacket = isPacketTransport(pipe.transport);
		const isAnimated =
			resolvedAnimation.enabled && (pipe.animated ?? true) && isActive;
		const isConnecting =
			resolvedAnimation.enabled && isActive && connectingPipeIds.has(pipe.id);
		const connectSeq = pipeConnectSeq[pipe.id] ?? 0;

		const sphereColor = pipe.packetColor ?? strokeColor;
		const intervalMs = Math.max(400, pipe.packetIntervalMs ?? 2200);
		const travelMs = Math.max(250, pipe.packetDurationMs ?? 1100);
		const packetCount = Math.max(
			1,
			Math.min(4, Math.round(pipe.packetCount ?? 1)),
		);
		const cycleMs = Math.max(intervalMs, travelMs + 250);
		const ratio = Number(Math.min(0.92, travelMs / cycleMs).toFixed(4));
		const fadeInEnd = Number(Math.max(0.02, ratio * 0.08).toFixed(4));
		const fadeOutStart = Number(Math.min(ratio - 0.02, ratio * 0.92).toFixed(4));
		const cycleSec = `${(cycleMs / 1000).toFixed(3)}s`;
		const staggerMs =
			packetCount > 1
				? Math.min(260, Math.floor((travelMs * 0.65) / packetCount))
				: 0;

		return (
			<g
				key={pipe.id}
				className="axon-pipe-group"
				data-visible={isActive ? "true" : "false"}
				data-dimmed={isDimmed ? "true" : "false"}
				data-pipe-id={pipe.id}
				data-transport={isPacket ? "udp" : "tcp"}
				data-pipe-connecting={isConnecting ? "true" : "false"}
			>
				{isPacket ? (
					<>
						{/* Lightweight dotted UDP/packet guide route */}
						<path
							d={route.path}
							className="axon-pipe-guide"
							stroke={strokeColor}
							strokeOpacity={0.44}
							strokeWidth={1.7}
							strokeDasharray="2.5 5.5"
						/>
						{/* Directional connect draw-in stroke from -> to */}
						<path
							key={`${pipe.id}-connect-${connectSeq}`}
							d={route.path}
							pathLength={100}
							className="axon-pipe-connect-stroke"
							data-transport="udp"
							data-pipe-connecting={isConnecting ? "true" : "false"}
							stroke={strokeColor}
							strokeWidth={2.2}
						/>
					</>
				) : (
					<>
						{/* Subtle Risograph under-track that draws cleanly from -> to */}
						<path
							key={`${pipe.id}-track-${connectSeq}`}
							d={route.path}
							pathLength={100}
							className="axon-pipe-track"
							data-pipe-connecting={isConnecting ? "true" : "false"}
							stroke={strokeColor}
							strokeOpacity={kind === "redirect" ? 0.24 : 0.22}
							strokeWidth={kind === "redirect" ? 2.4 : 4.8}
						/>
						{/* Directional connect lead stroke from -> to */}
						<path
							key={`${pipe.id}-connect-${connectSeq}`}
							d={route.path}
							pathLength={100}
							className="axon-pipe-connect-stroke"
							data-transport="tcp"
							data-pipe-connecting={isConnecting ? "true" : "false"}
							stroke={strokeColor}
							strokeWidth={kind === "redirect" ? 2.8 : 2.6}
						/>
						{/* Continuous directional packet flow stream */}
						<path
							key={`${pipe.id}-stream-${connectSeq}`}
							d={route.path}
							className="axon-pipe-stream"
							data-kind={kind}
							data-animated={isAnimated ? "true" : "false"}
							data-pipe-connecting={isConnecting ? "true" : "false"}
							stroke={strokeColor}
							strokeWidth={kind === "redirect" ? 2.8 : 2.6}
						/>
					</>
				)}

				{/* Endpoint port sockets */}
				<PortSocket pt={route.start} color={strokeColor} active={isActive} />
				<PortSocket pt={route.end} color={strokeColor} active={isActive} />

				{/* Directional arrival chevron pointing cleanly into destination node */}
				<g
					key={`${pipe.id}-arrow-${connectSeq}`}
					className="axon-pipe-arrow"
					data-pipe-connecting={isConnecting ? "true" : "false"}
					transform={`translate(${route.end.x}, ${route.end.y}) rotate(${route.endAngleDeg})`}
					aria-hidden="true"
				>
					<path
						d="M -11 -4.2 L -5.2 0 L -11 4.2"
						fill="none"
						stroke={strokeColor}
						strokeWidth="2.1"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</g>

				{/* Periodic Risograph data spheres for UDP/packet transport */}
				{isPacket && isActive ? (
					<g className="axon-udp-layer" aria-hidden="true">
						{isAnimated ? (
							<>
								{Array.from({ length: packetCount }, (_, idx) => {
									const beginSec = `${((idx * staggerMs) / 1000).toFixed(3)}s`;
									const arrivalKeyTimes = `0;${Math.max(0.01, Number((ratio - 0.02).toFixed(4)))};${ratio};${Math.min(0.99, Number((ratio + 0.14).toFixed(4)))};1`;
									return (
										<g key={`${pipe.id}-pkt-${idx}`}>
											<g className="axon-udp-packet">
												<circle
													cx="0"
													cy="0"
													r="7.4"
													fill={sphereColor}
													opacity="0.22"
												/>
												<circle
													cx="0"
													cy="0"
													r="4.5"
													fill={sphereColor}
													stroke="var(--axon-prism-stroke, #1E120D)"
													strokeWidth="1.45"
												/>
												<circle
													cx="-1.3"
													cy="-1.3"
													r="1.25"
													fill="#FFFFFF"
													opacity="0.78"
												/>
												<animateMotion
													dur={cycleSec}
													begin={beginSec}
													repeatCount="indefinite"
													path={route.path}
													keyPoints="0;1;1"
													keyTimes={`0;${ratio};1`}
													calcMode="linear"
												/>
												<animate
													attributeName="opacity"
													dur={cycleSec}
													begin={beginSec}
													repeatCount="indefinite"
													values="0;1;1;0;0"
													keyTimes={`0;${fadeInEnd};${fadeOutStart};${ratio};1`}
												/>
											</g>
											{/* Crisp arrival pulse ring at destination port */}
											<circle
												className="axon-udp-arrival"
												cx={route.end.x}
												cy={route.end.y}
												r="4.2"
												fill="none"
												stroke={sphereColor}
												strokeWidth="1.8"
												opacity="0"
											>
												<animate
													attributeName="r"
													dur={cycleSec}
													begin={beginSec}
													repeatCount="indefinite"
													values="4.2;4.2;5.2;11.5;4.2"
													keyTimes={arrivalKeyTimes}
												/>
												<animate
													attributeName="opacity"
													dur={cycleSec}
													begin={beginSec}
													repeatCount="indefinite"
													values="0;0;0.65;0;0"
													keyTimes={arrivalKeyTimes}
												/>
											</circle>
										</g>
									);
								})}
								{/* Static reduced-motion fallback dot revealed via CSS media query */}
								<g
									className="axon-udp-static-dot"
									data-reduced-fallback="true"
									transform={`translate(${route.midPoint.x}, ${route.midPoint.y})`}
								>
									<circle
										cx="0"
										cy="0"
										r="4.5"
										fill={sphereColor}
										stroke="var(--axon-prism-stroke, #1E120D)"
										strokeWidth="1.45"
									/>
								</g>
							</>
						) : (
							<g
								className="axon-udp-static-dot"
								data-reduced-fallback="false"
								transform={`translate(${route.midPoint.x}, ${route.midPoint.y})`}
							>
								<circle
									cx="0"
									cy="0"
									r="4.5"
									fill={sphereColor}
									stroke="var(--axon-prism-stroke, #1E120D)"
									strokeWidth="1.45"
								/>
							</g>
						)}
					</g>
				) : null}
			</g>
		);
	};

	const renderPipeLabel = (pipe: AxonPipe) => {
		if (!pipe.label) return null;
		const fromPrism = prismMap.get(pipe.from);
		const placement = pipeLabelPlacements.get(pipe.id);
		if (!fromPrism || !placement) return null;

		const isActive = activePipeSet.has(pipe.id);
		const isDimmed =
			isActive &&
			spotlightNodeId !== null &&
			pipe.from !== spotlightNodeId &&
			pipe.to !== spotlightNodeId;

		const fromPalette = resolvePalette(fromPrism.node.palette, spec.palettes);
		const strokeColor = resolvePipeColor(pipe, fromPalette, resolvedTheme.name);

		return (
			<g
				key={`label-${pipe.id}`}
				className="axon-pipe-group axon-pipe-label"
				data-visible={isActive ? "true" : "false"}
				data-dimmed={isDimmed ? "true" : "false"}
				data-pipe-label={pipe.id}
				transform={`translate(${placement.point.x}, ${placement.point.y})`}
			>
				<rect
					x={-placement.width / 2}
					y={-placement.height / 2}
					width={placement.width}
					height={placement.height}
					rx={placement.height / 2}
					fill="var(--axon-surface, #FFFDF2)"
					stroke={strokeColor}
					strokeWidth="1.25"
				/>
				<text
					x="0"
					y="3"
					textAnchor="middle"
					fontFamily={SVG_MONO_FONT}
					fontSize="8.5"
					fontWeight="700"
					fill={strokeColor}
				>
					{pipe.label}
				</text>
			</g>
		);
	};

	const rootClasses = className ? `axon-root ${className}` : "axon-root";

	const rootStyle = useMemo(
		() =>
			({
				...resolvedTheme.customVars,
				...getAnimationCssVars(resolvedAnimation),
			}) as CSSProperties,
		[resolvedTheme.customVars, resolvedAnimation],
	);

	const shadowFloodColor =
		resolvedTheme.name === "light"
			? "#1E120D"
			: resolvedTheme.name === "dark"
				? "#02040A"
				: resolvedTheme.name === "print"
					? "#111111"
					: resolvedTheme.tokens.shadow;
	const shadowFloodOpacity =
		resolvedTheme.name === "light"
			? 0.22
			: resolvedTheme.name === "dark"
				? 0.65
				: resolvedTheme.name === "print"
					? 0.14
					: /^rgba?\(|^hsla?\(/i.test(resolvedTheme.tokens.shadow)
						? 1
						: 0.28;

	const railStyle = {
		"--axon-stage-count": String(spec.stages.length),
		"--axon-stage-index": String(stageIndex),
	} as CSSProperties;

	return (
		<section
			className={rootClasses}
			data-theme={resolvedTheme.name}
			data-animation-preset={resolvedAnimation.preset}
			data-motion={resolvedAnimation.enabled ? "on" : "off"}
			style={rootStyle}
			aria-label={spec.title}
		>
			{showControls ? (
				<div className="axon-controls">
					<div className="axon-stepper-wrap">
						<div
							className="axon-step-rail"
							role="tablist"
							aria-label="Architecture stages"
							style={railStyle}
						>
							<div
								className="axon-step-slider"
								data-tone={stageTone}
								aria-hidden="true"
							/>
							{spec.stages.map((st, idx) => (
								<button
									key={st.id}
									type="button"
									role="tab"
									aria-selected={idx === stageIndex}
									className="axon-step-btn"
									onClick={() => selectStage(idx, false)}
								>
									{st.label}
								</button>
							))}
						</div>

						{spec.stages.length > 1 ? (
							<div className="axon-nav-group">
								<button
									type="button"
									className="axon-nav-btn"
									disabled={stageIndex <= 0}
									aria-label="Previous stage"
									onClick={() => selectStage(stageIndex - 1, true)}
								>
									<ChevronLeftIcon />
									<span>Prev</span>
								</button>
								<button
									type="button"
									className="axon-nav-btn"
									disabled={stageIndex >= spec.stages.length - 1}
									aria-label="Next stage"
									onClick={() => selectStage(stageIndex + 1, true)}
								>
									<span>Next</span>
									<ChevronRightIcon />
								</button>
							</div>
						) : null}
					</div>
				</div>
			) : null}

			<div className="axon-canvas-card">
				<div className="axon-canvas-header">
					<div className="axon-header-titles">
						<h3 className="axon-map-title">{spec.title}</h3>
						{spec.subtitle ? (
							<p className="axon-map-subtitle">{spec.subtitle}</p>
						) : null}
					</div>

					<div className="axon-header-right">
						<span className="axon-stage-counter">
							{String(stageIndex + 1).padStart(2, "0")} /{" "}
							{String(spec.stages.length).padStart(2, "0")}
						</span>

						{showControls && interactive ? (
							<div
								className="axon-zoom-toolbar"
								role="group"
								aria-label="Map zoom controls"
							>
								<button
									type="button"
									className="axon-zoom-btn"
									disabled={zoom <= 1}
									aria-label="Zoom out"
									onClick={handleZoomOut}
								>
									<MinusIcon />
								</button>
								<button
									type="button"
									className="axon-zoom-readout"
									aria-label="Reset zoom to 100%"
									onClick={handleZoomReset}
								>
									{Math.round(zoom * 100)}%
								</button>
								<button
									type="button"
									className="axon-zoom-btn"
									disabled={zoom >= 2.4}
									aria-label="Zoom in"
									onClick={handleZoomIn}
								>
									<PlusIcon />
								</button>
							</div>
						) : null}
					</div>
				</div>

				<div
					ref={viewportRef}
					className="axon-viewport axon-stage-viewport"
					data-interactive={interactive ? "true" : "false"}
					data-dragging={isDragging ? "true" : "false"}
					onPointerDown={handlePointerDown}
					onPointerMove={handlePointerMove}
					onPointerUp={handlePointerUp}
					onPointerCancel={handlePointerUp}
					onDoubleClick={handleDoubleClick}
				>
					<svg
						viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
						className="axon-svg"
						role="img"
						aria-label={`${spec.title} — ${currentStage.headline}`}
					>
						<defs>
							<filter
								id={shadowFilterId}
								x="-20%"
								y="-20%"
								width="145%"
								height="145%"
							>
								<feGaussianBlur
									in="SourceAlpha"
									stdDeviation="2.5"
									result="blur"
								/>
								<feOffset dx="2" dy="1.5" result="offsetBlur" />
								<feFlood
									floodColor={shadowFloodColor}
									floodOpacity={shadowFloodOpacity}
									result="color"
								/>
								<feComposite
									in="color"
									in2="offsetBlur"
									operator="in"
									result="shadow"
								/>
								<feMerge>
									<feMergeNode in="shadow" />
								</feMerge>
							</filter>

							<filter
								id={shadowActiveFilterId}
								x="-20%"
								y="-20%"
								width="145%"
								height="145%"
							>
								<feGaussianBlur
									in="SourceAlpha"
									stdDeviation="3.2"
									result="blur"
								/>
								<feOffset dx="2.5" dy="2" result="offsetBlur" />
								<feFlood
									floodColor={resolvedTheme.tokens.accent}
									floodOpacity="0.32"
									result="color"
								/>
								<feComposite
									in="color"
									in2="offsetBlur"
									operator="in"
									result="shadow"
								/>
								<feMerge>
									<feMergeNode in="shadow" />
								</feMerge>
							</filter>

							{/* True 2:1 Risograph isometric diamond grid + fine dot grain */}
							<pattern
								id={gridPatternId}
								width="64"
								height="32"
								patternUnits="userSpaceOnUse"
							>
								<path
									d="M 32 0 L 64 16 L 32 32 L 0 16 Z"
									fill="none"
									stroke="var(--axon-grid, #FE5226)"
									strokeWidth="0.85"
									className="axon-grid-line"
								/>
								<circle
									cx="32"
									cy="16"
									r="0.9"
									fill="var(--axon-ink, #1E120D)"
									className="axon-grid-dot"
								/>
							</pattern>

							<radialGradient
								id={gridGradId}
								cx="50%"
								cy="50%"
								r="54%"
								fx="50%"
								fy="50%"
							>
								<stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
								<stop offset="70%" stopColor="#FFFFFF" stopOpacity="0.86" />
								<stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
							</radialGradient>

							<mask id={gridMaskId}>
								<rect
									x={viewBox.x}
									y={viewBox.y}
									width={viewBox.width}
									height={viewBox.height}
									fill={`url(#${gridGradId})`}
								/>
							</mask>
						</defs>

						{/* Themed Risograph paper ground */}
						<rect
							x={viewBox.x}
							y={viewBox.y}
							width={viewBox.width}
							height={viewBox.height}
							fill="var(--axon-paper, #FFF9D9)"
						/>

						<g
							className="axon-zoom-group"
							data-dragging={isDragging ? "true" : "false"}
							transform={`translate(${vbCenterX + pan.x}, ${vbCenterY + pan.y}) scale(${zoom}) translate(${-vbCenterX}, ${-vbCenterY})`}
						>
							<rect
								x={viewBox.x - 160}
								y={viewBox.y - 160}
								width={viewBox.width + 320}
								height={viewBox.height + 320}
								fill={`url(#${gridPatternId})`}
								mask={`url(#${gridMaskId})`}
							/>

							{/* Ground-plane directional & sync pipes */}
							<g className="axon-pipes-layer">
								{regularPipes.map((pipe) => renderPipe(pipe))}
							</g>

							{/* Isometric prism nodes sorted back-to-front */}
							<g className="axon-nodes-layer">
								{sortedNodes.map((node, idx) => {
									const prism = prismMap.get(node.id);
									if (!prism) return null;
									const status = getNodeStatus(currentStage, node.id);
									const effectivePalette =
										status === "danger"
											? resolvePalette("danger", spec.palettes)
											: status === "standby"
												? resolvePalette("standby", spec.palettes)
												: resolvePalette(node.palette, spec.palettes);

									const isHighlighted =
										spotlightNodeId === node.id ||
										(status === "danger" && spotlightNodeId === null);
									const isDimmed =
										connectedNodeIds !== null && !connectedNodeIds.has(node.id);

									return (
										<RisographPrism
											key={node.id}
											prism={prism}
											palette={effectivePalette}
											status={status}
											highlighted={isHighlighted}
											dimmed={isDimmed}
											entering={
												resolvedAnimation.enabled &&
												enteringNodeIds.has(node.id)
											}
											enterDelayMs={
												resolvedAnimation.enabled
													? Math.min(
															idx * resolvedAnimation.dropStaggerMs,
															resolvedAnimation.dropStaggerMs * 6,
														)
													: 0
											}
											interactive={interactive}
											shadowFilterId={shadowFilterId}
											shadowActiveFilterId={shadowActiveFilterId}
											onHover={handleNodeHover}
											onSelect={handleNodeSelect}
										/>
									);
								})}
							</g>

							{/* Elevated curved redirect arcs rendered above prisms */}
							<g className="axon-redirects-layer">
								{redirectPipes.map((pipe) => renderPipe(pipe))}
							</g>

							{/* Collision-free pipe labels rendered cleanly above routes */}
							<g className="axon-pipe-labels-layer">
								{spec.pipes.map((pipe) => renderPipeLabel(pipe))}
							</g>
						</g>
					</svg>
				</div>

				{/* Dedicated docked node inspector bar — strictly OUTSIDE the SVG viewport (zero canvas obstruction, 0 CLS) */}
				{interactive ? (
					<aside
						className="axon-inspector axon-inspector-dock"
						data-state={inspectedNode ? "active" : "idle"}
						data-pinned={
							inspectedNode && selectedNodeId === inspectedNode.id
								? "true"
								: "false"
						}
						aria-live="polite"
						aria-label={
							inspectedNode
								? `Details for ${inspectedNode.title}`
								: "Node inspector"
						}
					>
						{inspectedNode && inspectedPalette ? (
							<div className="axon-inspector-row">
								<div className="axon-inspector-main">
									<div className="axon-inspector-head">
										<div className="axon-inspector-title-group">
											<span
												className="axon-inspector-swatch"
												style={{ backgroundColor: inspectedPalette.top }}
												aria-hidden="true"
											/>
											<h4 className="axon-inspector-title">
												{inspectedNode.title}
											</h4>
											{inspectedNode.badge ? (
												<span className="axon-inspector-badge">
													{inspectedNode.badge}
												</span>
											) : null}
										</div>
										{selectedNodeId === inspectedNode.id ? (
											<button
												type="button"
												className="axon-inspector-close"
												aria-label="Clear focused node"
												onClick={handleZoomReset}
											>
												<CloseIcon />
											</button>
										) : null}
									</div>

									{inspectedNode.details ? (
										<p className="axon-inspector-details">
											{inspectedNode.details}
										</p>
									) : inspectedNode.subtitle ? (
										<p className="axon-inspector-details">
											{inspectedNode.subtitle}
										</p>
									) : null}
								</div>

								{inspectedNode.metrics &&
								Object.keys(inspectedNode.metrics).length > 0 ? (
									<dl className="axon-inspector-metrics">
										{Object.entries(inspectedNode.metrics).map(([k, v]) => (
											<div key={k} className="axon-inspector-metric">
												<dt>{k}</dt>
												<dd>{v}</dd>
											</div>
										))}
									</dl>
								) : null}
							</div>
						) : (
							<p className="axon-inspector-prompt">
								<InspectIcon />
								<span>
									Hover or click any block to inspect node details and metrics
								</span>
							</p>
						)}
					</aside>
				) : null}
			</div>

			{showNarrative ? (
				<div className="axon-narrative">
					<div key={currentStage.id} className="axon-narrative-body">
						<h4 className="axon-narrative-headline">{currentStage.headline}</h4>
						<p className="axon-narrative-summary">{currentStage.summary}</p>

						{currentStage.callout ? (
							<div
								className="axon-callout"
								data-tone={
									stageTone === "danger"
										? "danger"
										: stageTone === "good"
											? "good"
											: "warn"
								}
							>
								{currentStage.callout}
							</div>
						) : null}

						{currentStage.metrics && currentStage.metrics.length > 0 ? (
							<div className="axon-metrics-strip">
								{currentStage.metrics.map((metric) => (
									<div
										key={metric.label}
										className="axon-metric-pill"
										data-tone={metric.tone ?? "neutral"}
									>
										<span className="axon-metric-label">{metric.label}</span>
										<span className="axon-metric-value">{metric.value}</span>
									</div>
								))}
							</div>
						) : null}
					</div>
				</div>
			) : null}
		</section>
	);
}

/**
 * Interactive Risograph isometric architecture diagram renderer.
 * Accepts either a parsed `AxonSpec` object or raw YAML/JSON string.
 */
export function AxonMap({
	spec,
	initialStage,
	stage,
	onStageChange,
	onNodeSelect,
	onSoundEvent,
	className,
	theme,
	animation,
	showControls = true,
	showNarrative = true,
	interactive = true,
}: AxonMapProps) {
	const parsed = useMemo(() => parseAxonSpec(spec), [spec]);

	if (parsed.error || !parsed.spec) {
		const errorTheme = resolveTheme(theme);
		const rootClasses = className ? `axon-root ${className}` : "axon-root";
		const errorStyle =
			Object.keys(errorTheme.customVars).length > 0
				? (errorTheme.customVars as CSSProperties)
				: undefined;
		return (
			<div
				className={rootClasses}
				data-theme={errorTheme.name}
				style={errorStyle}
				role="alert"
			>
				<div className="axon-error">
					<h3 className="axon-error-title">Axon Spec Error</h3>
					<p className="axon-error-message">
						{parsed.error ?? "Unable to parse Axon specification."}
					</p>
				</div>
			</div>
		);
	}

	return (
		<AxonMapCanvas
			spec={parsed.spec}
			initialStage={initialStage}
			controlledStage={stage}
			onStageChange={onStageChange}
			onNodeSelect={onNodeSelect}
			onSoundEvent={onSoundEvent}
			className={className}
			theme={theme}
			animation={animation}
			showControls={showControls}
			showNarrative={showNarrative}
			interactive={interactive}
		/>
	);
}

export { RISOGRAPH_PALETTES };
