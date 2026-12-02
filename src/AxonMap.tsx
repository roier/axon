import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
	getAnimationCssVars,
	resolveAnimationConfig,
} from "./animations.js";
import {
	type AxonPortSide,
	type AxonRect,
	type IsoPoint,
	type PipeLabelPlacement,
	type PipeRouteGeometry,
	type PrismGeometry,
	computePipeRoute,
	computePrismGeometry,
	computeShapeMetrics,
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
	AxonDestroyEffect,
	AxonMapProps,
	AxonNode,
	AxonNodeStatus,
	AxonPipe,
	AxonPipeTransport,
	AxonShapeCount,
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

function isFrontFaceSide(side: AxonPortSide | "rim"): side is "se" | "sw" {
	return side === "se" || side === "sw";
}

/**
 * Builds an SVG clip path matching a prism's visible front wall (`se` or `sw`),
 * expanded slightly (+1.1px) along the outer border so pipes emerging from or
 * entering the exact face center cross the front wall and outer prism stroke
 * cleanly without any gap or double-alpha overlap on the paper background.
 */
function buildFrontFaceClipPath(
	prism: PrismGeometry,
	side: "se" | "sw",
): string {
	const { center, w, d, shape, visualHeight } = prism;
	const cx = center.x;
	const cy = center.y;
	const pad = 1.1;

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
	role,
	active = true,
}: {
	pt: IsoPoint;
	color: string;
	role: "origin" | "destination";
	active?: boolean;
}) {
	const isOrigin = role === "origin";
	const outerR = active ? (isOrigin ? 5.2 : 4.9) : 3.6;
	const ringR = active ? (isOrigin ? 4.2 : 4.0) : 3.0;
	const coreR = active ? (isOrigin ? 2.1 : 1.45) : 1.1;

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
			<circle cx={pt.x} cy={pt.y} r={coreR} fill={color} />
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
	if (stage.destroyedNodes?.includes(nodeId)) return "destroyed";
	if (stage.dangerNodes?.includes(nodeId)) return "danger";
	if (stage.activeNodes.includes(nodeId)) return "active";
	if (stage.legacyNodes?.includes(nodeId)) return "legacy";
	if (stage.standbyNodes?.includes(nodeId)) return "standby";
	return "hidden";
}

function isLiveStatus(status: AxonNodeStatus): boolean {
	return (
		status === "active" ||
		status === "danger" ||
		status === "standby" ||
		status === "legacy"
	);
}

