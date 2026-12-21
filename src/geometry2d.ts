import type {
	AxonNode,
	AxonNodeKind,
	AxonPipe,
	AxonPipeCurve,
	AxonSpec,
	AxonViewBox,
	AxonViewBoxObject,
	AxonZone,
} from "./types.js";

export const GRID2D_X_STEP = 164;
export const GRID2D_Y_STEP = 96;
export const PIPE2D_CORNER_RADIUS = 10;

export type PortSide2D = "top" | "right" | "bottom" | "left";

export interface Point2D {
	x: number;
	y: number;
}

export interface Rect2D {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface Node2DGeometry {
	node: AxonNode;
	kind: AxonNodeKind;
	/** Top-left X */
	x: number;
	/** Top-left Y */
	y: number;
	width: number;
	height: number;
	/** Center X */
	cx: number;
	/** Center Y */
	cy: number;
	/** Corner border radius */
	rx: number;
	rect: Rect2D;
}

export interface Lane2DGeometry {
	label: string;
	/** Right-aligned X anchor just left of the lane's first node */
	x: number;
	/** Center Y aligned with the lane row */
	y: number;
	/** Bounding rect for viewBox & zone wrapping */
	rect: Rect2D;
	/** Optional enclosing zone ID if all lane nodes share a zone */
	zoneId?: string;
}

export interface Zone2DGeometry {
	zone: AxonZone;
	rect: Rect2D;
	rx: number;
	/** Top-left header label anchor */
	labelPoint: Point2D;
	/** Optional top-right subtitle anchor */
	subtitlePoint?: Point2D;
	/** Optional inner tinted banner strip rect */
	bannerRect?: Rect2D;
}

export interface Pipe2DRouteGeometry {
	pipe: AxonPipe;
	curve: AxonPipeCurve;
	fromSide: PortSide2D;
	toSide: PortSide2D;
	start: Point2D;
	end: Point2D;
	waypoints: Point2D[];
	path: string;
	/** Unit direction angle (degrees) entering `end` for directional arrowheads */
	arrowAngleDeg: number;
	/** Midpoint sample along the route for labels & packets */
	midpoint: Point2D;
	/** Approximate total path length in SVG units */
	length: number;
	/** Bounding rect covering all route points */
	bounds: Rect2D;
}

export interface Pipe2DLabelPlacement {
	pipeId: string;
	text: string;
	point: Point2D;
	width: number;
	height: number;
	rect: Rect2D;
}

export interface Layout2DResult {
	nodes: Node2DGeometry[];
	nodeMap: Map<string, Node2DGeometry>;
	lanes: Lane2DGeometry[];
	zones: Zone2DGeometry[];
	pipeRoutes: Map<string, Pipe2DRouteGeometry>;
	pipeLabels: Map<string, Pipe2DLabelPlacement>;
	viewBox: AxonViewBoxObject;
}

function round2(n: number): number {
	return Number(n.toFixed(2));
}

function rectsOverlap(a: Rect2D, b: Rect2D, margin = 0): boolean {
	return !(
		a.x + a.width + margin <= b.x ||
		b.x + b.width + margin <= a.x ||
		a.y + a.height + margin <= b.y ||
		b.y + b.height + margin <= a.y
	);
}

function estimateTextWidth(text: string, charPx: number): number {
	return Math.ceil(text.length * charPx);
}

/**
 * Estimates crisp 2D card dimensions from title, subtitle, kind, and explicit overrides.
 * When rendering a native `projection: "2d"` spec, explicit `width`/`height` are used directly
 * (clamped to readable minimums). When projecting an isometric spec into 2D on the fly,
 * iso extrusion `height` (e.g. 28) is ignored in favor of comfortable 2D card dimensions.
 */
export function compute2DNodeSize(
	node: AxonNode,
	isNative2D: boolean,
): { width: number; height: number; rx: number; kind: AxonNodeKind } {
	const kind: AxonNodeKind = node.kind ?? "box";
	const titleW = estimateTextWidth(node.title, kind === "emphasis" ? 8.2 : 7.6);
	const subW = node.subtitle ? estimateTextWidth(node.subtitle, 6.4) : 0;
	const contentW = Math.max(titleW, subW);

	const padX = kind === "milestone" ? 30 : kind === "pill" ? 30 : kind === "emphasis" ? 32 : 24;
	const minW = kind === "milestone" ? 76 : kind === "emphasis" ? 104 : 74;
	const maxW = 196;
	const autoWidth = Math.max(minW, Math.min(maxW, contentW + padX));

	let autoHeight: number;
	if (kind === "emphasis") {
		autoHeight = node.subtitle ? 72 : 58;
	} else if (kind === "milestone") {
		autoHeight = node.subtitle ? 48 : 38;
	} else if (kind === "pill") {
		autoHeight = node.subtitle ? 48 : 38;
	} else {
		autoHeight = node.subtitle ? 52 : 40;
	}

	const width =
		isNative2D && node.width !== undefined
			? Math.max(56, node.width)
			: autoWidth;
	const height =
		isNative2D && node.height !== undefined
			? Math.max(32, node.height)
			: autoHeight;

	const rx =
		kind === "pill" || kind === "milestone"
			? round2(height / 2)
			: kind === "emphasis"
				? 10
				: 8;

	return {
		width: round2(width),
		height: round2(height),
		rx,
		kind,
	};
}

/**
 * Projects a single node's `(x, y)` coordinates onto the 2D schematic grid.
 */
export function project2D(x: number, y: number): Point2D {
	return {
		x: round2(x * GRID2D_X_STEP),
		y: round2(y * GRID2D_Y_STEP),
	};
}

function makeNodeGeom(
	node: AxonNode,
	cx: number,
	cy: number,
	width: number,
	height: number,
	rx: number,
	kind: AxonNodeKind,
): Node2DGeometry {
	const x = round2(cx - width / 2);
	const y = round2(cy - height / 2);
	return {
		node,
		kind,
		x,
		y,
		width,
		height,
		cx: round2(cx),
		cy: round2(cy),
		rx,
		rect: { x, y, width, height },
	};
}

/**
 * Resolves any overlapping 2D cards deterministically (e.g. when toggling dense isometric
 * specs like Ring Deployment or Service Mesh into 2D mode) without disturbing well-spaced layouts.
 */
function resolve2DOverlaps(nodes: Node2DGeometry[]): Node2DGeometry[] {
	const result = nodes.map((n) => ({
		...n,
		rect: { ...n.rect },
	}));
	const padX = 20;
	const padY = 18;
	const maxIterations = 24;

	for (let iter = 0; iter < maxIterations; iter += 1) {
		let moved = false;
		for (let i = 0; i < result.length; i += 1) {
			for (let j = i + 1; j < result.length; j += 1) {
				const a = result[i];
				const b = result[j];
				const minDistX = (a.width + b.width) / 2 + padX;
				const minDistY = (a.height + b.height) / 2 + padY;
				const dx = b.cx - a.cx;
				const dy = b.cy - a.cy;
				const overlapX = minDistX - Math.abs(dx);
				const overlapY = minDistY - Math.abs(dy);

				if (overlapX > 0.5 && overlapY > 0.5) {
					moved = true;
					// Push apart along the axis requiring less displacement (keep same-lane nodes aligned horizontally)
					const sameLane =
						a.node.lane !== undefined && a.node.lane === b.node.lane;
					if (sameLane || overlapX <= overlapY) {
						const shift = overlapX / 2 + 1;
						const dir = dx >= 0 ? 1 : -1;
						a.cx = round2(a.cx - dir * shift);
						b.cx = round2(b.cx + dir * shift);
					} else {
						const shift = overlapY / 2 + 1;
						const dir = dy >= 0 ? 1 : -1;
						a.cy = round2(a.cy - dir * shift);
						b.cy = round2(b.cy + dir * shift);
					}
					a.x = round2(a.cx - a.width / 2);
					a.y = round2(a.cy - a.height / 2);
					a.rect = { x: a.x, y: a.y, width: a.width, height: a.height };
					b.x = round2(b.cx - b.width / 2);
					b.y = round2(b.cy - b.height / 2);
					b.rect = { x: b.x, y: b.y, width: b.width, height: b.height };
				}
			}
		}
		if (!moved) break;
	}

	return result;
}

/**
 * Computes left-aligned swimlane labels (`agent 1`, `agent 2`, `agent N`) for nodes specifying `lane`.
 */
export function compute2DLanes(
	nodes: Node2DGeometry[],
	zones?: AxonZone[],
): Lane2DGeometry[] {
	const groups = new Map<string, Node2DGeometry[]>();
	for (const geom of nodes) {
		const lane = geom.node.lane;
		if (!lane) continue;
		const list = groups.get(lane);
		if (list) {
			list.push(geom);
		} else {
			groups.set(lane, [geom]);
		}
	}

	if (groups.size === 0) return [];

	const nodeZoneMap = new Map<string, string>();
	for (const zone of zones ?? []) {
		for (const id of zone.nodes) {
			if (!nodeZoneMap.has(id)) {
				nodeZoneMap.set(id, zone.id);
			}
		}
	}

	// Align lanes sharing the same zone to a common left column
	const zoneMinX = new Map<string, number>();
	for (const list of groups.values()) {
		const firstZone = nodeZoneMap.get(list[0].node.id);
		const minNodeX = Math.min(...list.map((g) => g.x));
		if (firstZone) {
			const prev = zoneMinX.get(firstZone);
			zoneMinX.set(firstZone, prev === undefined ? minNodeX : Math.min(prev, minNodeX));
		}
	}

	const lanes: Lane2DGeometry[] = [];
	for (const [label, list] of groups.entries()) {
		const firstZone = nodeZoneMap.get(list[0].node.id);
		const sharedZone =
			firstZone && list.every((g) => nodeZoneMap.get(g.node.id) === firstZone)
				? firstZone
				: undefined;
		const leftmostX = sharedZone
			? (zoneMinX.get(sharedZone) ?? Math.min(...list.map((g) => g.x)))
			: Math.min(...list.map((g) => g.x));
		const avgY =
			list.reduce((sum, g) => sum + g.cy, 0) / Math.max(1, list.length);
		const labelWidth = Math.max(52, estimateTextWidth(label, 7.1) + 10);
		const labelHeight = 18;
		const anchorX = round2(leftmostX - 14);
		const rect: Rect2D = {
			x: round2(anchorX - labelWidth),
			y: round2(avgY - labelHeight / 2),
			width: labelWidth,
			height: labelHeight,
		};
		lanes.push({
			label,
			x: anchorX,
			y: round2(avgY),
			rect,
			zoneId: sharedZone,
		});
	}

	return lanes;
}

/**
 * Computes 2D rounded-rect zones wrapping their enclosed nodes, lane labels,
 * internal rework loops, top header row, and optional inner tinted `banner` strip.
 */
export function compute2DZones(
	zones: AxonZone[] | undefined,
	nodeMap: Map<string, Node2DGeometry>,
	lanes: Lane2DGeometry[],
	pipes: AxonPipe[],
): Zone2DGeometry[] {
	if (!zones || zones.length === 0) return [];

	const results: Zone2DGeometry[] = [];

	for (const zone of zones) {
		const memberGeoms = zone.nodes
			.map((id) => nodeMap.get(id))
			.filter((g): g is Node2DGeometry => g !== undefined);
		if (memberGeoms.length === 0) continue;

		const memberIds = new Set(zone.nodes);
		const zoneLanes = lanes.filter((l) => l.zoneId === zone.id);

		let minX = Math.min(...memberGeoms.map((g) => g.x));
		let minY = Math.min(...memberGeoms.map((g) => g.y));
		let maxX = Math.max(...memberGeoms.map((g) => g.x + g.width));
		let maxY = Math.max(...memberGeoms.map((g) => g.y + g.height));

		for (const lane of zoneLanes) {
			minX = Math.min(minX, lane.rect.x);
			minY = Math.min(minY, lane.rect.y);
			maxY = Math.max(maxY, lane.rect.y + lane.rect.height);
		}

		// Reserve extra bottom space if any internal rework loop drops beneath the bottom row of this zone
		const hasBottomRework = pipes.some((p) => {
			if (p.curve !== "rework") return false;
			if (!memberIds.has(p.from) || !memberIds.has(p.to)) return false;
			const fromG = nodeMap.get(p.from);
			const toG = nodeMap.get(p.to);
			if (!fromG || !toG) return false;
			return Math.max(fromG.y + fromG.height, toG.y + toG.height) >= maxY - 14;
		});

		const padX = zone.padding ? Math.round(zone.padding * 36) : 18;
		const headerH = 30;
		const bannerH = zone.banner ? 30 : 0;
		const topPad = headerH + bannerH + (zone.banner ? 14 : 10);
		const bottomPad = hasBottomRework ? 34 : 20;

		// Ensure zone is wide enough for header + subtitle and optional banner
		const headerMinW =
			estimateTextWidth(zone.label, 8) +
			(zone.subtitle ? estimateTextWidth(zone.subtitle, 6.8) + 26 : 0) +
			32;
		const bannerMinW = zone.banner
			? estimateTextWidth(zone.banner, 6.8) + 40
			: 0;
		const contentW = maxX - minX + padX * 2;
		const finalW = Math.max(contentW, headerMinW, bannerMinW);
		const extraW = finalW - contentW;

		const rect: Rect2D = {
			x: round2(minX - padX - extraW / 2),
			y: round2(minY - topPad),
			width: round2(finalW),
			height: round2(maxY - minY + topPad + bottomPad),
		};

		const labelPoint: Point2D = {
			x: round2(rect.x + 14),
			y: round2(rect.y + 20),
		};

		const subtitlePoint: Point2D | undefined = zone.subtitle
			? {
					x: round2(rect.x + rect.width - 14),
					y: round2(rect.y + 20),
				}
			: undefined;

		const bannerRect: Rect2D | undefined = zone.banner
			? {
					x: round2(rect.x + 12),
					y: round2(rect.y + headerH + 2),
					width: round2(rect.width - 24),
					height: 24,
				}
			: undefined;

		results.push({
			zone,
			rect,
			rx: zone.cornerRadius !== undefined ? Math.min(24, zone.cornerRadius) : 12,
			labelPoint,
			subtitlePoint,
			bannerRect,
		});
	}

	return results;
}

/**
 * Builds an SVG path string with crisp rounded corners from an ordered list of waypoints.
 */
export function buildRounded2DPath(
	waypoints: readonly Point2D[],
	cornerRadius = PIPE2D_CORNER_RADIUS,
): string {
	if (waypoints.length === 0) return "";
	if (waypoints.length === 1) {
		return `M ${round2(waypoints[0].x)} ${round2(waypoints[0].y)}`;
	}

	// Remove consecutive duplicate points
	const pts: Point2D[] = [waypoints[0]];
	for (let i = 1; i < waypoints.length; i += 1) {
		const prev = pts[pts.length - 1];
		const curr = waypoints[i];
		if (Math.hypot(curr.x - prev.x, curr.y - prev.y) > 0.5) {
			pts.push(curr);
		}
	}

	if (pts.length === 1) {
		return `M ${round2(pts[0].x)} ${round2(pts[0].y)}`;
	}
	if (pts.length === 2) {
		return `M ${round2(pts[0].x)} ${round2(pts[0].y)} L ${round2(pts[1].x)} ${round2(pts[1].y)}`;
	}

	const cmds: string[] = [`M ${round2(pts[0].x)} ${round2(pts[0].y)}`];

	for (let i = 1; i < pts.length - 1; i += 1) {
		const prev = pts[i - 1];
		const curr = pts[i];
		const next = pts[i + 1];

		const v1x = prev.x - curr.x;
		const v1y = prev.y - curr.y;
		const len1 = Math.hypot(v1x, v1y);

		const v2x = next.x - curr.x;
		const v2y = next.y - curr.y;
		const len2 = Math.hypot(v2x, v2y);

		if (len1 < 0.5 || len2 < 0.5) {
			cmds.push(`L ${round2(curr.x)} ${round2(curr.y)}`);
			continue;
		}

		// Collinear check
		const cross = Math.abs((v1x / len1) * (v2y / len2) - (v1y / len1) * (v2x / len2));
		if (cross < 0.02) {
			cmds.push(`L ${round2(curr.x)} ${round2(curr.y)}`);
			continue;
		}

		const r = Math.min(cornerRadius, len1 * 0.45, len2 * 0.45);
		const p1x = curr.x + (v1x / len1) * r;
		const p1y = curr.y + (v1y / len1) * r;
		const p2x = curr.x + (v2x / len2) * r;
		const p2y = curr.y + (v2y / len2) * r;

		cmds.push(`L ${round2(p1x)} ${round2(p1y)}`);
		cmds.push(
			`Q ${round2(curr.x)} ${round2(curr.y)} ${round2(p2x)} ${round2(p2y)}`,
		);
	}

	const last = pts[pts.length - 1];
	cmds.push(`L ${round2(last.x)} ${round2(last.y)}`);
	return cmds.join(" ");
}

function polylineLength(pts: readonly Point2D[]): number {
	let total = 0;
	for (let i = 1; i < pts.length; i += 1) {
		total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
	}
	return round2(total);
}

/**
 * Samples a point along a polyline route at normalized distance `t` in `[0, 1]`.
 */
export function sample2DWaypoints(
	waypoints: readonly Point2D[],
	t: number,
): Point2D {
	if (waypoints.length === 0) return { x: 0, y: 0 };
	if (waypoints.length === 1) return waypoints[0];
	const clamped = Math.max(0, Math.min(1, t));
	const total = polylineLength(waypoints);
	if (total <= 0.01) return waypoints[0];

	const targetDist = total * clamped;
	let acc = 0;
	for (let i = 1; i < waypoints.length; i += 1) {
		const a = waypoints[i - 1];
		const b = waypoints[i];
		const segLen = Math.hypot(b.x - a.x, b.y - a.y);
		if (acc + segLen >= targetDist || i === waypoints.length - 1) {
			const localT = segLen > 0.001 ? (targetDist - acc) / segLen : 0;
			return {
				x: round2(a.x + (b.x - a.x) * localT),
				y: round2(a.y + (b.y - a.y) * localT),
			};
		}
		acc += segLen;
	}
	return waypoints[waypoints.length - 1];
}

function choose2DPorts(
	from: Node2DGeometry,
	to: Node2DGeometry,
	curve: AxonPipeCurve,
): { fromSide: PortSide2D; toSide: PortSide2D } {
	if (curve === "rework") {
		return { fromSide: "bottom", toSide: "bottom" };
	}

	const dx = to.cx - from.cx;
	const dy = to.cy - from.cy;

	if (curve === "arc") {
		// Long right-to-left feedback loop anchors cleanly bottom -> bottom
		if (dx < -40) {
			return { fromSide: "bottom", toSide: "bottom" };
		}
		if (Math.abs(dx) >= Math.abs(dy)) {
			return dx >= 0
				? { fromSide: "top", toSide: "top" }
				: { fromSide: "bottom", toSide: "bottom" };
		}
		return dy >= 0
			? { fromSide: "right", toSide: "right" }
			: { fromSide: "left", toSide: "left" };
	}

	// Same column (vertical stack)
	if (Math.abs(dx) < Math.max(from.width, to.width) * 0.45) {
		return dy >= 0
			? { fromSide: "bottom", toSide: "top" }
			: { fromSide: "top", toSide: "bottom" };
	}

	// Primarily horizontal
	if (Math.abs(dx) >= Math.abs(dy) * 0.45) {
		return dx >= 0
			? { fromSide: "right", toSide: "left" }
			: { fromSide: "left", toSide: "right" };
	}

	return dy >= 0
		? { fromSide: "bottom", toSide: "top" }
		: { fromSide: "top", toSide: "bottom" };
}

function portAnchor(
	geom: Node2DGeometry,
	side: PortSide2D,
	offset = 0,
): Point2D {
	const maxOffY = Math.max(0, geom.height * 0.34);
	const maxOffX = Math.max(0, geom.width * 0.34);
	switch (side) {
		case "right":
			return {
				x: round2(geom.x + geom.width),
				y: round2(geom.cy + Math.max(-maxOffY, Math.min(maxOffY, offset))),
			};
		case "left":
			return {
				x: round2(geom.x),
				y: round2(geom.cy + Math.max(-maxOffY, Math.min(maxOffY, offset))),
			};
		case "top":
			return {
				x: round2(geom.cx + Math.max(-maxOffX, Math.min(maxOffX, offset))),
				y: round2(geom.y),
			};
		case "bottom":
			return {
				x: round2(geom.cx + Math.max(-maxOffX, Math.min(maxOffX, offset))),
				y: round2(geom.y + geom.height),
			};
	}
}

function segmentHitsRect(a: Point2D, b: Point2D, rect: Rect2D, pad = 4): boolean {
	const minX = Math.min(a.x, b.x);
	const maxX = Math.max(a.x, b.x);
	const minY = Math.min(a.y, b.y);
	const maxY = Math.max(a.y, b.y);
	return !(
		maxX < rect.x - pad ||
		minX > rect.x + rect.width + pad ||
		maxY < rect.y - pad ||
		minY > rect.y + rect.height + pad
	);
}

function boundsOfPoints(points: readonly Point2D[]): Rect2D {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const p of points) {
		if (p.x < minX) minX = p.x;
		if (p.y < minY) minY = p.y;
		if (p.x > maxX) maxX = p.x;
		if (p.y > maxY) maxY = p.y;
	}
	if (!Number.isFinite(minX)) {
		return { x: 0, y: 0, width: 0, height: 0 };
	}
	return {
		x: round2(minX),
		y: round2(minY),
		width: round2(maxX - minX),
		height: round2(maxY - minY),
	};
}

