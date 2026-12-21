import type {
	CSSProperties,
	KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
	getAnimationCssVars,
	resolveAnimationConfig,
} from "./animations.js";
import {
	type Node2DGeometry,
	type Pipe2DRouteGeometry,
	compute2DLayout,
} from "./geometry2d.js";
import {
	resolve2DNodeColors,
	resolve2DPipeColor,
	resolve2DZoneColors,
} from "./render2dColors.js";
import {
	SVG_MONO_FONT,
	SVG_SANS_FONT,
	formatNodeAnnouncement,
	formatStageAnnouncement,
	getNodeStatus,
	resolveStageIndex,
} from "./renderPrimitives.js";
import {
	readStageFromUrl,
	resolveStageUrlOptions,
	usePrefersReducedMotion,
	writeStageToUrl,
} from "./stageSync.js";
import { resolveTheme } from "./themes.js";
import type {
	AxonAnimationConfig,
	AxonNode,
	AxonNodeStatus,
	AxonSoundEvent,
	AxonSoundEventDetail,
	AxonSpec,
	AxonStageUrlOptions,
	AxonTheme,
} from "./types.js";

const DEFAULT_2D_AUTOPLAY_MS = 3200;

export interface AxonMap2DProps {
	spec: AxonSpec;
	initialStage?: string | number;
	controlledStage?: string | number;
	onStageChange?: (stageId: string, index: number) => void;
	onNodeSelect?: (node: AxonNode | null) => void;
	onSoundEvent?: (event: AxonSoundEvent, detail?: AxonSoundEventDetail) => void;
	className?: string;
	theme?: AxonTheme;
	animation?: AxonAnimationConfig;
	showControls?: boolean;
	showNarrative?: boolean;
	interactive?: boolean;
	autoPlayMs?: number;
	autoPlayLoop?: boolean;
	autoPlayPaused?: boolean;
	defaultAutoPlayPaused?: boolean;
	onAutoPlayChange?: (paused: boolean) => void;
	syncUrl?: boolean | AxonStageUrlOptions;
}

function PlayGlyph() {
	return (
		<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<polygon points="5 3.2 13 8 5 12.8" fill="currentColor" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
		</svg>
	);
}

function PauseGlyph() {
	return (
		<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<rect x="4" y="3.2" width="2.8" height="9.6" rx="0.9" fill="currentColor" />
			<rect x="9.2" y="3.2" width="2.8" height="9.6" rx="0.9" fill="currentColor" />
		</svg>
	);
}

function CloseGlyph() {
	return (
		<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<line x1="4" y1="4" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
			<line x1="12" y1="4" x2="4" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
		</svg>
	);
}

function buildArrowHeadPoints(): string {
	// Crisp directional arrowhead pointing along +X with tip at (0, 0)
	return "0,0 -7.5,-3.8 -5.8,0 -7.5,3.8";
}

function renderNodeAriaLabel(node: AxonNode, status: AxonNodeStatus): string {
	const base = node.subtitle ? `${node.title} — ${node.subtitle}` : node.title;
	if (status === "danger") return `${base} (Alert)`;
	if (status === "standby") return `${base} (Standby)`;
	if (status === "legacy") return `${base} (Legacy)`;
	if (status === "destroyed") return `${base} (Decommissioned)`;
	return base;
}

/**
 * Interactive 2D Editorial Flow Renderer for `@roier/axon` (`projection: "2d"`).
 * Features calm editorial card framing, rounded orthogonal Manhattan routing,
 * rework dotted loops, viewport-gated auto-play with Pause/Play control,
 * node hover/click spotlight (zero hover hitbox shift), and WCAG AA themes.
 */
