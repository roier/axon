import type {
	CSSProperties,
	KeyboardEvent as ReactKeyboardEvent,
	MouseEvent,
	PointerEvent,
} from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AxonMap2D } from "./AxonMap2D.js";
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
	buildRingTrafficPaths,
	compactIsoNodes,
	computePipeRoute,
	computePrismGeometry,
	computeShapeMetrics,
	estimateRingLabelSize,
	getTopFaceTitleY,
	resolvePipeLabelPlacements,
	resolveRingGeometries,
	resolveZonePlates,
	samplePipeRoute,
	sortNodesIsometric,
} from "./geometry.js";
import { formatLiveClock, formatLiveUptime } from "./live.js";
import { useAxonLive } from "./liveReact.js";
import { RISOGRAPH_PALETTES, resolvePalette } from "./palettes.js";
import {
	SVG_MONO_FONT,
	SVG_SANS_FONT,
	buildDestroyShards,
	buildFrontFaceClipPath,
	buildIsoBoxPaths,
	computeStableViewBox,
	formatNodeAnnouncement,
	formatRingAnnouncement,
	formatRingStatusLabel,
	formatStageAnnouncement,
	getClusterSubCubeLayout,
	getNodeStatus,
	getStageTone,
	isFrontFaceSide,
	isLiveStatus,
	isOverheadArcPipe,
	isPacketTransport,
	isoDiamondPoint,
	resolveEffectivePalette,
	resolvePipeColor,
	resolveRingColors,
	resolveRingStageState,
	resolveShadowFlood,
	resolveStageIndex,
	resolveZoneColors,
} from "./renderPrimitives.js";
import { type ResolvedAxonTheme, resolveTheme } from "./themes.js";
import {
	readStageFromUrl,
	resolveStageUrlOptions,
	usePrefersReducedMotion,
	writeStageToUrl,
} from "./stageSync.js";
import type {
	AxonAnimationConfig,
	AxonDestroyEffect,
	AxonLiveClockOptions,
	AxonLiveConnectionStatus,
	AxonLivePulseEvent,
	AxonLiveSnapshot,
	AxonLiveSource,
	AxonLiveUptimeOptions,
	AxonLiveWidgetsConfig,
	AxonMapProps,
	AxonNode,
	AxonNodeStatus,
	AxonPacketShape,
	AxonParseResult,
	AxonPipe,
	AxonSoundEvent,
	AxonSoundEventDetail,
	AxonSpec,
	AxonStage,
	AxonStageUrlOptions,
	AxonTheme,
	RisographPalette,
} from "./types.js";
import { parseAxonJsonSpec } from "./validate.js";

function isEditableElement(target: EventTarget | null): boolean {
	if (!target || typeof target !== "object") return false;
	const el = target as {
		tagName?: unknown;
		isContentEditable?: unknown;
		getAttribute?: (name: string) => string | null;
	};
	if (el.isContentEditable === true) return true;
	if (typeof el.getAttribute === "function") {
		const contentEditable = el.getAttribute("contenteditable");
		if (contentEditable === "" || contentEditable === "true") return true;
	}
	if (typeof el.tagName === "string") {
		const tag = el.tagName.toUpperCase();
		if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
	}
	return false;
}