/**
 * Computes a crisp 2D pipe route with rounded orthogonal corners, rework return loops,
 * or sweeping closed-loop return arcs.
 */
export function compute2DPipeRoute(
	pipe: AxonPipe,
	from: Node2DGeometry,
	to: Node2DGeometry,
	allNodes: readonly Node2DGeometry[],
	allZones: readonly Zone2DGeometry[],
	portOffsets?: { startOffset?: number; endOffset?: number },
): Pipe2DRouteGeometry {
	const curve: AxonPipeCurve =
		pipe.curve ?? (pipe.kind === "redirect" ? "arc" : "orthogonal");
	const { fromSide, toSide } = choose2DPorts(from, to, curve);
	const start = portAnchor(from, fromSide, portOffsets?.startOffset ?? 0);
	const end = portAnchor(to, toSide, portOffsets?.endOffset ?? 0);

	const obstacles = allNodes.filter(
		(n) => n.node.id !== from.node.id && n.node.id !== to.node.id,
	);

	let waypoints: Point2D[];
	let cornerRadius = PIPE2D_CORNER_RADIUS;

	if (curve === "rework") {
		cornerRadius = 8;
		const dropY = round2(Math.max(start.y, end.y) + 18);
		if (from.node.id === to.node.id) {
			waypoints = [
				{ x: round2(from.cx + 12), y: start.y },
				{ x: round2(from.cx + 12), y: dropY },
				{ x: round2(from.cx - 12), y: dropY },
				{ x: round2(from.cx - 12), y: end.y },
			];
		} else {
			waypoints = [
				start,
				{ x: start.x, y: dropY },
				{ x: end.x, y: dropY },
				end,
			];
		}
	} else if (curve === "arc") {
		cornerRadius = 16;
		if (fromSide === "bottom" && toSide === "bottom") {
			// Sweep cleanly beneath all nodes and zones so the closed loop never crosses a box
			const maxNodeBottom = Math.max(
				...allNodes.map((n) => n.y + n.height),
				start.y,
				end.y,
			);
			const maxZoneBottom =
				allZones.length > 0
					? Math.max(...allZones.map((z) => z.rect.y + z.rect.height))
					: maxNodeBottom;
			const loopY = round2(Math.max(maxNodeBottom, maxZoneBottom) + 32);
			waypoints = [
				start,
				{ x: start.x, y: loopY },
				{ x: end.x, y: loopY },
				end,
			];
		} else if (fromSide === "top" && toSide === "top") {
			const minNodeTop = Math.min(...allNodes.map((n) => n.y), start.y, end.y);
			const minZoneTop =
				allZones.length > 0
					? Math.min(...allZones.map((z) => z.rect.y))
					: minNodeTop;
			const archY = round2(Math.min(minNodeTop, minZoneTop) - 28);
			waypoints = [
				start,
				{ x: start.x, y: archY },
				{ x: end.x, y: archY },
				end,
			];
		} else {
			const outerX =
				fromSide === "right"
					? round2(Math.max(start.x, end.x) + 36)
					: round2(Math.min(start.x, end.x) - 36);
			waypoints = [
				start,
				{ x: outerX, y: start.y },
				{ x: outerX, y: end.y },
				end,
			];
		}
	} else if (curve === "elbow") {
		if (
			(fromSide === "right" || fromSide === "left") &&
			(toSide === "top" || toSide === "bottom")
		) {
			waypoints = [start, { x: end.x, y: start.y }, end];
		} else if (
			(fromSide === "top" || fromSide === "bottom") &&
			(toSide === "left" || toSide === "right")
		) {
			waypoints = [start, { x: start.x, y: end.y }, end];
		} else if (Math.abs(start.y - end.y) < 2) {
			waypoints = [start, end];
		} else {
			const midX = round2((start.x + end.x) / 2);
			waypoints = [start, { x: midX, y: start.y }, { x: midX, y: end.y }, end];
		}
	} else {
		// Default "orthogonal" Manhattan routing
		const isHorizontal =
			(fromSide === "right" && toSide === "left") ||
			(fromSide === "left" && toSide === "right");
		const isVertical =
			(fromSide === "bottom" && toSide === "top") ||
			(fromSide === "top" && toSide === "bottom");

		if (isHorizontal) {
			const alignedY = Math.abs(start.y - end.y) < 3;
			const straightBlocked =
				alignedY &&
				obstacles.some((ob) => segmentHitsRect(start, end, ob.rect, 4));

			if (alignedY && !straightBlocked) {
				const flatY = round2((start.y + end.y) / 2);
				waypoints = [
					{ x: start.x, y: flatY },
					{ x: end.x, y: flatY },
				];
			} else if (straightBlocked) {
				// Detour neatly above the blocking obstacle(s)
				const blocking = obstacles.filter((ob) =>
					segmentHitsRect(start, end, ob.rect, 4),
				);
				const clearY = round2(Math.min(...blocking.map((b) => b.y)) - 22);
				const stubOut = fromSide === "right" ? start.x + 18 : start.x - 18;
				const stubIn = toSide === "left" ? end.x - 18 : end.x + 18;
				waypoints = [
					start,
					{ x: round2(stubOut), y: start.y },
					{ x: round2(stubOut), y: clearY },
					{ x: round2(stubIn), y: clearY },
					{ x: round2(stubIn), y: end.y },
					end,
				];
			} else {
				const midX = round2((start.x + end.x) / 2);
				waypoints = [
					start,
					{ x: midX, y: start.y },
					{ x: midX, y: end.y },
					end,
				];
			}
		} else if (isVertical) {
			const alignedX = Math.abs(start.x - end.x) < 3;
			const straightBlocked =
				alignedX &&
				obstacles.some((ob) => segmentHitsRect(start, end, ob.rect, 4));

			if (alignedX && !straightBlocked) {
				const flatX = round2((start.x + end.x) / 2);
				waypoints = [
					{ x: flatX, y: start.y },
					{ x: flatX, y: end.y },
				];
			} else if (straightBlocked) {
				const blocking = obstacles.filter((ob) =>
					segmentHitsRect(start, end, ob.rect, 4),
				);
				const clearX = round2(
					Math.max(...blocking.map((b) => b.x + b.width)) + 22,
				);
				const stubOut = fromSide === "bottom" ? start.y + 16 : start.y - 16;
				const stubIn = toSide === "top" ? end.y - 16 : end.y + 16;
				waypoints = [
					start,
					{ x: start.x, y: round2(stubOut) },
					{ x: clearX, y: round2(stubOut) },
					{ x: clearX, y: round2(stubIn) },
					{ x: end.x, y: round2(stubIn) },
					end,
				];
			} else {
				const midY = round2((start.y + end.y) / 2);
				waypoints = [
					start,
					{ x: start.x, y: midY },
					{ x: end.x, y: midY },
					end,
				];
			}
		} else {
			const midX = round2((start.x + end.x) / 2);
			waypoints = [
				start,
				{ x: midX, y: start.y },
				{ x: midX, y: end.y },
				end,
			];
		}
	}

	const path = buildRounded2DPath(waypoints, cornerRadius);
	const prevPt = waypoints[waypoints.length - 2] ?? start;
	const endPt = waypoints[waypoints.length - 1] ?? end;
	const arrowAngleDeg = round2(
		(Math.atan2(endPt.y - prevPt.y, endPt.x - prevPt.x) * 180) / Math.PI,
	);
	const midpoint = sample2DWaypoints(waypoints, 0.5);
	const length = polylineLength(waypoints);
	const bounds = boundsOfPoints(waypoints);

	return {
		pipe,
		curve,
		fromSide,
		toSide,
		start: waypoints[0] ?? start,
		end: endPt,
		waypoints,
		path,
		arrowAngleDeg,
		midpoint,
		length,
		bounds,
	};
}