function resolveEffectivePalette(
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

function isoDiamondPoint(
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

function buildIsoBoxPaths(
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

function getClusterSubCubeLayout(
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

interface DestroyShardSpec {
	points: string;
	fillKey: "top" | "left" | "right";
	dx: number;
	dy: number;
	rot: number;
	delayMs: number;
}

function buildDestroyShards(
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
	highlighted,
	dimmed,
	entering,
	deprecating,
	destroyingPalette,
	destroySeq,
	destroyEffect,
	enterDelayMs,
	interactive,
	shadowFilterId,
	shadowActiveFilterId,
	legacyHatchPatternId,
	onHover,
	onSelect,
}: {
	prism: PrismGeometry;
	palette: RisographPalette;
	status: AxonNodeStatus;
	highlighted: boolean;
	dimmed: boolean;
	entering: boolean;
	deprecating: boolean;
	destroyingPalette: RisographPalette | null;
	destroySeq: number;
	destroyEffect: AxonDestroyEffect;
	enterDelayMs: number;
	interactive: boolean;
	shadowFilterId: string;
	shadowActiveFilterId: string;
	legacyHatchPatternId: string;
	onHover: (id: string | null) => void;
	onSelect: (prism: PrismGeometry) => void;
}) {
	const { node, center, w, d, shape, visualHeight, topLift } = prism;
	const cx = center.x;
	const cy = center.y;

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

	const badgeY =
		shape === "cylinder"
			? cy - d * 0.88 - 16
			: cy - d - topLift - 16;
	const titleY = shape === "cluster" ? cy + d * 0.44 : cy + 4;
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

	const ghostBaseY = cy + visualHeight;
	const ghostDiamond = `M ${cx} ${ghostBaseY - d} L ${cx + w} ${ghostBaseY} L ${cx} ${ghostBaseY + d} L ${cx - w} ${ghostBaseY} Z`;
	const destroyShards =
		destroyingPalette && destroyEffect === "shatter"
			? buildDestroyShards(cx, cy, w, d, visualHeight)
			: [];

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
					aria-label={`${node.title} — Decommissioned`}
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
		>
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
						{node.badge ? (
							<g transform={`translate(${cx}, ${badgeY})`}>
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

	// Track node lifecycle transitions across stages: drop-in, active->legacy settle, and visible->destroyed shatter
	const prevNodeStatusRef = useRef<Map<string, AxonNodeStatus> | null>(null);
	const prevStageIdRef = useRef<string>(currentStage.id);
	const [enteringNodeIds, setEnteringNodeIds] = useState<Set<string>>(
		() => new Set(),
	);
	const [deprecatingNodeIds, setDeprecatingNodeIds] = useState<Set<string>>(
		() => new Set(),
	);
	const [destroyingNodes, setDestroyingNodes] = useState<
		Map<string, { seq: number; palette: RisographPalette }>
	>(() => new Map());
	const destroySeqRef = useRef<number>(0);

	const visibleNodeSet = useMemo(() => {
		const set = new Set<string>(currentStage.activeNodes);
		for (const id of currentStage.standbyNodes ?? []) set.add(id);
		for (const id of currentStage.legacyNodes ?? []) set.add(id);
		for (const id of currentStage.dangerNodes ?? []) set.add(id);
		return set;
	}, [currentStage]);

	useEffect(() => {
		const nextStatuses = new Map<string, AxonNodeStatus>();
		for (const node of spec.nodes) {
			nextStatuses.set(node.id, getNodeStatus(currentStage, node.id));
		}

		if (prevNodeStatusRef.current === null) {
			prevNodeStatusRef.current = nextStatuses;
			prevStageIdRef.current = currentStage.id;
			return;
		}

		if (prevStageIdRef.current !== currentStage.id) {
			const prevStatuses = prevNodeStatusRef.current;
			const newlyEntered = new Set<string>();
			const newlyDeprecating = new Set<string>();
			const newlyDestroying = new Map<
				string,
				{ seq: number; palette: RisographPalette }
			>();

			for (const node of spec.nodes) {
				const prevStatus = prevStatuses.get(node.id) ?? "hidden";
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
					destroySeqRef.current += 1;
					newlyDestroying.set(node.id, {
						seq: destroySeqRef.current,
						palette: resolveEffectivePalette(node, prevStatus, spec.palettes),
					});
				}
			}

			setEnteringNodeIds(newlyEntered);
			setDeprecatingNodeIds(newlyDeprecating);
			setDestroyingNodes(newlyDestroying);

			prevNodeStatusRef.current = nextStatuses;
			prevStageIdRef.current = currentStage.id;

			const timers: number[] = [];
			if (newlyDeprecating.size > 0) {
				timers.push(
					window.setTimeout(() => {
						setDeprecatingNodeIds(new Set());
					}, 520),
				);
			}
			if (newlyDestroying.size > 0) {
				timers.push(
					window.setTimeout(
						() => {
							setDestroyingNodes(new Map());
						},
						Math.max(260, resolvedAnimation.destroyDurationMs + 100),
					),
				);
			}
			if (timers.length > 0) {
				return () => {
					for (const t of timers) window.clearTimeout(t);
				};
			}
		}
		return undefined;
	}, [
		currentStage,
		resolvedAnimation.destroyDurationMs,
		resolvedAnimation.enabled,
		spec.nodes,
		spec.palettes,
	]);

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
		? resolveEffectivePalette(
				inspectedNode,
				getNodeStatus(currentStage, inspectedNode.id),
				spec.palettes,
			)
		: null;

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
	}, [interactive, inspectedNode?.id, selectedNodeId]);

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
	const gridPatternId = `${svgPrefix}_grid`;
	const gridGradId = `${svgPrefix}_grid_grad`;
	const gridMaskId = `${svgPrefix}_grid_mask`;
	const legacyHatchPatternId = `${svgPrefix}_legacy_hatch`;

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
			<>
				{/* Crisp paper casing on visible front walls keeps color-matched pipes razor-sharp */}
				{withPaperCasing ? (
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
				) : null}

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

				{/* Periodic Risograph data spheres for UDP/packet transport */}
				{isPacket && isActive ? (
					<g className="axon-udp-layer" aria-hidden="true">
						{isAnimated ? (
							<>
								{Array.from({ length: packetCount }, (_, idx) => {
									const beginSec = `${((idx * staggerMs) / 1000).toFixed(3)}s`;
									return (
										<g key={`${keyPrefix}-pkt-${idx}`}>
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
										</g>
									);
								})}
								{/* Static reduced-motion fallback dot revealed via CSS media query */}
								{!withPaperCasing ? (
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
								) : null}
							</>
						) : !withPaperCasing ? (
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
						) : null}
					</g>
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
		const isPacket = isPacketTransport(pipe.transport);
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
				data-transport={isPacket ? "udp" : "tcp"}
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

				{/* Rear-face UDP arrival pulse stays behind prism silhouette */}
				{!isFrontFaceSide(route.endSocket.side)
					? renderUdpArrivalPulse(pipe, route, strokeColor, isActive, isAnimated)
					: null}
			</g>
		);
	};

	const renderPipePorts = (pipe: AxonPipe) => {
		const fromPrism = prismMap.get(pipe.from);
		const route = pipeRoutes.get(pipe.id);
		if (!fromPrism || !route) return null;

		const startIsFront = isFrontFaceSide(route.startSocket.side);
		const endIsFront = isFrontFaceSide(route.endSocket.side);
		if (!startIsFront && !endIsFront) return null;

		const isActive = activePipeSet.has(pipe.id);
		const isDimmed =
			isActive &&
			spotlightNodeId !== null &&
			pipe.from !== spotlightNodeId &&
			pipe.to !== spotlightNodeId;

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
				{/* Front-wall clipped overlay so pipes exit the dead-center of visible front walls cleanly */}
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
							true,
						)}
					</g>
				) : null}

				{/* Front-wall clipped overlay for reverse/incoming pipes entering a visible front face */}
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
							true,
						)}
					</g>
				) : null}

				{/* Origin circular port socket mounted dead-center ONLY on visible front faces (se / sw) */}
				{startIsFront ? (
					<PortSocket
						pt={route.startSocket.point}
						color={strokeColor}
						role="origin"
						active={isActive}
					/>
				) : null}

				{/* Foreground UDP arrival pulse ring on visible front faces (zero arrows) */}
				{endIsFront
					? renderUdpArrivalPulse(pipe, route, strokeColor, isActive, isAnimated)
					: null}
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

							{/* All pipes rendered behind prisms so rear-face (nw / ne) entries tuck naturally behind perspective */}
							<g className="axon-pipes-layer">
								{spec.pipes.map((pipe) => renderPipe(pipe))}
							</g>

							{/* Isometric prism nodes sorted back-to-front */}
							<g className="axon-nodes-layer">
								{sortedNodes.map((node, idx) => {
									const prism = prismMap.get(node.id);
									if (!prism) return null;
									const status = getNodeStatus(currentStage, node.id);
									const effectivePalette = resolveEffectivePalette(
										node,
										status,
										spec.palettes,
									);
									const destroyEntry = destroyingNodes.get(node.id);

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
											deprecating={
												resolvedAnimation.enabled &&
												deprecatingNodeIds.has(node.id)
											}
											destroyingPalette={destroyEntry?.palette ?? null}
											destroySeq={destroyEntry?.seq ?? 0}
											destroyEffect={resolvedAnimation.destroyEffect}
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
											legacyHatchPatternId={legacyHatchPatternId}
											onHover={handleNodeHover}
											onSelect={handleNodeSelect}
										/>
									);
								})}
							</g>

							{/* Dedicated foreground visible front-face (se / sw) exits & origin port sockets */}
							<g className="axon-ports-layer">
								{spec.pipes.map((pipe) => renderPipePorts(pipe))}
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
						style={
							dockMeasuredHeight
								? ({
										"--axon-dock-height": `${dockMeasuredHeight}px`,
									} as CSSProperties)
								: undefined
						}
						aria-live="polite"
						aria-label={
							inspectedNode
								? `Details for ${inspectedNode.title}`
								: "Node inspector"
						}
					>
						<div ref={dockInnerRef} className="axon-inspector-inner">
							<div
								key={inspectedNode ? inspectedNode.id : "idle"}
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