function buildNodeAriaLabel(node: AxonNode, status: AxonNodeStatus): string {
	if (status === "destroyed") {
		return `${node.title} — Decommissioned`;
	}
	const base = node.subtitle ? `${node.title} — ${node.subtitle}` : node.title;
	if (status === "legacy") return `${base} (Legacy)`;
	if (status === "danger") return `${base} (Alert)`;
	if (status === "standby") return `${base} (Standby)`;
	return base;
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

function PlayIcon() {
	return (
		<svg
			width="12"
			height="12"
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
		>
			<polygon
				points="4.5 3 13 8 4.5 13"
				fill="currentColor"
				stroke="currentColor"
				strokeWidth="1.2"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

function PauseIcon() {
	return (
		<svg
			width="12"
			height="12"
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
		>
			<rect x="4" y="3.2" width="2.8" height="9.6" rx="0.8" fill="currentColor" />
			<rect x="9.2" y="3.2" width="2.8" height="9.6" rx="0.8" fill="currentColor" />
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
	role,
	active = true,
	includeCore = true,
}: {
	pt: IsoPoint;
	color: string;
	role: "origin" | "destination";
	active?: boolean;
	includeCore?: boolean;
}) {
	const isOrigin = role === "origin";
	const outerR = active ? (isOrigin ? 5.3 : 5.0) : 3.6;
	const ringR = active ? (isOrigin ? 4.2 : 4.0) : 3.0;
	const coreR = active ? (isOrigin ? 2.1 : 1.75) : 1.1;

	return (
		<g
			className="axon-port-socket"
			data-port-role={role}
			aria-hidden="true"
		>
			{/* Paper + ink halo ensures razor-sharp visibility on every dark or color-matched wall */}
			<circle
				cx={pt.x}
				cy={pt.y}
				r={outerR}
				fill="var(--axon-paper, #FFF9D9)"
				stroke="var(--axon-prism-stroke, #1E120D)"
				strokeWidth={active ? 1.05 : 0.85}
			/>
			<circle
				cx={pt.x}
				cy={pt.y}
				r={ringR}
				fill="var(--axon-paper, #FFF9D9)"
				stroke={color}
				strokeWidth={active ? 1.85 : 1.35}
			/>
			{includeCore ? <circle cx={pt.x} cy={pt.y} r={coreR} fill={color} /> : null}
		</g>
	);
}

function PacketGlyph({
	shape,
	color,
}: {
	shape: AxonPacketShape;
	color: string;
}) {
	if (shape === "cube") {
		const box = buildIsoBoxPaths(0, -1.8, 5.4, 2.7, 4.4);
		return (
			<>
				<circle cx="0" cy="0" r="8.2" fill={color} opacity="0.2" />
				<path
					d={box.left}
					fill={color}
					fillOpacity="0.88"
					stroke="var(--axon-prism-stroke, #1E120D)"
					strokeWidth="1.15"
					strokeLinejoin="round"
				/>
				<path
					d={box.right}
					fill={color}
					stroke="var(--axon-prism-stroke, #1E120D)"
					strokeWidth="1.15"
					strokeLinejoin="round"
				/>
				<path
					d={box.right}
					fill="#1E120D"
					fillOpacity="0.24"
					stroke="none"
				/>
				<path
					d={box.top}
					fill="#FFFFFF"
					stroke="var(--axon-prism-stroke, #1E120D)"
					strokeWidth="1.15"
					strokeLinejoin="round"
				/>
				<path
					d={box.top}
					fill={color}
					fillOpacity="0.34"
					stroke="none"
				/>
			</>
		);
	}

	return (
		<>
			<circle cx="0" cy="0" r="7.4" fill={color} opacity="0.22" />
			<circle
				cx="0"
				cy="0"
				r="4.5"
				fill={color}
				stroke="var(--axon-prism-stroke, #1E120D)"
				strokeWidth="1.45"
			/>
			<circle cx="-1.3" cy="-1.3" r="1.25" fill="#FFFFFF" opacity="0.78" />
		</>
	);
}

const MUSICAL_PITCH_STEPS = [0.89, 0.94, 1.0, 1.06, 1.12, 1.19] as const;

interface LivePacketParticle {
	id: number;
	startAt: number;
	durationMs: number;
	pitch: number;
	arrived: boolean;
}

interface LiveArrivalRipple {
	id: number;
	startAt: number;
	durationMs: number;
}

function DynamicPacketStream({
	pipe,
	route,
	color,
	shape,
	intervalMs,
	travelMs,
	packetCount,
	jitter,
	emitSound,
}: {
	pipe: AxonPipe;
	route: PipeRouteGeometry;
	color: string;
	shape: AxonPacketShape;
	intervalMs: number;
	travelMs: number;
	packetCount: number;
	jitter: number;
	emitSound: (event: AxonSoundEvent, detail?: AxonSoundEventDetail) => void;
}) {
	const [frameState, setFrameState] = useState<{
		packets: Array<{ id: number; x: number; y: number; opacity: number }>;
		ripples: Array<{ id: number; r: number; opacity: number }>;
	}>({ packets: [], ripples: [] });

	const emitRef = useRef(emitSound);
	emitRef.current = emitSound;

	useEffect(() => {
		if (typeof window === "undefined") return undefined;
		if (
			typeof window.matchMedia === "function" &&
			window.matchMedia("(prefers-reduced-motion: reduce)").matches
		) {
			return undefined;
		}

		let cancelled = false;
		let rafId = 0;
		let nextId = 1;
		const activeTimers = new Set<number>();
		const particles: LivePacketParticle[] = [];
		const ripples: LiveArrivalRipple[] = [];

		const randRange = (spread: number) => (Math.random() * 2 - 1) * spread;

		const pickPitch = () => {
			if (jitter <= 0.01) return 1;
			const base =
				MUSICAL_PITCH_STEPS[
					Math.floor(Math.random() * MUSICAL_PITCH_STEPS.length)
				];
			return Number((base * (1 + randRange(jitter * 0.06))).toFixed(3));
		};

		const spawnOne = () => {
			if (cancelled) return;
			if (
				typeof document !== "undefined" &&
				document.visibilityState === "hidden"
			) {
				return;
			}
			const dur = Math.max(
				260,
				Math.round(travelMs * (1 + randRange(jitter * 0.35))),
			);
			const pitch = pickPitch();
			const id = nextId++;
			particles.push({
				id,
				startAt: performance.now(),
				durationMs: dur,
				pitch,
				arrived: false,
			});
			emitRef.current("packet-send", {
				pipeId: pipe.id,
				from: pipe.from,
				to: pipe.to,
				shape,
				pitch,
			});
		};

		const staggerBase =
			packetCount > 1
				? Math.min(260, Math.floor((travelMs * 0.65) / packetCount))
				: 0;

		const scheduleBurst = (delayMs: number) => {
			const tid = window.setTimeout(() => {
				activeTimers.delete(tid);
				if (cancelled) return;
				spawnOne();
				for (let k = 1; k < packetCount; k += 1) {
					const offset = Math.max(
						70,
						Math.round(k * staggerBase * (1 + randRange(jitter * 0.35))),
					);
					const subTid = window.setTimeout(() => {
						activeTimers.delete(subTid);
						spawnOne();
					}, offset);
					activeTimers.add(subTid);
				}
				const nextWait = Math.max(
					420,
					Math.round(intervalMs * (1 + randRange(jitter))),
				);
				scheduleBurst(nextWait);
			}, delayMs);
			activeTimers.add(tid);
		};

		// Organic staggered initial launch so parallel pipes never fire in rigid lockstep
		const initialDelay = Math.round(
			180 + Math.random() * Math.min(800, intervalMs * (0.25 + jitter * 0.45)),
		);
		scheduleBurst(initialDelay);

		const tick = (now: number) => {
			if (cancelled) return;
			const nextPackets: Array<{
				id: number;
				x: number;
				y: number;
				opacity: number;
			}> = [];
			const nextRipples: Array<{ id: number; r: number; opacity: number }> = [];

			for (let i = particles.length - 1; i >= 0; i -= 1) {
				const p = particles[i];
				const progress = (now - p.startAt) / p.durationMs;
				if (progress >= 1) {
					if (!p.arrived) {
						p.arrived = true;
						ripples.push({
							id: p.id,
							startAt: now,
							durationMs: 360,
						});
						emitRef.current("packet-arrive", {
							pipeId: pipe.id,
							from: pipe.from,
							to: pipe.to,
							shape,
							pitch: Number((p.pitch * 0.88).toFixed(3)),
						});
					}
					particles.splice(i, 1);
					continue;
				}
				if (progress < 0) continue;
				const sample = samplePipeRoute(route, progress);
				let opacity = 1;
				if (progress < 0.08) opacity = progress / 0.08;
				else if (progress > 0.92) opacity = (1 - progress) / 0.08;
				nextPackets.push({
					id: p.id,
					x: sample.point.x,
					y: sample.point.y,
					opacity: Number(Math.max(0, Math.min(1, opacity)).toFixed(3)),
				});
			}

			for (let i = ripples.length - 1; i >= 0; i -= 1) {
				const r = ripples[i];
				const rp = (now - r.startAt) / r.durationMs;
				if (rp >= 1) {
					ripples.splice(i, 1);
					continue;
				}
				// Exponential ease-out ripple expansion
				const eased = 1 - (1 - rp) * (1 - rp);
				nextRipples.push({
					id: r.id,
					r: Number((4.6 + eased * 7.4).toFixed(2)),
					opacity: Number(((1 - rp) * 0.65).toFixed(3)),
				});
			}

			setFrameState((prev) => {
				if (
					prev.packets.length === 0 &&
					nextPackets.length === 0 &&
					prev.ripples.length === 0 &&
					nextRipples.length === 0
				) {
					return prev;
				}
				return { packets: nextPackets, ripples: nextRipples };
			});

			rafId = window.requestAnimationFrame(tick);
		};

		rafId = window.requestAnimationFrame(tick);

		return () => {
			cancelled = true;
			window.cancelAnimationFrame(rafId);
			for (const tid of activeTimers) window.clearTimeout(tid);
			activeTimers.clear();
		};
	}, [intervalMs, jitter, packetCount, pipe.from, pipe.id, pipe.to, route, shape, travelMs]);

	return (
		<>
			<g className="axon-udp-layer" data-packet-shape={shape} aria-hidden="true">
				{frameState.packets.map((pkt) => (
					<g
						key={`dyn-pkt-${pkt.id}`}
						className="axon-udp-packet"
						transform={`translate(${pkt.x}, ${pkt.y})`}
						opacity={pkt.opacity}
					>
						<PacketGlyph shape={shape} color={color} />
					</g>
				))}
				<g
					className="axon-udp-static-dot"
					data-reduced-fallback="true"
					transform={`translate(${route.midPoint.x}, ${route.midPoint.y})`}
				>
					<PacketGlyph shape={shape} color={color} />
				</g>
			</g>
			{frameState.ripples.map((rip) => (
				<circle
					key={`dyn-rip-${rip.id}`}
					className="axon-udp-arrival"
					cx={route.endSocket.point.x}
					cy={route.endSocket.point.y}
					r={rip.r}
					fill="none"
					stroke={color}
					strokeWidth="1.8"
					opacity={rip.opacity}
				/>
			))}
		</>
	);
}

interface LivePulseTraveler {
	id: number;
	pipeId: string;
	route: PipeRouteGeometry;
	color: string;
	shape: AxonPacketShape;
	startAt: number;
	durationMs: number;
	pitch: number;
	from: string;
	to: string;
	arrived: boolean;
}

interface LivePulseArrivalRipple {
	id: number;
	x: number;
	y: number;
	color: string;
	startAt: number;
	durationMs: number;
}

function LivePipePulseLayer({
	live,
	pipes,
	pipeRoutes,
	prismMap,
	specPalettes,
	themeName,
	animationEnabled,
	prefersReducedMotion,
	emitSound,
}: {
	live: AxonLiveSource;
	pipes: AxonPipe[];
	pipeRoutes: Map<string, PipeRouteGeometry>;
	prismMap: Map<string, PrismGeometry>;
	specPalettes?: Record<string, Partial<RisographPalette>>;
	themeName: ResolvedAxonTheme["name"];
	animationEnabled: boolean;
	prefersReducedMotion: boolean;
	emitSound: (event: AxonSoundEvent, detail?: AxonSoundEventDetail) => void;
}) {
	const [renderState, setRenderState] = useState<{
		packets: Array<{
			id: number;
			x: number;
			y: number;
			color: string;
			shape: AxonPacketShape;
			opacity: number;
		}>;
		ripples: Array<{
			id: number;
			x: number;
			y: number;
			r: number;
			color: string;
			opacity: number;
		}>;
		activePipeIds: string[];
	}>({ packets: [], ripples: [], activePipeIds: [] });

	const emitRef = useRef(emitSound);
	emitRef.current = emitSound;

	const pipeLookup = useMemo(() => {
		const map = new Map<string, AxonPipe>();
		for (const p of pipes) map.set(p.id, p);
		return map;
	}, [pipes]);

	const pipeColorLookup = useMemo(() => {
		const map = new Map<string, string>();
		for (const p of pipes) {
			const fromPrism = prismMap.get(p.from);
			if (!fromPrism) continue;
			const fromPalette = resolvePalette(fromPrism.node.palette, specPalettes);
			map.set(p.id, resolvePipeColor(p, fromPalette, themeName));
		}
		return map;
	}, [pipes, prismMap, specPalettes, themeName]);

	useEffect(() => {
		if (typeof window === "undefined") return undefined;

		let cancelled = false;
		let rafId = 0;
		let seq = 1;
		const travelers: LivePulseTraveler[] = [];
		const ripples: LivePulseArrivalRipple[] = [];
		const timers = new Set<number>();

		const startLoop = () => {
			if (rafId !== 0 || cancelled) return;
			const tick = (now: number) => {
				if (cancelled) return;
				const nextPackets: Array<{
					id: number;
					x: number;
					y: number;
					color: string;
					shape: AxonPacketShape;
					opacity: number;
				}> = [];
				const nextRipples: Array<{
					id: number;
					x: number;
					y: number;
					r: number;
					color: string;
					opacity: number;
				}> = [];
				const activeSet = new Set<string>();

				for (let i = travelers.length - 1; i >= 0; i -= 1) {
					const item = travelers[i];
					const progress = (now - item.startAt) / item.durationMs;
					if (progress >= 1) {
						if (!item.arrived) {
							item.arrived = true;
							ripples.push({
								id: item.id,
								x: item.route.endSocket.point.x,
								y: item.route.endSocket.point.y,
								color: item.color,
								startAt: now,
								durationMs: 420,
							});
							emitRef.current("packet-arrive", {
								pipeId: item.pipeId,
								from: item.from,
								to: item.to,
								shape: item.shape,
								pitch: Number((item.pitch * 0.92).toFixed(3)),
							});
						}
						travelers.splice(i, 1);
						continue;
					}
					if (progress < 0) continue;
					activeSet.add(item.pipeId);
					const sample = samplePipeRoute(item.route, progress);
					let opacity = 1;
					if (progress < 0.08) opacity = progress / 0.08;
					else if (progress > 0.92) opacity = (1 - progress) / 0.08;
					nextPackets.push({
						id: item.id,
						x: sample.point.x,
						y: sample.point.y,
						color: item.color,
						shape: item.shape,
						opacity: Number(Math.max(0, Math.min(1, opacity)).toFixed(3)),
					});
				}

				for (let i = ripples.length - 1; i >= 0; i -= 1) {
					const r = ripples[i];
					const rp = (now - r.startAt) / r.durationMs;
					if (rp >= 1) {
						ripples.splice(i, 1);
						continue;
					}
					const eased = 1 - (1 - rp) * (1 - rp);
					nextRipples.push({
						id: r.id,
						x: r.x,
						y: r.y,
						r: Number((4.8 + eased * 8.6).toFixed(2)),
						color: r.color,
						opacity: Number(((1 - rp) * 0.78).toFixed(3)),
					});
				}

				setRenderState({
					packets: nextPackets,
					ripples: nextRipples,
					activePipeIds: [...activeSet],
				});

				if (travelers.length > 0 || ripples.length > 0) {
					rafId = window.requestAnimationFrame(tick);
				} else {
					rafId = 0;
				}
			};
			rafId = window.requestAnimationFrame(tick);
		};

		const unsubscribe = live.onPulse((event: AxonLivePulseEvent) => {
			if (cancelled) return;
			const pipe = pipeLookup.get(event.pipeId);
			const route = pipeRoutes.get(event.pipeId);
			if (!pipe || !route) return;

			const baseColor = pipeColorLookup.get(pipe.id) ?? "#FE5226";
			const color = event.payload.color ?? pipe.packetColor ?? baseColor;
			const shape: AxonPacketShape =
				event.payload.shape ?? pipe.packetShape ?? "sphere";
			const durationMs = Math.max(200, event.payload.durationMs ?? 780);
			const count = Math.max(1, Math.min(4, event.payload.count ?? 1));
			const pitch = event.payload.pitch ?? 1;

			if (prefersReducedMotion || !animationEnabled) {
				emitRef.current("packet-send", {
					pipeId: pipe.id,
					from: pipe.from,
					to: pipe.to,
					shape,
					pitch,
				});
				emitRef.current("packet-arrive", {
					pipeId: pipe.id,
					from: pipe.from,
					to: pipe.to,
					shape,
					pitch: Number((pitch * 0.92).toFixed(3)),
				});
				const staticId = seq++;
				setRenderState({
					packets: [
						{
							id: staticId,
							x: route.midPoint.x,
							y: route.midPoint.y,
							color,
							shape,
							opacity: 1,
						},
					],
					ripples: [
						{
							id: staticId,
							x: route.endSocket.point.x,
							y: route.endSocket.point.y,
							r: 8.5,
							color,
							opacity: 0.65,
						},
					],
					activePipeIds: [pipe.id],
				});
				const tid = window.setTimeout(() => {
					timers.delete(tid);
					if (!cancelled) {
						setRenderState({ packets: [], ripples: [], activePipeIds: [] });
					}
				}, 420);
				timers.add(tid);
				return;
			}

			const launchOne = (launchDelayMs: number) => {
				const spawn = () => {
					if (cancelled) return;
					emitRef.current("packet-send", {
						pipeId: pipe.id,
						from: pipe.from,
						to: pipe.to,
						shape,
						pitch,
					});
					travelers.push({
						id: seq++,
						pipeId: pipe.id,
						route,
						color,
						shape,
						startAt: performance.now(),
						durationMs,
						pitch,
						from: pipe.from,
						to: pipe.to,
						arrived: false,
					});
					startLoop();
				};

				if (launchDelayMs <= 0) {
					spawn();
				} else {
					const tid = window.setTimeout(() => {
						timers.delete(tid);
						spawn();
					}, launchDelayMs);
					timers.add(tid);
				}
			};

			for (let k = 0; k < count; k += 1) {
				launchOne(k * 115);
			}
		});

		return () => {
			cancelled = true;
			unsubscribe();
			if (rafId !== 0) window.cancelAnimationFrame(rafId);
			for (const tid of timers) window.clearTimeout(tid);
			timers.clear();
		};
	}, [
		animationEnabled,
		live,
		pipeColorLookup,
		pipeLookup,
		pipeRoutes,
		prefersReducedMotion,
	]);

	if (
		renderState.packets.length === 0 &&
		renderState.ripples.length === 0 &&
		renderState.activePipeIds.length === 0
	) {
		return null;
	}

	return (
		<g className="axon-live-pulses-layer" aria-hidden="true">
			{renderState.activePipeIds.map((pipeId) => {
				const route = pipeRoutes.get(pipeId);
				if (!route) return null;
				const color = pipeColorLookup.get(pipeId) ?? "var(--axon-accent, #FE5226)";
				return (
					<path
						key={`live-track-${pipeId}`}
						d={route.path}
						className="axon-live-pipe-highlight"
						fill="none"
						stroke={color}
						strokeWidth="2.4"
						strokeOpacity="0.34"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				);
			})}
			{renderState.packets.map((pkt) => (
				<g
					key={`live-pkt-${pkt.id}`}
					className="axon-live-packet"
					transform={`translate(${pkt.x}, ${pkt.y})`}
					opacity={pkt.opacity}
				>
					<circle
						r="7.4"
						fill="none"
						stroke={pkt.color}
						strokeOpacity="0.48"
						strokeWidth="1.4"
					/>
					<PacketGlyph shape={pkt.shape} color={pkt.color} />
				</g>
			))}
			{renderState.ripples.map((rip) => (
				<circle
					key={`live-rip-${rip.id}`}
					className="axon-live-arrival"
					cx={rip.x}
					cy={rip.y}
					r={rip.r}
					fill="none"
					stroke={rip.color}
					strokeWidth="2"
					opacity={rip.opacity}
				/>
			))}
		</g>
	);
}

const LIVE_STATUS_LABELS: Record<AxonLiveConnectionStatus, string> = {
	idle: "READY",
	connecting: "CONNECTING",
	connected: "LIVE",
	reconnecting: "RECONNECTING",
	disconnected: "OFFLINE",
	error: "ERROR",
};

function resolveLiveWidgetsConfig(
	liveWidgets?: boolean | AxonLiveWidgetsConfig,
): {
	enabled: boolean;
	clock: AxonLiveClockOptions | null;
	uptime: AxonLiveUptimeOptions | null;
	ticker: boolean;
} {
	if (liveWidgets === false) {
		return { enabled: false, clock: null, uptime: null, ticker: false };
	}
	const cfg = typeof liveWidgets === "object" ? liveWidgets : undefined;
	if (cfg?.enabled === false) {
		return { enabled: false, clock: null, uptime: null, ticker: false };
	}
	const clockCfg =
		cfg?.clock === false
			? null
			: typeof cfg?.clock === "object"
				? cfg.clock.enabled === false
					? null
					: cfg.clock
				: {};
	const uptimeCfg =
		cfg?.uptime === false
			? null
			: typeof cfg?.uptime === "object"
				? cfg.uptime.enabled === false
					? null
					: cfg.uptime
				: {};
	return {
		enabled: true,
		clock: clockCfg,
		uptime: uptimeCfg,
		ticker: cfg?.ticker ?? true,
	};
}

function AxonLiveBar({
	snapshot,
	config,
	isHydrated,
}: {
	snapshot: AxonLiveSnapshot;
	config: {
		enabled: boolean;
		clock: AxonLiveClockOptions | null;
		uptime: AxonLiveUptimeOptions | null;
		ticker: boolean;
	};
	isHydrated: boolean;
}) {
	const [nowMs, setNowMs] = useState<number>(() => snapshot.startedAt);

	useEffect(() => {
		if (!isHydrated || (!config.clock && !config.uptime)) return undefined;
		setNowMs(Date.now());
		const tid = window.setInterval(() => {
			setNowMs(Date.now());
		}, 1000);
		return () => window.clearInterval(tid);
	}, [config.clock, config.uptime, isHydrated]);

	const statusText = LIVE_STATUS_LABELS[snapshot.status];
	const uptimeStart = config.uptime?.startedAt ?? snapshot.startedAt;
	const uptimeValue = isHydrated
		? formatLiveUptime(Math.max(0, nowMs - uptimeStart))
		: "00m 00s";
	const clockValue = isHydrated
		? formatLiveClock(nowMs, config.clock ?? undefined)
		: "--:--:--";

	return (
		<div
			className="axon-live-bar"
			role="region"
			aria-label="Live telemetry"
			data-live-status={snapshot.status}
		>
			<div className="axon-live-status-group">
				<span
					className="axon-live-status"
					data-live-status={snapshot.status}
					title={snapshot.statusDetail}
				>
					<span className="axon-live-dot" aria-hidden="true" />
					<span>{statusText}</span>
				</span>

				{config.ticker ? (
					<span className="axon-live-ticker" title={snapshot.lastPulse?.payload.label ?? snapshot.lastPulse?.pipeId}>
						{snapshot.lastPulse
							? `${snapshot.lastPulse.pipeId}${
									snapshot.lastPulse.payload.label
										? ` · ${snapshot.lastPulse.payload.label}`
										: ""
								}`
							: "Awaiting live events"}
					</span>
				) : null}
			</div>

			<div className="axon-live-widgets">
				{snapshot.widgets.map((widget) => (
					<span
						key={widget.id}
						className="axon-live-widget"
						data-tone={widget.tone ?? "neutral"}
					>
						<span className="axon-live-widget-label">{widget.label}</span>
						<span className="axon-live-widget-value">{widget.value}</span>
					</span>
				))}

				{config.uptime ? (
					<span className="axon-live-widget" data-widget="uptime">
						<span className="axon-live-widget-label">
							{config.uptime.label ?? "UP"}
						</span>
						<span className="axon-live-widget-value">{uptimeValue}</span>
						<span className="axon-live-widget-sep" aria-hidden="true">
							·
						</span>
						<span className="axon-live-widget-value">
							{snapshot.pulseCount}
						</span>
					</span>
				) : null}

				{config.clock ? (
					<span className="axon-live-widget" data-widget="clock">
						<span className="axon-live-widget-label">
							{config.clock.label ?? "UTC"}
						</span>
						<span className="axon-live-widget-value">{clockValue}</span>
					</span>
				) : null}
			</div>
		</div>
	);
}

function RisographShapeBody({
	prism,
	palette,
	strokeColor,
	highlighted,
	isLegacy,
	shadowFilterId,
	shadowActiveFilterId,
	legacyHatchPatternId,
	includeShadows = true,
}: {
	prism: PrismGeometry;
	palette: RisographPalette;
	strokeColor: string;
	highlighted: boolean;
	isLegacy: boolean;
	shadowFilterId: string;
	shadowActiveFilterId: string;
	legacyHatchPatternId: string;
	includeShadows?: boolean;
}) {
	const { center, w, d, h, shape, count, visualHeight } = prism;
	const cx = center.x;
	const cy = center.y;
	const sw = highlighted ? 2.1 : 1.75;
	const shadowFilter = highlighted
		? `url(#${shadowActiveFilterId})`
		: `url(#${shadowFilterId})`;

	if (shape === "cylinder") {
		const rx = Number((w * 0.88).toFixed(2));
		const ry = Number((d * 0.88).toFixed(2));
		const cylH = visualHeight;
		const leftWall = `M ${cx - rx} ${cy} A ${rx} ${ry} 0 0 0 ${cx} ${cy + ry} L ${cx} ${cy + ry + cylH} A ${rx} ${ry} 0 0 1 ${cx - rx} ${cy + cylH} Z`;
		const rightWall = `M ${cx} ${cy + ry} A ${rx} ${ry} 0 0 0 ${cx + rx} ${cy} L ${cx + rx} ${cy + cylH} A ${rx} ${ry} 0 0 1 ${cx} ${cy + ry + cylH} Z`;
		const outerSilhouette = `M ${cx - rx} ${cy} L ${cx - rx} ${cy + cylH} A ${rx} ${ry} 0 0 0 ${cx + rx} ${cy + cylH} L ${cx + rx} ${cy}`;
		const groove1Y = Number((cy + cylH * 0.36).toFixed(2));
		const groove2Y = Number((cy + cylH * 0.68).toFixed(2));
		const groove1 = `M ${cx - rx} ${groove1Y} A ${rx} ${ry} 0 0 0 ${cx + rx} ${groove1Y}`;
		const groove2 = `M ${cx - rx} ${groove2Y} A ${rx} ${ry} 0 0 0 ${cx + rx} ${groove2Y}`;

		return (
			<g data-shape="cylinder">
				{includeShadows ? (
					<>
						<ellipse
							cx={cx + 5}
							cy={cy + cylH + 2}
							rx={rx}
							ry={ry}
							fill="var(--axon-ink, #1E120D)"
							filter={shadowFilter}
						/>
						<ellipse
							cx={cx}
							cy={cy + cylH + 1}
							rx={rx + 1}
							ry={ry + 0.8}
							fill="var(--axon-ink, #1E120D)"
							opacity="0.16"
						/>
					</>
				) : null}
				<path className="axon-face" d={leftWall} fill={palette.left} stroke="none" />
				<path className="axon-face" d={rightWall} fill={palette.right} stroke="none" />
				<path
					d={groove1}
					fill="none"
					stroke={strokeColor}
					strokeWidth="1.15"
					strokeOpacity="0.42"
				/>
				<path
					d={groove2}
					fill="none"
					stroke={strokeColor}
					strokeWidth="1.15"
					strokeOpacity="0.34"
				/>
				<path
					className="axon-face"
					d={outerSilhouette}
					fill="none"
					stroke={strokeColor}
					strokeWidth={sw}
					strokeLinejoin="round"
				/>
				<ellipse
					className="axon-face axon-face-top"
					cx={cx}
					cy={cy}
					rx={rx}
					ry={ry}
					fill={palette.top}
					stroke={strokeColor}
					strokeWidth={sw}
				/>
				{isLegacy ? (
					<ellipse
						className="axon-legacy-hatch"
						cx={cx}
						cy={cy}
						rx={rx - 1}
						ry={ry - 0.8}
						fill={`url(#${legacyHatchPatternId})`}
						pointerEvents="none"
					/>
				) : null}
			</g>
		);
	}

	const floorShadow = `M ${cx + 5} ${cy + visualHeight - d + 2} L ${cx + w + 5} ${cy + visualHeight + 2} L ${cx + 5} ${cy + d + visualHeight + 2} L ${cx - w + 5} ${cy + visualHeight + 2} Z`;
	const aoContact = `M ${cx} ${cy + visualHeight - d + 1} L ${cx + w + 1} ${cy + visualHeight + 1} L ${cx} ${cy + d + visualHeight + 1.5} L ${cx - w - 1} ${cy + visualHeight + 1} Z`;

	if (shape === "stack") {
		const { slabH, slabGap } = computeShapeMetrics("stack", count, h);
		const stepY = slabH + slabGap;
		const indices = Array.from({ length: count }, (_, idx) => count - 1 - idx);

		return (
			<g data-shape="stack" data-shape-count={count}>
				{includeShadows ? (
					<>
						<path
							d={floorShadow}
							fill="var(--axon-ink, #1E120D)"
							filter={shadowFilter}
						/>
						<path
							d={aoContact}
							fill="var(--axon-ink, #1E120D)"
							opacity="0.16"
						/>
					</>
				) : null}
				{indices.map((tierIdx) => {
					const wy = cy + tierIdx * stepY;
					const box = buildIsoBoxPaths(cx, wy, w, d, slabH);
					const tierSw = tierIdx === 0 ? sw : highlighted ? 1.85 : 1.55;
					const shadowW = Number((w * 0.86).toFixed(2));
					const shadowD = Number((d * 0.86).toFixed(2));
					const interShadow = `M ${cx} ${wy - shadowD} L ${cx + shadowW} ${wy} L ${cx} ${wy + shadowD} L ${cx - shadowW} ${wy} Z`;

					return (
						<g key={`tier-${tierIdx}`}>
							<path
								className="axon-face"
								d={box.left}
								fill={palette.left}
								stroke={strokeColor}
								strokeWidth={tierSw}
								strokeLinejoin="round"
							/>
							<path
								className="axon-face"
								d={box.right}
								fill={palette.right}
								stroke={strokeColor}
								strokeWidth={tierSw}
								strokeLinejoin="round"
							/>
							<path
								className={
									tierIdx === 0 ? "axon-face axon-face-top" : "axon-face"
								}
								d={box.top}
								fill={palette.top}
								stroke={strokeColor}
								strokeWidth={tierSw}
								strokeLinejoin="round"
							/>
							{tierIdx > 0 ? (
								<path
									d={interShadow}
									fill="var(--axon-ink, #1E120D)"
									opacity="0.14"
									pointerEvents="none"
								/>
							) : null}
							{tierIdx === 0 && isLegacy ? (
								<path
									className="axon-legacy-hatch"
									d={box.top}
									fill={`url(#${legacyHatchPatternId})`}
									pointerEvents="none"
								/>
							) : null}
						</g>
					);
				})}
			</g>
		);
	}

	if (shape === "shard") {
		const shardH = visualHeight;
		const gapU = count === 4 ? 0.032 : 0.04;
		const sliceSw = highlighted ? 1.95 : 1.6;

		return (
			<g data-shape="shard" data-shape-count={count}>
				{includeShadows ? (
					<>
						<path
							d={floorShadow}
							fill="var(--axon-ink, #1E120D)"
							filter={shadowFilter}
						/>
						<path
							d={aoContact}
							fill="var(--axon-ink, #1E120D)"
							opacity="0.16"
						/>
					</>
				) : null}
				{Array.from({ length: count }, (_, i) => {
					const u0 = i === 0 ? 0 : i / count + gapU / 2;
					const u1 = i === count - 1 ? 1 : (i + 1) / count - gapU / 2;
					const p00 = isoDiamondPoint(cx, cy, w, d, u0, 0);
					const p10 = isoDiamondPoint(cx, cy, w, d, u1, 0);
					const p11 = isoDiamondPoint(cx, cy, w, d, u1, 1);
					const p01 = isoDiamondPoint(cx, cy, w, d, u0, 1);

					const topPath = `M ${p00.x} ${p00.y} L ${p10.x} ${p10.y} L ${p11.x} ${p11.y} L ${p01.x} ${p01.y} Z`;
					const leftPath = `M ${p01.x} ${p01.y} L ${p11.x} ${p11.y} L ${p11.x} ${p11.y + shardH} L ${p01.x} ${p01.y + shardH} Z`;
					const rightPath = `M ${p11.x} ${p11.y} L ${p10.x} ${p10.y} L ${p10.x} ${p10.y + shardH} L ${p11.x} ${p11.y + shardH} Z`;

					return (
						<g key={`shard-${i}`}>
							<path
								className="axon-face"
								d={leftPath}
								fill={palette.left}
								stroke={strokeColor}
								strokeWidth={sliceSw}
								strokeLinejoin="round"
							/>
							<path
								className="axon-face"
								d={rightPath}
								fill={palette.right}
								stroke={strokeColor}
								strokeWidth={sliceSw}
								strokeLinejoin="round"
							/>
							<path
								className="axon-face axon-face-top"
								d={topPath}
								fill={palette.top}
								stroke={strokeColor}
								strokeWidth={sliceSw}
								strokeLinejoin="round"
							/>
							{isLegacy ? (
								<path
									className="axon-legacy-hatch"
									d={topPath}
									fill={`url(#${legacyHatchPatternId})`}
									pointerEvents="none"
								/>
							) : null}
						</g>
					);
				})}
			</g>
		);
	}

	if (shape === "cluster") {
		const plinthH = visualHeight;
		const plinth = buildIsoBoxPaths(cx, cy, w, d, plinthH);
		const layout = getClusterSubCubeLayout(count, w, d);
		const subBases = layout.uv.map(([u, v]) =>
			isoDiamondPoint(cx, cy, w, d, u, v),
		);

		return (
			<g data-shape="cluster" data-shape-count={count}>
				{includeShadows ? (
					<>
						<path
							d={floorShadow}
							fill="var(--axon-ink, #1E120D)"
							filter={shadowFilter}
						/>
						<path
							d={aoContact}
							fill="var(--axon-ink, #1E120D)"
							opacity="0.16"
						/>
					</>
				) : null}
				<path
					className="axon-face"
					d={plinth.left}
					fill={palette.left}
					stroke={strokeColor}
					strokeWidth={sw}
					strokeLinejoin="round"
				/>
				<path
					className="axon-face"
					d={plinth.right}
					fill={palette.right}
					stroke={strokeColor}
					strokeWidth={sw}
					strokeLinejoin="round"
				/>
				<path
					className="axon-face axon-face-top"
					d={plinth.top}
					fill={palette.top}
					stroke={strokeColor}
					strokeWidth={sw}
					strokeLinejoin="round"
				/>
				{isLegacy ? (
					<path
						className="axon-legacy-hatch"
						d={plinth.top}
						fill={`url(#${legacyHatchPatternId})`}
						pointerEvents="none"
					/>
				) : null}

				{/* Subtle intra-cluster mesh traces across the plinth */}
				{subBases.length >= 2
					? subBases.slice(1).map((pt, idx) => (
							<line
								key={`mesh-${idx}`}
								x1={subBases[0].x}
								y1={subBases[0].y}
								x2={pt.x}
								y2={pt.y}
								stroke={palette.right}
								strokeWidth="1.15"
								strokeOpacity="0.45"
								strokeDasharray="2.5 2.5"
								pointerEvents="none"
							/>
						))
					: null}

				{/* Compact raised isometric sub-cubes sorted back-to-front */}
				{subBases.map((basePt, idx) => {
					const topY = Number((basePt.y - layout.subH).toFixed(2));
					const sub = buildIsoBoxPaths(
						basePt.x,
						topY,
						layout.subW,
						layout.subD,
						layout.subH,
					);
					const subShadow = `M ${basePt.x + 2} ${basePt.y - layout.subD + 1.5} L ${basePt.x + layout.subW + 2} ${basePt.y + 1.5} L ${basePt.x + 2} ${basePt.y + layout.subD + 1.5} L ${basePt.x - layout.subW + 2} ${basePt.y + 1.5} Z`;
					return (
						<g key={`sub-${idx}`}>
							<path
								d={subShadow}
								fill="var(--axon-ink, #1E120D)"
								opacity="0.18"
								pointerEvents="none"
							/>
							<path
								className="axon-face"
								d={sub.left}
								fill={palette.left}
								stroke={strokeColor}
								strokeWidth="1.35"
								strokeLinejoin="round"
							/>
							<path
								className="axon-face"
								d={sub.right}
								fill={palette.right}
								stroke={strokeColor}
								strokeWidth="1.35"
								strokeLinejoin="round"
							/>
							<path
								className="axon-face"
								d={sub.top}
								fill={palette.top}
								stroke={strokeColor}
								strokeWidth="1.35"
								strokeLinejoin="round"
							/>
						</g>
					);
				})}
			</g>
		);
	}

	// Default: "cube" 3-face Risograph isometric prism
	const cube = buildIsoBoxPaths(cx, cy, w, d, h);
	return (
		<g data-shape="cube">
			{includeShadows ? (
				<>
					<path
						d={floorShadow}
						fill="var(--axon-ink, #1E120D)"
						filter={shadowFilter}
					/>
					<path
						d={aoContact}
						fill="var(--axon-ink, #1E120D)"
						opacity="0.16"
					/>
				</>
			) : null}
			<path
				className="axon-face"
				d={cube.left}
				fill={palette.left}
				stroke={strokeColor}
				strokeWidth={sw}
				strokeLinejoin="round"
			/>
			<path
				className="axon-face"
				d={cube.right}
				fill={palette.right}
				stroke={strokeColor}
				strokeWidth={sw}
				strokeLinejoin="round"
			/>
			<path
				className="axon-face axon-face-top"
				d={cube.top}
				fill={palette.top}
				stroke={strokeColor}
				strokeWidth={sw}
				strokeLinejoin="round"
			/>
			{isLegacy ? (
				<path
					className="axon-legacy-hatch"
					d={cube.top}
					fill={`url(#${legacyHatchPatternId})`}
					pointerEvents="none"
				/>
			) : null}
		</g>
	);
}

function RisographPrism({
	prism,
	palette,
	status,
	badgeOverride,
	isLiveUpdated = false,
	highlighted,
	pinned,
	dimmed,
	entering,
	deprecating,
	destroyingPalette,
	destroySeq,
	destroyEffect,
	enterDelayMs,
	interactive,
	hasTopPacketPad,
	shadowFilterId,
	shadowActiveFilterId,
	legacyHatchPatternId,
	onHover,
	onSelect,
}: {
	prism: PrismGeometry;
	palette: RisographPalette;
	status: AxonNodeStatus;
	badgeOverride?: string | null;
	isLiveUpdated?: boolean;
	highlighted: boolean;
	pinned: boolean;
	dimmed: boolean;
	entering: boolean;
	deprecating: boolean;
	destroyingPalette: RisographPalette | null;
	destroySeq: number;
	destroyEffect: AxonDestroyEffect;
	enterDelayMs: number;
	interactive: boolean;
	hasTopPacketPad: boolean;
	shadowFilterId: string;
	shadowActiveFilterId: string;
	legacyHatchPatternId: string;
	onHover: (id: string | null) => void;
	onSelect: (prism: PrismGeometry) => void;
}) {
	const { node, center, w, d, shape, visualHeight, topLift } = prism;
	const cx = center.x;
	const cy = center.y;

	const effectiveBadge =
		badgeOverride !== undefined ? (badgeOverride ?? undefined) : node.badge;
	const hasLiveBadge =
		badgeOverride !== undefined && badgeOverride !== null;
	const strokeColor = highlighted
		? "var(--axon-accent, #FE5226)"
		: "var(--axon-prism-stroke, #1E120D)";
	const badgeWidth = effectiveBadge
		? Math.max(82, effectiveBadge.length * 6.6 + (hasLiveBadge ? 28 : 20))
		: 0;
	const subtitleBridgeWidth = node.subtitle
		? Math.max(w * 1.4, node.subtitle.length * 6.8 + 18)
		: 0;

	const titleFontSize =
		node.title.length > 18 ? "11.2" : node.title.length > 14 ? "12.0" : "12.8";

	const badgeY =
		shape === "cylinder"
			? cy - d * 0.88 - 16
			: cy - d - topLift - 16;
	const titleY = getTopFaceTitleY(prism, hasTopPacketPad);
	const subtitleY =
		shape === "cylinder"
			? cy + d * 0.88 + visualHeight + 18
			: cy + d + visualHeight + 18;
	const needsTitleHalo = shape === "shard" || shape === "cluster";

	const enterStyle = entering
		? ({ "--axon-enter-delay": `${enterDelayMs}ms` } as CSSProperties)
		: undefined;

	const shellClasses = [
		"axon-node-shell",
		deprecating ? "axon-node--deprecating" : "",
	]
		.filter(Boolean)
		.join(" ");
	const enterClasses = entering
		? "axon-node-enter axon-node--entering"
		: undefined;

	const ghostBaseY = cy + visualHeight;
	const ghostDiamond = `M ${cx} ${ghostBaseY - d} L ${cx + w} ${ghostBaseY} L ${cx} ${ghostBaseY + d} L ${cx - w} ${ghostBaseY} Z`;
	const destroyShards =
		destroyingPalette && destroyEffect === "shatter"
			? buildDestroyShards(cx, cy, w, d, visualHeight)
			: [];
	const nodeAriaLabel = buildNodeAriaLabel(node, status);

	if (status === "destroyed") {
		return (
			<g
				className={shellClasses}
				data-status="destroyed"
				data-node-id={node.id}
				data-shape={shape}
			>
				<g
					className={interactive ? "axon-node-interactive" : undefined}
					role={interactive ? "button" : undefined}
					tabIndex={interactive ? 0 : undefined}
					aria-label={nodeAriaLabel}
					aria-pressed={interactive ? pinned : undefined}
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
					<g
						className="axon-spotlight axon-node-ghost"
						data-dimmed={dimmed ? "true" : "false"}
					>
						{/* Decommissioned dashed ghost footprint on the isometric grid */}
						{shape === "cylinder" ? (
							<ellipse
								className="axon-ghost-footprint"
								cx={cx}
								cy={ghostBaseY}
								rx={Number((w * 0.88).toFixed(2))}
								ry={Number((d * 0.88).toFixed(2))}
								fill={`url(#${legacyHatchPatternId})`}
								stroke={strokeColor}
								strokeWidth="1.45"
								strokeDasharray="5 4"
							/>
						) : (
							<path
								className="axon-ghost-footprint"
								d={ghostDiamond}
								fill={`url(#${legacyHatchPatternId})`}
								stroke={strokeColor}
								strokeWidth="1.45"
								strokeDasharray="5 4"
								strokeLinejoin="round"
							/>
						)}

						{/* Quiet architectural reticle + retired title inside ghost footprint */}
						<text
							x={cx}
							y={ghostBaseY - 1}
							textAnchor="middle"
							fontFamily={SVG_SANS_FONT}
							fontSize="9.6"
							fontWeight="700"
							fill="var(--axon-muted, #7B6558)"
							opacity="0.82"
						>
							{node.title}
						</text>
						<text
							x={cx}
							y={ghostBaseY + 11}
							textAnchor="middle"
							fontFamily={SVG_MONO_FONT}
							fontSize="7.6"
							fontWeight="700"
							letterSpacing="0.08em"
							fill="var(--axon-muted, #7B6558)"
							opacity="0.72"
						>
							DECOMMISSIONED
						</text>
					</g>
				</g>

				{/* Geometric Risograph destruction transition overlay when transitioning visible -> destroyed */}
				{destroyingPalette ? (
					<g
						key={`destroy-${node.id}-${destroySeq}`}
						className="axon-node-destroy-fx"
						data-destroy-effect={destroyEffect}
						aria-hidden="true"
						pointerEvents="none"
					>
						<g
							className="axon-node-destroy-body"
							data-destroy-effect={destroyEffect}
							style={
								{
									transformOrigin: `${cx}px ${cy + visualHeight * 0.6}px`,
								} as CSSProperties
							}
						>
							<RisographShapeBody
								prism={prism}
								palette={destroyingPalette}
								strokeColor="var(--axon-prism-stroke, #1E120D)"
								highlighted={false}
								isLegacy={false}
								shadowFilterId={shadowFilterId}
								shadowActiveFilterId={shadowActiveFilterId}
								legacyHatchPatternId={legacyHatchPatternId}
								includeShadows={false}
							/>
						</g>
						{destroyEffect === "shatter"
							? destroyShards.map((shard, idx) => (
									<polygon
										key={`shard-${idx}`}
										className="axon-destroy-shard"
										points={shard.points}
										fill={destroyingPalette[shard.fillKey]}
										stroke="var(--axon-prism-stroke, #1E120D)"
										strokeWidth="1.45"
										strokeLinejoin="round"
										style={
											{
												transformOrigin: `${cx}px ${cy}px`,
												"--axon-shard-dx": `${shard.dx}px`,
												"--axon-shard-dy": `${shard.dy}px`,
												"--axon-shard-rot": `${shard.rot}deg`,
												"--axon-shard-delay": `${shard.delayMs}ms`,
											} as CSSProperties
										}
									/>
								))
							: null}
					</g>
				) : null}
			</g>
		);
	}

	return (
		<g
			className={shellClasses}
			data-status={status}
			data-node-id={node.id}
			data-shape={shape}
			data-entering={entering ? "true" : undefined}
			data-live-override={isLiveUpdated ? "true" : undefined}
		>
			<g className={enterClasses} style={enterStyle}>
				<g
					className={interactive ? "axon-node-interactive" : undefined}
					role={interactive ? "button" : undefined}
					tabIndex={interactive && status !== "hidden" ? 0 : undefined}
					aria-label={nodeAriaLabel}
					aria-pressed={interactive && status !== "hidden" ? pinned : undefined}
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
						{effectiveBadge ? (
							<rect
								x={cx - badgeWidth / 2}
								y={badgeY - 10}
								width={badgeWidth}
								height={28}
								fill="transparent"
							/>
						) : null}
						{node.subtitle ? (
							<rect
								x={cx - subtitleBridgeWidth / 2}
								y={subtitleY - 22}
								width={subtitleBridgeWidth}
								height={30}
								fill="transparent"
							/>
						) : null}

						<RisographShapeBody
							prism={prism}
							palette={palette}
							strokeColor={strokeColor}
							highlighted={highlighted}
							isLegacy={status === "legacy"}
							shadowFilterId={shadowFilterId}
							shadowActiveFilterId={shadowActiveFilterId}
							legacyHatchPatternId={legacyHatchPatternId}
						/>

						{/* Floating pill badge */}
						{effectiveBadge ? (
							<g
								className={hasLiveBadge ? "axon-node-badge axon-node-badge--live" : "axon-node-badge"}
								transform={`translate(${cx}, ${badgeY})`}
							>
								<rect
									x={-badgeWidth / 2}
									y="-10"
									width={badgeWidth}
									height="18"
									rx="9"
									fill={palette.tagBg}
									stroke="var(--axon-prism-stroke, #1E120D)"
									strokeWidth="1.3"
								/>
								{hasLiveBadge ? (
									<circle
										className="axon-live-badge-dot"
										cx={-badgeWidth / 2 + 10}
										cy="-1"
										r="2.6"
										fill={palette.tagText}
									/>
								) : null}
								<text
									x={hasLiveBadge ? "4" : "0"}
									y="2.6"
									textAnchor="middle"
									fontFamily={SVG_MONO_FONT}
									fontSize="9.8"
									fontWeight="700"
									fill={palette.tagText}
								>
									{effectiveBadge}
								</text>
							</g>
						) : null}

						{/* Crisp top-face node title */}
						<text
							x={cx}
							y={titleY}
							textAnchor="middle"
							fontFamily={SVG_SANS_FONT}
							fontSize={titleFontSize}
							fontWeight="800"
							letterSpacing="0.015em"
							fill={palette.titleColor}
							paintOrder={needsTitleHalo ? "stroke" : undefined}
							stroke={needsTitleHalo ? palette.top : undefined}
							strokeWidth={needsTitleHalo ? "3.4" : undefined}
							strokeLinejoin={needsTitleHalo ? "round" : undefined}
						>
							{node.title}
						</text>

						{/* Grounded subtitle with paper halo */}
						{node.subtitle ? (
							<text
								x={cx}
								y={subtitleY}
								textAnchor="middle"
								fontFamily={SVG_MONO_FONT}
								fontSize="11.0"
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

interface StageTransitionState {
	spec: AxonSpec;
	stageId: string;
	statuses: Map<string, AxonNodeStatus>;
	activePipes: Set<string>;
	enteringNodeIds: Set<string>;
	deprecatingNodeIds: Set<string>;
	destroyingNodes: Map<string, { seq: number; palette: RisographPalette }>;
	connectingPipeIds: Set<string>;
	pipeConnectSeq: Record<string, number>;
	destroySeq: number;
	transitionId: number;
}

function computeStatusMap(
	nodes: AxonNode[],
	stage: AxonStage,
): Map<string, AxonNodeStatus> {
	const map = new Map<string, AxonNodeStatus>();
	for (const node of nodes) {
		map.set(node.id, getNodeStatus(stage, node.id));
	}
	return map;
}

function createInitialTransitionState(
	spec: AxonSpec,
	stage: AxonStage,
	animationEnabled: boolean,
): StageTransitionState {
	const initialSeq: Record<string, number> = {};
	for (const id of stage.activePipes) {
		initialSeq[id] = 1;
	}
	return {
		spec,
		stageId: stage.id,
		statuses: computeStatusMap(spec.nodes, stage),
		activePipes: new Set(stage.activePipes),
		enteringNodeIds: new Set(),
		deprecatingNodeIds: new Set(),
		destroyingNodes: new Map(),
		connectingPipeIds: animationEnabled
			? new Set(stage.activePipes)
			: new Set(),
		pipeConnectSeq: initialSeq,
		destroySeq: 0,
		transitionId: 0,
	};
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
	autoPlayMs,
	autoPlayLoop,
	autoPlayPaused,
	defaultAutoPlayPaused,
	onAutoPlayChange,
	syncUrl,
	live,
	liveWidgets,
}: {
	spec: AxonSpec;
	initialStage?: string | number;
	controlledStage?: string | number;
	onStageChange?: (stageId: string, index: number) => void;
	onNodeSelect?: (node: AxonNode | null) => void;
	onSoundEvent?: (event: AxonSoundEvent, detail?: AxonSoundEventDetail) => void;
	className?: string;
	theme?: AxonTheme;
	animation?: AxonAnimationConfig;
	showControls: boolean;
	showNarrative: boolean;
	interactive: boolean;
	autoPlayMs?: number;
	autoPlayLoop: boolean;
	autoPlayPaused?: boolean;
	defaultAutoPlayPaused: boolean;
	onAutoPlayChange?: (paused: boolean) => void;
	syncUrl?: boolean | AxonStageUrlOptions;
	live?: AxonLiveSource;
	liveWidgets?: boolean | AxonLiveWidgetsConfig;
}) {
	const rawId = useId();
	const svgPrefix = useMemo(
		() => `axon_${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`,
		[rawId],
	);

	const liveSnapshot = useAxonLive(live);
	const resolvedLiveWidgets = useMemo(
		() => resolveLiveWidgetsConfig(liveWidgets),
		[liveWidgets],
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

	// Compute node & pipe lifecycle transitions SYNCHRONOUSLY during render
	// (eliminates any post-paint 1-frame opacity: 1 -> 0 flicker on backward reassembly e.g. Stage 4 -> Stage 3)
	const [transition, setTransition] = useState<StageTransitionState>(() =>
		createInitialTransitionState(spec, currentStage, resolvedAnimation.enabled),
	);

	let activeTransition = transition;
	if (transition.spec !== spec) {
		activeTransition = createInitialTransitionState(
			spec,
			currentStage,
			resolvedAnimation.enabled,
		);
		setTransition(activeTransition);
	} else if (transition.stageId !== currentStage.id) {
		const nextStatuses = computeStatusMap(spec.nodes, currentStage);
		const nextActivePipes = new Set(currentStage.activePipes);
		const newlyEntered = new Set<string>();
		const newlyDeprecating = new Set<string>();
		const newlyDestroying = new Map<
			string,
			{ seq: number; palette: RisographPalette }
		>();
		let nextDestroySeq = transition.destroySeq;

		for (const node of spec.nodes) {
			const prevStatus = transition.statuses.get(node.id) ?? "hidden";
			const nextStatus = nextStatuses.get(node.id) ?? "hidden";

			if (!isLiveStatus(prevStatus) && isLiveStatus(nextStatus)) {
				newlyEntered.add(node.id);
			}
			if (
				(prevStatus === "active" || prevStatus === "danger") &&
				nextStatus === "legacy"
			) {
				newlyDeprecating.add(node.id);
			}
			if (
				resolvedAnimation.enabled &&
				isLiveStatus(prevStatus) &&
				nextStatus === "destroyed"
			) {
				nextDestroySeq += 1;
				newlyDestroying.set(node.id, {
					seq: nextDestroySeq,
					palette: resolveEffectivePalette(node, prevStatus, spec.palettes),
				});
			}
		}

		const newlyConnected = new Set<string>();
		const nextPipeConnectSeq = { ...transition.pipeConnectSeq };
		if (resolvedAnimation.enabled) {
			for (const id of nextActivePipes) {
				if (!transition.activePipes.has(id)) {
					newlyConnected.add(id);
					nextPipeConnectSeq[id] = (nextPipeConnectSeq[id] ?? 0) + 1;
				}
			}
		}

		activeTransition = {
			spec,
			stageId: currentStage.id,
			statuses: nextStatuses,
			activePipes: nextActivePipes,
			enteringNodeIds: newlyEntered,
			deprecatingNodeIds: newlyDeprecating,
			destroyingNodes: newlyDestroying,
			connectingPipeIds: newlyConnected,
			pipeConnectSeq: nextPipeConnectSeq,
			destroySeq: nextDestroySeq,
			transitionId: transition.transitionId + 1,
		};
		setTransition(activeTransition);
	}

	const {
		enteringNodeIds,
		deprecatingNodeIds,
		destroyingNodes,
		connectingPipeIds,
		pipeConnectSeq,
	} = activeTransition;

	const getEffectiveNodeStatus = useCallback(
		(nodeId: string): AxonNodeStatus => {
			if (live) {
				const overrideState = liveSnapshot.nodes[nodeId]?.state;
				if (overrideState !== undefined) return overrideState;
			}
			return getNodeStatus(currentStage, nodeId);
		},
		[currentStage, live, liveSnapshot.nodes],
	);

	const visibleNodeSet = useMemo(() => {
		const set = new Set<string>();
		for (const node of spec.nodes) {
			if (isLiveStatus(getEffectiveNodeStatus(node.id))) {
				set.add(node.id);
			}
		}
		return set;
	}, [getEffectiveNodeStatus, spec.nodes]);

	const activePipeSet = useMemo(
		() => new Set(currentStage.activePipes),
		[currentStage.activePipes],
	);

	// Track nodes that currently host an active top-face overhead arc pad
	// (redirect arcs or UDP/packet launches) so their top-face title shifts slightly
	// below topCenter for 100% legibility.
	const topPacketPadNodeIds = useMemo(() => {
		const set = new Set<string>();
		for (const pipe of spec.pipes) {
			if (!activePipeSet.has(pipe.id)) continue;
			if (isOverheadArcPipe(pipe)) {
				set.add(pipe.from);
				set.add(pipe.to);
			}
		}
		return set;
	}, [activePipeSet, spec.pipes]);

	// Schedule post-animation cleanup timers (only clears ephemeral FX flags, never initiates animations)
	useEffect(() => {
		const tid = activeTransition.transitionId;
		if (!resolvedAnimation.enabled) {
			if (
				activeTransition.connectingPipeIds.size > 0 ||
				activeTransition.deprecatingNodeIds.size > 0 ||
				activeTransition.destroyingNodes.size > 0
			) {
				setTransition((prev) =>
					prev.transitionId === tid
						? {
								...prev,
								connectingPipeIds: new Set(),
								deprecatingNodeIds: new Set(),
								destroyingNodes: new Map(),
							}
						: prev,
				);
			}
			return undefined;
		}

		const timers: number[] = [];
		if (activeTransition.deprecatingNodeIds.size > 0) {
			timers.push(
				window.setTimeout(() => {
					setTransition((prev) =>
						prev.transitionId === tid
							? { ...prev, deprecatingNodeIds: new Set() }
							: prev,
					);
				}, 520),
			);
		}
		if (activeTransition.destroyingNodes.size > 0) {
			timers.push(
				window.setTimeout(
					() => {
						setTransition((prev) =>
							prev.transitionId === tid
								? { ...prev, destroyingNodes: new Map() }
								: prev,
						);
					},
					Math.max(260, resolvedAnimation.destroyDurationMs + 100),
				),
			);
		}
		if (activeTransition.connectingPipeIds.size > 0) {
			timers.push(
				window.setTimeout(
					() => {
						setTransition((prev) =>
							prev.transitionId === tid
								? { ...prev, connectingPipeIds: new Set() }
								: prev,
						);
					},
					Math.max(240, resolvedAnimation.connectDurationMs + 140),
				),
			);
		}

		if (timers.length > 0) {
			return () => {
				for (const t of timers) window.clearTimeout(t);
			};
		}
		return undefined;
	}, [
		activeTransition.connectingPipeIds.size,
		activeTransition.deprecatingNodeIds.size,
		activeTransition.destroyingNodes.size,
		activeTransition.transitionId,
		resolvedAnimation.connectDurationMs,
		resolvedAnimation.destroyDurationMs,
		resolvedAnimation.enabled,
	]);

	const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
	const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
	const [hoveredRingId, setHoveredRingId] = useState<string | null>(null);
	const [selectedRingId, setSelectedRingId] = useState<string | null>(null);
	const [zoom, setZoom] = useState<number>(1);
	const [pan, setPan] = useState<IsoPoint>({ x: 0, y: 0 });
	const [isDragging, setIsDragging] = useState<boolean>(false);
	const [isViewportHovered, setIsViewportHovered] = useState<boolean>(false);

	const prefersReducedMotion = usePrefersReducedMotion();
	const [internalAutoPlayPaused, setInternalAutoPlayPaused] = useState<boolean>(
		defaultAutoPlayPaused,
	);
	const [motionOverride, setMotionOverride] = useState<boolean>(false);

	useEffect(() => {
		if (prefersReducedMotion) {
			setMotionOverride(false);
		}
	}, [prefersReducedMotion]);

	const hasWalkthrough =
		typeof autoPlayMs === "number" &&
		Number.isFinite(autoPlayMs) &&
		autoPlayMs > 0 &&
		spec.stages.length > 1;

	const isWalkthroughPaused =
		autoPlayPaused !== undefined
			? autoPlayPaused
			: internalAutoPlayPaused || (prefersReducedMotion && !motionOverride);

	const viewportRef = useRef<HTMLDivElement | null>(null);
	const dockInnerRef = useRef<HTMLDivElement | null>(null);
	const [dockMeasuredHeight, setDockMeasuredHeight] = useState<number | null>(
		null,
	);
	const dragRef = useRef({
		active: false,
		moved: false,
		startX: 0,
		startY: 0,
		originPanX: 0,
		originPanY: 0,
	});

	const [isHydrated, setIsHydrated] = useState<boolean>(false);
	useEffect(() => {
		setIsHydrated(true);
	}, []);

	const soundRef = useRef(onSoundEvent);
	soundRef.current = onSoundEvent;
	const emitSound = useCallback(
		(event: AxonSoundEvent, detail?: AxonSoundEventDetail) => {
			soundRef.current?.(event, detail);
		},
		[],
	);

	const layoutNodes = useMemo(
		() =>
			compactIsoNodes(
				spec.nodes,
				spec.pipes,
				spec.rings,
				spec.viewBox ? "preserve" : (spec.layout ?? "auto"),
			),
		[spec.layout, spec.nodes, spec.pipes, spec.rings, spec.viewBox],
	);

	const sortedNodes = useMemo(
		() => sortNodesIsometric(layoutNodes),
		[layoutNodes],
	);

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

	const zonePlates = useMemo(
		() => resolveZonePlates(spec.zones, prismMap, allPrisms),
		[allPrisms, prismMap, spec.zones],
	);

	const ringGeoms = useMemo(
		() => resolveRingGeometries(spec.rings, allPrisms, spec.stages),
		[allPrisms, spec.rings, spec.stages],
	);

	const floorLabelObstacles = useMemo<AxonRect[]>(
		() => [
			...zonePlates.map((plate) => plate.labelPlacement.rect),
			...ringGeoms.map((ring) => ring.labelPlacement.rect),
		],
		[ringGeoms, zonePlates],
	);

	const pipeLabelPlacements = useMemo(() => {
		const activePipes = spec.pipes.filter((p) => activePipeSet.has(p.id));
		const inactivePipes = spec.pipes.filter((p) => !activePipeSet.has(p.id));
		const obstacles = visiblePrisms.length > 0 ? visiblePrisms : allPrisms;
		const activePlacements = resolvePipeLabelPlacements(
			activePipes,
			pipeRoutes,
			obstacles,
			floorLabelObstacles,
		);
		if (inactivePipes.length === 0) return activePlacements;

		const inactivePlacements = resolvePipeLabelPlacements(
			inactivePipes,
			pipeRoutes,
			allPrisms,
			floorLabelObstacles,
		);
		const combined = new Map<string, PipeLabelPlacement>(activePlacements);
		for (const [id, placement] of inactivePlacements) {
			combined.set(id, placement);
		}
		return combined;
	}, [
		activePipeSet,
		allPrisms,
		floorLabelObstacles,
		pipeRoutes,
		spec.pipes,
		visiblePrisms,
	]);

	// Compute stable viewBox across all stages, accounting for redirect arcs and labels
	const viewBox = useMemo(
		() => computeStableViewBox(spec, prismMap, allPrisms),
		[allPrisms, prismMap, spec],
	);

	const vbCenterX = viewBox.x + viewBox.width / 2;
	const vbCenterY = viewBox.y + viewBox.height / 2;

	const nodeMap = useMemo(() => {
		const map = new Map<string, AxonNode>();
		for (const node of spec.nodes) {
			if (!live) {
				map.set(node.id, node);
				continue;
			}
			const override = liveSnapshot.nodes[node.id];
			if (!override) {
				map.set(node.id, node);
				continue;
			}
			const nextBadge =
				override.badge !== undefined
					? (override.badge ?? undefined)
					: node.badge;
			const nextMetrics = override.metrics
				? { ...(node.metrics ?? {}), ...override.metrics }
				: node.metrics;
			map.set(node.id, {
				...node,
				badge: nextBadge,
				metrics: nextMetrics,
			});
		}
		return map;
	}, [live, liveSnapshot.nodes, spec.nodes]);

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

	// Escape clears focused node/ring and resets view
	useEffect(() => {
		if (!interactive || (!selectedNodeId && !selectedRingId)) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				setSelectedNodeId(null);
				setSelectedRingId(null);
				setZoom(1);
				setPan({ x: 0, y: 0 });
				onNodeSelect?.(null);
				emitSound("zoom-out");
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [emitSound, interactive, onNodeSelect, selectedNodeId, selectedRingId]);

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
			setSelectedRingId(null);
			setHoveredRingId(null);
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

	// Reset inspection/zoom when controlled `stage` or `spec` changes externally
	const prevStageIdRef = useRef<string>(currentStage.id);
	const prevSpecRef = useRef<AxonSpec>(spec);
	useEffect(() => {
		if (
			prevStageIdRef.current !== currentStage.id ||
			prevSpecRef.current !== spec
		) {
			prevStageIdRef.current = currentStage.id;
			prevSpecRef.current = spec;
			setHoveredNodeId(null);
			setHoveredRingId(null);
			setSelectedRingId(null);
			setZoom(1);
			setPan({ x: 0, y: 0 });
			setSelectedNodeId((prev) => {
				if (prev !== null) {
					onNodeSelect?.(null);
				}
				return null;
			});
		}
	}, [currentStage.id, onNodeSelect, spec]);

	// Optional URL query/hash synchronization
	const syncUrlMode = typeof syncUrl === "object" ? syncUrl.mode : undefined;
	const syncUrlParam = typeof syncUrl === "object" ? syncUrl.param : undefined;
	const syncUrlHistory =
		typeof syncUrl === "object" ? syncUrl.historyMode : undefined;
	const syncUrlEnabled = Boolean(syncUrl);
	const urlSyncOptions = useMemo(
		() =>
			syncUrlEnabled
				? resolveStageUrlOptions({
						mode: syncUrlMode,
						param: syncUrlParam,
						historyMode: syncUrlHistory,
					})
				: null,
		[syncUrlEnabled, syncUrlHistory, syncUrlMode, syncUrlParam],
	);
	const skipNextUrlWriteRef = useRef<boolean>(false);
	const hasUrlWriteMountedRef = useRef<boolean>(false);
	const stageIndexRef = useRef<number>(stageIndex);
	stageIndexRef.current = stageIndex;

	useEffect(() => {
		if (!urlSyncOptions || controlledStage !== undefined || spec.stages.length === 0) {
			return undefined;
		}

		const applyStageFromLocation = (emitInitialChange: boolean) => {
			const urlStage = readStageFromUrl({
				...urlSyncOptions,
				stages: spec.stages,
			});
			const targetIndex =
				urlStage !== null
					? resolveStageIndex(spec.stages, urlStage)
					: emitInitialChange
						? null
						: resolveStageIndex(spec.stages, initialStage);
			if (targetIndex === null || targetIndex === stageIndexRef.current) {
				return;
			}
			skipNextUrlWriteRef.current = true;
			setInternalStageIndex(targetIndex);
			const targetStage = spec.stages[targetIndex];
			if (targetStage) {
				onStageChange?.(targetStage.id, targetIndex);
			}
		};

		applyStageFromLocation(true);

		const handlePopOrHash = () => {
			applyStageFromLocation(false);
		};
		window.addEventListener("popstate", handlePopOrHash);
		window.addEventListener("hashchange", handlePopOrHash);
		return () => {
			window.removeEventListener("popstate", handlePopOrHash);
			window.removeEventListener("hashchange", handlePopOrHash);
		};
	}, [controlledStage, initialStage, onStageChange, spec.stages, urlSyncOptions]);

	useEffect(() => {
		if (!urlSyncOptions || !currentStage?.id) return;
		if (!hasUrlWriteMountedRef.current) {
			hasUrlWriteMountedRef.current = true;
			return;
		}
		if (skipNextUrlWriteRef.current) {
			skipNextUrlWriteRef.current = false;
			return;
		}
		writeStageToUrl(currentStage.id, urlSyncOptions);
	}, [currentStage?.id, urlSyncOptions]);

	// Pausable walkthrough presentation loop (`autoPlayMs`, respects prefers-reduced-motion)
	useEffect(() => {
		if (
			!hasWalkthrough ||
			!autoPlayMs ||
			isWalkthroughPaused ||
			isViewportHovered ||
			selectedNodeId !== null ||
			selectedRingId !== null
		) {
			return undefined;
		}
		const timer = window.setTimeout(() => {
			if (stageIndex + 1 < spec.stages.length) {
				selectStage(stageIndex + 1, false);
			} else if (autoPlayLoop) {
				selectStage(0, false);
			} else {
				if (autoPlayPaused === undefined) {
					setInternalAutoPlayPaused(true);
				}
				onAutoPlayChange?.(true);
			}
		}, autoPlayMs);
		return () => window.clearTimeout(timer);
	}, [
		autoPlayLoop,
		autoPlayMs,
		autoPlayPaused,
		hasWalkthrough,
		isViewportHovered,
		isWalkthroughPaused,
		onAutoPlayChange,
		selectStage,
		selectedNodeId,
		selectedRingId,
		spec.stages.length,
		stageIndex,
	]);

	const toggleWalkthrough = useCallback(() => {
		if (!hasWalkthrough) return;
		const nextPaused = !isWalkthroughPaused;
		emitSound("switch");
		if (autoPlayPaused === undefined) {
			setInternalAutoPlayPaused(nextPaused);
			if (!nextPaused && prefersReducedMotion) {
				setMotionOverride(true);
			}
		}
		onAutoPlayChange?.(nextPaused);
	}, [
		autoPlayPaused,
		emitSound,
		hasWalkthrough,
		isWalkthroughPaused,
		onAutoPlayChange,
		prefersReducedMotion,
	]);

	// ArrowLeft / ArrowRight stage stepping when map container (or descendant) has focus
	const handleRootKeyDown = useCallback(
		(e: ReactKeyboardEvent<HTMLElement>) => {
			if (!interactive || spec.stages.length <= 1) return;
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			if (isEditableElement(e.target)) return;

			if (e.key === "ArrowRight") {
				e.preventDefault();
				selectStage(stageIndex + 1, true);
			} else if (e.key === "ArrowLeft") {
				e.preventDefault();
				selectStage(stageIndex - 1, true);
			} else if (e.key === "Home") {
				e.preventDefault();
				selectStage(0, true);
			} else if (e.key === "End") {
				e.preventDefault();
				selectStage(spec.stages.length - 1, true);
			}
		},
		[interactive, selectStage, spec.stages.length, stageIndex],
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
			setSelectedRingId(null);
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

	const handleRingHover = useCallback(
		(ringId: string | null) => {
			setHoveredRingId((prev) => {
				if (ringId !== null && ringId !== prev) {
					emitSound("hover-tick");
				}
				return ringId;
			});
		},
		[emitSound],
	);

	const handleRingSelect = useCallback(
		(ringId: string) => {
			if (dragRef.current.moved) return;
			if (selectedNodeId !== null) {
				setSelectedNodeId(null);
				onNodeSelect?.(null);
			}
			if (selectedRingId === ringId) {
				emitSound("zoom-out");
				setSelectedRingId(null);
			} else {
				emitSound("switch");
				setSelectedRingId(ringId);
			}
		},
		[emitSound, onNodeSelect, selectedNodeId, selectedRingId],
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
		if (
			zoom === 1 &&
			pan.x === 0 &&
			pan.y === 0 &&
			!selectedNodeId &&
			!selectedRingId
		) {
			return;
		}
		emitSound("zoom-out");
		setSelectedNodeId(null);
		setSelectedRingId(null);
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

	// Hover / Selection Spotlight adjacency set (supports both prism nodes and deployment rings)
	const spotlightNodeId =
		hoveredNodeId ?? (hoveredRingId === null ? selectedNodeId : null);
	const spotlightRingId =
		hoveredNodeId === null
			? (hoveredRingId ?? (selectedNodeId === null ? selectedRingId : null))
			: null;

	const ringLookup = useMemo(() => {
		const map = new Map<string, (typeof ringGeoms)[number]["ring"]>();
		for (const rg of ringGeoms) map.set(rg.ring.id, rg.ring);
		return map;
	}, [ringGeoms]);

	const inspectedRing = spotlightRingId
		? (ringLookup.get(spotlightRingId) ?? null)
		: null;

	const inspectedRingState = inspectedRing
		? resolveRingStageState(inspectedRing, currentStage)
		: null;

	const inspectedRingColors =
		inspectedRing && inspectedRingState
			? resolveRingColors(
					inspectedRing,
					inspectedRingState,
					spec.palettes,
					resolvedTheme.name,
				)
			: null;

	const connectedNodeIds = useMemo(() => {
		if (spotlightNodeId) {
			const set = new Set<string>([spotlightNodeId]);
			for (const pipe of spec.pipes) {
				if (!activePipeSet.has(pipe.id)) continue;
				if (pipe.from === spotlightNodeId) set.add(pipe.to);
				if (pipe.to === spotlightNodeId) set.add(pipe.from);
			}
			return set;
		}
		if (inspectedRing?.nodes && inspectedRing.nodes.length > 0) {
			return new Set<string>(inspectedRing.nodes);
		}
		return null;
	}, [activePipeSet, inspectedRing, spec.pipes, spotlightNodeId]);

	const inspectedNode = spotlightNodeId
		? (nodeMap.get(spotlightNodeId) ?? null)
		: null;

	const inspectedStatus = inspectedNode
		? getEffectiveNodeStatus(inspectedNode.id)
		: null;

	const inspectedPalette =
		inspectedNode && inspectedStatus
			? resolveEffectivePalette(inspectedNode, inspectedStatus, spec.palettes)
			: null;

	// Live region announcement for screen readers (stage changes + focused/pinned node or ring details)
	const liveAnnouncement = useMemo(() => {
		if (inspectedNode && inspectedStatus) {
			return formatNodeAnnouncement(
				inspectedNode,
				inspectedStatus,
				selectedNodeId === inspectedNode.id,
			);
		}
		if (inspectedRing && inspectedRingState) {
			return formatRingAnnouncement(
				inspectedRing,
				inspectedRingState,
				selectedRingId === inspectedRing.id,
			);
		}
		return formatStageAnnouncement(currentStage, stageIndex, spec.stages.length);
	}, [
		currentStage,
		inspectedNode,
		inspectedRing,
		inspectedRingState,
		inspectedStatus,
		selectedNodeId,
		selectedRingId,
		spec.stages.length,
		stageIndex,
	]);

	// Track inspector inner height so narrow/mobile viewports smoothly animate height changes
	// while desktop (>= 640px) stays locked at a fixed zero-CLS height via CSS.
	useEffect(() => {
		if (!interactive) return;
		const inner = dockInnerRef.current;
		if (!inner) return;
		const measure = () => {
			const next = Math.ceil(inner.getBoundingClientRect().height);
			if (next > 0) {
				setDockMeasuredHeight((prev) => (prev === next ? prev : next));
			}
		};
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(measure);
		ro.observe(inner);
		return () => ro.disconnect();
	}, [interactive, inspectedNode?.id, inspectedRing?.id, selectedNodeId, selectedRingId]);

	const stageTone = getStageTone(currentStage);

	const nodeIndexMap = useMemo(() => {
		const map = new Map<string, number>();
		sortedNodes.forEach((node, idx) => {
			map.set(node.id, idx);
		});
		return map;
	}, [sortedNodes]);

	const getFrontFaceClipId = useCallback(
		(nodeId: string, side: "se" | "sw") => {
			const idx = nodeIndexMap.get(nodeId);
			return idx !== undefined ? `${svgPrefix}_face_${idx}_${side}` : null;
		},
		[nodeIndexMap, svgPrefix],
	);

	const shadowFilterId = `${svgPrefix}_shadow`;
	const shadowActiveFilterId = `${svgPrefix}_shadow_active`;
	const zoneFadeFilterId = `${svgPrefix}_zone_fade`;
	const gridPatternId = `${svgPrefix}_grid`;
	const gridGradId = `${svgPrefix}_grid_grad`;
	const gridMaskId = `${svgPrefix}_grid_mask`;
	const legacyHatchPatternId = `${svgPrefix}_legacy_hatch`;

	const renderPipeWallCasing = (
		pipe: AxonPipe,
		route: PipeRouteGeometry,
	) => {
		const kind = pipe.kind ?? "flow";
		const isPacket = isPacketTransport(pipe.transport);
		return (
			<path
				d={route.path}
				className="axon-pipe-wall-casing"
				fill="none"
				stroke="var(--axon-paper, #FFF9D9)"
				strokeWidth={isPacket ? 4.2 : kind === "redirect" ? 5.0 : 5.6}
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeOpacity={0.94}
			/>
		);
	};

	const renderPipeGeometryPrimitives = (
		pipe: AxonPipe,
		route: PipeRouteGeometry,
		strokeColor: string,
		isActive: boolean,
		isAnimated: boolean,
		isConnecting: boolean,
		connectSeq: number,
		keyPrefix: string,
		withPaperCasing: boolean,
	) => {
		const kind = pipe.kind ?? "flow";
		const isPacket = isPacketTransport(pipe.transport);
		const sphereColor = pipe.packetColor ?? strokeColor;
		const packetShape: AxonPacketShape = pipe.packetShape ?? "sphere";
		const packetJitter = Math.max(0, Math.min(1, pipe.packetJitter ?? 0));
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
		const useDynamicPackets =
			isHydrated &&
			isPacket &&
			isActive &&
			isAnimated &&
			!withPaperCasing &&
			(packetJitter > 0 || Boolean(onSoundEvent));

		return (
			<>
				{/* Crisp paper casing on visible front walls keeps color-matched pipes razor-sharp */}
				{withPaperCasing ? renderPipeWallCasing(pipe, route) : null}

				{isPacket ? (
					<>
						{/* Lightweight dotted UDP/packet guide route */}
						<path
							d={route.path}
							className="axon-pipe-guide"
							stroke={strokeColor}
							strokeOpacity={withPaperCasing ? 0.62 : 0.44}
							strokeWidth={1.7}
							strokeDasharray="2.5 5.5"
						/>
						{/* Directional connect draw-in stroke from -> to */}
						<path
							key={`${keyPrefix}-connect-${connectSeq}`}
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
							key={`${keyPrefix}-track-${connectSeq}`}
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
							key={`${keyPrefix}-connect-${connectSeq}`}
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
							key={`${keyPrefix}-stream-${connectSeq}`}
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

				{/* Periodic Risograph data spheres or isometric cubes for UDP/packet transport */}
				{isPacket && isActive ? (
					useDynamicPackets ? (
						<DynamicPacketStream
							pipe={pipe}
							route={route}
							color={sphereColor}
							shape={packetShape}
							intervalMs={intervalMs}
							travelMs={travelMs}
							packetCount={packetCount}
							jitter={packetJitter}
							emitSound={emitSound}
						/>
					) : (
						<g
							className="axon-udp-layer"
							data-packet-shape={packetShape}
							aria-hidden="true"
						>
							{isAnimated ? (
								<>
									{Array.from({ length: packetCount }, (_, idx) => {
										const beginSec = `${((idx * staggerMs) / 1000).toFixed(3)}s`;
										return (
											<g key={`${keyPrefix}-pkt-${idx}`}>
												<g className="axon-udp-packet">
													<PacketGlyph shape={packetShape} color={sphereColor} />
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
											</g>
										);
									})}
									{/* Static reduced-motion fallback payload revealed via CSS media query */}
									{!withPaperCasing ? (
										<g
											className="axon-udp-static-dot"
											data-reduced-fallback="true"
											transform={`translate(${route.midPoint.x}, ${route.midPoint.y})`}
										>
											<PacketGlyph shape={packetShape} color={sphereColor} />
										</g>
									) : null}
								</>
							) : !withPaperCasing ? (
								<g
									className="axon-udp-static-dot"
									data-reduced-fallback="false"
									transform={`translate(${route.midPoint.x}, ${route.midPoint.y})`}
								>
									<PacketGlyph shape={packetShape} color={sphereColor} />
								</g>
							) : null}
						</g>
					)
				) : null}
			</>
		);
	};

	const renderUdpArrivalPulse = (
		pipe: AxonPipe,
		route: PipeRouteGeometry,
		strokeColor: string,
		isActive: boolean,
		isAnimated: boolean,
	) => {
		const isPacket = isPacketTransport(pipe.transport);
		if (!isPacket || !isActive || !isAnimated) return null;
		const packetJitter = Math.max(0, Math.min(1, pipe.packetJitter ?? 0));
		if (isHydrated && (packetJitter > 0 || Boolean(onSoundEvent))) {
			// DynamicPacketStream drives arrival pulses synced to each randomized landing
			return null;
		}

		const sphereColor = pipe.packetColor ?? strokeColor;
		const intervalMs = Math.max(400, pipe.packetIntervalMs ?? 2200);
		const travelMs = Math.max(250, pipe.packetDurationMs ?? 1100);
		const packetCount = Math.max(
			1,
			Math.min(4, Math.round(pipe.packetCount ?? 1)),
		);
		const cycleMs = Math.max(intervalMs, travelMs + 250);
		const ratio = Number(Math.min(0.92, travelMs / cycleMs).toFixed(4));
		const cycleSec = `${(cycleMs / 1000).toFixed(3)}s`;
		const staggerMs =
			packetCount > 1
				? Math.min(260, Math.floor((travelMs * 0.65) / packetCount))
				: 0;

		return Array.from({ length: packetCount }, (_, idx) => {
			const beginSec = `${((idx * staggerMs) / 1000).toFixed(3)}s`;
			const arrivalKeyTimes = `0;${Math.max(0.01, Number((ratio - 0.02).toFixed(4)))};${ratio};${Math.min(0.99, Number((ratio + 0.14).toFixed(4)))};1`;
			return (
				<circle
					key={`${pipe.id}-arrival-${idx}`}
					className="axon-udp-arrival"
					cx={route.endSocket.point.x}
					cy={route.endSocket.point.y}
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
			);
		});
	};

	const isPipeDimmedForSpotlight = (pipe: AxonPipe, isActive: boolean) => {
		if (!isActive) return false;
		if (spotlightNodeId !== null) {
			return pipe.from !== spotlightNodeId && pipe.to !== spotlightNodeId;
		}
		if (connectedNodeIds !== null) {
			return !connectedNodeIds.has(pipe.from) && !connectedNodeIds.has(pipe.to);
		}
		return false;
	};

	const renderPipe = (pipe: AxonPipe) => {
		// Overhead curved arcs (redirect + UDP/packet) render in foreground .axon-packets-layer (topCenter -> topCenter)
		if (isOverheadArcPipe(pipe)) return null;

		const fromPrism = prismMap.get(pipe.from);
		const route = pipeRoutes.get(pipe.id);
		if (!fromPrism || !route) return null;

		const isActive = activePipeSet.has(pipe.id);
		const isDimmed = isPipeDimmedForSpotlight(pipe, isActive);

		const fromPalette = resolvePalette(fromPrism.node.palette, spec.palettes);
		const strokeColor = resolvePipeColor(pipe, fromPalette, resolvedTheme.name);
		const isAnimated =
			resolvedAnimation.enabled && (pipe.animated ?? true) && isActive;
		const isConnecting =
			resolvedAnimation.enabled && isActive && connectingPipeIds.has(pipe.id);
		const connectSeq = pipeConnectSeq[pipe.id] ?? 0;

		return (
			<g
				key={pipe.id}
				className="axon-pipe-group"
				data-visible={isActive ? "true" : "false"}
				data-dimmed={isDimmed ? "true" : "false"}
				data-pipe-id={pipe.id}
				data-kind={pipe.kind ?? "flow"}
				data-transport="tcp"
				data-pipe-connecting={isConnecting ? "true" : "false"}
			>
				{renderPipeGeometryPrimitives(
					pipe,
					route,
					strokeColor,
					isActive,
					isAnimated,
					isConnecting,
					connectSeq,
					pipe.id,
					false,
				)}
			</g>
		);
	};

	const renderPacketPipe = (pipe: AxonPipe) => {
		if (!isOverheadArcPipe(pipe)) return null;

		const fromPrism = prismMap.get(pipe.from);
		const route = pipeRoutes.get(pipe.id);
		if (!fromPrism || !route) return null;

		const isPacket = isPacketTransport(pipe.transport);
		const isActive = activePipeSet.has(pipe.id);
		const isDimmed = isPipeDimmedForSpotlight(pipe, isActive);

		const fromPalette = resolvePalette(fromPrism.node.palette, spec.palettes);
		const strokeColor = resolvePipeColor(pipe, fromPalette, resolvedTheme.name);
		const padColor = isPacket ? (pipe.packetColor ?? strokeColor) : strokeColor;
		const isAnimated =
			resolvedAnimation.enabled && (pipe.animated ?? true) && isActive;
		const isConnecting =
			resolvedAnimation.enabled && isActive && connectingPipeIds.has(pipe.id);
		const connectSeq = pipeConnectSeq[pipe.id] ?? 0;

		return (
			<g
				key={`packet-${pipe.id}`}
				className="axon-pipe-group axon-packet-group"
				data-visible={isActive ? "true" : "false"}
				data-dimmed={isDimmed ? "true" : "false"}
				data-pipe-id={pipe.id}
				data-kind={pipe.kind ?? "flow"}
				data-transport={isPacket ? "udp" : "tcp"}
				data-pipe-connecting={isConnecting ? "true" : "false"}
			>
				{/* Top-face center launch & landing pad rings mounted cleanly at each entity center */}
				<circle
					className="axon-udp-pad"
					data-pad-role="launch"
					cx={route.startSocket.point.x}
					cy={route.startSocket.point.y}
					r={isPacket ? 3.4 : 4.1}
					fill="var(--axon-paper, #FFF9D9)"
					fillOpacity={isPacket ? 0.65 : 0.88}
					stroke={padColor}
					strokeWidth={isPacket ? 1.3 : 1.65}
					strokeOpacity={isPacket ? 0.68 : 0.92}
					aria-hidden="true"
				/>
				<circle
					className="axon-udp-pad"
					data-pad-role="landing"
					cx={route.endSocket.point.x}
					cy={route.endSocket.point.y}
					r={isPacket ? 3.4 : 4.1}
					fill="var(--axon-paper, #FFF9D9)"
					fillOpacity={isPacket ? 0.65 : 0.88}
					stroke={padColor}
					strokeWidth={isPacket ? 1.3 : 1.65}
					strokeOpacity={isPacket ? 0.68 : 0.92}
					aria-hidden="true"
				/>

				{renderPipeGeometryPrimitives(
					pipe,
					route,
					strokeColor,
					isActive,
					isAnimated,
					isConnecting,
					connectSeq,
					pipe.id,
					false,
				)}

				{!isPacket ? (
					<>
						<circle
							cx={route.startSocket.point.x}
							cy={route.startSocket.point.y}
							r="1.8"
							fill={padColor}
							aria-hidden="true"
						/>
						<circle
							cx={route.endSocket.point.x}
							cy={route.endSocket.point.y}
							r="1.8"
							fill={padColor}
							aria-hidden="true"
						/>
					</>
				) : null}

				{renderUdpArrivalPulse(pipe, route, strokeColor, isActive, isAnimated)}
			</g>
		);
	};

	const renderPipePorts = (pipe: AxonPipe) => {
		if (isOverheadArcPipe(pipe)) return null;

		const fromPrism = prismMap.get(pipe.from);
		const route = pipeRoutes.get(pipe.id);
		if (!fromPrism || !route) return null;

		const startIsFront = isFrontFaceSide(route.startSocket.side);
		const endIsFront = isFrontFaceSide(route.endSocket.side);
		if (!startIsFront && !endIsFront) return null;

		const isActive = activePipeSet.has(pipe.id);
		const isDimmed = isPipeDimmedForSpotlight(pipe, isActive);

		const fromPalette = resolvePalette(fromPrism.node.palette, spec.palettes);
		const strokeColor = resolvePipeColor(pipe, fromPalette, resolvedTheme.name);
		const isAnimated =
			resolvedAnimation.enabled && (pipe.animated ?? true) && isActive;
		const isConnecting =
			resolvedAnimation.enabled && isActive && connectingPipeIds.has(pipe.id);
		const connectSeq = pipeConnectSeq[pipe.id] ?? 0;

		const startClipId = startIsFront
			? getFrontFaceClipId(pipe.from, route.startSocket.side as "se" | "sw")
			: null;
		const endClipId = endIsFront
			? getFrontFaceClipId(pipe.to, route.endSocket.side as "se" | "sw")
			: null;

		return (
			<g
				key={`ports-${pipe.id}`}
				className="axon-pipe-group axon-port-group"
				data-visible={isActive ? "true" : "false"}
				data-dimmed={isDimmed ? "true" : "false"}
				data-pipe-ports={pipe.id}
			>
				{/* 1. Paper contrast casing underneath the port socket collars on visible front walls */}
				{startClipId ? (
					<g clipPath={`url(#${startClipId})`}>
						{renderPipeWallCasing(pipe, route)}
					</g>
				) : null}
				{endClipId ? (
					<g clipPath={`url(#${endClipId})`}>
						{renderPipeWallCasing(pipe, route)}
					</g>
				) : null}

				{/* 2. Mounted circular port socket collars on BOTH visible front-face exits and entries */}
				{startIsFront ? (
					<PortSocket
						pt={route.startSocket.point}
						color={strokeColor}
						role="origin"
						active={isActive}
						includeCore={false}
					/>
				) : null}
				{endIsFront ? (
					<PortSocket
						pt={route.endSocket.point}
						color={strokeColor}
						role="destination"
						active={isActive}
						includeCore={false}
					/>
				) : null}

				{/* 3. Emerging & entering colored pipe strokes rendered ABOVE the port collars in z-order */}
				{startClipId ? (
					<g clipPath={`url(#${startClipId})`}>
						{renderPipeGeometryPrimitives(
							pipe,
							route,
							strokeColor,
							isActive,
							isAnimated,
							isConnecting,
							connectSeq,
							`${pipe.id}-start-wall`,
							false,
						)}
					</g>
				) : null}
				{endClipId ? (
					<g clipPath={`url(#${endClipId})`}>
						{renderPipeGeometryPrimitives(
							pipe,
							route,
							strokeColor,
							isActive,
							isAnimated,
							isConnecting,
							connectSeq,
							`${pipe.id}-end-wall`,
							false,
						)}
					</g>
				) : null}

				{/* 4. Crisp center pin anchoring the pipe stem cleanly at the center of each visible socket */}
				{startIsFront ? (
					<circle
						cx={route.startSocket.point.x}
						cy={route.startSocket.point.y}
						r={isActive ? 2.1 : 1.2}
						fill={strokeColor}
						aria-hidden="true"
					/>
				) : null}
				{endIsFront ? (
					<circle
						cx={route.endSocket.point.x}
						cy={route.endSocket.point.y}
						r={isActive ? 1.85 : 1.1}
						fill={strokeColor}
						aria-hidden="true"
					/>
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
		const isDimmed = isPipeDimmedForSpotlight(pipe, isActive);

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
					y="3.5"
					textAnchor="middle"
					fontFamily={SVG_MONO_FONT}
					fontSize="10.0"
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

	const { color: shadowFloodColor, opacity: shadowFloodOpacity } =
		resolveShadowFlood(resolvedTheme);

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
			data-autoplay={
				hasWalkthrough ? (isWalkthroughPaused ? "paused" : "playing") : undefined
			}
			style={rootStyle}
			aria-label={spec.title}
			tabIndex={interactive && spec.stages.length > 1 ? 0 : undefined}
			onKeyDown={handleRootKeyDown}
		>
			{/* Visually-hidden polite live region announcing stage transitions & focused/selected node details */}
			<div
				className="axon-sr-only axon-live-region"
				role="status"
				aria-live="polite"
				aria-atomic="true"
			>
				{liveAnnouncement}
			</div>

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
									title={st.label}
									onClick={() => selectStage(idx, false)}
								>
									<span className="axon-step-btn-label">{st.label}</span>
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
								{hasWalkthrough ? (
									<>
										<span className="axon-nav-divider" aria-hidden="true" />
										<button
											type="button"
											className="axon-nav-btn axon-play-btn"
											aria-label={
												isWalkthroughPaused
													? "Play walkthrough"
													: "Pause walkthrough"
											}
											aria-pressed={!isWalkthroughPaused}
											data-playing={!isWalkthroughPaused ? "true" : "false"}
											onClick={toggleWalkthrough}
										>
											{isWalkthroughPaused ? <PlayIcon /> : <PauseIcon />}
											<span>{isWalkthroughPaused ? "Play" : "Pause"}</span>
										</button>
									</>
								) : null}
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

				{live && resolvedLiveWidgets.enabled ? (
					<AxonLiveBar
						snapshot={liveSnapshot}
						config={resolvedLiveWidgets}
						isHydrated={isHydrated}
					/>
				) : null}

				<div
					ref={viewportRef}
					className="axon-viewport axon-stage-viewport"
					data-interactive={interactive ? "true" : "false"}
					data-dragging={isDragging ? "true" : "false"}
					onMouseEnter={() => setIsViewportHovered(true)}
					onMouseLeave={() => setIsViewportHovered(false)}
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

							<filter
								id={zoneFadeFilterId}
								x="-28%"
								y="-28%"
								width="156%"
								height="156%"
							>
								<feGaussianBlur in="SourceGraphic" stdDeviation="11" />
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

							{/* Subtle Risograph diagonal ink hatch for legacy & decommissioned footprints */}
							<pattern
								id={legacyHatchPatternId}
								width="8"
								height="8"
								patternUnits="userSpaceOnUse"
								patternTransform="rotate(32)"
							>
								<line
									x1="0"
									y1="0"
									x2="0"
									y2="8"
									stroke="var(--axon-prism-stroke, #1E120D)"
									strokeWidth="1.25"
									strokeOpacity="0.18"
								/>
							</pattern>

							<mask id={gridMaskId}>
								<rect
									x={viewBox.x}
									y={viewBox.y}
									width={viewBox.width}
									height={viewBox.height}
									fill={`url(#${gridGradId})`}
								/>
							</mask>

							{/* Per-node visible front-wall clip paths (se / sw) for seamless center-face pipe exits */}
							{sortedNodes.map((node, idx) => {
								const prism = prismMap.get(node.id);
								if (!prism) return null;
								return (
									<g key={`clips-${node.id}`}>
										<clipPath id={`${svgPrefix}_face_${idx}_se`}>
											<path d={buildFrontFaceClipPath(prism, "se")} />
										</clipPath>
										<clipPath id={`${svgPrefix}_face_${idx}_sw`}>
											<path d={buildFrontFaceClipPath(prism, "sw")} />
										</clipPath>
									</g>
								);
							})}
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

							{/* Concentric isometric deployment rings rendered on floor layer (largest -> smallest, beneath pipes & prisms) */}
							{ringGeoms.length > 0 ? (
								<g className="axon-rings-layer">
									{ringGeoms.map((rg) => {
										const ringState = resolveRingStageState(
											rg.ring,
											currentStage,
										);
										const colors = resolveRingColors(
											rg.ring,
											ringState,
											spec.palettes,
											resolvedTheme.name,
										);
										const traffic = buildRingTrafficPaths(
											rg.center,
											rg.rx,
											rg.ry,
											ringState.trafficPercent ?? 0,
											rg.innerRx,
											rg.innerRy,
										);
										const isHighlighted = spotlightRingId === rg.ring.id;
										const isDimmed =
											(spotlightRingId !== null &&
												spotlightRingId !== rg.ring.id) ||
											(spotlightNodeId !== null &&
												Boolean(rg.ring.nodes?.length) &&
												!rg.ring.nodes?.includes(spotlightNodeId));
										const isMuted =
											ringState.status === "gated" ||
											ringState.status === "standby";
										const isPulsing =
											resolvedAnimation.enabled &&
											(ringState.status === "canary" ||
												ringState.status === "promoting");
										const isRollbackPulse =
											resolvedAnimation.enabled &&
											(ringState.status === "rollback" ||
												ringState.status === "danger");

										const explicitBorder = rg.ring.borderStyle;
										const dashArray =
											explicitBorder === "solid"
												? undefined
												: explicitBorder === "dotted"
													? "2.5 4.5"
													: explicitBorder === "dashed"
														? "7 5"
														: ringState.status === "active"
															? undefined
															: ringState.status === "rollback" ||
																  ringState.status === "danger"
																? "8 4"
																: "6 5";

										const pill = estimateRingLabelSize(
											rg.ring.label,
											ringState.badgeText,
										);
										const labelCenterX =
											-pill.width / 2 + 3 + pill.labelWidth / 2;
										const badgeRectX = pill.width / 2 - 3 - pill.badgeWidth;
										const badgeCenterX = badgeRectX + pill.badgeWidth / 2;

										const ringClass = [
											"axon-ring-group",
											interactive ? "axon-ring-interactive" : "",
											isMuted ? "axon-ring--muted" : "",
											isHighlighted ? "axon-ring--highlighted" : "",
											isDimmed ? "axon-ring--dimmed" : "",
										]
											.filter(Boolean)
											.join(" ");

										const ringAriaLabel = `${rg.ring.label} — ${formatRingStatusLabel(ringState.status)}${ringState.trafficPercent !== undefined ? `, ${Math.round(ringState.trafficPercent)}% traffic` : ""}`;

										return (
											<g
												key={rg.ring.id}
												className={ringClass}
												data-ring-id={rg.ring.id}
												data-ring-status={ringState.status}
												data-ring-traffic={
													ringState.trafficPercent !== undefined
														? String(Math.round(ringState.trafficPercent))
														: undefined
												}
												data-highlighted={isHighlighted ? "true" : "false"}
												data-dimmed={isDimmed ? "true" : "false"}
												role={interactive ? "button" : undefined}
												tabIndex={interactive ? 0 : undefined}
												aria-label={interactive ? ringAriaLabel : undefined}
												aria-pressed={
													interactive
														? selectedRingId === rg.ring.id
														: undefined
												}
												onMouseEnter={
													interactive
														? () => handleRingHover(rg.ring.id)
														: undefined
												}
												onMouseLeave={
													interactive ? () => handleRingHover(null) : undefined
												}
												onFocus={
													interactive
														? () => handleRingHover(rg.ring.id)
														: undefined
												}
												onBlur={
													interactive ? () => handleRingHover(null) : undefined
												}
												onClick={
													interactive
														? (e) => {
																e.stopPropagation();
																handleRingSelect(rg.ring.id);
															}
														: undefined
												}
												onKeyDown={
													interactive
														? (e) => {
																if (e.key === "Enter" || e.key === " ") {
																	e.preventDefault();
																	handleRingSelect(rg.ring.id);
																}
															}
														: undefined
												}
											>
												{/* Annular floor band (fill-rule="evenodd" keeps concentric fills crisp) */}
												<path
													className="axon-ring-band"
													d={rg.bandPath}
													fill={colors.bandFill}
													fillOpacity={
														isHighlighted
															? Math.min(0.24, colors.bandOpacity + 0.06)
															: colors.bandOpacity
													}
													fillRule="evenodd"
													stroke="none"
												/>

												{/* Tinted directional traffic-split sector wedge */}
												{traffic.wedgePath ? (
													<path
														className="axon-ring-wedge"
														d={traffic.wedgePath}
														fill={colors.wedgeFill}
														fillOpacity={
															isHighlighted
																? Math.min(0.32, colors.wedgeOpacity + 0.06)
																: colors.wedgeOpacity
														}
														fillRule="evenodd"
														stroke="none"
														pointerEvents="none"
													/>
												) : null}

												{/* Subtle inner boundary guide for annular rings */}
												{rg.innerRimPath ? (
													<path
														className="axon-ring-inner-rim"
														d={rg.innerRimPath}
														fill="none"
														stroke={colors.rimStroke}
														strokeWidth={1}
														strokeOpacity={0.3}
														strokeDasharray="3 5"
														pointerEvents="none"
													/>
												) : null}

												{/* Expanding sonar pulse (canary/promoting) or cutback pulse (rollback/danger) */}
												{isPulsing || isRollbackPulse ? (
													<ellipse
														className={
															isRollbackPulse
																? "axon-ring-sonar axon-ring-sonar--rollback"
																: "axon-ring-sonar"
														}
														cx={rg.center.x}
														cy={rg.center.y}
														rx={rg.rx}
														ry={rg.ry}
														fill="none"
														stroke={colors.sonarStroke}
														strokeWidth={2.1}
														pointerEvents="none"
													/>
												) : null}

												{/* Base outer isometric rim */}
												<path
													className="axon-ring-rim"
													d={rg.outerRimPath}
													fill="none"
													stroke={colors.rimStroke}
													strokeWidth={isHighlighted ? 2.2 : 1.5}
													strokeOpacity={isMuted ? 0.58 : 0.78}
													strokeDasharray={dashArray}
												/>

												{/* Traffic-split progress rim arc + subtle glow */}
												{traffic.arcPath ? (
													<>
														<path
															className="axon-ring-arc-glow"
															d={traffic.arcPath}
															fill="none"
															stroke={colors.arcStroke}
															strokeWidth={6}
															strokeOpacity={isMuted ? 0.12 : 0.24}
															strokeLinecap="round"
															pointerEvents="none"
														/>
														<path
															className="axon-ring-arc"
															d={traffic.arcPath}
															fill="none"
															stroke={colors.arcStroke}
															strokeWidth={isHighlighted ? 3.5 : 2.9}
															strokeLinecap="round"
															pointerEvents="none"
														/>
														{traffic.endPoint ? (
															<g
																className="axon-ring-arc-tip"
																pointerEvents="none"
																aria-hidden="true"
															>
																<circle
																	cx={traffic.endPoint.x}
																	cy={traffic.endPoint.y}
																	r={4.2}
																	fill={colors.pillBg}
																	stroke={colors.arcStroke}
																	strokeWidth={1.9}
																/>
																<circle
																	cx={traffic.endPoint.x}
																	cy={traffic.endPoint.y}
																	r={1.7}
																	fill={colors.arcStroke}
																/>
															</g>
														) : null}
													</>
												) : null}

												{/* Short rim leader & anchor dot */}
												<line
													x1={rg.rimAnchor.x}
													y1={rg.rimAnchor.y}
													x2={rg.labelPlacement.point.x}
													y2={rg.labelPlacement.point.y}
													stroke={colors.pillBorder}
													strokeWidth={1.15}
													strokeOpacity={0.55}
													pointerEvents="none"
												/>
												<circle
													cx={rg.rimAnchor.x}
													cy={rg.rimAnchor.y}
													r={3.2}
													fill={colors.pillBg}
													stroke={colors.anchorFill}
													strokeWidth={1.65}
													pointerEvents="none"
												/>

												{/* Dual-compartment WCAG AA callout pill (ring label + status/traffic badge) */}
												<g
													className="axon-ring-label"
													transform={`translate(${rg.labelPlacement.point.x}, ${rg.labelPlacement.point.y})`}
												>
													<rect
														x={-pill.width / 2}
														y={-pill.height / 2}
														width={pill.width}
														height={pill.height}
														rx={pill.height / 2}
														fill={colors.pillBg}
														stroke={colors.pillBorder}
														strokeWidth={isHighlighted ? 1.85 : 1.35}
													/>
													<text
														x={pill.badgeWidth > 0 ? labelCenterX : 0}
														y="3.1"
														textAnchor="middle"
														fontFamily={SVG_MONO_FONT}
														fontSize="8.5"
														fontWeight="700"
														letterSpacing="0.025em"
														fill={colors.pillText}
													>
														{rg.ring.label}
													</text>
													{pill.badgeWidth > 0 ? (
														<>
															<rect
																x={badgeRectX}
																y={-pill.height / 2 + 2.5}
																width={pill.badgeWidth}
																height={pill.height - 5}
																rx={(pill.height - 5) / 2}
																fill={colors.badgeBg}
															/>
															<text
																x={badgeCenterX}
																y="2.9"
																textAnchor="middle"
																fontFamily={SVG_MONO_FONT}
																fontSize="7.8"
																fontWeight="700"
																letterSpacing="0.03em"
																fill={colors.badgeText}
															>
																{ringState.badgeText}
															</text>
														</>
													) : null}
												</g>
											</g>
										);
									})}
								</g>
							) : null}

							{/* Declarative isometric zone floor plates rendered beneath pipes and prisms */}
							{zonePlates.length > 0 ? (
								<g className="axon-zones-layer">
									{zonePlates.map((plate) => {
										const colors = resolveZoneColors(
											plate.zone,
											spec.palettes,
											resolvedTheme.name,
										);
										const hasLiveNode = plate.zone.nodes.some(
											(id) => getEffectiveNodeStatus(id) !== "hidden",
										);
										const isZoneDimmed =
											connectedNodeIds !== null &&
											!plate.zone.nodes.some((id) => connectedNodeIds.has(id));
										const borderStyle = plate.zone.borderStyle ?? "dashed";
										const isFaded = borderStyle === "fade";
										const isFreeform =
											plate.shape === "cloud" || plate.shape === "organic";
										const dashArray =
											borderStyle === "solid" || isFaded
												? undefined
												: borderStyle === "dotted"
													? "2.5 4.5"
													: "7 5";
										const zoneClass = [
											"axon-zone-plate",
											!hasLiveNode ? "axon-zone-plate--inactive" : "",
											isZoneDimmed ? "axon-zone-plate--dimmed" : "",
										]
											.filter(Boolean)
											.join(" ");

										return (
											<g
												key={plate.zone.id}
												className={zoneClass}
												data-zone-id={plate.zone.id}
												data-zone-active={hasLiveNode ? "true" : "false"}
												data-zone-shape={plate.shape}
												data-zone-border={borderStyle}
											>
												{!isFaded && !isFreeform && plate.leftLipPath ? (
													<>
														<path
															d={plate.leftLipPath}
															fill={colors.lip}
															fillOpacity={colors.lipOpacity}
															stroke="none"
														/>
														<path
															d={plate.rightLipPath}
															fill={colors.lip}
															fillOpacity={Math.min(0.36, colors.lipOpacity + 0.08)}
															stroke="none"
														/>
													</>
												) : null}
												{!isFaded && isFreeform ? (
													<path
														d={plate.surfacePath}
														transform="translate(0, 4.5)"
														fill={colors.lip}
														fillOpacity={Number((colors.lipOpacity * 0.62).toFixed(3))}
														stroke="none"
													/>
												) : null}
												<path
													d={plate.surfacePath}
													fill={colors.fill}
													fillOpacity={
														isFaded
															? Math.min(0.28, colors.fillOpacity + 0.09)
															: colors.fillOpacity
													}
													stroke={isFaded ? "none" : colors.stroke}
													strokeWidth={isFaded ? 0 : 1.5}
													strokeDasharray={dashArray}
													strokeLinejoin="round"
													filter={isFaded ? `url(#${zoneFadeFilterId})` : undefined}
													className="axon-zone-surface"
												/>
												<g
													className="axon-zone-label"
													transform={`translate(${plate.labelPlacement.point.x}, ${plate.labelPlacement.point.y})`}
												>
													<rect
														x={-plate.labelPlacement.width / 2}
														y={-plate.labelPlacement.height / 2}
														width={plate.labelPlacement.width}
														height={plate.labelPlacement.height}
														rx={6}
														fill={colors.labelBg}
														stroke={colors.labelBorder}
														strokeWidth={1.25}
													/>
													<text
														x={0}
														y={3.5}
														textAnchor="middle"
														fontFamily={SVG_MONO_FONT}
														fontSize="9.8"
														fontWeight="700"
														letterSpacing="0.03em"
														fill={colors.labelText}
													>
														{plate.displayLabel}
													</text>
												</g>
											</g>
										);
									})}
								</g>
							) : null}

							{/* All pipes rendered behind prisms so rear-face (nw / ne) entries tuck naturally behind perspective */}
							<g className="axon-pipes-layer">
								{spec.pipes.map((pipe) => renderPipe(pipe))}
							</g>

							{/* Isometric prism nodes sorted back-to-front */}
							<g className="axon-nodes-layer">
								{(() => {
									let enteringOrdinal = 0;
									return sortedNodes.map((node) => {
										const prism = prismMap.get(node.id);
										if (!prism) return null;
										const effectiveNode = nodeMap.get(node.id) ?? node;
										const liveOverride = live
											? liveSnapshot.nodes[node.id]
											: undefined;
										const status = getEffectiveNodeStatus(node.id);
										const effectivePalette = resolveEffectivePalette(
											effectiveNode,
											status,
											spec.palettes,
										);
										const destroyEntry = destroyingNodes.get(node.id);
										const isEntering =
											resolvedAnimation.enabled && enteringNodeIds.has(node.id);
										const delayIdx = isEntering ? enteringOrdinal++ : 0;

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
												badgeOverride={liveOverride?.badge}
												isLiveUpdated={Boolean(liveOverride)}
												highlighted={isHighlighted}
												pinned={selectedNodeId === node.id}
												dimmed={isDimmed}
												entering={isEntering}
												deprecating={
													resolvedAnimation.enabled &&
													deprecatingNodeIds.has(node.id)
												}
												destroyingPalette={destroyEntry?.palette ?? null}
												destroySeq={destroyEntry?.seq ?? 0}
												destroyEffect={resolvedAnimation.destroyEffect}
												enterDelayMs={
													isEntering
														? Math.min(
																delayIdx * resolvedAnimation.dropStaggerMs,
																resolvedAnimation.dropStaggerMs * 6,
															)
														: 0
												}
												interactive={interactive}
												hasTopPacketPad={topPacketPadNodeIds.has(node.id)}
												shadowFilterId={shadowFilterId}
												shadowActiveFilterId={shadowActiveFilterId}
												legacyHatchPatternId={legacyHatchPatternId}
												onHover={handleNodeHover}
												onSelect={handleNodeSelect}
											/>
										);
									});
								})()}
							</g>

							{/* Dedicated foreground visible front-face (se / sw) exits & origin port sockets */}
							<g className="axon-ports-layer">
								{spec.pipes.map((pipe) => renderPipePorts(pipe))}
							</g>

							{/* Dedicated foreground overhead UDP/packet trajectories & spheres (topCenter -> topCenter) */}
							<g className="axon-packets-layer">
								{spec.pipes.map((pipe) => renderPacketPipe(pipe))}
								{live ? (
									<LivePipePulseLayer
										live={live}
										pipes={spec.pipes}
										pipeRoutes={pipeRoutes}
										prismMap={prismMap}
										specPalettes={spec.palettes}
										themeName={resolvedTheme.name}
										animationEnabled={resolvedAnimation.enabled}
										prefersReducedMotion={prefersReducedMotion}
										emitSound={emitSound}
									/>
								) : null}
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
						data-state={inspectedNode || inspectedRing ? "active" : "idle"}
						data-pinned={
							(inspectedNode && selectedNodeId === inspectedNode.id) ||
							(inspectedRing && selectedRingId === inspectedRing.id)
								? "true"
								: "false"
						}
						style={
							dockMeasuredHeight
								? ({
										"--axon-dock-height": `${dockMeasuredHeight}px`,
									} as CSSProperties)
								: undefined
						}
						aria-label={
							inspectedNode
								? `Details for ${inspectedNode.title}`
								: inspectedRing
									? `Details for ${inspectedRing.label}`
									: "Node inspector"
						}
					>
						<div ref={dockInnerRef} className="axon-inspector-inner">
							<div
								key={
									inspectedNode
										? `node:${inspectedNode.id}`
										: inspectedRing
											? `ring:${inspectedRing.id}`
											: "idle"
								}
								className="axon-inspector-content"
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
													<h4
														className="axon-inspector-title"
														title={inspectedNode.title}
													>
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
								) : inspectedRing && inspectedRingState && inspectedRingColors ? (
									<div className="axon-inspector-row">
										<div className="axon-inspector-main">
											<div className="axon-inspector-head">
												<div className="axon-inspector-title-group">
													<span
														className="axon-inspector-swatch axon-inspector-swatch--ring"
														style={{
															borderColor: inspectedRingColors.arcStroke,
															backgroundColor: inspectedRingColors.badgeBg,
														}}
														aria-hidden="true"
													/>
													<h4
														className="axon-inspector-title"
														title={inspectedRing.label}
													>
														{inspectedRing.label}
													</h4>
													<span
														className="axon-inspector-badge"
														style={{
															backgroundColor: inspectedRingColors.badgeBg,
															color: inspectedRingColors.badgeText,
														}}
													>
														{inspectedRingState.badgeText}
													</span>
												</div>
												{selectedRingId === inspectedRing.id ? (
													<button
														type="button"
														className="axon-inspector-close"
														aria-label="Clear focused ring"
														onClick={handleZoomReset}
													>
														<CloseIcon />
													</button>
												) : null}
											</div>

											{inspectedRing.details ? (
												<p className="axon-inspector-details">
													{inspectedRing.details}
												</p>
											) : inspectedRing.subtitle ? (
												<p className="axon-inspector-details">
													{inspectedRing.subtitle}
												</p>
											) : null}
										</div>

										<dl className="axon-inspector-metrics">
											<div className="axon-inspector-metric">
												<dt>Status</dt>
												<dd>{formatRingStatusLabel(inspectedRingState.status)}</dd>
											</div>
											{inspectedRingState.trafficPercent !== undefined ? (
												<div className="axon-inspector-metric">
													<dt>Traffic</dt>
													<dd>{Math.round(inspectedRingState.trafficPercent)}%</dd>
												</div>
											) : null}
											{inspectedRing.nodes && inspectedRing.nodes.length > 0 ? (
												<div className="axon-inspector-metric">
													<dt>Nodes</dt>
													<dd>{inspectedRing.nodes.length}</dd>
												</div>
											) : null}
										</dl>
									</div>
								) : (
									<p className="axon-inspector-prompt">
										<InspectIcon />
										<span>
											{ringGeoms.length > 0
												? "Hover or click any block or deployment ring to inspect details and metrics"
												: "Hover or click any block to inspect node details and metrics"}
										</span>
									</p>
								)}
							</div>
						</div>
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
 * Internal shared renderer accepting an explicit spec parser so `@roier/axon/core`
 * can render without bundling the YAML parser while `@roier/axon` supports YAML + JSON.
 */
export function AxonMapWithParser({
	spec,
	parseSpec,
	initialStage,
	stage,
	onStageChange,
	onNodeSelect,
	onSoundEvent,
	className,
	theme,
	projection,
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
	live,
	liveWidgets,
}: AxonMapProps & {
	parseSpec: (input: string | AxonSpec) => AxonParseResult;
}) {
	const parsed = useMemo(() => parseSpec(spec), [parseSpec, spec]);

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

	const effectiveProjection = projection ?? parsed.spec.projection ?? "iso";
	if (effectiveProjection === "2d") {
		return (
			<AxonMap2D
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
				autoPlayMs={autoPlayMs}
				autoPlayLoop={autoPlayLoop}
				autoPlayPaused={autoPlayPaused}
				defaultAutoPlayPaused={defaultAutoPlayPaused}
				onAutoPlayChange={onAutoPlayChange}
				syncUrl={syncUrl}
			/>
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
			autoPlayMs={autoPlayMs}
			autoPlayLoop={autoPlayLoop}
			autoPlayPaused={autoPlayPaused}
			defaultAutoPlayPaused={defaultAutoPlayPaused}
			onAutoPlayChange={onAutoPlayChange}
			syncUrl={syncUrl}
			live={live}
			liveWidgets={liveWidgets}
		/>
	);
}

/**
 * Tree-shaken Risograph isometric architecture diagram renderer (zero YAML parser).
 * Accepts pre-parsed `AxonSpec` objects (e.g. from `createAxonBuilder` / `defineAxonSpec`)
 * or raw JSON strings. For YAML string parsing, import `AxonMap` from `@roier/axon`.
 */
export function AxonMap(props: AxonMapProps) {
	return <AxonMapWithParser {...props} parseSpec={parseAxonJsonSpec} />;
}

export { RISOGRAPH_PALETTES };