/**
 * Resolves centered, non-overlapping pill label placements along 2D pipe routes.
 */
export function resolve2DPipeLabels(
	pipes: readonly AxonPipe[],
	routes: Map<string, Pipe2DRouteGeometry>,
	nodes: readonly Node2DGeometry[],
): Map<string, Pipe2DLabelPlacement> {
	const placements = new Map<string, Pipe2DLabelPlacement>();
	const placedRects: Rect2D[] = [];
	const nodeRects = nodes.map((n) => n.rect);

	for (const pipe of pipes) {
		if (!pipe.label) continue;
		const route = routes.get(pipe.id);
		if (!route) continue;

		const width = Math.max(40, estimateTextWidth(pipe.label, 6.7) + 16);
		const height = 20;

		const candidates: Point2D[] = [
			sample2DWaypoints(route.waypoints, 0.5),
			sample2DWaypoints(route.waypoints, 0.42),
			sample2DWaypoints(route.waypoints, 0.58),
			{
				x: route.midpoint.x,
				y: round2(route.midpoint.y - 16),
			},
			{
				x: route.midpoint.x,
				y: round2(route.midpoint.y + 16),
			},
		];

		let chosen = candidates[0];
		for (const pt of candidates) {
			const rect: Rect2D = {
				x: round2(pt.x - width / 2),
				y: round2(pt.y - height / 2),
				width,
				height,
			};
			const hitsNode = nodeRects.some((nr) => rectsOverlap(rect, nr, 4));
			const hitsLabel = placedRects.some((pr) => rectsOverlap(rect, pr, 4));
			if (!hitsNode && !hitsLabel) {
				chosen = pt;
				break;
			}
		}

		const finalRect: Rect2D = {
			x: round2(chosen.x - width / 2),
			y: round2(chosen.y - height / 2),
			width,
			height,
		};
		placedRects.push(finalRect);
		placements.set(pipe.id, {
			pipeId: pipe.id,
			text: pipe.label,
			point: chosen,
			width,
			height,
			rect: finalRect,
		});
	}

	return placements;
}

