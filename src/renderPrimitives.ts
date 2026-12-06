import {
	type AxonPortSide,
	type AxonRect,
	type IsoPoint,
	type PipeRouteGeometry,
	type PrismGeometry,
	type ZonePlateGeometry,
	computePipeRoute,
	expandViewBoxForRects,
	resolvePipeLabelPlacements,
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
	if (stage.dangerNodes && stage.dangerNodes.length > 0) {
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
	const base = resolveViewBox(spec.viewBox, spec.nodes);
	if (spec.viewBox) return base;

	const extraRects: AxonRect[] = [];
	const zonePlates: ZonePlateGeometry[] = resolveZonePlates(
		spec.zones,
		prismMap,
		allPrisms,
	);
	const zoneLabelObstacles: AxonRect[] = [];
	for (const plate of zonePlates) {
		extraRects.push(plate.boundsRect, plate.labelPlacement.rect);
		zoneLabelObstacles.push(plate.labelPlacement.rect);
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
		zoneLabelObstacles,
	);
	for (const placement of staticLabels.values()) {
		extraRects.push(placement.rect);
	}
	return expandViewBoxForRects(base, extraRects, 28);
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
