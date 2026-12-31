import {
	type AxonPortSide,
	type AxonRect,
	type IsoPoint,
	type PipeRouteGeometry,
	type PrismGeometry,
	type RingGeometry,
	type ZonePlateGeometry,
	computePipeRoute,
	expandViewBoxForRects,
	resolvePipeLabelPlacements,
	resolveRingGeometries,
	resolveViewBox,
	resolveZonePlates,
	samplePipeRoute,
} from "./geometry.js";
import { resolvePalette } from "./palettes.js";
import type { ResolvedAxonTheme } from "./themes.js";
import type {
	AxonNode,
	AxonNodeStatus,
	AxonPipe,
	AxonPipeTransport,
	AxonRing,
	AxonRingStageState,
	AxonRingStatus,
	AxonShapeCount,
	AxonSpec,
	AxonStage,
	AxonViewBoxObject,
	AxonZone,
	RisographPalette,
} from "./types.js";

export const SVG_SANS_FONT =
	"'Instrument Sans', 'DM Sans', 'Avenir Next', -apple-system, BlinkMacSystemFont, sans-serif";
export const SVG_MONO_FONT =
	"'JetBrains Mono', 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

export function isPacketTransport(transport?: AxonPipeTransport): boolean {
	return transport === "udp" || transport === "packet";
}

export function isOverheadArcPipe(
	pipe: Pick<AxonPipe, "kind" | "transport">,
): boolean {
	return pipe.kind === "redirect" || isPacketTransport(pipe.transport);
}

export function isFrontFaceSide(
	side: AxonPortSide | "top" | "rim",
): side is "se" | "sw" {
	return side === "se" || side === "sw";
}

/**
 * Builds an SVG clip path matching a prism's visible front wall (`se` or `sw`),
 * expanded slightly (+2.0px) along the outer border so pipes emerging from or
 * entering the exact face center cross the front wall and outer prism stroke
 * cleanly without any gap or seam.
 */
export function buildFrontFaceClipPath(
	prism: PrismGeometry,
	side: "se" | "sw",
): string {
	const { center, w, d, shape, visualHeight } = prism;
	const cx = center.x;
	const cy = center.y;
	const pad = 2.0;

	if (shape === "cylinder") {
		const rx = Number((w * 0.88).toFixed(2));
		const ry = Number((d * 0.88).toFixed(2));
		const rxPad = Number((rx + pad).toFixed(2));
		const ryPad = Number((ry + pad).toFixed(2));
		const cylH = visualHeight;
		if (side === "se") {
			return `M ${cx} ${cy + ry} A ${rxPad} ${ryPad} 0 0 0 ${cx + rxPad} ${cy} L ${cx + rxPad} ${cy + cylH + pad} A ${rxPad} ${ryPad} 0 0 1 ${cx} ${cy + ry + cylH + pad} Z`;
		}
		return `M ${cx - rxPad} ${cy} A ${rxPad} ${ryPad} 0 0 0 ${cx} ${cy + ry} L ${cx} ${cy + ry + cylH + pad} A ${rxPad} ${ryPad} 0 0 1 ${cx - rxPad} ${cy + cylH + pad} Z`;
	}

	if (side === "se") {
		return `M ${cx} ${cy + d} L ${cx + w + pad} ${cy} L ${cx + w + pad} ${cy + visualHeight + pad} L ${cx} ${cy + d + visualHeight + pad} Z`;
	}
	return `M ${cx - w - pad} ${cy} L ${cx} ${cy + d} L ${cx} ${cy + d + visualHeight + pad} L ${cx - w - pad} ${cy + visualHeight + pad} Z`;
}