function parseExplicitViewBox(viewBox: AxonViewBox): AxonViewBoxObject | null {
	if (typeof viewBox === "string") {
		const parts = viewBox
			.trim()
			.split(/[\s,]+/)
			.map(Number);
		if (
			parts.length === 4 &&
			parts.every((n) => Number.isFinite(n)) &&
			parts[2] > 0 &&
			parts[3] > 0
		) {
			return { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
		}
		return null;
	}
	return { ...viewBox };
}

/**
 * Computes a tight, balanced SVG viewBox enclosing all 2D nodes, zones, lanes,
 * pipe routes, and pill labels.
 */
export function compute2DViewBox(
	nodes: readonly Node2DGeometry[],
	zones: readonly Zone2DGeometry[],
	lanes: readonly Lane2DGeometry[],
	pipeRoutes: Map<string, Pipe2DRouteGeometry>,
	pipeLabels: Map<string, Pipe2DLabelPlacement>,
	explicitViewBox?: AxonViewBox,
	padding = 28,
): AxonViewBoxObject {
	if (explicitViewBox) {
		const parsed = parseExplicitViewBox(explicitViewBox);
		if (parsed) return parsed;
	}

	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;

	const includeRect = (r: Rect2D) => {
		if (r.x < minX) minX = r.x;
		if (r.y < minY) minY = r.y;
		if (r.x + r.width > maxX) maxX = r.x + r.width;
		if (r.y + r.height > maxY) maxY = r.y + r.height;
	};

	for (const n of nodes) includeRect(n.rect);
	for (const z of zones) includeRect(z.rect);
	for (const l of lanes) includeRect(l.rect);
	for (const r of pipeRoutes.values()) {
		includeRect({
			x: r.bounds.x - 8,
			y: r.bounds.y - 8,
			width: r.bounds.width + 16,
			height: r.bounds.height + 16,
		});
	}
	for (const lbl of pipeLabels.values()) includeRect(lbl.rect);

	if (!Number.isFinite(minX)) {
		return { x: 0, y: 0, width: 640, height: 320 };
	}

	return {
		x: Math.floor(minX - padding),
		y: Math.floor(minY - padding),
		width: Math.ceil(maxX - minX + padding * 2),
		height: Math.ceil(maxY - minY + padding * 2),
	};
}

/**
 * Computes the complete deterministic 2D Cartesian layout for any `AxonSpec`:
 * nodes, swimlane labels, zone containers, rounded orthogonal/rework/arc pipes,
 * non-overlapping pill labels, and balanced `viewBox`.
 */
export function compute2DLayout(spec: AxonSpec): Layout2DResult {
	const isNative2D = spec.projection === "2d";

	const rawNodes = spec.nodes.map((node) => {
		const center = project2D(node.x, node.y);
		const { width, height, rx, kind } = compute2DNodeSize(node, isNative2D);
		return makeNodeGeom(node, center.x, center.y, width, height, rx, kind);
	});

	const nodes = resolve2DOverlaps(rawNodes);
	const nodeMap = new Map<string, Node2DGeometry>();
	for (const g of nodes) {
		nodeMap.set(g.node.id, g);
	}

	const lanes = compute2DLanes(nodes, spec.zones);
	const zones = compute2DZones(spec.zones, nodeMap, lanes, spec.pipes);

	// Group pipes sharing an identical (nodeId, side) to stagger fan-out / fan-in anchors cleanly
	const outGroups = new Map<string, AxonPipe[]>();
	const inGroups = new Map<string, AxonPipe[]>();
	const preliminarySides = new Map<
		string,
		{ fromSide: PortSide2D; toSide: PortSide2D }
	>();

	for (const pipe of spec.pipes) {
		const fromG = nodeMap.get(pipe.from);
		const toG = nodeMap.get(pipe.to);
		if (!fromG || !toG) continue;
		const curve: AxonPipeCurve =
			pipe.curve ?? (pipe.kind === "redirect" ? "arc" : "orthogonal");
		const sides = choose2DPorts(fromG, toG, curve);
		preliminarySides.set(pipe.id, sides);

		const outKey = `${pipe.from}:${sides.fromSide}`;
		const outList = outGroups.get(outKey);
		if (outList) outList.push(pipe);
		else outGroups.set(outKey, [pipe]);

		const inKey = `${pipe.to}:${sides.toSide}`;
		const inList = inGroups.get(inKey);
		if (inList) inList.push(pipe);
		else inGroups.set(inKey, [pipe]);
	}

	const startOffsets = new Map<string, number>();
	for (const [key, list] of outGroups.entries()) {
		if (list.length <= 1) continue;
		const side = key.split(":")[1] as PortSide2D;
		const sorted = [...list].sort((a, b) => {
			const toA = nodeMap.get(a.to);
			const toB = nodeMap.get(b.to);
			if (!toA || !toB) return 0;
			return side === "left" || side === "right"
				? toA.cy - toB.cy
				: toA.cx - toB.cx;
		});
		const spread = Math.min(14, 28 / Math.max(1, sorted.length - 1));
		sorted.forEach((p, idx) => {
			const centered = idx - (sorted.length - 1) / 2;
			startOffsets.set(p.id, round2(centered * spread));
		});
	}

	const endOffsets = new Map<string, number>();
	for (const [key, list] of inGroups.entries()) {
		if (list.length <= 1) continue;
		const side = key.split(":")[1] as PortSide2D;
		const sorted = [...list].sort((a, b) => {
			const fromA = nodeMap.get(a.from);
			const fromB = nodeMap.get(b.from);
			if (!fromA || !fromB) return 0;
			return side === "left" || side === "right"
				? fromA.cy - fromB.cy
				: fromA.cx - fromB.cx;
		});
		const spread = Math.min(14, 28 / Math.max(1, sorted.length - 1));
		sorted.forEach((p, idx) => {
			const centered = idx - (sorted.length - 1) / 2;
			endOffsets.set(p.id, round2(centered * spread));
		});
	}

	const pipeRoutes = new Map<string, Pipe2DRouteGeometry>();
	for (const pipe of spec.pipes) {
		const fromG = nodeMap.get(pipe.from);
		const toG = nodeMap.get(pipe.to);
		if (!fromG || !toG) continue;
		pipeRoutes.set(
			pipe.id,
			compute2DPipeRoute(pipe, fromG, toG, nodes, zones, {
				startOffset: startOffsets.get(pipe.id) ?? 0,
				endOffset: endOffsets.get(pipe.id) ?? 0,
			}),
		);
	}

	const pipeLabels = resolve2DPipeLabels(spec.pipes, pipeRoutes, nodes);
	const viewBox = compute2DViewBox(
		nodes,
		zones,
		lanes,
		pipeRoutes,
		pipeLabels,
		spec.viewBox,
	);

	return {
		nodes,
		nodeMap,
		lanes,
		zones,
		pipeRoutes,
		pipeLabels,
		viewBox,
	};
}
