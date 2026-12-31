import {
	type IsoPoint,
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
import { compute2DLayout } from "./geometry2d.js";
import { resolvePalette } from "./palettes.js";
import { parseAxonSpec } from "./parser.js";
import {
	resolve2DNodeColors,
	resolve2DPipeColor,
	resolve2DZoneColors,
} from "./render2dColors.js";
import {
	SVG_MONO_FONT,
	SVG_SANS_FONT,
	buildFrontFaceClipPath,
	buildIsoBoxPaths,
	computeStableViewBox,
	getClusterSubCubeLayout,
	getNodeStatus,
	isFrontFaceSide,
	isOverheadArcPipe,
	isPacketTransport,
	isoDiamondPoint,
	resolveEffectivePalette,
	resolvePipeColor,
	resolveRingColors,
	resolveRingStageState,
	resolveShadowFlood,
	resolveZoneColors,
} from "./renderPrimitives.js";
import { type ResolvedAxonTheme, resolveTheme } from "./themes.js";
import type {
	AxonNodeStatus,
	AxonPipe,
	AxonProjection,
	AxonSpec,
	AxonStage,
	AxonTheme,
	RisographPalette,
} from "./types.js";

export interface RenderStaticSvgOptions {
	/** Stage ID or 0-based index (default: 0) */
	stage?: string | number;
	/** Built-in theme preset ("light" | "dark" | "print") or custom theme tokens (overrides spec.theme) */
	theme?: AxonTheme;
	/** Rendering projection override ("iso" | "2d", overrides spec.projection) */
	projection?: AxonProjection;
	/** Explicit pixel width for the output SVG (height scales proportionally from viewBox) */
	width?: number;
	/** Deterministic prefix for SVG <defs> IDs (default: "axon") */
	idPrefix?: string;
	/** Prepend XML declaration header (default: false) */
	xmlDeclaration?: boolean;
}

function escapeXml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

function resolveStageStrict(
	stages: AxonStage[],
	selector: string | number | undefined,
): { stage: AxonStage; index: number } {
	if (stages.length === 0) {
		throw new Error("AxonSpec has no stages to render.");
	}
	if (selector === undefined) {
		return { stage: stages[0], index: 0 };
	}
	if (typeof selector === "number") {
		if (
			!Number.isInteger(selector) ||
			selector < 0 ||
			selector >= stages.length
		) {
			throw new Error(
				`Invalid stage index ${selector}. Expected an integer between 0 and ${stages.length - 1}.`,
			);
		}
		return { stage: stages[selector], index: selector };
	}

	const byId = stages.findIndex((s) => s.id === selector);
	if (byId >= 0) {
		return { stage: stages[byId], index: byId };
	}

	if (/^\d+$/.test(selector.trim())) {
		const numIdx = Number(selector.trim());
		if (numIdx >= 0 && numIdx < stages.length) {
			return { stage: stages[numIdx], index: numIdx };
		}
	}

	const available = stages.map((s) => s.id).join(", ");
	throw new Error(
		`Unknown stage "${selector}". Available stages: ${available}.`,
	);
}

function resolveThemeVisualTokens(resolvedTheme: ResolvedAxonTheme): {
	paper: string;
	surface: string;
	ink: string;
	muted: string;
	grid: string;
	gridOpacity: number;
	dotOpacity: number;
	prismStroke: string;
	accent: string;
} {
	if (resolvedTheme.name === "dark") {
		return {
			paper: "#12151C",
			surface: "#1A1F2B",
			ink: "#F1F5F9",
			muted: "#9AA6B8",
			grid: "#60A5FA",
			gridOpacity: 0.18,
			dotOpacity: 0.16,
			prismStroke: "#CBD5E1",
			accent: "#FF6B4A",
		};
	}
	if (resolvedTheme.name === "print") {
		return {
			paper: "#FFFFFF",
			surface: "#F6F6F6",
			ink: "#111111",
			muted: "#4A4A4A",
			grid: "#111111",
			gridOpacity: 0.12,
			dotOpacity: 0.1,
			prismStroke: "#111111",
			accent: "#111111",
		};
	}
	return {
		paper: resolvedTheme.tokens.paper,
		surface: resolvedTheme.tokens.surface,
		ink: resolvedTheme.tokens.ink,
		muted: resolvedTheme.tokens.inkMuted,
		grid: resolvedTheme.tokens.grid,
		gridOpacity: 0.17,
		dotOpacity: 0.11,
		prismStroke: resolvedTheme.tokens.ink,
		accent: resolvedTheme.tokens.accent,
	};
}

function renderPortSocketSvg(
	pt: IsoPoint,
	color: string,
	paperColor: string,
	prismStroke: string,
	role: "origin" | "destination" = "origin",
	includeCore = false,
): string {
	const isOrigin = role === "origin";
	const outerR = isOrigin ? "5.3" : "5.0";
	const ringR = isOrigin ? "4.2" : "4.0";
	const coreR = isOrigin ? "2.1" : "1.85";
	return [
		`<g class="axon-port-socket" data-port-role="${role}" aria-hidden="true">`,
		`<circle cx="${pt.x}" cy="${pt.y}" r="${outerR}" fill="${escapeXml(paperColor)}" stroke="${escapeXml(prismStroke)}" stroke-width="1.05"/>`,
		`<circle cx="${pt.x}" cy="${pt.y}" r="${ringR}" fill="${escapeXml(paperColor)}" stroke="${escapeXml(color)}" stroke-width="1.85"/>`,
		includeCore
			? `<circle cx="${pt.x}" cy="${pt.y}" r="${coreR}" fill="${escapeXml(color)}"/>`
			: "",
		`</g>`,
	].join("");
}

function renderPacketGlyphSvg(
	shape: "sphere" | "cube",
	escColor: string,
	escPrismStroke: string,
): string {
	if (shape === "cube") {
		const box = buildIsoBoxPaths(0, -1.8, 5.4, 2.7, 4.4);
		return (
			`<circle cx="0" cy="0" r="8.2" fill="${escColor}" opacity="0.2"/>` +
			`<path d="${box.left}" fill="${escColor}" fill-opacity="0.88" stroke="${escPrismStroke}" stroke-width="1.15" stroke-linejoin="round"/>` +
			`<path d="${box.right}" fill="${escColor}" stroke="${escPrismStroke}" stroke-width="1.15" stroke-linejoin="round"/>` +
			`<path d="${box.right}" fill="#1E120D" fill-opacity="0.24" stroke="none"/>` +
			`<path d="${box.top}" fill="#FFFFFF" stroke="${escPrismStroke}" stroke-width="1.15" stroke-linejoin="round"/>` +
			`<path d="${box.top}" fill="${escColor}" fill-opacity="0.34" stroke="none"/>`
		);
	}
	return (
		`<circle cx="0" cy="0" r="7.4" fill="${escColor}" opacity="0.22"/>` +
		`<circle cx="0" cy="0" r="4.5" fill="${escColor}" stroke="${escPrismStroke}" stroke-width="1.45"/>` +
		`<circle cx="-1.3" cy="-1.3" r="1.25" fill="#FFFFFF" opacity="0.78"/>`
	);
}

function renderShapeBodySvg(
	prism: PrismGeometry,
	palette: RisographPalette,
	strokeColor: string,
	highlighted: boolean,
	isLegacy: boolean,
	inkColor: string,
	shadowFilterId: string,
	shadowActiveFilterId: string,
	legacyHatchPatternId: string,
): string {
	const { center, w, d, h, shape, count, visualHeight } = prism;
	const cx = center.x;
	const cy = center.y;
	const sw = highlighted ? 2.1 : 1.75;
	const shadowFilter = highlighted
		? `url(#${shadowActiveFilterId})`
		: `url(#${shadowFilterId})`;
	const escStroke = escapeXml(strokeColor);
	const escInk = escapeXml(inkColor);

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

		return [
			`<g data-shape="cylinder">`,
			`<ellipse cx="${cx + 5}" cy="${cy + cylH + 2}" rx="${rx}" ry="${ry}" fill="${escInk}" filter="${shadowFilter}"/>`,
			`<ellipse cx="${cx}" cy="${cy + cylH + 1}" rx="${rx + 1}" ry="${ry + 0.8}" fill="${escInk}" opacity="0.16"/>`,
			`<path class="axon-face" d="${leftWall}" fill="${escapeXml(palette.left)}" stroke="none"/>`,
			`<path class="axon-face" d="${rightWall}" fill="${escapeXml(palette.right)}" stroke="none"/>`,
			`<path d="${groove1}" fill="none" stroke="${escStroke}" stroke-width="1.15" stroke-opacity="0.42"/>`,
			`<path d="${groove2}" fill="none" stroke="${escStroke}" stroke-width="1.15" stroke-opacity="0.34"/>`,
			`<path class="axon-face" d="${outerSilhouette}" fill="none" stroke="${escStroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
			`<ellipse class="axon-face axon-face-top" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${escapeXml(palette.top)}" stroke="${escStroke}" stroke-width="${sw}"/>`,
			isLegacy
				? `<ellipse class="axon-legacy-hatch" cx="${cx}" cy="${cy}" rx="${rx - 1}" ry="${ry - 0.8}" fill="url(#${legacyHatchPatternId})"/>`
				: "",
			`</g>`,
		].join("");
	}

	const floorShadow = `M ${cx + 5} ${cy + visualHeight - d + 2} L ${cx + w + 5} ${cy + visualHeight + 2} L ${cx + 5} ${cy + d + visualHeight + 2} L ${cx - w + 5} ${cy + visualHeight + 2} Z`;
	const aoContact = `M ${cx} ${cy + visualHeight - d + 1} L ${cx + w + 1} ${cy + visualHeight + 1} L ${cx} ${cy + d + visualHeight + 1.5} L ${cx - w - 1} ${cy + visualHeight + 1} Z`;

	if (shape === "stack") {
		const { slabH, slabGap } = computeShapeMetrics("stack", count, h);
		const stepY = slabH + slabGap;
		const tiers: string[] = [];

		for (let idx = 0; idx < count; idx += 1) {
			const tierIdx = count - 1 - idx;
			const wy = cy + tierIdx * stepY;
			const box = buildIsoBoxPaths(cx, wy, w, d, slabH);
			const tierSw = tierIdx === 0 ? sw : highlighted ? 1.85 : 1.55;
			const shadowW = Number((w * 0.86).toFixed(2));
			const shadowD = Number((d * 0.86).toFixed(2));
			const interShadow = `M ${cx} ${wy - shadowD} L ${cx + shadowW} ${wy} L ${cx} ${wy + shadowD} L ${cx - shadowW} ${wy} Z`;

			tiers.push(
				[
					`<g>`,
					`<path class="axon-face" d="${box.left}" fill="${escapeXml(palette.left)}" stroke="${escStroke}" stroke-width="${tierSw}" stroke-linejoin="round"/>`,
					`<path class="axon-face" d="${box.right}" fill="${escapeXml(palette.right)}" stroke="${escStroke}" stroke-width="${tierSw}" stroke-linejoin="round"/>`,
					`<path class="${tierIdx === 0 ? "axon-face axon-face-top" : "axon-face"}" d="${box.top}" fill="${escapeXml(palette.top)}" stroke="${escStroke}" stroke-width="${tierSw}" stroke-linejoin="round"/>`,
					tierIdx > 0
						? `<path d="${interShadow}" fill="${escInk}" opacity="0.14"/>`
						: "",
					tierIdx === 0 && isLegacy
						? `<path class="axon-legacy-hatch" d="${box.top}" fill="url(#${legacyHatchPatternId})"/>`
						: "",
					`</g>`,
				].join(""),
			);
		}

		return [
			`<g data-shape="stack" data-shape-count="${count}">`,
			`<path d="${floorShadow}" fill="${escInk}" filter="${shadowFilter}"/>`,
			`<path d="${aoContact}" fill="${escInk}" opacity="0.16"/>`,
			...tiers,
			`</g>`,
		].join("");
	}

	if (shape === "shard") {
		const shardH = visualHeight;
		const gapU = count === 4 ? 0.032 : 0.04;
		const sliceSw = highlighted ? 1.95 : 1.6;
		const slices: string[] = [];

		for (let i = 0; i < count; i += 1) {
			const u0 = i === 0 ? 0 : i / count + gapU / 2;
			const u1 = i === count - 1 ? 1 : (i + 1) / count - gapU / 2;
			const p00 = isoDiamondPoint(cx, cy, w, d, u0, 0);
			const p10 = isoDiamondPoint(cx, cy, w, d, u1, 0);
			const p11 = isoDiamondPoint(cx, cy, w, d, u1, 1);
			const p01 = isoDiamondPoint(cx, cy, w, d, u0, 1);

			const topPath = `M ${p00.x} ${p00.y} L ${p10.x} ${p10.y} L ${p11.x} ${p11.y} L ${p01.x} ${p01.y} Z`;
			const leftPath = `M ${p01.x} ${p01.y} L ${p11.x} ${p11.y} L ${p11.x} ${p11.y + shardH} L ${p01.x} ${p01.y + shardH} Z`;
			const rightPath = `M ${p11.x} ${p11.y} L ${p10.x} ${p10.y} L ${p10.x} ${p10.y + shardH} L ${p11.x} ${p11.y + shardH} Z`;

			slices.push(
				[
					`<g>`,
					`<path class="axon-face" d="${leftPath}" fill="${escapeXml(palette.left)}" stroke="${escStroke}" stroke-width="${sliceSw}" stroke-linejoin="round"/>`,
					`<path class="axon-face" d="${rightPath}" fill="${escapeXml(palette.right)}" stroke="${escStroke}" stroke-width="${sliceSw}" stroke-linejoin="round"/>`,
					`<path class="axon-face axon-face-top" d="${topPath}" fill="${escapeXml(palette.top)}" stroke="${escStroke}" stroke-width="${sliceSw}" stroke-linejoin="round"/>`,
					isLegacy
						? `<path class="axon-legacy-hatch" d="${topPath}" fill="url(#${legacyHatchPatternId})"/>`
						: "",
					`</g>`,
				].join(""),
			);
		}

		return [
			`<g data-shape="shard" data-shape-count="${count}">`,
			`<path d="${floorShadow}" fill="${escInk}" filter="${shadowFilter}"/>`,
			`<path d="${aoContact}" fill="${escInk}" opacity="0.16"/>`,
			...slices,
			`</g>`,
		].join("");
	}

	if (shape === "cluster") {
		const plinthH = visualHeight;
		const plinth = buildIsoBoxPaths(cx, cy, w, d, plinthH);
		const layout = getClusterSubCubeLayout(count, w, d);
		const subBases = layout.uv.map(([u, v]) =>
			isoDiamondPoint(cx, cy, w, d, u, v),
		);

		const meshLines =
			subBases.length >= 2
				? subBases
						.slice(1)
						.map(
							(pt) =>
								`<line x1="${subBases[0].x}" y1="${subBases[0].y}" x2="${pt.x}" y2="${pt.y}" stroke="${escapeXml(palette.right)}" stroke-width="1.15" stroke-opacity="0.45" stroke-dasharray="2.5 2.5"/>`,
						)
				: [];

		const subCubes = subBases.map((basePt) => {
			const topY = Number((basePt.y - layout.subH).toFixed(2));
			const sub = buildIsoBoxPaths(
				basePt.x,
				topY,
				layout.subW,
				layout.subD,
				layout.subH,
			);
			const subShadow = `M ${basePt.x + 2} ${basePt.y - layout.subD + 1.5} L ${basePt.x + layout.subW + 2} ${basePt.y + 1.5} L ${basePt.x + 2} ${basePt.y + layout.subD + 1.5} L ${basePt.x - layout.subW + 2} ${basePt.y + 1.5} Z`;
			return [
				`<g>`,
				`<path d="${subShadow}" fill="${escInk}" opacity="0.18"/>`,
				`<path class="axon-face" d="${sub.left}" fill="${escapeXml(palette.left)}" stroke="${escStroke}" stroke-width="1.35" stroke-linejoin="round"/>`,
				`<path class="axon-face" d="${sub.right}" fill="${escapeXml(palette.right)}" stroke="${escStroke}" stroke-width="1.35" stroke-linejoin="round"/>`,
				`<path class="axon-face" d="${sub.top}" fill="${escapeXml(palette.top)}" stroke="${escStroke}" stroke-width="1.35" stroke-linejoin="round"/>`,
				`</g>`,
			].join("");
		});

		return [
			`<g data-shape="cluster" data-shape-count="${count}">`,
			`<path d="${floorShadow}" fill="${escInk}" filter="${shadowFilter}"/>`,
			`<path d="${aoContact}" fill="${escInk}" opacity="0.16"/>`,
			`<path class="axon-face" d="${plinth.left}" fill="${escapeXml(palette.left)}" stroke="${escStroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
			`<path class="axon-face" d="${plinth.right}" fill="${escapeXml(palette.right)}" stroke="${escStroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
			`<path class="axon-face axon-face-top" d="${plinth.top}" fill="${escapeXml(palette.top)}" stroke="${escStroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
			isLegacy
				? `<path class="axon-legacy-hatch" d="${plinth.top}" fill="url(#${legacyHatchPatternId})"/>`
				: "",
			...meshLines,
			...subCubes,
			`</g>`,
		].join("");
	}

	const cube = buildIsoBoxPaths(cx, cy, w, d, h);
	return [
		`<g data-shape="cube">`,
		`<path d="${floorShadow}" fill="${escInk}" filter="${shadowFilter}"/>`,
		`<path d="${aoContact}" fill="${escInk}" opacity="0.16"/>`,
		`<path class="axon-face" d="${cube.left}" fill="${escapeXml(palette.left)}" stroke="${escStroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
		`<path class="axon-face" d="${cube.right}" fill="${escapeXml(palette.right)}" stroke="${escStroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
		`<path class="axon-face axon-face-top" d="${cube.top}" fill="${escapeXml(palette.top)}" stroke="${escStroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
		isLegacy
			? `<path class="axon-legacy-hatch" d="${cube.top}" fill="url(#${legacyHatchPatternId})"/>`
			: "",
		`</g>`,
	].join("");
}

function renderPipePrimitivesSvg(
	pipe: AxonPipe,
	route: PipeRouteGeometry,
	strokeColor: string,
	paperColor: string,
	prismStroke: string,
	withPaperCasing: boolean,
): string {
	const kind = pipe.kind ?? "flow";
	const isPacket = isPacketTransport(pipe.transport);
	const sphereColor = pipe.packetColor ?? strokeColor;
	const packetCount = Math.max(
		1,
		Math.min(4, Math.round(pipe.packetCount ?? 1)),
	);
	const escColor = escapeXml(strokeColor);
	const escSphere = escapeXml(sphereColor);
	const escPaper = escapeXml(paperColor);
	const escPrismStroke = escapeXml(prismStroke);
	const escPath = escapeXml(route.path);

	const parts: string[] = [];

	if (withPaperCasing) {
		const casingWidth = isPacket ? 4.2 : kind === "redirect" ? 5.0 : 5.6;
		parts.push(
			`<path d="${escPath}" class="axon-pipe-wall-casing" fill="none" stroke="${escPaper}" stroke-width="${casingWidth}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.94"/>`,
		);
	}

	if (isPacket) {
		const packetShape = pipe.packetShape ?? "sphere";
		parts.push(
			`<path d="${escPath}" class="axon-pipe-guide" fill="none" stroke="${escColor}" stroke-opacity="${withPaperCasing ? 0.62 : 0.44}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2.5 5.5"/>`,
		);
		if (!withPaperCasing) {
			const samples = Array.from({ length: packetCount }, (_, idx) => {
				const t =
					packetCount === 1
						? 0.5
						: Number((0.28 + (idx * 0.44) / (packetCount - 1)).toFixed(3));
				return samplePipeRoute(route, t).point;
			});
			parts.push(
				`<g class="axon-udp-layer" data-packet-shape="${packetShape}" aria-hidden="true">`,
			);
			for (const pt of samples) {
				parts.push(
					`<g class="axon-udp-static-dot" transform="translate(${pt.x}, ${pt.y})">` +
						renderPacketGlyphSvg(packetShape, escSphere, escPrismStroke) +
						`</g>`,
				);
			}
			parts.push(`</g>`);
		}
	} else {
		const dashArray =
			pipe.animated === false
				? ""
				: kind === "sync"
					? ' stroke-dasharray="6 10"'
					: kind === "redirect"
						? ' stroke-dasharray="4 7"'
						: ' stroke-dasharray="8 8"';
		parts.push(
			`<path d="${escPath}" class="axon-pipe-track" fill="none" stroke="${escColor}" stroke-opacity="${kind === "redirect" ? 0.24 : 0.22}" stroke-width="${kind === "redirect" ? 2.4 : 4.8}" stroke-linecap="round" stroke-linejoin="round"/>`,
		);
		parts.push(
			`<path d="${escPath}" class="axon-pipe-stream" data-kind="${kind}" fill="none" stroke="${escColor}" stroke-width="${kind === "redirect" ? 2.8 : 2.6}" stroke-linecap="round" stroke-linejoin="round"${dashArray}/>`,
		);
	}

	return parts.join("");
}

function renderStaticSvg2D(
	spec: AxonSpec,
	currentStage: AxonStage,
	resolvedTheme: ResolvedAxonTheme,
	options: RenderStaticSvgOptions,
): string {
	const paletteTokens = resolveThemeVisualTokens(resolvedTheme);
	const idPrefix = (options.idPrefix ?? "axon").replace(/[^a-zA-Z0-9_-]/g, "");
	const shadowFilterId = `${idPrefix}_2d_shadow`;

	const layout = compute2DLayout(spec);
	const viewBox = layout.viewBox;
	let svgWidth = Math.round(viewBox.width);
	let svgHeight = Math.round(viewBox.height);
	if (options.width !== undefined) {
		if (!Number.isFinite(options.width) || options.width <= 0) {
			throw new Error(
				`Invalid width "${options.width}": expected a positive number.`,
			);
		}
		svgWidth = Math.round(options.width);
		svgHeight = Math.max(
			1,
			Math.round((svgWidth * viewBox.height) / viewBox.width),
		);
	}

	const activePipeSet = new Set(currentStage.activePipes);
	const zonesSvg = layout.zones.map((zg) => {
		const zc = resolve2DZoneColors(zg.zone, spec.palettes, resolvedTheme.name);
		const borderStyle = zg.zone.borderStyle ?? "solid";
		const dashAttr =
			borderStyle === "dashed"
				? ' stroke-dasharray="6 4"'
				: borderStyle === "dotted"
					? ' stroke-dasharray="2.5 3.5"'
					: "";
		const subtitleMarkup =
			zg.subtitlePoint && zg.zone.subtitle
				? `<text x="${zg.subtitlePoint.x}" y="${zg.subtitlePoint.y}" text-anchor="end" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="11" font-weight="500" fill="${escapeXml(zc.subtitleColor)}">${escapeXml(zg.zone.subtitle)}</text>`
				: "";
		const bannerMarkup =
			zg.bannerRect && zg.zone.banner
				? `<g class="axon-2d-zone-banner"><rect x="${zg.bannerRect.x}" y="${zg.bannerRect.y}" width="${zg.bannerRect.width}" height="${zg.bannerRect.height}" rx="6" fill="${escapeXml(zc.bannerBg)}"/><text x="${zg.bannerRect.x + zg.bannerRect.width / 2}" y="${zg.bannerRect.y + 15.5}" text-anchor="middle" font-family="${escapeXml(SVG_SANS_FONT)}" font-size="11" font-weight="500" fill="${escapeXml(zc.bannerText)}">${escapeXml(zg.zone.banner)}</text></g>`
				: "";
		return (
			`<g class="axon-2d-zone" data-zone-id="${escapeXml(zg.zone.id)}">` +
			`<rect x="${zg.rect.x}" y="${zg.rect.y}" width="${zg.rect.width}" height="${zg.rect.height}" rx="${zg.rx}" ry="${zg.rx}" fill="${escapeXml(zc.fill)}" stroke="${escapeXml(zc.stroke)}" stroke-width="1.25"${dashAttr}/>` +
			`<text x="${zg.labelPoint.x}" y="${zg.labelPoint.y}" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="11" font-weight="700" letter-spacing="0.06em" fill="${escapeXml(zc.labelColor)}">${escapeXml(zg.zone.label.toUpperCase())}</text>` +
			subtitleMarkup +
			bannerMarkup +
			`</g>`
		);
	});

	const laneColor =
		resolvedTheme.name === "dark"
			? "#9AA6B8"
			: resolvedTheme.name === "print"
				? "#3A3A3A"
				: "#59463D";
	const lanesSvg = layout.lanes.map(
		(lane) =>
			`<text x="${lane.x}" y="${lane.y - 8}" text-anchor="end" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="11" font-weight="600" fill="${escapeXml(laneColor)}" class="axon-2d-lane-label">${escapeXml(lane.label)}</text>`,
	);

	const orderedPipes = [
		...spec.pipes.filter((p) => !activePipeSet.has(p.id)),
		...spec.pipes.filter((p) => activePipeSet.has(p.id)),
	];
	const pipesSvg: string[] = [];
	for (const pipe of orderedPipes) {
		const route = layout.pipeRoutes.get(pipe.id);
		const fromGeom = layout.nodeMap.get(pipe.from);
		if (!route || !fromGeom) continue;
		const isActive = activePipeSet.has(pipe.id);
		const strokeColor = resolve2DPipeColor(
			pipe,
			fromGeom.node,
			isActive,
			spec.palettes,
			resolvedTheme.name,
		);
		const sw = isActive ? 1.8 : 1.25;
		const dashAttr =
			route.curve === "rework"
				? ' stroke-dasharray="3 3.5"'
				: pipe.kind === "sync"
					? ' stroke-dasharray="5 4"'
					: "";
		pipesSvg.push(
			`<g class="axon-2d-pipe ${isActive ? "axon-2d-pipe--active" : "axon-2d-pipe--idle"}" data-pipe-id="${escapeXml(pipe.id)}" data-pipe-active="${isActive ? "true" : "false"}" data-pipe-curve="${route.curve}">` +
				`<path d="${escapeXml(route.path)}" fill="none" stroke="${escapeXml(strokeColor)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}/>` +
				`<polygon points="0,0 -7.5,-3.8 -5.8,0 -7.5,3.8" fill="${escapeXml(strokeColor)}" transform="translate(${route.end.x}, ${route.end.y}) rotate(${route.arrowAngleDeg})"/>` +
				`</g>`,
		);
	}

	const nodesSvg = layout.nodes.map((geom) => {
		const rawStatus = getNodeStatus(currentStage, geom.node.id);
		const status: AxonNodeStatus = rawStatus === "hidden" ? "standby" : rawStatus;
		const colors = resolve2DNodeColors(
			geom.node,
			geom.kind,
			status,
			spec.palettes,
			resolvedTheme.name,
		);
		const isActive = status === "active" || status === "danger";
		const sw =
			geom.kind === "emphasis" ? 1.9 : isActive ? 1.65 : 1.25;
		const dashAttr = status === "destroyed" ? ' stroke-dasharray="4 4"' : "";
		const filterAttr =
			geom.kind === "emphasis" ? ` filter="url(#${shadowFilterId})"` : "";
		const hasSub = Boolean(geom.node.subtitle);
		const titleY = hasSub ? geom.cy - 4.5 : geom.cy + 4;
		const subMarkup =
			hasSub && geom.node.subtitle
				? `<text x="${geom.cx}" y="${geom.cy + 12.5}" text-anchor="middle" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="11" font-weight="500" fill="${escapeXml(colors.subtitleColor)}">${escapeXml(geom.node.subtitle)}</text>`
				: "";

		return (
			`<g class="axon-2d-node axon-2d-node--${geom.kind}" data-node-id="${escapeXml(geom.node.id)}" data-node-kind="${geom.kind}" data-status="${status}">` +
			`<rect x="${geom.x}" y="${geom.y}" width="${geom.width}" height="${geom.height}" rx="${geom.rx}" ry="${geom.rx}" fill="${escapeXml(colors.fill)}" stroke="${escapeXml(colors.stroke)}" stroke-width="${sw}"${dashAttr}${filterAttr}/>` +
			`<text x="${geom.cx}" y="${titleY}" text-anchor="middle" font-family="${escapeXml(geom.kind === "milestone" ? SVG_MONO_FONT : SVG_SANS_FONT)}" font-size="${geom.kind === "emphasis" ? "13.5" : "12"}" font-weight="${geom.kind === "emphasis" || geom.kind === "milestone" ? "700" : "600"}" fill="${escapeXml(colors.titleColor)}">${escapeXml(geom.node.title)}</text>` +
			subMarkup +
			`</g>`
		);
	});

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

	const labelsSvg: string[] = [];
	for (const pipe of spec.pipes) {
		const placement = layout.pipeLabels.get(pipe.id);
		if (!placement) continue;
		const isActive = activePipeSet.has(pipe.id);
		labelsSvg.push(
			`<g class="axon-2d-pipe-label" data-pipe-label="${escapeXml(pipe.id)}" opacity="${isActive ? 1 : 0.72}" transform="translate(${placement.point.x}, ${placement.point.y})">` +
				`<rect x="${-placement.width / 2}" y="${-placement.height / 2}" width="${placement.width}" height="${placement.height}" rx="${placement.height / 2}" fill="${escapeXml(pillBg)}" stroke="${escapeXml(pillBorder)}" stroke-width="1"/>` +
				`<text x="0" y="3.5" text-anchor="middle" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="11" font-weight="600" fill="${escapeXml(pillText)}">${escapeXml(placement.text)}</text>` +
				`</g>`,
		);
	}

	const ariaLabel = `${spec.title} — ${currentStage.caption ?? currentStage.headline}`;
	const xmlDecl = options.xmlDeclaration
		? '<?xml version="1.0" encoding="UTF-8"?>\n'
		: "";

	return (
		`${xmlDecl}<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}" width="${svgWidth}" height="${svgHeight}" class="axon-static-svg axon-static-svg--2d" data-theme="${resolvedTheme.name}" data-projection="2d" data-stage="${escapeXml(currentStage.id)}" role="img" aria-label="${escapeXml(ariaLabel)}">` +
		`<title>${escapeXml(ariaLabel)}</title>` +
		`<desc>${escapeXml(currentStage.summary)}</desc>` +
		`<defs>` +
		`<filter id="${shadowFilterId}" x="-15%" y="-15%" width="130%" height="140%">` +
		`<feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="${resolvedTheme.name === "dark" ? "#02040A" : "#1E120D"}" flood-opacity="${resolvedTheme.name === "dark" ? 0.42 : 0.1}"/>` +
		`</filter>` +
		`</defs>` +
		`<g class="axon-static-scene">` +
		`<rect x="${viewBox.x}" y="${viewBox.y}" width="${viewBox.width}" height="${viewBox.height}" fill="${escapeXml(paletteTokens.paper)}"/>` +
		(zonesSvg.length > 0
			? `<g class="axon-2d-zones-layer">${zonesSvg.join("")}</g>`
			: "") +
		(lanesSvg.length > 0
			? `<g class="axon-2d-lanes-layer">${lanesSvg.join("")}</g>`
			: "") +
		`<g class="axon-2d-pipes-layer">${pipesSvg.join("")}</g>` +
		`<g class="axon-2d-nodes-layer">${nodesSvg.join("")}</g>` +
		(labelsSvg.length > 0
			? `<g class="axon-2d-pipe-labels-layer">${labelsSvg.join("")}</g>`
			: "") +
		`</g>` +
		`</svg>`
	);
}

/**
 * Compiles any YAML/JSON string or `AxonSpec` object into a standalone,
 * self-contained SVG string with embedded theme styles, Risograph paper backdrop,
 * all 5 architectural shapes, dead-center front-face origin port sockets,
 * hidden rear-face entries, zero arrows, and collision-free pipe labels
 * (or 2D editorial flow layout when `projection: "2d"`).
 */
export function renderStaticSvg(
	input: AxonSpec | string,
	options: RenderStaticSvgOptions = {},
): string {
	const parsed = parseAxonSpec(input);
	if (parsed.error || !parsed.spec) {
		throw new Error(parsed.error ?? "Unable to parse Axon specification.");
	}
	const spec = parsed.spec;
	const { stage: currentStage } = resolveStageStrict(
		spec.stages,
		options.stage,
	);
	const resolvedTheme = resolveTheme(options.theme, spec.theme);

	const effectiveProjection = options.projection ?? spec.projection ?? "iso";
	if (effectiveProjection === "2d") {
		return renderStaticSvg2D(spec, currentStage, resolvedTheme, options);
	}

	const paletteTokens = resolveThemeVisualTokens(resolvedTheme);
	const { color: shadowFloodColor, opacity: shadowFloodOpacity } =
		resolveShadowFlood(resolvedTheme);

	const idPrefix = (options.idPrefix ?? "axon").replace(/[^a-zA-Z0-9_-]/g, "");
	const shadowFilterId = `${idPrefix}_shadow`;
	const shadowActiveFilterId = `${idPrefix}_shadow_active`;
	const zoneFadeFilterId = `${idPrefix}_zone_fade`;
	const gridPatternId = `${idPrefix}_grid`;
	const gridGradId = `${idPrefix}_grid_grad`;
	const gridMaskId = `${idPrefix}_grid_mask`;
	const legacyHatchPatternId = `${idPrefix}_legacy_hatch`;

	const layoutNodes = compactIsoNodes(
		spec.nodes,
		spec.pipes,
		spec.rings,
		spec.viewBox ? "preserve" : (spec.layout ?? "auto"),
	);
	const sortedNodes = sortNodesIsometric(layoutNodes);
	const prismMap = new Map<string, PrismGeometry>();
	const nodeIndexMap = new Map<string, number>();
	sortedNodes.forEach((node, idx) => {
		prismMap.set(node.id, computePrismGeometry(node));
		nodeIndexMap.set(node.id, idx);
	});

	const allPrisms = sortedNodes
		.map((n) => prismMap.get(n.id))
		.filter((p): p is PrismGeometry => p !== undefined);

	const visibleNodeSet = new Set<string>(currentStage.activeNodes);
	for (const id of currentStage.standbyNodes ?? []) visibleNodeSet.add(id);
	for (const id of currentStage.legacyNodes ?? []) visibleNodeSet.add(id);
	for (const id of currentStage.dangerNodes ?? []) visibleNodeSet.add(id);

	const visiblePrisms = allPrisms.filter((p) => visibleNodeSet.has(p.node.id));
	const activePipeSet = new Set<string>(currentStage.activePipes);
	const activePipes = spec.pipes.filter((p) => activePipeSet.has(p.id));
	const topPacketPadNodeIds = new Set<string>();
	for (const pipe of activePipes) {
		if (isOverheadArcPipe(pipe)) {
			topPacketPadNodeIds.add(pipe.from);
			topPacketPadNodeIds.add(pipe.to);
		}
	}

	const obstacles = visiblePrisms.length > 0 ? visiblePrisms : allPrisms;
	const pipeRoutes = new Map<string, PipeRouteGeometry>();
	for (const pipe of spec.pipes) {
		const fromPrism = prismMap.get(pipe.from);
		const toPrism = prismMap.get(pipe.to);
		if (!fromPrism || !toPrism) continue;
		pipeRoutes.set(
			pipe.id,
			computePipeRoute(pipe, fromPrism, toPrism, obstacles),
		);
	}

	const zonePlates = resolveZonePlates(spec.zones, prismMap, allPrisms);
	const ringGeoms = resolveRingGeometries(spec.rings, allPrisms, spec.stages);
	const floorLabelObstacles = [
		...zonePlates.map((p) => p.labelPlacement.rect),
		...ringGeoms.map((r) => r.labelPlacement.rect),
	];

	const pipeLabelPlacements = resolvePipeLabelPlacements(
		activePipes,
		pipeRoutes,
		obstacles,
		floorLabelObstacles,
	);

	const viewBox = computeStableViewBox(spec, prismMap, allPrisms);
	let svgWidth = Math.round(viewBox.width);
	let svgHeight = Math.round(viewBox.height);
	if (options.width !== undefined) {
		if (!Number.isFinite(options.width) || options.width <= 0) {
			throw new Error(`Invalid width "${options.width}": expected a positive number.`);
		}
		svgWidth = Math.round(options.width);
		svgHeight = Math.max(
			1,
			Math.round((svgWidth * viewBox.height) / viewBox.width),
		);
	}

	// Build per-node front-wall clip paths
	const clipPathsSvg: string[] = [];
	sortedNodes.forEach((node, idx) => {
		const prism = prismMap.get(node.id);
		if (!prism) return;
		clipPathsSvg.push(
			`<clipPath id="${idPrefix}_face_${idx}_se"><path d="${buildFrontFaceClipPath(prism, "se")}"/></clipPath>`,
			`<clipPath id="${idPrefix}_face_${idx}_sw"><path d="${buildFrontFaceClipPath(prism, "sw")}"/></clipPath>`,
		);
	});

	// Concentric isometric deployment rings layer (largest -> smallest, rendered beneath zones, pipes, and prisms)
	const ringsSvg: string[] = [];
	for (const rg of ringGeoms) {
		const ringState = resolveRingStageState(rg.ring, currentStage);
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
		const isMuted =
			ringState.status === "gated" || ringState.status === "standby";
		const explicitBorder = rg.ring.borderStyle;
		const dashAttr =
			explicitBorder === "solid"
				? ""
				: explicitBorder === "dotted"
					? ' stroke-dasharray="2.5 4.5"'
					: explicitBorder === "dashed"
						? ' stroke-dasharray="7 5"'
						: ringState.status === "active"
							? ""
							: ringState.status === "rollback" ||
								  ringState.status === "danger"
								? ' stroke-dasharray="8 4"'
								: ' stroke-dasharray="6 5"';

		const pill = estimateRingLabelSize(rg.ring.label, ringState.badgeText);
		const labelCenterX = -pill.width / 2 + 3 + pill.labelWidth / 2;
		const badgeRectX = pill.width / 2 - 3 - pill.badgeWidth;
		const badgeCenterX = badgeRectX + pill.badgeWidth / 2;
		const ringClass = isMuted
			? "axon-ring-group axon-ring--muted"
			: "axon-ring-group";
		const trafficAttr =
			ringState.trafficPercent !== undefined
				? ` data-ring-traffic="${Math.round(ringState.trafficPercent)}"`
				: "";

		const wedgeMarkup = traffic.wedgePath
			? `<path class="axon-ring-wedge" d="${traffic.wedgePath}" fill="${escapeXml(colors.wedgeFill)}" fill-opacity="${colors.wedgeOpacity}" fill-rule="evenodd" stroke="none"/>`
			: "";
		const innerRimMarkup = rg.innerRimPath
			? `<path class="axon-ring-inner-rim" d="${rg.innerRimPath}" fill="none" stroke="${escapeXml(colors.rimStroke)}" stroke-width="1" stroke-opacity="0.3" stroke-dasharray="3 5"/>`
			: "";
		const arcMarkup = traffic.arcPath
			? `<path class="axon-ring-arc-glow" d="${traffic.arcPath}" fill="none" stroke="${escapeXml(colors.arcStroke)}" stroke-width="6" stroke-opacity="${isMuted ? 0.12 : 0.24}" stroke-linecap="round"/>` +
				`<path class="axon-ring-arc" d="${traffic.arcPath}" fill="none" stroke="${escapeXml(colors.arcStroke)}" stroke-width="2.9" stroke-linecap="round"/>` +
				(traffic.endPoint
					? `<circle cx="${traffic.endPoint.x}" cy="${traffic.endPoint.y}" r="4.2" fill="${escapeXml(colors.pillBg)}" stroke="${escapeXml(colors.arcStroke)}" stroke-width="1.9"/>` +
						`<circle cx="${traffic.endPoint.x}" cy="${traffic.endPoint.y}" r="1.7" fill="${escapeXml(colors.arcStroke)}"/>`
					: "")
			: "";
		const badgeMarkup =
			pill.badgeWidth > 0
				? `<rect x="${badgeRectX}" y="${-pill.height / 2 + 2.5}" width="${pill.badgeWidth}" height="${pill.height - 5}" rx="${(pill.height - 5) / 2}" fill="${escapeXml(colors.badgeBg)}"/>` +
					`<text x="${badgeCenterX}" y="2.9" text-anchor="middle" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="7.8" font-weight="700" letter-spacing="0.03em" fill="${escapeXml(colors.badgeText)}">${escapeXml(ringState.badgeText)}</text>`
				: "";

		ringsSvg.push(
			`<g class="${ringClass}" data-ring-id="${escapeXml(rg.ring.id)}" data-ring-status="${ringState.status}"${trafficAttr}>` +
				`<path class="axon-ring-band" d="${rg.bandPath}" fill="${escapeXml(colors.bandFill)}" fill-opacity="${colors.bandOpacity}" fill-rule="evenodd" stroke="none"/>` +
				wedgeMarkup +
				innerRimMarkup +
				`<path class="axon-ring-rim" d="${rg.outerRimPath}" fill="none" stroke="${escapeXml(colors.rimStroke)}" stroke-width="1.5" stroke-opacity="${isMuted ? 0.58 : 0.78}"${dashAttr}/>` +
				arcMarkup +
				`<line x1="${rg.rimAnchor.x}" y1="${rg.rimAnchor.y}" x2="${rg.labelPlacement.point.x}" y2="${rg.labelPlacement.point.y}" stroke="${escapeXml(colors.pillBorder)}" stroke-width="1.15" stroke-opacity="0.55"/>` +
				`<circle cx="${rg.rimAnchor.x}" cy="${rg.rimAnchor.y}" r="3.2" fill="${escapeXml(colors.pillBg)}" stroke="${escapeXml(colors.anchorFill)}" stroke-width="1.65"/>` +
				`<g class="axon-ring-label" transform="translate(${rg.labelPlacement.point.x}, ${rg.labelPlacement.point.y})">` +
				`<rect x="${-pill.width / 2}" y="${-pill.height / 2}" width="${pill.width}" height="${pill.height}" rx="${pill.height / 2}" fill="${escapeXml(colors.pillBg)}" stroke="${escapeXml(colors.pillBorder)}" stroke-width="1.35"/>` +
				`<text x="${pill.badgeWidth > 0 ? labelCenterX : 0}" y="3.1" text-anchor="middle" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="8.5" font-weight="700" letter-spacing="0.025em" fill="${escapeXml(colors.pillText)}">${escapeXml(rg.ring.label)}</text>` +
				badgeMarkup +
				`</g>` +
				`</g>`,
		);
	}

	// Isometric zone floor plates layer (rendered beneath pipes and prisms)
	const zonesSvg: string[] = [];
	for (const plate of zonePlates) {
		const colors = resolveZoneColors(
			plate.zone,
			spec.palettes,
			resolvedTheme.name,
		);
		const hasLiveNode = plate.zone.nodes.some(
			(id) => getNodeStatus(currentStage, id) !== "hidden",
		);
		const borderStyle = plate.zone.borderStyle ?? "dashed";
		const isFaded = borderStyle === "fade";
		const isFreeform = plate.shape === "cloud" || plate.shape === "organic";
		const dashAttr =
			borderStyle === "solid" || isFaded
				? ""
				: borderStyle === "dotted"
					? ' stroke-dasharray="2.5 4.5"'
					: ' stroke-dasharray="7 5"';
		const zoneClass = hasLiveNode
			? "axon-zone-plate"
			: "axon-zone-plate axon-zone-plate--inactive";

		const lipsMarkup =
			!isFaded && !isFreeform && plate.leftLipPath
				? `<path d="${plate.leftLipPath}" fill="${escapeXml(colors.lip)}" fill-opacity="${colors.lipOpacity}" stroke="none"/>` +
					`<path d="${plate.rightLipPath}" fill="${escapeXml(colors.lip)}" fill-opacity="${Math.min(0.36, colors.lipOpacity + 0.08)}" stroke="none"/>`
				: !isFaded && isFreeform
					? `<path d="${plate.surfacePath}" transform="translate(0, 4.5)" fill="${escapeXml(colors.lip)}" fill-opacity="${Number((colors.lipOpacity * 0.62).toFixed(3))}" stroke="none"/>`
					: "";

		const surfaceFillOpacity = isFaded
			? Math.min(0.28, colors.fillOpacity + 0.09)
			: colors.fillOpacity;
		const surfaceStrokeAttrs = isFaded
			? ` stroke="none" filter="url(#${zoneFadeFilterId})"`
			: ` stroke="${escapeXml(colors.stroke)}" stroke-width="1.5"${dashAttr} stroke-linejoin="round"`;

		zonesSvg.push(
			`<g class="${zoneClass}" data-zone-id="${escapeXml(plate.zone.id)}" data-zone-active="${hasLiveNode ? "true" : "false"}" data-zone-shape="${plate.shape}" data-zone-border="${borderStyle}">` +
				lipsMarkup +
				`<path class="axon-zone-surface" d="${plate.surfacePath}" fill="${escapeXml(colors.fill)}" fill-opacity="${surfaceFillOpacity}"${surfaceStrokeAttrs}/>` +
				`<g class="axon-zone-label" transform="translate(${plate.labelPlacement.point.x}, ${plate.labelPlacement.point.y})">` +
				`<rect x="${-plate.labelPlacement.width / 2}" y="${-plate.labelPlacement.height / 2}" width="${plate.labelPlacement.width}" height="${plate.labelPlacement.height}" rx="6" fill="${escapeXml(colors.labelBg)}" stroke="${escapeXml(colors.labelBorder)}" stroke-width="1.25"/>` +
				`<text x="0" y="3.5" text-anchor="middle" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="9.8" font-weight="700" letter-spacing="0.03em" fill="${escapeXml(colors.labelText)}">${escapeXml(plate.displayLabel)}</text>` +
				`</g>` +
				`</g>`,
		);
	}

	// Pipes layer (behind prisms so rear-face nw/ne entries tuck behind perspective;
	// overhead arcs — redirect + UDP/packet — render in foreground .axon-packets-layer)
	const pipesSvg: string[] = [];
	const packetsSvg: string[] = [];
	for (const pipe of activePipes) {
		const fromPrism = prismMap.get(pipe.from);
		const route = pipeRoutes.get(pipe.id);
		if (!fromPrism || !route) continue;
		const fromPalette = resolvePalette(fromPrism.node.palette, spec.palettes);
		const strokeColor = resolvePipeColor(pipe, fromPalette, resolvedTheme.name);
		const isPacket = isPacketTransport(pipe.transport);

		if (isOverheadArcPipe(pipe)) {
			const padColor = escapeXml(
				isPacket ? (pipe.packetColor ?? strokeColor) : strokeColor,
			);
			const escPaper = escapeXml(paletteTokens.paper);
			const padR = isPacket ? "3.4" : "4.1";
			const padSw = isPacket ? "1.3" : "1.65";
			const padFillOp = isPacket ? "0.65" : "0.88";
			const padStrokeOp = isPacket ? "0.68" : "0.92";
			const launchPad = `<circle class="axon-udp-pad" data-pad-role="launch" cx="${route.startSocket.point.x}" cy="${route.startSocket.point.y}" r="${padR}" fill="${escPaper}" fill-opacity="${padFillOp}" stroke="${padColor}" stroke-width="${padSw}" stroke-opacity="${padStrokeOp}"/>`;
			const landingPad = `<circle class="axon-udp-pad" data-pad-role="landing" cx="${route.endSocket.point.x}" cy="${route.endSocket.point.y}" r="${padR}" fill="${escPaper}" fill-opacity="${padFillOp}" stroke="${padColor}" stroke-width="${padSw}" stroke-opacity="${padStrokeOp}"/>`;
			const centerPins = !isPacket
				? `<circle cx="${route.startSocket.point.x}" cy="${route.startSocket.point.y}" r="1.8" fill="${padColor}"/>` +
					`<circle cx="${route.endSocket.point.x}" cy="${route.endSocket.point.y}" r="1.8" fill="${padColor}"/>`
				: "";
			packetsSvg.push(
				`<g class="axon-pipe-group axon-packet-group" data-pipe-id="${escapeXml(pipe.id)}" data-kind="${pipe.kind ?? "flow"}" data-transport="${isPacket ? "udp" : "tcp"}">` +
					launchPad +
					landingPad +
					renderPipePrimitivesSvg(
						pipe,
						route,
						strokeColor,
						paletteTokens.paper,
						paletteTokens.prismStroke,
						false,
					) +
					centerPins +
					`</g>`,
			);
			continue;
		}

		pipesSvg.push(
			`<g class="axon-pipe-group" data-pipe-id="${escapeXml(pipe.id)}" data-kind="${pipe.kind ?? "flow"}" data-transport="tcp">` +
				renderPipePrimitivesSvg(
					pipe,
					route,
					strokeColor,
					paletteTokens.paper,
					paletteTokens.prismStroke,
					false,
				) +
				`</g>`,
		);
	}

	// Nodes layer (Painter's algorithm sorted back-to-front)
	const nodesSvg: string[] = [];
	for (const node of sortedNodes) {
		const prism = prismMap.get(node.id);
		if (!prism) continue;
		const status = getNodeStatus(currentStage, node.id);
		if (status === "hidden") continue;

		const effectivePalette = resolveEffectivePalette(
			node,
			status,
			spec.palettes,
		);
		const { center, w, d, shape, visualHeight, topLift } = prism;
		const cx = center.x;
		const cy = center.y;
		const isHighlighted = status === "danger";
		const strokeColor = isHighlighted
			? paletteTokens.accent
			: paletteTokens.prismStroke;

		if (status === "destroyed") {
			const ghostBaseY = cy + visualHeight;
			const ghostDiamond = `M ${cx} ${ghostBaseY - d} L ${cx + w} ${ghostBaseY} L ${cx} ${ghostBaseY + d} L ${cx - w} ${ghostBaseY} Z`;
			const footprint =
				shape === "cylinder"
					? `<ellipse class="axon-ghost-footprint" cx="${cx}" cy="${ghostBaseY}" rx="${Number((w * 0.88).toFixed(2))}" ry="${Number((d * 0.88).toFixed(2))}" fill="url(#${legacyHatchPatternId})" stroke="${escapeXml(strokeColor)}" stroke-width="1.45" stroke-dasharray="5 4" opacity="0.62"/>`
					: `<path class="axon-ghost-footprint" d="${ghostDiamond}" fill="url(#${legacyHatchPatternId})" stroke="${escapeXml(strokeColor)}" stroke-width="1.45" stroke-dasharray="5 4" stroke-linejoin="round" opacity="0.62"/>`;

			nodesSvg.push(
				`<g class="axon-node-shell" data-status="destroyed" data-node-id="${escapeXml(node.id)}" data-shape="${shape}">` +
					footprint +
					`<text x="${cx}" y="${ghostBaseY - 1}" text-anchor="middle" font-family="${escapeXml(SVG_SANS_FONT)}" font-size="9.6" font-weight="700" fill="${escapeXml(paletteTokens.muted)}" opacity="0.82">${escapeXml(node.title)}</text>` +
					`<text x="${cx}" y="${ghostBaseY + 11}" text-anchor="middle" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="7.6" font-weight="700" letter-spacing="0.08em" fill="${escapeXml(paletteTokens.muted)}" opacity="0.72">DECOMMISSIONED</text>` +
					`</g>`,
			);
			continue;
		}

		const badgeWidth = node.badge
			? Math.max(82, node.badge.length * 6.6 + 20)
			: 0;
		const titleFontSize =
			node.title.length > 18 ? "11.2" : node.title.length > 14 ? "12.0" : "12.8";
		const badgeY =
			shape === "cylinder" ? cy - d * 0.88 - 16 : cy - d - topLift - 16;
		const titleY = getTopFaceTitleY(prism, topPacketPadNodeIds.has(node.id));
		const subtitleY =
			shape === "cylinder"
				? cy + d * 0.88 + visualHeight + 18
				: cy + d + visualHeight + 18;
		const needsTitleHalo = shape === "shard" || shape === "cluster";

		const statusClass =
			status === "standby"
				? "axon-node-shell axon-node--standby"
				: status === "legacy"
					? "axon-node-shell axon-node--legacy"
					: "axon-node-shell";

		const badgeSvg = node.badge
			? `<g transform="translate(${cx}, ${badgeY})">` +
				`<rect x="${-badgeWidth / 2}" y="-10" width="${badgeWidth}" height="18" rx="9" fill="${escapeXml(effectivePalette.tagBg)}" stroke="${escapeXml(paletteTokens.prismStroke)}" stroke-width="1.3"/>` +
				`<text x="0" y="2.6" text-anchor="middle" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="9.8" font-weight="700" fill="${escapeXml(effectivePalette.tagText)}">${escapeXml(node.badge)}</text>` +
				`</g>`
			: "";

		const titleHaloAttrs = needsTitleHalo
			? ` paint-order="stroke" stroke="${escapeXml(effectivePalette.top)}" stroke-width="3.4" stroke-linejoin="round"`
			: "";
		const titleSvg = `<text x="${cx}" y="${titleY}" text-anchor="middle" font-family="${escapeXml(SVG_SANS_FONT)}" font-size="${titleFontSize}" font-weight="800" letter-spacing="0.015em" fill="${escapeXml(effectivePalette.titleColor)}"${titleHaloAttrs}>${escapeXml(node.title)}</text>`;

		const subtitleSvg = node.subtitle
			? `<text x="${cx}" y="${subtitleY}" text-anchor="middle" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="11.0" font-weight="700" fill="${escapeXml(paletteTokens.ink)}" paint-order="stroke" stroke="${escapeXml(paletteTokens.paper)}" stroke-width="4.2" stroke-linejoin="round">${escapeXml(node.subtitle)}</text>`
			: "";

		nodesSvg.push(
			`<g class="${statusClass}" data-status="${status}" data-node-id="${escapeXml(node.id)}" data-shape="${shape}">` +
				renderShapeBodySvg(
					prism,
					effectivePalette,
					strokeColor,
					isHighlighted,
					status === "legacy",
					paletteTokens.ink,
					shadowFilterId,
					shadowActiveFilterId,
					legacyHatchPatternId,
				) +
				badgeSvg +
				titleSvg +
				subtitleSvg +
				`</g>`,
		);
	}

	// Foreground ports layer (visible front-face se / sw port collars + pipe overlays ABOVE collars in z-order)
	const portsSvg: string[] = [];
	for (const pipe of activePipes) {
		if (isOverheadArcPipe(pipe)) continue;
		const fromPrism = prismMap.get(pipe.from);
		const route = pipeRoutes.get(pipe.id);
		if (!fromPrism || !route) continue;

		const startIsFront = isFrontFaceSide(route.startSocket.side);
		const endIsFront = isFrontFaceSide(route.endSocket.side);
		if (!startIsFront && !endIsFront) continue;

		const fromPalette = resolvePalette(fromPrism.node.palette, spec.palettes);
		const strokeColor = resolvePipeColor(pipe, fromPalette, resolvedTheme.name);
		const escColor = escapeXml(strokeColor);
		const escPaper = escapeXml(paletteTokens.paper);
		const escPath = escapeXml(route.path);
		const casingWidth = pipe.kind === "redirect" ? 5.0 : 5.6;

		const fromIdx = nodeIndexMap.get(pipe.from);
		const toIdx = nodeIndexMap.get(pipe.to);
		const startClipId =
			startIsFront && fromIdx !== undefined
				? `${idPrefix}_face_${fromIdx}_${route.startSocket.side}`
				: null;
		const endClipId =
			endIsFront && toIdx !== undefined
				? `${idPrefix}_face_${toIdx}_${route.endSocket.side}`
				: null;

		const groupParts: string[] = [];
		// 1. Paper casing under collars
		if (startClipId) {
			groupParts.push(
				`<g clip-path="url(#${startClipId})"><path d="${escPath}" class="axon-pipe-wall-casing" fill="none" stroke="${escPaper}" stroke-width="${casingWidth}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.94"/></g>`,
			);
		}
		if (endClipId) {
			groupParts.push(
				`<g clip-path="url(#${endClipId})"><path d="${escPath}" class="axon-pipe-wall-casing" fill="none" stroke="${escPaper}" stroke-width="${casingWidth}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.94"/></g>`,
			);
		}
		// 2. Port socket collars on BOTH visible front exits & entries
		if (startIsFront) {
			groupParts.push(
				renderPortSocketSvg(
					route.startSocket.point,
					strokeColor,
					paletteTokens.paper,
					paletteTokens.prismStroke,
					"origin",
					false,
				),
			);
		}
		if (endIsFront) {
			groupParts.push(
				renderPortSocketSvg(
					route.endSocket.point,
					strokeColor,
					paletteTokens.paper,
					paletteTokens.prismStroke,
					"destination",
					false,
				),
			);
		}
		// 3. Colored pipe streams rendered ABOVE the port collars
		if (startClipId) {
			groupParts.push(
				`<g clip-path="url(#${startClipId})">${renderPipePrimitivesSvg(
					pipe,
					route,
					strokeColor,
					paletteTokens.paper,
					paletteTokens.prismStroke,
					false,
				)}</g>`,
			);
		}
		if (endClipId) {
			groupParts.push(
				`<g clip-path="url(#${endClipId})">${renderPipePrimitivesSvg(
					pipe,
					route,
					strokeColor,
					paletteTokens.paper,
					paletteTokens.prismStroke,
					false,
				)}</g>`,
			);
		}
		// 4. Crisp center pins
		if (startIsFront) {
			groupParts.push(
				`<circle cx="${route.startSocket.point.x}" cy="${route.startSocket.point.y}" r="2.1" fill="${escColor}"/>`,
			);
		}
		if (endIsFront) {
			groupParts.push(
				`<circle cx="${route.endSocket.point.x}" cy="${route.endSocket.point.y}" r="1.85" fill="${escColor}"/>`,
			);
		}

		portsSvg.push(
			`<g class="axon-port-group" data-pipe-ports="${escapeXml(pipe.id)}">${groupParts.join("")}</g>`,
		);
	}

	// Collision-free pipe labels layer
	const labelsSvg: string[] = [];
	for (const pipe of activePipes) {
		if (!pipe.label) continue;
		const fromPrism = prismMap.get(pipe.from);
		const placement = pipeLabelPlacements.get(pipe.id);
		if (!fromPrism || !placement) continue;

		const fromPalette = resolvePalette(fromPrism.node.palette, spec.palettes);
		const strokeColor = resolvePipeColor(pipe, fromPalette, resolvedTheme.name);

		labelsSvg.push(
			`<g class="axon-pipe-label" data-pipe-label="${escapeXml(pipe.id)}" transform="translate(${placement.point.x}, ${placement.point.y})">` +
				`<rect x="${-placement.width / 2}" y="${-placement.height / 2}" width="${placement.width}" height="${placement.height}" rx="${placement.height / 2}" fill="${escapeXml(paletteTokens.surface)}" stroke="${escapeXml(strokeColor)}" stroke-width="1.25"/>` +
				`<text x="0" y="3.5" text-anchor="middle" font-family="${escapeXml(SVG_MONO_FONT)}" font-size="10.0" font-weight="700" fill="${escapeXml(strokeColor)}">${escapeXml(pipe.label)}</text>` +
				`</g>`,
		);
	}

	const embeddedCss = [
		`.axon-static-svg {`,
		`  --axon-paper: ${paletteTokens.paper};`,
		`  --axon-surface: ${paletteTokens.surface};`,
		`  --axon-ink: ${paletteTokens.ink};`,
		`  --axon-muted: ${paletteTokens.muted};`,
		`  --axon-grid: ${paletteTokens.grid};`,
		`  --axon-prism-stroke: ${paletteTokens.prismStroke};`,
		`  --axon-accent: ${paletteTokens.accent};`,
		`  display: block;`,
		`}`,
		`.axon-grid-line { opacity: ${paletteTokens.gridOpacity}; }`,
		`.axon-grid-dot { opacity: ${paletteTokens.dotOpacity}; }`,
		`.axon-node--standby { opacity: 0.68; filter: saturate(0.48); }`,
		`.axon-node--legacy { opacity: 0.74; filter: saturate(0.42); }`,
		`.axon-zone-plate--inactive { opacity: 0.36; }`,
		`.axon-ring--muted { opacity: 0.78; }`,
		resolvedTheme.name === "print"
			? `.axon-static-scene { filter: grayscale(1) contrast(1.08); }`
			: "",
	]
		.filter(Boolean)
		.join("\n");

	const ariaLabel = `${spec.title} — ${currentStage.headline}`;
	const xmlDecl = options.xmlDeclaration
		? '<?xml version="1.0" encoding="UTF-8"?>\n'
		: "";

	return (
		`${xmlDecl}<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}" width="${svgWidth}" height="${svgHeight}" class="axon-static-svg" data-theme="${resolvedTheme.name}" data-stage="${escapeXml(currentStage.id)}" role="img" aria-label="${escapeXml(ariaLabel)}">` +
		`<title>${escapeXml(ariaLabel)}</title>` +
		`<desc>${escapeXml(currentStage.summary)}</desc>` +
		`<style>${embeddedCss}</style>` +
		`<defs>` +
		`<filter id="${shadowFilterId}" x="-20%" y="-20%" width="145%" height="145%">` +
		`<feGaussianBlur in="SourceAlpha" stdDeviation="2.5" result="blur"/>` +
		`<feOffset dx="2" dy="1.5" result="offsetBlur"/>` +
		`<feFlood flood-color="${escapeXml(shadowFloodColor)}" flood-opacity="${shadowFloodOpacity}" result="color"/>` +
		`<feComposite in="color" in2="offsetBlur" operator="in" result="shadow"/>` +
		`<feMerge><feMergeNode in="shadow"/></feMerge>` +
		`</filter>` +
		`<filter id="${shadowActiveFilterId}" x="-20%" y="-20%" width="145%" height="145%">` +
		`<feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="blur"/>` +
		`<feOffset dx="2.5" dy="2" result="offsetBlur"/>` +
		`<feFlood flood-color="${escapeXml(paletteTokens.accent)}" flood-opacity="0.32" result="color"/>` +
		`<feComposite in="color" in2="offsetBlur" operator="in" result="shadow"/>` +
		`<feMerge><feMergeNode in="shadow"/></feMerge>` +
		`</filter>` +
		`<filter id="${zoneFadeFilterId}" x="-28%" y="-28%" width="156%" height="156%">` +
		`<feGaussianBlur in="SourceGraphic" stdDeviation="11"/>` +
		`</filter>` +
		`<pattern id="${gridPatternId}" width="64" height="32" patternUnits="userSpaceOnUse">` +
		`<path d="M 32 0 L 64 16 L 32 32 L 0 16 Z" fill="none" stroke="${escapeXml(paletteTokens.grid)}" stroke-width="0.85" class="axon-grid-line"/>` +
		`<circle cx="32" cy="16" r="0.9" fill="${escapeXml(paletteTokens.ink)}" class="axon-grid-dot"/>` +
		`</pattern>` +
		`<radialGradient id="${gridGradId}" cx="50%" cy="50%" r="54%" fx="50%" fy="50%">` +
		`<stop offset="0%" stop-color="#FFFFFF" stop-opacity="1"/>` +
		`<stop offset="70%" stop-color="#FFFFFF" stop-opacity="0.86"/>` +
		`<stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>` +
		`</radialGradient>` +
		`<pattern id="${legacyHatchPatternId}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">` +
		`<line x1="0" y1="0" x2="0" y2="8" stroke="${escapeXml(paletteTokens.prismStroke)}" stroke-width="1.25" stroke-opacity="0.18"/>` +
		`</pattern>` +
		`<mask id="${gridMaskId}">` +
		`<rect x="${viewBox.x}" y="${viewBox.y}" width="${viewBox.width}" height="${viewBox.height}" fill="url(#${gridGradId})"/>` +
		`</mask>` +
		clipPathsSvg.join("") +
		`</defs>` +
		`<g class="axon-static-scene">` +
		`<rect x="${viewBox.x}" y="${viewBox.y}" width="${viewBox.width}" height="${viewBox.height}" fill="${escapeXml(paletteTokens.paper)}"/>` +
		`<rect x="${viewBox.x - 160}" y="${viewBox.y - 160}" width="${viewBox.width + 320}" height="${viewBox.height + 320}" fill="url(#${gridPatternId})" mask="url(#${gridMaskId})"/>` +
		(ringsSvg.length > 0
			? `<g class="axon-rings-layer">${ringsSvg.join("")}</g>`
			: "") +
		(zonesSvg.length > 0
			? `<g class="axon-zones-layer">${zonesSvg.join("")}</g>`
			: "") +
		`<g class="axon-pipes-layer">${pipesSvg.join("")}</g>` +
		`<g class="axon-nodes-layer">${nodesSvg.join("")}</g>` +
		`<g class="axon-ports-layer">${portsSvg.join("")}</g>` +
		`<g class="axon-packets-layer">${packetsSvg.join("")}</g>` +
		`<g class="axon-pipe-labels-layer">${labelsSvg.join("")}</g>` +
		`</g>` +
		`</svg>`
	);
}

export { parseAxonSpec };