export function AxonMap2D({
	spec,
	initialStage,
	controlledStage,
	onStageChange,
	onNodeSelect,
	onSoundEvent,
	className,
	theme,
	animation,
	showControls = true,
	showNarrative = true,
	interactive = true,
	autoPlayMs,
	autoPlayLoop = true,
	autoPlayPaused,
	defaultAutoPlayPaused = false,
	onAutoPlayChange,
	syncUrl,
}: AxonMap2DProps) {
	const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
	const rootRef = useRef<HTMLElement | null>(null);

	const resolvedTheme = useMemo(
		() => resolveTheme(theme, spec.theme),
		[theme, spec.theme],
	);
	const resolvedAnimation = useMemo(
		() => resolveAnimationConfig(animation, spec.animation),
		[animation, spec.animation],
	);
	const prefersReducedMotion = usePrefersReducedMotion();

	// Resolve effective auto-play cadence: in 2D editorial mode default to smooth 3.2s loop
	// unless explicitly disabled via autoPlayMs={0} (or negative) or single-stage spec.
	const effectiveAutoPlayMs = useMemo(() => {
		if (spec.stages.length <= 1) return 0;
		if (autoPlayMs !== undefined) return autoPlayMs > 0 ? autoPlayMs : 0;
		return DEFAULT_2D_AUTOPLAY_MS;
	}, [autoPlayMs, spec.stages.length]);

	const isStageControlled = controlledStage !== undefined;
	const [uncontrolledStageIdx, setUncontrolledStageIdx] = useState<number>(() =>
		resolveStageIndex(spec.stages, initialStage),
	);

	const stageIdx = isStageControlled
		? resolveStageIndex(spec.stages, controlledStage)
		: Math.min(uncontrolledStageIdx, Math.max(0, spec.stages.length - 1));
	const currentStage = spec.stages[stageIdx] ?? spec.stages[0];

	// Viewport + tab visibility gating so offscreen loops pause immediately
	const [inViewport, setInViewport] = useState<boolean>(true);
	const [pageVisible, setPageVisible] = useState<boolean>(true);

	useEffect(() => {
		const el = rootRef.current;
		if (
			!el ||
			typeof window === "undefined" ||
			typeof IntersectionObserver === "undefined"
		) {
			return undefined;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				const entry = entries[0];
				if (entry) {
					setInViewport(entry.isIntersecting);
				}
			},
			{ threshold: 0.2 },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		if (typeof document === "undefined") return undefined;
		const handleVisibility = () => {
			setPageVisible(!document.hidden);
		};
		handleVisibility();
		document.addEventListener("visibilitychange", handleVisibility);
		return () =>
			document.removeEventListener("visibilitychange", handleVisibility);
	}, []);

	// Pause/Play state (defaults to paused when prefers-reduced-motion: reduce is active)
	const isPauseControlled = autoPlayPaused !== undefined;
	const [manualPaused, setManualPaused] = useState<boolean>(
		defaultAutoPlayPaused,
	);
	const [motionOverride, setMotionOverride] = useState<boolean>(false);

	useEffect(() => {
		if (prefersReducedMotion) {
			setMotionOverride(false);
		}
	}, [prefersReducedMotion]);

	const effectivePaused = isPauseControlled
		? Boolean(autoPlayPaused)
		: manualPaused || (prefersReducedMotion && !motionOverride);

	const setPaused = useCallback(
		(nextPaused: boolean) => {
			if (!isPauseControlled) {
				setManualPaused(nextPaused);
				if (!nextPaused && prefersReducedMotion) {
					setMotionOverride(true);
				}
			}
			onAutoPlayChange?.(nextPaused);
		},
		[isPauseControlled, onAutoPlayChange, prefersReducedMotion],
	);

	// URL stage sync (matches iso AxonMapCore behavior)
	const urlSyncOptions = useMemo(
		() => resolveStageUrlOptions(syncUrl),
		[syncUrl],
	);
	const skipNextUrlWriteRef = useRef<boolean>(false);
	const hasMountedUrlRef = useRef<boolean>(false);

	useEffect(() => {
		if (!urlSyncOptions || isStageControlled || spec.stages.length === 0) {
			return undefined;
		}
		const initialFromUrl = readStageFromUrl({
			...urlSyncOptions,
			stages: spec.stages,
		});
		if (initialFromUrl !== null) {
			const nextIdx = resolveStageIndex(spec.stages, initialFromUrl);
			setUncontrolledStageIdx((prev) => {
				if (prev === nextIdx) return prev;
				skipNextUrlWriteRef.current = true;
				return nextIdx;
			});
		}
		const handleNav = () => {
			const fromUrl = readStageFromUrl({
				...urlSyncOptions,
				stages: spec.stages,
			});
			const nextIdx =
				fromUrl !== null
					? resolveStageIndex(spec.stages, fromUrl)
					: resolveStageIndex(spec.stages, initialStage);
			skipNextUrlWriteRef.current = true;
			setUncontrolledStageIdx(nextIdx);
		};
		window.addEventListener("popstate", handleNav);
		window.addEventListener("hashchange", handleNav);
		return () => {
			window.removeEventListener("popstate", handleNav);
			window.removeEventListener("hashchange", handleNav);
		};
	}, [initialStage, isStageControlled, spec.stages, urlSyncOptions]);

	useEffect(() => {
		if (!urlSyncOptions || !currentStage) return;
		if (!hasMountedUrlRef.current) {
			hasMountedUrlRef.current = true;
			return;
		}
		if (skipNextUrlWriteRef.current) {
			skipNextUrlWriteRef.current = false;
			return;
		}
		writeStageToUrl(currentStage.id, urlSyncOptions);
	}, [currentStage, urlSyncOptions]);

	const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
	const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
	const [announcement, setAnnouncement] = useState<string>("");

	const commitStage = useCallback(
		(nextIdx: number, source: "auto" | "manual") => {
			const clamped = Math.max(0, Math.min(spec.stages.length - 1, nextIdx));
			const target = spec.stages[clamped];
			if (!target) return;
			if (!isStageControlled) {
				setUncontrolledStageIdx(clamped);
			}
			onStageChange?.(target.id, clamped);
			if (source === "manual") {
				onSoundEvent?.("stage-drop");
				setAnnouncement(formatStageAnnouncement(target, clamped, spec.stages.length));
				// Manual click pauses auto-play cleanly so reader never fights the timer
				if (effectiveAutoPlayMs > 0 && !effectivePaused) {
					setPaused(true);
				}
			}
		},
		[
			effectiveAutoPlayMs,
			effectivePaused,
			isStageControlled,
			onSoundEvent,
			onStageChange,
			setPaused,
			spec.stages,
		],
	);

	// Viewport-gated auto-play timer
	const shouldRunAutoPlay =
		effectiveAutoPlayMs > 0 &&
		!effectivePaused &&
		inViewport &&
		pageVisible &&
		selectedNodeId === null;

	useEffect(() => {
		if (!shouldRunAutoPlay) return undefined;
		const timer = window.setTimeout(() => {
			if (stageIdx + 1 < spec.stages.length) {
				commitStage(stageIdx + 1, "auto");
			} else if (autoPlayLoop) {
				commitStage(0, "auto");
			} else {
				setPaused(true);
			}
		}, effectiveAutoPlayMs);
		return () => window.clearTimeout(timer);
	}, [
		autoPlayLoop,
		commitStage,
		effectiveAutoPlayMs,
		setPaused,
		shouldRunAutoPlay,
		spec.stages.length,
		stageIdx,
	]);

	// Compute deterministic 2D Cartesian layout
	const layout = useMemo(() => compute2DLayout(spec), [spec]);
	const activePipeSet = useMemo(
		() => new Set(currentStage.activePipes),
		[currentStage.activePipes],
	);

	// Legend entries for zones opting in with `legend: true`
	const legendZones = useMemo(
		() =>
			layout.zones
				.filter((z) => z.zone.legend === true)
				.map((z) => ({
					id: z.zone.id,
					label: z.zone.label,
					colors: resolve2DZoneColors(z.zone, spec.palettes, resolvedTheme.name),
				})),
		[layout.zones, resolvedTheme.name, spec.palettes],
	);

	const spotlightNodeId = selectedNodeId ?? hoveredNodeId;

	const connectedNodeIds = useMemo<Set<string> | null>(() => {
		if (!spotlightNodeId) return null;
		const set = new Set<string>([spotlightNodeId]);
		for (const pipe of spec.pipes) {
			if (pipe.from === spotlightNodeId) set.add(pipe.to);
			if (pipe.to === spotlightNodeId) set.add(pipe.from);
		}
		return set;
	}, [spec.pipes, spotlightNodeId]);

	const inspectedNode = useMemo(() => {
		const id = selectedNodeId ?? hoveredNodeId;
		if (!id) return null;
		return layout.nodeMap.get(id)?.node ?? null;
	}, [hoveredNodeId, layout.nodeMap, selectedNodeId]);

	const handleNodeHover = useCallback(
		(nodeId: string | null) => {
			if (!interactive) return;
			setHoveredNodeId(nodeId);
			if (nodeId) {
				onSoundEvent?.("hover-tick");
			}
		},
		[interactive, onSoundEvent],
	);

	const handleNodeSelect = useCallback(
		(node: AxonNode) => {
			if (!interactive) return;
			setSelectedNodeId((prev) => {
				const next = prev === node.id ? null : node.id;
				onNodeSelect?.(next ? node : null);
				onSoundEvent?.("switch");
				if (next) {
					setAnnouncement(
						formatNodeAnnouncement(
							node,
							getNodeStatus(currentStage, node.id),
							true,
						),
					);
				}
				return next;
			});
		},
		[currentStage, interactive, onNodeSelect, onSoundEvent],
	);

	const handleKeyDown = useCallback(
		(event: ReactKeyboardEvent<HTMLElement>) => {
			if (!interactive) return;
			if (event.key === "ArrowRight") {
				event.preventDefault();
				commitStage(
					stageIdx + 1 < spec.stages.length ? stageIdx + 1 : 0,
					"manual",
				);
			} else if (event.key === "ArrowLeft") {
				event.preventDefault();
				commitStage(
					stageIdx - 1 >= 0 ? stageIdx - 1 : spec.stages.length - 1,
					"manual",
				);
			} else if (event.key === "Escape" && selectedNodeId) {
				event.preventDefault();
				setSelectedNodeId(null);
				onNodeSelect?.(null);
			}
		},
		[
			commitStage,
			interactive,
			onNodeSelect,
			selectedNodeId,
			spec.stages.length,
			stageIdx,
		],
	);

	const rootStyle = useMemo<CSSProperties>(() => {
		const animVars = getAnimationCssVars(resolvedAnimation);
		return {
			...resolvedTheme.customVars,
			...animVars,
		} as CSSProperties;
	}, [resolvedAnimation, resolvedTheme.customVars]);

	const rootClasses = [
		"axon-root",
		"axon-root--2d",
		className ?? "",
	]
		.filter(Boolean)
		.join(" ");

	const captionText = currentStage.caption ?? currentStage.headline;
	const showPlayButton = showControls && effectiveAutoPlayMs > 0;
	const animatePipes =
		resolvedAnimation.enabled && !prefersReducedMotion && !effectivePaused;
	const shadowFilterId = `${uid}_2d_shadow`;
	const arrowPoints = buildArrowHeadPoints();

	const renderPipe = (route: Pipe2DRouteGeometry) => {
		const { pipe } = route;
		const fromGeom = layout.nodeMap.get(pipe.from);
		const toGeom = layout.nodeMap.get(pipe.to);
		if (!fromGeom || !toGeom) return null;

		const isActive = activePipeSet.has(pipe.id);
		const isRework = route.curve === "rework";
		const isSpotlightConnected =
			spotlightNodeId !== null &&
			(pipe.from === spotlightNodeId || pipe.to === spotlightNodeId);
		const isDimmed = spotlightNodeId !== null && !isSpotlightConnected;

		const strokeColor = resolve2DPipeColor(
			pipe,
			fromGeom.node,
			isActive || isSpotlightConnected,
			spec.palettes,
			resolvedTheme.name,
		);

		const strokeWidth = isActive || isSpotlightConnected ? 1.8 : 1.25;
		const dashArray = isRework
			? "3 3.5"
			: pipe.kind === "sync"
				? "5 4"
				: undefined;

		const pipeGroupClasses = [
			"axon-2d-pipe",
			isActive ? "axon-2d-pipe--active" : "axon-2d-pipe--idle",
			isRework ? "axon-2d-pipe--rework" : "",
			isDimmed ? "axon-2d-pipe--dimmed" : "",
		]
			.filter(Boolean)
			.join(" ");

		return (
			<g
				key={pipe.id}
				className={pipeGroupClasses}
				data-pipe-id={pipe.id}
				data-pipe-active={isActive ? "true" : "false"}
				data-pipe-curve={route.curve}
			>
				<path
					d={route.path}
					className="axon-2d-pipe-base"
					fill="none"
					stroke={strokeColor}
					strokeWidth={strokeWidth}
					strokeDasharray={dashArray}
					strokeLinecap="round"
					strokeLinejoin="round"
				/>

				{/* Smooth animated flow pulse overlay for active pipes when motion is enabled */}
				{isActive && animatePipes && pipe.animated !== false ? (
					<path
						d={route.path}
						className="axon-2d-pipe-flow"
						fill="none"
						stroke={strokeColor}
						strokeWidth={isRework ? 2.1 : 2.5}
						strokeDasharray={isRework ? "4 12" : "10 18"}
						strokeLinecap="round"
						strokeLinejoin="round"
						aria-hidden="true"
					/>
				) : null}

				{/* Crisp directional SVG arrowhead aligned to the incoming segment angle */}
				<polygon
					points={arrowPoints}
					className="axon-2d-arrow"
					fill={strokeColor}
					transform={`translate(${route.end.x}, ${route.end.y}) rotate(${route.arrowAngleDeg})`}
					aria-hidden="true"
				/>
			</g>
		);
	};

	const renderNode = (geom: Node2DGeometry) => {
		const { node, kind } = geom;
		const status = getNodeStatus(currentStage, node.id);
		const isHidden = status === "hidden";
		const effectiveStatus: AxonNodeStatus = isHidden ? "standby" : status;
		const colors = resolve2DNodeColors(
			node,
			kind,
			effectiveStatus,
			spec.palettes,
			resolvedTheme.name,
		);
		const isActive = effectiveStatus === "active" || effectiveStatus === "danger";
		const isFocused = spotlightNodeId === node.id;
		const isDimmed =
			connectedNodeIds !== null && !connectedNodeIds.has(node.id);

		const nodeClasses = [
			"axon-2d-node",
			`axon-2d-node--${kind}`,
			isActive ? "axon-2d-node--active" : "axon-2d-node--standby",
			isFocused ? "axon-2d-node--focused" : "",
			isDimmed ? "axon-2d-node--dimmed" : "",
			interactive ? "axon-2d-node--interactive" : "",
		]
			.filter(Boolean)
			.join(" ");

		const strokeWidth =
			isFocused
				? 2.2
				: kind === "emphasis"
					? 1.9
					: isActive
						? 1.65
						: 1.25;
		const dashArray = effectiveStatus === "destroyed" ? "4 4" : undefined;
		const hasSubtitle = Boolean(node.subtitle);
		const titleY = hasSubtitle ? geom.cy - 4.5 : geom.cy + 4;
		const subY = geom.cy + 12.5;

		return (
			<g
				key={node.id}
				className={nodeClasses}
				data-node-id={node.id}
				data-node-kind={kind}
				data-status={effectiveStatus}
				role={interactive ? "button" : undefined}
				tabIndex={interactive ? 0 : undefined}
				aria-label={renderNodeAriaLabel(node, effectiveStatus)}
				aria-pressed={interactive ? selectedNodeId === node.id : undefined}
				onMouseEnter={interactive ? () => handleNodeHover(node.id) : undefined}
				onMouseLeave={interactive ? () => handleNodeHover(null) : undefined}
				onFocus={interactive ? () => handleNodeHover(node.id) : undefined}
				onBlur={interactive ? () => handleNodeHover(null) : undefined}
				onClick={
					interactive
						? (e) => {
								e.stopPropagation();
								handleNodeSelect(node);
							}
						: undefined
				}
				onKeyDown={
					interactive
						? (e) => {
								if (e.key === "Enter" || e.key === " ") {
									e.preventDefault();
									handleNodeSelect(node);
								}
							}
						: undefined
				}
			>
				<rect
					className="axon-2d-node-box"
					x={geom.x}
					y={geom.y}
					width={geom.width}
					height={geom.height}
					rx={geom.rx}
					ry={geom.rx}
					fill={colors.fill}
					stroke={colors.stroke}
					strokeWidth={strokeWidth}
					strokeDasharray={dashArray}
					filter={kind === "emphasis" ? `url(#${shadowFilterId})` : undefined}
				/>

				<text
					x={geom.cx}
					y={titleY}
					textAnchor="middle"
					fontFamily={kind === "milestone" ? SVG_MONO_FONT : SVG_SANS_FONT}
					fontSize={kind === "emphasis" ? "13.5" : "12"}
					fontWeight={kind === "emphasis" || kind === "milestone" ? "700" : "600"}
					fill={colors.titleColor}
					className="axon-2d-node-title"
				>
					{node.title}
				</text>

				{hasSubtitle && node.subtitle ? (
					<text
						x={geom.cx}
						y={subY}
						textAnchor="middle"
						fontFamily={SVG_MONO_FONT}
						fontSize="11"
						fontWeight="500"
						fill={colors.subtitleColor}
						className="axon-2d-node-subtitle"
					>
						{node.subtitle}
					</text>
				) : null}
			</g>
		);
	};

	const pillBg =
		resolvedTheme.name === "dark"
			? "#1A1F2B"
			: resolvedTheme.name === "print"
				? "#FFFFFF"
				: "#FFFDF4";
	const pillBorder =
		resolvedTheme.name === "dark"
			? "rgba(241, 245, 249, 0.24)"
			: resolvedTheme.name === "print"
				? "#111111"
				: "rgba(30, 18, 13, 0.24)";
	const pillText =
		resolvedTheme.name === "dark"
			? "#E2E8F0"
			: resolvedTheme.name === "print"
				? "#111111"
				: "#1E120D";
	const laneTextColor =
		resolvedTheme.name === "dark"
			? "#9AA6B8"
			: resolvedTheme.name === "print"
				? "#3A3A3A"
				: "#59463D";

	return (
		<section
			ref={rootRef}
			className={rootClasses}
			data-theme={resolvedTheme.name}
			data-projection="2d"
			data-stage={currentStage.id}
			data-paused={effectivePaused ? "true" : "false"}
			style={rootStyle}
			aria-label={`${spec.title} 2D architecture diagram`}
			onKeyDown={handleKeyDown}
		>
			<div className="axon-sr-only" aria-live="polite" aria-atomic="true">
				{announcement}
			</div>

			<div className="axon-2d-card">
				{/* Editorial header: bold title + optional zone legend dots + circular Pause/Play button */}
				<header className="axon-2d-header">
					<div className="axon-2d-header-titles">
						<h3 className="axon-2d-title">{spec.title}</h3>
						{spec.subtitle ? (
							<p className="axon-2d-subtitle">{spec.subtitle}</p>
						) : null}
					</div>

					<div className="axon-2d-header-actions">
						{legendZones.length > 0 ? (
							<ul className="axon-2d-legend" aria-label="Diagram zones">
								{legendZones.map((item) => (
									<li key={item.id} className="axon-2d-legend-item">
										<span
											className="axon-2d-legend-dot"
											style={{ backgroundColor: item.colors.legendDot }}
											aria-hidden="true"
										/>
										<span>{item.label}</span>
									</li>
								))}
							</ul>
						) : null}

						{showPlayButton ? (
							<button
								type="button"
								className="axon-2d-play-btn"
								data-playing={effectivePaused ? "false" : "true"}
								aria-label={
									effectivePaused
										? "Play stage walkthrough"
										: "Pause stage walkthrough"
								}
								aria-pressed={!effectivePaused}
								onClick={() => {
									onSoundEvent?.("switch");
									setPaused(!effectivePaused);
								}}
							>
								{effectivePaused ? <PlayGlyph /> : <PauseGlyph />}
							</button>
						) : null}
					</div>
				</header>

				{/* Pure SVG 2D Editorial Flow Canvas */}
				<div
					className="axon-2d-viewport"
					onClick={() => {
						if (selectedNodeId) {
							setSelectedNodeId(null);
							onNodeSelect?.(null);
						}
					}}
				>
					<svg
						className="axon-2d-svg"
						viewBox={`${layout.viewBox.x} ${layout.viewBox.y} ${layout.viewBox.width} ${layout.viewBox.height}`}
						role="img"
						aria-label={`${spec.title}: ${captionText}`}
					>
						<defs>
							<filter
								id={shadowFilterId}
								x="-15%"
								y="-15%"
								width="130%"
								height="140%"
							>
								<feDropShadow
									dx="0"
									dy="3"
									stdDeviation="4"
									floodColor={
										resolvedTheme.name === "dark" ? "#02040A" : "#1E120D"
									}
									floodOpacity={resolvedTheme.name === "dark" ? 0.42 : 0.1}
								/>
							</filter>
						</defs>

						{/* 2D Zone Containers */}
						{layout.zones.length > 0 ? (
							<g className="axon-2d-zones-layer">
								{layout.zones.map((zg) => {
									const zc = resolve2DZoneColors(
										zg.zone,
										spec.palettes,
										resolvedTheme.name,
									);
									const borderStyle = zg.zone.borderStyle ?? "solid";
									const dashAttr =
										borderStyle === "dashed"
											? "6 4"
											: borderStyle === "dotted"
												? "2.5 3.5"
												: undefined;

									return (
										<g
											key={zg.zone.id}
											className="axon-2d-zone"
											data-zone-id={zg.zone.id}
										>
											<rect
												x={zg.rect.x}
												y={zg.rect.y}
												width={zg.rect.width}
												height={zg.rect.height}
												rx={zg.rx}
												ry={zg.rx}
												fill={zc.fill}
												stroke={zc.stroke}
												strokeWidth="1.25"
												strokeDasharray={dashAttr}
											/>
											<text
												x={zg.labelPoint.x}
												y={zg.labelPoint.y}
												fontFamily={SVG_MONO_FONT}
												fontSize="11"
												fontWeight="700"
												letterSpacing="0.06em"
												fill={zc.labelColor}
											>
												{zg.zone.label.toUpperCase()}
											</text>
											{zg.subtitlePoint && zg.zone.subtitle ? (
												<text
													x={zg.subtitlePoint.x}
													y={zg.subtitlePoint.y}
													textAnchor="end"
													fontFamily={SVG_MONO_FONT}
													fontSize="11"
													fontWeight="500"
													fill={zc.subtitleColor}
												>
													{zg.zone.subtitle}
												</text>
											) : null}
											{zg.bannerRect && zg.zone.banner ? (
												<g className="axon-2d-zone-banner">
													<rect
														x={zg.bannerRect.x}
														y={zg.bannerRect.y}
														width={zg.bannerRect.width}
														height={zg.bannerRect.height}
														rx="6"
														fill={zc.bannerBg}
													/>
													<text
														x={zg.bannerRect.x + zg.bannerRect.width / 2}
														y={zg.bannerRect.y + 15.5}
														textAnchor="middle"
														fontFamily={SVG_SANS_FONT}
														fontSize="11"
														fontWeight="500"
														fill={zc.bannerText}
													>
														{zg.zone.banner}
													</text>
												</g>
											) : null}
										</g>
									);
								})}
							</g>
						) : null}

						{/* 2D Swimlane Labels (e.g. agent 1, agent 2, agent N) */}
						{layout.lanes.length > 0 ? (
							<g className="axon-2d-lanes-layer">
								{layout.lanes.map((lane) => (
									<text
										key={lane.label}
										x={lane.x}
										y={lane.y + 4}
										textAnchor="end"
										fontFamily={SVG_MONO_FONT}
										fontSize="11"
										fontWeight="600"
										fill={laneTextColor}
										className="axon-2d-lane-label"
									>
										{lane.label}
									</text>
								))}
							</g>
						) : null}

						{/* 2D Pipes (idle behind active) */}
						<g className="axon-2d-pipes-layer">
							{spec.pipes
								.filter((p) => !activePipeSet.has(p.id))
								.map((p) => {
									const route = layout.pipeRoutes.get(p.id);
									return route ? renderPipe(route) : null;
								})}
							{spec.pipes
								.filter((p) => activePipeSet.has(p.id))
								.map((p) => {
									const route = layout.pipeRoutes.get(p.id);
									return route ? renderPipe(route) : null;
								})}
						</g>

						{/* 2D Node Cards */}
						<g className="axon-2d-nodes-layer">
							{layout.nodes.map((geom) => renderNode(geom))}
						</g>

						{/* Centered Non-Overlapping Pipe Pill Labels */}
						<g className="axon-2d-pipe-labels-layer">
							{spec.pipes.map((pipe) => {
								const placement = layout.pipeLabels.get(pipe.id);
								if (!placement) return null;
								const isActive = activePipeSet.has(pipe.id);
								const isSpotlightConnected =
									spotlightNodeId !== null &&
									(pipe.from === spotlightNodeId ||
										pipe.to === spotlightNodeId);
								const isDimmed =
									spotlightNodeId !== null && !isSpotlightConnected;
								const labelOpacity = isDimmed
									? 0.28
									: isActive || isSpotlightConnected
										? 1
										: 0.72;

								return (
									<g
										key={pipe.id}
										className="axon-2d-pipe-label"
										data-pipe-label={pipe.id}
										opacity={labelOpacity}
										transform={`translate(${placement.point.x}, ${placement.point.y})`}
									>
										<rect
											x={-placement.width / 2}
											y={-placement.height / 2}
											width={placement.width}
											height={placement.height}
											rx={placement.height / 2}
											fill={pillBg}
											stroke={pillBorder}
											strokeWidth="1"
										/>
										<text
											x="0"
											y="3.5"
											textAnchor="middle"
											fontFamily={SVG_MONO_FONT}
											fontSize="11"
											fontWeight="600"
											fill={pillText}
										>
											{placement.text}
										</text>
									</g>
								);
							})}
						</g>
					</svg>
				</div>

				{/* Compact Node Spotlight Bar (when a node is hovered/pinned with details or metrics) */}
				{interactive &&
				inspectedNode &&
				(inspectedNode.details ||
					(inspectedNode.metrics &&
						Object.keys(inspectedNode.metrics).length > 0)) ? (
					<div
						className="axon-2d-inspector"
						role="region"
						aria-label={`Details for ${inspectedNode.title}`}
					>
						<div className="axon-2d-inspector-main">
							<strong className="axon-2d-inspector-title">
								{inspectedNode.title}
							</strong>
							{inspectedNode.details ? (
								<span className="axon-2d-inspector-desc">
									{inspectedNode.details}
								</span>
							) : null}
						</div>
						{inspectedNode.metrics &&
						Object.keys(inspectedNode.metrics).length > 0 ? (
							<dl className="axon-2d-inspector-metrics">
								{Object.entries(inspectedNode.metrics).map(([k, v]) => (
									<div key={k} className="axon-2d-inspector-metric">
										<dt>{k}</dt>
										<dd>{v}</dd>
									</div>
								))}
							</dl>
						) : null}
						{selectedNodeId === inspectedNode.id ? (
							<button
								type="button"
								className="axon-2d-inspector-close"
								aria-label="Clear focused node"
								onClick={() => {
									setSelectedNodeId(null);
									onNodeSelect?.(null);
								}}
							>
								<CloseGlyph />
							</button>
						) : null}
					</div>
				) : null}

				{/* Synchronized Bottom Editorial Caption Strip + Manual Stage Scrubber */}
				{showNarrative || (showControls && spec.stages.length > 1) ? (
					<footer className="axon-2d-footer">
						{showNarrative ? (
							<p
								className="axon-2d-caption"
								aria-live="polite"
								aria-atomic="true"
							>
								{captionText}
							</p>
						) : (
							<span />
						)}

						{showControls && spec.stages.length > 1 ? (
							<div
								className="axon-2d-stage-pills"
								role="tablist"
								aria-label="Diagram stages"
							>
								{spec.stages.map((st, idx) => {
									const selected = idx === stageIdx;
									return (
										<button
											key={st.id}
											type="button"
											role="tab"
											aria-selected={selected}
											className="axon-2d-stage-pill"
											data-active={selected ? "true" : "false"}
											onClick={() => commitStage(idx, "manual")}
										>
											<span className="axon-2d-stage-dot" aria-hidden="true" />
											<span className="axon-2d-stage-label">{st.label}</span>
										</button>
									);
								})}
							</div>
						) : null}
					</footer>
				) : null}
			</div>
		</section>
	);
}
