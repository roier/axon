import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
	getAnimationCssVars,
	resolveAnimationConfig,
} from "./animations.js";
import {
	type IsoPoint,
	type PrismGeometry,
	computePipeRoute,
	computePrismGeometry,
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
				r={active ? 4.4 : 3.4}
				fill="var(--axon-paper, #FFF9D9)"
				stroke={color}
				strokeWidth={active ? 2.1 : 1.5}
			/>
			<circle cx={pt.x} cy={pt.y} r={active ? 1.9 : 1.3} fill={color} />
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
								y={cy - d - 24}
								width={badgeWidth}
								height={26}
								fill="transparent"
							/>
						) : null}
						{node.subtitle ? (
							<rect
								x={cx - subtitleBridgeWidth / 2}
								y={cy + d + h - 4}
								width={subtitleBridgeWidth}
								height={28}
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
							<g transform={`translate(${cx}, ${cy - d - 14})`}>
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
							fontSize={node.title.length > 16 ? "10.2" : "11.4"}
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
								y={cy + d + h + 17}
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

	const viewBox = useMemo(
		() => resolveViewBox(spec.viewBox, spec.nodes),
		[spec.viewBox, spec.nodes],
	);
	const vbCenterX = viewBox.x + viewBox.width / 2;
	const vbCenterY = viewBox.y + viewBox.height / 2;

	const sortedNodes = useMemo(() => sortNodesIsometric(spec.nodes), [spec.nodes]);

	const prismMap = useMemo(() => {
		const map = new Map<string, PrismGeometry>();
		for (const node of sortedNodes) {
			map.set(node.id, computePrismGeometry(node));
		}
		return map;
	}, [sortedNodes]);

	const nodeMap = useMemo(() => {
		const map = new Map<string, AxonNode>();
		for (const node of spec.nodes) {
			map.set(node.id, node);
		}
		return map;
	}, [spec.nodes]);

	const activePipeSet = useMemo(
		() => new Set(currentStage.activePipes),
		[currentStage.activePipes],
	);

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
				const next = Math.min(2.4, Math.max(1, Number((prev + delta).toFixed(2))));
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
		const toPrism = prismMap.get(pipe.to);
		if (!fromPrism || !toPrism) return null;

		const isActive = activePipeSet.has(pipe.id);
		const isDimmed =
			isActive &&
			spotlightNodeId !== null &&
			pipe.from !== spotlightNodeId &&
			pipe.to !== spotlightNodeId;

		const fromPalette = resolvePalette(fromPrism.node.palette, spec.palettes);
		const strokeColor = resolvePipeColor(pipe, fromPalette, resolvedTheme.name);
		const route = computePipeRoute(pipe, fromPrism, toPrism);
		const kind = pipe.kind ?? "flow";
		const isAnimated =
			resolvedAnimation.enabled && (pipe.animated ?? true) && isActive;
		const labelWidth = pipe.label
			? Math.max(54, pipe.label.length * 6.0 + 16)
			: 0;

		return (
			<g
				key={pipe.id}
				className="axon-pipe-group"
				data-visible={isActive ? "true" : "false"}
				data-dimmed={isDimmed ? "true" : "false"}
				data-pipe-id={pipe.id}
			>
				{/* Subtle Risograph under-track */}
				<path
					d={route.path}
					className="axon-pipe-track"
					stroke={strokeColor}
					strokeOpacity={kind === "redirect" ? 0.28 : 0.24}
					strokeWidth={kind === "redirect" ? 2 : 5}
				/>
				{/* Animated packet flow stream */}
				<path
					d={route.path}
					className="axon-pipe-stream"
					data-kind={kind}
					data-animated={isAnimated ? "true" : "false"}
					stroke={strokeColor}
					strokeWidth={kind === "redirect" ? 3 : 2.6}
				/>
				{/* Endpoint port sockets */}
				<PortSocket pt={route.start} color={strokeColor} active={isActive} />
				<PortSocket pt={route.end} color={strokeColor} active={isActive} />

				{/* Optional floating pipe label pill */}
				{pipe.label ? (
					<g
						transform={`translate(${route.labelPoint.x}, ${route.labelPoint.y - 10})`}
					>
						<rect
							x={-labelWidth / 2}
							y="-9"
							width={labelWidth}
							height="17"
							rx="8.5"
							fill="var(--axon-surface, #FFFDF2)"
							stroke={strokeColor}
							strokeWidth="1.25"
						/>
						<text
							x="0"
							y="2.6"
							textAnchor="middle"
							fontFamily={SVG_MONO_FONT}
							fontSize="8.5"
							fontWeight="700"
							fill={strokeColor}
						>
							{pipe.label}
						</text>
					</g>
				) : null}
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
					className="axon-viewport"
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
						</g>
					</svg>

					{/* Crisp floating/docked node inspector */}
					{inspectedNode && inspectedPalette ? (
						<aside
							className="axon-inspector"
							data-pinned={selectedNodeId === inspectedNode.id ? "true" : "false"}
							aria-label={`Details for ${inspectedNode.title}`}
						>
							<div className="axon-inspector-head">
								<div className="axon-inspector-title-group">
									<span
										className="axon-inspector-swatch"
										style={{ backgroundColor: inspectedPalette.top }}
										aria-hidden="true"
									/>
									<h4 className="axon-inspector-title">{inspectedNode.title}</h4>
								</div>
								<div className="axon-header-right">
									{inspectedNode.badge ? (
										<span className="axon-inspector-badge">
											{inspectedNode.badge}
										</span>
									) : null}
									{selectedNodeId === inspectedNode.id ? (
										<button
											type="button"
											className="axon-inspector-close"
											aria-label="Close inspector"
											onClick={handleZoomReset}
										>
											<CloseIcon />
										</button>
									) : null}
								</div>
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
						</aside>
					) : null}
				</div>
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