export function resolveStageIndex(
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

export function getNodeStatus(stage: AxonStage, nodeId: string): AxonNodeStatus {
	if (stage.destroyedNodes?.includes(nodeId)) return "destroyed";
	if (stage.dangerNodes?.includes(nodeId)) return "danger";
	if (stage.activeNodes.includes(nodeId)) return "active";
	if (stage.legacyNodes?.includes(nodeId)) return "legacy";
	if (stage.standbyNodes?.includes(nodeId)) return "standby";
	return "hidden";
}

export function isLiveStatus(status: AxonNodeStatus): boolean {
	return (
		status === "active" ||
		status === "danger" ||
		status === "standby" ||
		status === "legacy"
	);
}

export function resolveEffectivePalette(
	node: AxonNode,
	status: AxonNodeStatus,
	customPalettes?: Record<string, Partial<RisographPalette>>,
): RisographPalette {
	if (status === "danger") {
		return resolvePalette("danger", customPalettes);
	}
	if (status === "standby" || status === "legacy") {
		return resolvePalette("standby", customPalettes);
	}
	return resolvePalette(node.palette, customPalettes);
}

export function getStageTone(
	stage: AxonStage,
): "danger" | "good" | "accent" | "ink" {
	if (
		(stage.dangerNodes && stage.dangerNodes.length > 0) ||
		(stage.rings &&
			Object.values(stage.rings).some(
				(r) => r.status === "danger" || r.status === "rollback",
			))
	) {
		return "danger";
	}
	if (stage.metrics?.some((m) => m.tone === "good")) {
		return "good";
	}
	return "accent";
}

export function resolvePipeColor(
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

export function isoDiamondPoint(
	cx: number,
	cy: number,
	w: number,
	d: number,
	u: number,
	v: number,
): IsoPoint {
	return {
		x: Number((cx + (u - v) * w).toFixed(2)),
		y: Number((cy + (u + v - 1) * d).toFixed(2)),
	};
}

export function buildIsoBoxPaths(
	cx: number,
	cy: number,
	w: number,
	d: number,
	h: number,
): { top: string; left: string; right: string } {
	return {
		top: `M ${cx} ${cy - d} L ${cx + w} ${cy} L ${cx} ${cy + d} L ${cx - w} ${cy} Z`,
		left: `M ${cx - w} ${cy} L ${cx} ${cy + d} L ${cx} ${cy + d + h} L ${cx - w} ${cy + h} Z`,
		right: `M ${cx} ${cy + d} L ${cx + w} ${cy} L ${cx + w} ${cy + h} L ${cx} ${cy + d + h} Z`,
	};
}

export function getClusterSubCubeLayout(
	count: AxonShapeCount,
	w: number,
	d: number,
): { subW: number; subD: number; subH: number; uv: Array<[number, number]> } {
	if (count === 2) {
		return {
			subW: Number((w * 0.19).toFixed(2)),
			subD: Number((d * 0.19).toFixed(2)),
			subH: 11,
			uv: [
				[0.3, 0.5],
				[0.5, 0.3],
			],
		};
	}
	if (count === 4) {
		return {
			subW: Number((w * 0.155).toFixed(2)),
			subD: Number((d * 0.155).toFixed(2)),
			subH: 10,
			uv: [
				[0.24, 0.24],
				[0.24, 0.48],
				[0.48, 0.24],
				[0.42, 0.42],
			],
		};
	}
	return {
		subW: Number((w * 0.175).toFixed(2)),
		subD: Number((d * 0.175).toFixed(2)),
		subH: 11,
		uv: [
			[0.27, 0.27],
			[0.28, 0.5],
			[0.5, 0.28],
		],
	};
}

export interface DestroyShardSpec {
	points: string;
	fillKey: "top" | "left" | "right";
	dx: number;
	dy: number;
	rot: number;
	delayMs: number;
}

export function buildDestroyShards(
	cx: number,
	cy: number,
	w: number,
	d: number,
	h: number,
): DestroyShardSpec[] {
	const sw = Number((w * 0.42).toFixed(1));
	const sd = Number((d * 0.42).toFixed(1));
	const sh = Number((Math.min(h, 30) * 0.52).toFixed(1));
	return [
		{
			points: `${cx - sw * 0.9},${cy - sd * 0.2} ${cx - sw * 0.1},${cy - sd * 0.95} ${cx + sw * 0.25},${cy - sd * 0.25} ${cx - sw * 0.4},${cy + sd * 0.15}`,
			fillKey: "top",
			dx: -24,
			dy: -34,
			rot: -18,
			delayMs: 0,
		},
		{
			points: `${cx + sw * 0.05},${cy - sd * 0.9} ${cx + sw * 0.95},${cy - sd * 0.15} ${cx + sw * 0.35},${cy + sd * 0.2} ${cx - sw * 0.08},${cy - sd * 0.25}`,
			fillKey: "top",
			dx: 26,
			dy: -30,
			rot: 22,
			delayMs: 22,
		},
		{
			points: `${cx - sw * 0.85},${cy + sd * 0.1} ${cx - sw * 0.12},${cy + sd * 0.65} ${cx - sw * 0.12},${cy + sd * 0.65 + sh} ${cx - sw * 0.85},${cy + sd * 0.1 + sh}`,
			fillKey: "left",
			dx: -32,
			dy: 8,
			rot: -26,
			delayMs: 14,
		},
		{
			points: `${cx + sw * 0.1},${cy + sd * 0.62} ${cx + sw * 0.88},${cy + sd * 0.08} ${cx + sw * 0.88},${cy + sd * 0.08 + sh} ${cx + sw * 0.1},${cy + sd * 0.62 + sh}`,
			fillKey: "right",
			dx: 32,
			dy: 10,
			rot: 24,
			delayMs: 18,
		},
		{
			points: `${cx - sw * 0.32},${cy + sd * 0.05} ${cx + sw * 0.32},${cy + sd * 0.05} ${cx},${cy + sd * 0.82}`,
			fillKey: "top",
			dx: 0,
			dy: -42,
			rot: 14,
			delayMs: 32,
		},
		{
			points: `${cx - sw * 0.22},${cy + sd * 0.52} ${cx + sw * 0.22},${cy + sd * 0.52} ${cx + sw * 0.12},${cy + sd * 0.52 + sh * 0.9} ${cx - sw * 0.18},${cy + sd * 0.52 + sh * 0.9}`,
			fillKey: "left",
			dx: -10,
			dy: 24,
			rot: -15,
			delayMs: 36,
		},
	];
}

export function computeStableViewBox(
	spec: AxonSpec,
	prismMap: Map<string, PrismGeometry>,
	allPrisms: PrismGeometry[],
): AxonViewBoxObject {
	const resolvedNodes =
		allPrisms.length > 0 ? allPrisms.map((p) => p.node) : spec.nodes;
	const base = resolveViewBox(spec.viewBox, resolvedNodes, spec.rings);
	if (spec.viewBox) return base;

	const extraRects: AxonRect[] = [];
	const zonePlates: ZonePlateGeometry[] = resolveZonePlates(
		spec.zones,
		prismMap,
		allPrisms,
	);
	const ringGeoms: RingGeometry[] = resolveRingGeometries(
		spec.rings,
		allPrisms,
		spec.stages,
	);
	const floorLabelObstacles: AxonRect[] = [];
	for (const plate of zonePlates) {
		extraRects.push(plate.boundsRect, plate.labelPlacement.rect);
		floorLabelObstacles.push(plate.labelPlacement.rect);
	}
	for (const ringGeom of ringGeoms) {
		extraRects.push(ringGeom.boundsRect, ringGeom.labelPlacement.rect);
		floorLabelObstacles.push(ringGeom.labelPlacement.rect);
	}

	const staticRoutes = new Map<string, PipeRouteGeometry>();
	for (const pipe of spec.pipes) {
		const fromPrism = prismMap.get(pipe.from);
		const toPrism = prismMap.get(pipe.to);
		if (!fromPrism || !toPrism) continue;
		const r = computePipeRoute(pipe, fromPrism, toPrism, allPrisms);
		staticRoutes.set(pipe.id, r);
		if (pipe.kind === "redirect" || isPacketTransport(pipe.transport)) {
			for (const t of [0.25, 0.5, 0.75]) {
				const pt = samplePipeRoute(r, t).point;
				extraRects.push({
					x: pt.x - 16,
					y: pt.y - 16,
					width: 32,
					height: 32,
				});
			}
		}
	}
	const staticLabels = resolvePipeLabelPlacements(
		spec.pipes,
		staticRoutes,
		allPrisms,
		floorLabelObstacles,
	);
	for (const placement of staticLabels.values()) {
		extraRects.push(placement.rect);
	}
	return expandViewBoxForRects(base, extraRects, 18);
}

export interface ResolvedZoneColors {
	fill: string;
	lip: string;
	stroke: string;
	labelBg: string;
	labelText: string;
	labelBorder: string;
	fillOpacity: number;
	lipOpacity: number;
}

export function resolveZoneColors(
	zone: AxonZone,
	customPalettes: Record<string, Partial<RisographPalette>> | undefined,
	themeName: ResolvedAxonTheme["name"],
): ResolvedZoneColors {
	if (themeName === "print") {
		return {
			fill: "#111111",
			lip: "#111111",
			stroke: "#111111",
			labelBg: "#FFFFFF",
			labelText: "#111111",
			labelBorder: "#111111",
			fillOpacity: 0.045,
			lipOpacity: 0.12,
		};
	}

	const pal = resolvePalette(zone.palette ?? "ink", customPalettes);
	const accent = zone.color ?? (zone.palette ? pal.tagBg : "#3D5163");
	const fill = zone.color ?? (zone.palette ? pal.left : "#3D5163");

	if (themeName === "dark") {
		return {
			fill,
			lip: accent,
			stroke: zone.color ?? (zone.palette ? pal.left : "#64748B"),
			labelBg: "#1A1F2B",
			labelText: zone.color ?? (zone.palette ? pal.left : "#E2E8F0"),
			labelBorder: zone.color ?? (zone.palette ? pal.left : "#64748B"),
			fillOpacity: 0.14,
			lipOpacity: 0.24,
		};
	}

	return {
		fill,
		lip: accent,
		stroke: accent,
		labelBg: zone.color ? "#FFFFFF" : pal.tagBg,
		labelText: zone.color ? zone.color : pal.tagText,
		labelBorder: zone.color ? zone.color : "#1E120D",
		fillOpacity: 0.13,
		lipOpacity: 0.22,
	};
}

export interface ResolvedRingState {
	status: AxonRingStatus;
	trafficPercent: number | undefined;
	badgeText: string;
	colorOverride?: string;
}

export interface ResolvedRingColors {
	bandFill: string;
	bandOpacity: number;
	wedgeFill: string;
	wedgeOpacity: number;
	rimStroke: string;
	arcStroke: string;
	sonarStroke: string;
	pillBg: string;
	pillBorder: string;
	pillText: string;
	badgeBg: string;
	badgeText: string;
	anchorFill: string;
}

const RING_STATUS_LABELS: Record<AxonRingStatus, string> = {
	active: "Active",
	canary: "Canary",
	promoting: "Promoting",
	standby: "Standby",
	danger: "Alert",
	rollback: "Rollback",
	gated: "Gated",
};

export function formatRingStatusLabel(status: AxonRingStatus): string {
	return RING_STATUS_LABELS[status];
}

export function formatRingBadgeText(
	status: AxonRingStatus,
	trafficPercent: number | undefined,
	badgeOverride?: string,
): string {
	if (badgeOverride && badgeOverride.trim().length > 0) {
		return badgeOverride.trim();
	}
	if (trafficPercent !== undefined && Number.isFinite(trafficPercent)) {
		const pct = Math.round(Math.max(0, Math.min(100, trafficPercent)));
		if (status === "canary") return `${pct}% CANARY`;
		if (status === "promoting") return `${pct}% ROLLOUT`;
		if (status === "rollback") return `${pct}% ROLLBACK`;
		if (status === "danger") return `${pct}% ALERT`;
		return `${pct}%`;
	}
	return status.toUpperCase();
}

export function resolveRingStageState(
	ring: AxonRing,
	stage: AxonStage,
): ResolvedRingState {
	const override: AxonRingStageState | undefined = stage.rings?.[ring.id];
	const trafficPercent = override?.trafficPercent ?? ring.trafficPercent;
	const status: AxonRingStatus =
		override?.status ??
		(trafficPercent !== undefined && trafficPercent >= 100
			? "active"
			: trafficPercent !== undefined && trafficPercent > 0
				? "canary"
				: "standby");
	const badgeText = formatRingBadgeText(status, trafficPercent, override?.badge);
	return {
		status,
		trafficPercent,
		badgeText,
		colorOverride: override?.color ?? ring.color,
	};
}

/**
 * Resolves WCAG AA (>= 4.5:1) colors for a deployment ring band, traffic-split
 * rim arc, sonar pulse, and callout pill across `light`, `dark`, and `print`.
 */
export function resolveRingColors(
	ring: AxonRing,
	state: ResolvedRingState,
	customPalettes: Record<string, Partial<RisographPalette>> | undefined,
	themeName: ResolvedAxonTheme["name"],
): ResolvedRingColors {
	if (themeName === "print") {
		const isMuted = state.status === "gated" || state.status === "standby";
		return {
			bandFill: "#111111",
			bandOpacity: isMuted ? 0.03 : 0.07,
			wedgeFill: "#111111",
			wedgeOpacity: isMuted ? 0.06 : 0.14,
			rimStroke: isMuted ? "#555555" : "#111111",
			arcStroke: "#111111",
			sonarStroke: "#111111",
			pillBg: "#FFFFFF",
			pillBorder: "#111111",
			pillText: "#111111",
			badgeBg: isMuted ? "#E8E8E8" : "#111111",
			badgeText: isMuted ? "#111111" : "#FFFFFF",
			anchorFill: "#111111",
		};
	}

	const isDark = themeName === "dark";
	const customColor = state.colorOverride;
	const pal = ring.palette
		? resolvePalette(ring.palette, customPalettes)
		: undefined;

	// Status-driven semantic palettes engineered for >= 4.5:1 WCAG AA contrast
	let base: ResolvedRingColors;
	switch (state.status) {
		case "active":
			base = isDark
				? {
						bandFill: "#10B981",
						bandOpacity: 0.11,
						wedgeFill: "#10B981",
						wedgeOpacity: 0.2,
						rimStroke: "#34D399",
						arcStroke: "#34D399",
						sonarStroke: "#34D399",
						pillBg: "#131C24",
						pillBorder: "#34D399",
						pillText: "#ECFDF5",
						badgeBg: "#065F46",
						badgeText: "#ECFDF5",
						anchorFill: "#34D399",
					}
				: {
						bandFill: "#14804A",
						bandOpacity: 0.09,
						wedgeFill: "#14804A",
						wedgeOpacity: 0.16,
						rimStroke: "#0F6B3E",
						arcStroke: "#0F6B3E",
						sonarStroke: "#14804A",
						pillBg: "#FFFDF2",
						pillBorder: "#0F6B3E",
						pillText: "#0B4F2E",
						badgeBg: "#0F6B3E",
						badgeText: "#FFFFFF",
						anchorFill: "#0F6B3E",
					};
			break;
		case "canary":
			base = isDark
				? {
						bandFill: "#F59E0B",
						bandOpacity: 0.12,
						wedgeFill: "#F59E0B",
						wedgeOpacity: 0.24,
						rimStroke: "#FBBF24",
						arcStroke: "#FBBF24",
						sonarStroke: "#FBBF24",
						pillBg: "#1F1B14",
						pillBorder: "#FBBF24",
						pillText: "#FEF3C7",
						badgeBg: "#92400E",
						badgeText: "#FEF3C7",
						anchorFill: "#FBBF24",
					}
				: {
						bandFill: "#D97706",
						bandOpacity: 0.09,
						wedgeFill: "#D97706",
						wedgeOpacity: 0.19,
						rimStroke: "#B45309",
						arcStroke: "#B45309",
						sonarStroke: "#D97706",
						pillBg: "#FFFDF2",
						pillBorder: "#B45309",
						pillText: "#78350F",
						badgeBg: "#92400E",
						badgeText: "#FFFFFF",
						anchorFill: "#B45309",
					};
			break;
		case "promoting":
			base = isDark
				? {
						bandFill: "#3B82F6",
						bandOpacity: 0.12,
						wedgeFill: "#3B82F6",
						wedgeOpacity: 0.24,
						rimStroke: "#60A5FA",
						arcStroke: "#60A5FA",
						sonarStroke: "#60A5FA",
						pillBg: "#141D2E",
						pillBorder: "#60A5FA",
						pillText: "#EFF6FF",
						badgeBg: "#1E40AF",
						badgeText: "#EFF6FF",
						anchorFill: "#60A5FA",
					}
				: {
						bandFill: "#2563EB",
						bandOpacity: 0.09,
						wedgeFill: "#2563EB",
						wedgeOpacity: 0.18,
						rimStroke: "#1D4ED8",
						arcStroke: "#1D4ED8",
						sonarStroke: "#2563EB",
						pillBg: "#FFFDF2",
						pillBorder: "#1D4ED8",
						pillText: "#1E3A8A",
						badgeBg: "#1D4ED8",
						badgeText: "#FFFFFF",
						anchorFill: "#1D4ED8",
					};
			break;
		case "rollback":
		case "danger":
			base = isDark
				? {
						bandFill: "#EF4444",
						bandOpacity: 0.13,
						wedgeFill: "#EF4444",
						wedgeOpacity: 0.24,
						rimStroke: "#F87171",
						arcStroke: "#F87171",
						sonarStroke: "#F87171",
						pillBg: "#241518",
						pillBorder: "#F87171",
						pillText: "#FEF2F2",
						badgeBg: "#991B1B",
						badgeText: "#FEF2F2",
						anchorFill: "#F87171",
					}
				: {
						bandFill: "#DC2626",
						bandOpacity: 0.09,
						wedgeFill: "#DC2626",
						wedgeOpacity: 0.19,
						rimStroke: "#B91C1C",
						arcStroke: "#B91C1C",
						sonarStroke: "#DC2626",
						pillBg: "#FFFDF2",
						pillBorder: "#B91C1C",
						pillText: "#7F1D1D",
						badgeBg: "#B91C1C",
						badgeText: "#FFFFFF",
						anchorFill: "#B91C1C",
					};
			break;
		case "gated":
			base = isDark
				? {
						bandFill: "#64748B",
						bandOpacity: 0.07,
						wedgeFill: "#94A3B8",
						wedgeOpacity: 0.14,
						rimStroke: "#94A3B8",
						arcStroke: "#94A3B8",
						sonarStroke: "#94A3B8",
						pillBg: "#1A1F2B",
						pillBorder: "#64748B",
						pillText: "#E2E8F0",
						badgeBg: "#334155",
						badgeText: "#F1F5F9",
						anchorFill: "#94A3B8",
					}
				: {
						bandFill: "#64748B",
						bandOpacity: 0.06,
						wedgeFill: "#64748B",
						wedgeOpacity: 0.12,
						rimStroke: "#5B5268",
						arcStroke: "#5B5268",
						sonarStroke: "#5B5268",
						pillBg: "#FFFDF2",
						pillBorder: "#5B5268",
						pillText: "#2E2738",
						badgeBg: "#475569",
						badgeText: "#FFFFFF",
						anchorFill: "#5B5268",
					};
			break;
		case "standby":
		default:
			base = isDark
				? {
						bandFill: "#475569",
						bandOpacity: 0.06,
						wedgeFill: "#64748B",
						wedgeOpacity: 0.12,
						rimStroke: "#64748B",
						arcStroke: "#94A3B8",
						sonarStroke: "#64748B",
						pillBg: "#1A1F2B",
						pillBorder: "#64748B",
						pillText: "#CBD5E1",
						badgeBg: "#334155",
						badgeText: "#E2E8F0",
						anchorFill: "#64748B",
					}
				: {
						bandFill: "#78716C",
						bandOpacity: 0.055,
						wedgeFill: "#78716C",
						wedgeOpacity: 0.12,
						rimStroke: "#6B5D54",
						arcStroke: "#6B5D54",
						sonarStroke: "#6B5D54",
						pillBg: "#FFFDF2",
						pillBorder: "#6B5D54",
						pillText: "#3F352E",
						badgeBg: "#57534E",
						badgeText: "#FFFFFF",
						anchorFill: "#6B5D54",
					};
			break;
	}

	if (customColor) {
		return {
			...base,
			bandFill: customColor,
			wedgeFill: customColor,
			rimStroke: customColor,
			arcStroke: customColor,
			sonarStroke: customColor,
			pillBorder: customColor,
			anchorFill: customColor,
		};
	}

	// Optional palette harmonization when ring is active and no explicit stage color override exists
	if (pal && state.status === "active") {
		const accent = isDark ? pal.left : pal.tagBg;
		return {
			...base,
			bandFill: pal.left,
			wedgeFill: pal.left,
			rimStroke: accent,
			arcStroke: accent,
			sonarStroke: accent,
			pillBorder: accent,
			anchorFill: accent,
		};
	}

	return base;
}

export function formatRingAnnouncement(
	ring: AxonRing,
	state: ResolvedRingState,
	pinned: boolean,
): string {
	const parts: string[] = [];
	const tags = [
		formatRingStatusLabel(state.status),
		state.trafficPercent !== undefined
			? `${Math.round(state.trafficPercent)}% traffic`
			: "",
		pinned ? "Pinned" : "",
	].filter(Boolean);
	parts.push(
		tags.length > 0 ? `${ring.label} (${tags.join(", ")})` : ring.label,
	);
	if (ring.details) {
		parts.push(ring.details);
	} else if (ring.subtitle) {
		parts.push(ring.subtitle);
	}
	return parts.join(". ");
}

export function resolveShadowFlood(resolvedTheme: ResolvedAxonTheme): {
	color: string;
	opacity: number;
} {
	const color =
		resolvedTheme.name === "light"
			? "#1E120D"
			: resolvedTheme.name === "dark"
				? "#02040A"
				: resolvedTheme.name === "print"
					? "#111111"
					: resolvedTheme.tokens.shadow;
	const opacity =
		resolvedTheme.name === "light"
			? 0.22
			: resolvedTheme.name === "dark"
				? 0.65
				: resolvedTheme.name === "print"
					? 0.14
					: /^rgba?\(|^hsla?\(/i.test(resolvedTheme.tokens.shadow)
						? 1
						: 0.28;
	return { color, opacity };
}

export function formatStageAnnouncement(
	stage: AxonStage,
	index: number,
	total: number,
): string {
	return `Stage ${index + 1} of ${total}: ${stage.label} — ${stage.headline}`;
}

export function formatNodeAnnouncement(
	node: AxonNode,
	status: AxonNodeStatus,
	pinned: boolean,
): string {
	const parts: string[] = [];
	const statusTag =
		status === "destroyed"
			? "Decommissioned"
			: status === "legacy"
				? "Legacy"
				: status === "danger"
					? "Alert"
					: status === "standby"
						? "Standby"
						: "";
	const headerTags = [statusTag, pinned ? "Pinned" : ""].filter(Boolean);
	const titlePart =
		headerTags.length > 0
			? `${node.title} (${headerTags.join(", ")})`
			: node.title;
	parts.push(titlePart);

	if (node.details) {
		parts.push(node.details);
	} else if (node.subtitle) {
		parts.push(node.subtitle);
	}

	if (node.metrics) {
		const entries = Object.entries(node.metrics);
		if (entries.length > 0) {
			parts.push(entries.map(([k, v]) => `${k}: ${v}`).join(", "));
		}
	}

	return parts.join(". ");
}
