import type {
	AxonLayoutMode,
	AxonNode,
	AxonNodeShape,
	AxonPipe,
	AxonRing,
	AxonShapeCount,
	AxonStage,
	AxonViewBox,
	AxonViewBoxObject,
	AxonZone,
	AxonZoneShape,
} from "./types.js";

export interface IsoPoint {
	x: number;
	y: number;
}

export interface AxonRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export type AxonPortSide = "nw" | "ne" | "se" | "sw";

export interface VisiblePortSockets {
	/** Back-Left rear wall exact geometric center (tucks behind perspective) */
	nw: IsoPoint;
	/** Back-Right rear wall exact geometric center (tucks behind perspective) */
	ne: IsoPoint;
	/** Front-Right visible wall exact geometric center */
	se: IsoPoint;
	/** Front-Left visible wall exact geometric center */
	sw: IsoPoint;
}

export interface PipePortSocket {
	point: IsoPoint;
	side: AxonPortSide | "top" | "rim";
}

export interface PrismGeometry {
	node: AxonNode;
	center: IsoPoint;
	w: number;
	d: number;
	h: number;
	shape: AxonNodeShape;
	count: AxonShapeCount;
	/** Total vertical extrusion height below the top diamond/ellipse plane */
	visualHeight: number;
	/** Extra headroom above cy - d (e.g. raised sub-cubes on a cluster plinth) */
	topLift: number;
	ports: CubePorts;
}

export interface CubePorts {
	/** Back-Left rear face exact geometric center (nw) */
	BL: IsoPoint;
	/** Back-Right rear face exact geometric center (ne) */
	BR: IsoPoint;
	/** Front-Right visible face exact geometric center (se) */
	FR: IsoPoint;
	/** Front-Left visible face exact geometric center (sw) */
	FL: IsoPoint;
	/** Center of top face */
	TOP: IsoPoint;
}

export interface PipeRouteGeometry {
	path: string;
	start: IsoPoint;
	end: IsoPoint;
	/** Visible surface attachment socket on the source node */
	startSocket: PipePortSocket;
	/** Visible surface attachment socket on the destination node */
	endSocket: PipePortSocket;
	/** Exact midpoint along the SVG path (t = 0.5) */
	midPoint: IsoPoint;
	/** Default label anchor point (refined by resolvePipeLabelPlacements) */
	labelPoint: IsoPoint;
	/** Tangent angle in degrees at the destination port (for directional arrow heads) */
	endAngleDeg: number;
	/** Quadratic Bezier control point for curved redirect arcs */
	controlPoint?: IsoPoint;
	/** Outward unit normal for curved redirect arcs */
	outwardNormal?: IsoPoint;
	/** Polyline vertices for orthogonal flow/sync pipes */
	polyline?: IsoPoint[];
}

export interface PipeLabelPlacement {
	point: IsoPoint;
	rect: AxonRect;
	width: number;
	height: number;
}

export interface ZonePlateGeometry {
	zone: AxonZone;
	/** 4 isometric floor diamond/parallelogram vertices ordered [north, east, south, west] */
	corners: [IsoPoint, IsoPoint, IsoPoint, IsoPoint];
	/** Resolved zone contour silhouette ("plate" | "cloud" | "organic") */
	shape: AxonZoneShape;
	/** Effective corner radius in SVG px applied to isometric plate corners */
	cornerRadius: number;
	/** Closed SVG path for the top surface of the isometric floor plate, cloud, or organic contour */
	surfacePath: string;
	/** Left front 3D plinth lip path (west -> south; empty for freeform/fade) */
	leftLipPath: string;
	/** Right front 3D plinth lip path (south -> east; empty for freeform/fade) */
	rightLipPath: string;
	/** Outer bounding box covering the floor plate and 3D plinth lip */
	boundsRect: AxonRect;
	/** Isometric area proxy used for descending depth-layer sorting (outer zones beneath nested zones) */
	area: number;
	/** Resolved collision-free label pill placement */
	labelPlacement: PipeLabelPlacement;
	/** Formatted label text ("Label" or "Label · Subtitle") */
	displayLabel: string;
}

export interface RingEllipseProjection {
	/** Projected 2:1 isometric center coordinate */
	center: IsoPoint;
	/** Outer ellipse horizontal semi-axis (strict 2:1: rx = 2 * ry) */
	rx: number;
	/** Outer ellipse vertical semi-axis */
	ry: number;
	/** Inner ellipse horizontal semi-axis (0 when solid inner disk) */
	innerRx: number;
	/** Inner ellipse vertical semi-axis (0 when solid inner disk) */
	innerRy: number;
}

export interface RingTrafficPaths {
	/** Clamped 0–100 traffic split percentage */
	percent: number;
	/** Progress arc along the ring's outer isometric rim (empty at 0%, closed ellipse at 100%) */
	arcPath: string;
	/** Tinted directional sector wedge / annular slice (empty at 0%, full band at 100%) */
	wedgePath: string;
	/** Start point on the outer rim (12 o'clock / startAngleDeg) */
	startPoint: IsoPoint | null;
	/** End tip point on the outer rim for partial splits (0 < percent < 100) */
	endPoint: IsoPoint | null;
}

export interface RingGeometry {
	ring: AxonRing;
	/** Projected 2:1 isometric center coordinate */
	center: IsoPoint;
	/** Outer ellipse horizontal semi-axis (rx = 2 * ry) */
	rx: number;
	/** Outer ellipse vertical semi-axis */
	ry: number;
	/** Inner ellipse horizontal semi-axis (0 when solid inner disk) */
	innerRx: number;
	/** Inner ellipse vertical semi-axis (0 when solid inner disk) */
	innerRy: number;
	/** Closed SVG path for the outer isometric ellipse rim */
	outerRimPath: string;
	/** Closed SVG path for the inner isometric ellipse rim (empty when solid inner disk) */
	innerRimPath: string;
	/** Closed annular band path (fill-rule="evenodd") or solid inner disk path */
	bandPath: string;
	/** Point on the outer rim where the ring callout pill anchors */
	rimAnchor: IsoPoint;
	/** Resolved callout pill angle in degrees (0 = right, 90 = bottom, 180 = left, 270 = top) */
	labelAngleDeg: number;
	/** Collision-free outer rim callout pill placement */
	labelPlacement: PipeLabelPlacement;
	/** Outer bounding box covering the ellipse rim and callout pill */
	boundsRect: AxonRect;
}

/** Standard 2:1 isometric projection basis vectors */
export const ISO_U_DX = 200;
export const ISO_U_DY = 100;
export const ISO_V_DX = -152;
export const ISO_V_DY = 76;

/** Exact 2:1 isometric ring scale per grid radius unit (average of U/V projection vectors: rx = 176, ry = 88) */
export const ISO_RING_UNIT_RX = (ISO_U_DX + Math.abs(ISO_V_DX)) / 2;
export const ISO_RING_UNIT_RY = (ISO_U_DY + ISO_V_DY) / 2;

export const DEFAULT_NODE_WIDTH = 74;
export const DEFAULT_NODE_HEIGHT = 28;

/** Mandatory perpendicular stub clearance (SVG px) before any isometric elbow turn */
export const PIPE_STUB_LENGTH = 28;

const INV_SQRT5 = 1 / Math.sqrt(5);

/**
 * Exact 2:1 isometric unit outward perpendicular normal for each of the 4 vertical faces:
 * - `se` (bottom-right wall): `(+2, +1) / √5`
 * - `sw` (bottom-left wall):  `(-2, +1) / √5`
 * - `ne` (top-right wall):    `(+2, -1) / √5`
 * - `nw` (top-left wall):     `(-2, -1) / √5`
 */
export function getFaceNormal(side: AxonPortSide): IsoPoint {
	switch (side) {
		case "se":
			return { x: 2 * INV_SQRT5, y: INV_SQRT5 };
		case "sw":
			return { x: -2 * INV_SQRT5, y: INV_SQRT5 };
		case "ne":
			return { x: 2 * INV_SQRT5, y: -INV_SQRT5 };
		case "nw":
			return { x: -2 * INV_SQRT5, y: -INV_SQRT5 };
	}
}

/**
 * Returns the exact geometric center of a prism's top face across all 5 architectural shapes
 * (`cube`, `cylinder`, `stack` top wafer, `shard` top center, `cluster` plinth center).
 */
export function getTopFaceCenter(prism: PrismGeometry): IsoPoint {
	return {
		x: round2(prism.center.x),
		y: round2(prism.center.y),
	};
}

/**
 * Returns the overhead arc / packet launch & landing pad anchor on a prism's top face.
 * When a non-cluster entity renders a top-face title, shifts the dot upward so the
 * combined `[dot + gap + title]` composition sits vertically centered on the top diamond
 * with generous breathing room between the dot and the title letters.
 */
export function getTopFacePadAnchor(prism: PrismGeometry): IsoPoint {
	if (prism.shape === "cluster" || prism.node.title.trim().length === 0) {
		return getTopFaceCenter(prism);
	}
	const lift = Math.min(8, Math.max(5, round2(prism.d * 0.22)));
	return {
		x: round2(prism.center.x),
		y: round2(prism.center.y - lift),
	};
}

/**
 * Returns the baseline Y coordinate for a prism's top-face title text, vertically
 * balanced with `getTopFacePadAnchor()` when an overhead pad is present.
 */
export function getTopFaceTitleY(
	prism: PrismGeometry,
	hasTopPad: boolean,
): number {
	if (prism.shape === "cluster") {
		return round2(prism.center.y + prism.d * 0.44);
	}
	if (hasTopPad && prism.node.title.trim().length > 0) {
		const lift = Math.min(8, Math.max(5, round2(prism.d * 0.22)));
		return round2(prism.center.y + lift + 5);
	}
	return round2(prism.center.y + 4);
}

function round2(n: number): number {
	return Number(n.toFixed(2));
}

function round1(n: number): number {
	return Number(n.toFixed(1));
}

/**
 * Projects 2D grid coordinates (x = U-axis down-right, y = V-axis down-left)
 * into crisp 2:1 isometric SVG coordinates.
 */
export function projectIso(x: number, y: number): IsoPoint {
	return {
		x: round2(x * ISO_U_DX + y * ISO_V_DX),
		y: round2(x * ISO_U_DY + y * ISO_V_DY),
	};
}

/**
 * Computes effective vertical extrusion height and upper lift for each architectural shape.
 */
export function computeShapeMetrics(
	shape: AxonNodeShape,
	count: AxonShapeCount,
	h: number,
): { visualHeight: number; topLift: number; slabH: number; slabGap: number } {
	if (shape === "cylinder") {
		const visualHeight = Math.max(h + 10, 40);
		return { visualHeight, topLift: 0, slabH: visualHeight, slabGap: 0 };
	}
	if (shape === "stack") {
		const slabH = count === 4 ? 10 : count === 3 ? 12 : 15;
		const slabGap = count === 4 ? 5 : 6;
		const visualHeight = (count - 1) * (slabH + slabGap) + slabH;
		return { visualHeight, topLift: 0, slabH, slabGap };
	}
	if (shape === "shard") {
		const visualHeight = Math.max(h + 4, 32);
		return { visualHeight, topLift: 0, slabH: visualHeight, slabGap: 0 };
	}
	if (shape === "cluster") {
		const visualHeight = Math.max(18, Math.round(h * 0.68));
		return { visualHeight, topLift: 10, slabH: visualHeight, slabGap: 0 };
	}
	return { visualHeight: h, topLift: 0, slabH: h, slabGap: 0 };
}

/**
 * Computes the exact geometric center of all 4 vertical side faces (`BL`/`nw`, `BR`/`ne`,
 * `FR`/`se`, `FL`/`sw`) and the top anchor for a prism centered at `center`.
 * - Front faces (`se`, `sw`): dead-center horizontally (50%) and vertically (50%) on the
 *   visible front wall (adapted per shape: mid-height on `cube`/`cylinder`, middle wafer on
 *   `stack`, middle shard on `shard`, base plinth center on `cluster`).
 * - Back faces (`nw`, `ne`): exact geometric center of the rear wall, naturally tucked
 *   behind the isometric top face in 3D perspective.
 */
export function computeCubePorts(
	center: IsoPoint,
	w: number,
	d: number,
	h: number,
	shape: AxonNodeShape = "cube",
	count: AxonShapeCount = 3,
): CubePorts {
	if (shape === "cylinder") {
		const rx = w * 0.88;
		const ry = d * 0.88;
		const diag = Math.SQRT1_2;
		const midH = h * 0.5;
		return {
			BL: {
				x: round2(center.x - rx * diag),
				y: round2(center.y - ry * diag + midH),
			},
			BR: {
				x: round2(center.x + rx * diag),
				y: round2(center.y - ry * diag + midH),
			},
			FR: {
				x: round2(center.x + rx * diag),
				y: round2(center.y + ry * diag + midH),
			},
			FL: {
				x: round2(center.x - rx * diag),
				y: round2(center.y + ry * diag + midH),
			},
			TOP: {
				x: round2(center.x),
				y: round2(center.y),
			},
		};
	}

	if (shape === "stack") {
		const { slabH, slabGap } = computeShapeMetrics("stack", count, h);
		const midTierIdx = Math.floor((count - 1) / 2);
		const midH = midTierIdx * (slabH + slabGap) + slabH * 0.5;
		return {
			BL: {
				x: round2(center.x - w * 0.5),
				y: round2(center.y - d * 0.5 + midH),
			},
			BR: {
				x: round2(center.x + w * 0.5),
				y: round2(center.y - d * 0.5 + midH),
			},
			FR: {
				x: round2(center.x + w * 0.5),
				y: round2(center.y + d * 0.5 + midH),
			},
			FL: {
				x: round2(center.x - w * 0.5),
				y: round2(center.y + d * 0.5 + midH),
			},
			TOP: {
				x: round2(center.x),
				y: round2(center.y),
			},
		};
	}

	if (shape === "shard") {
		const midH = h * 0.5;
		const gapU = count === 4 ? 0.032 : 0.04;
		const midIdx = Math.floor((count - 1) / 2);
		const u0 = midIdx === 0 ? 0 : midIdx / count + gapU / 2;
		const u1 = midIdx === count - 1 ? 1 : (midIdx + 1) / count - gapU / 2;
		const uMid = (u0 + u1) / 2;
		return {
			// u = 0, v = 0.5 (solid back-left face of first shard)
			BL: {
				x: round2(center.x - w * 0.5),
				y: round2(center.y - d * 0.5 + midH),
			},
			// u = uMid, v = 0 (back-right face of middle shard)
			BR: {
				x: round2(center.x + uMid * w),
				y: round2(center.y + (uMid - 1) * d + midH),
			},
			// u = 1, v = 0.5 (solid front-right face of last shard)
			FR: {
				x: round2(center.x + w * 0.5),
				y: round2(center.y + d * 0.5 + midH),
			},
			// u = uMid, v = 1 (front-left face of middle shard)
			FL: {
				x: round2(center.x + (uMid - 1) * w),
				y: round2(center.y + uMid * d + midH),
			},
			TOP: {
				x: round2(center.x),
				y: round2(center.y),
			},
		};
	}

	const midH = h * 0.5;
	return {
		BL: {
			x: round2(center.x - w * 0.5),
			y: round2(center.y - d * 0.5 + midH),
		},
		BR: {
			x: round2(center.x + w * 0.5),
			y: round2(center.y - d * 0.5 + midH),
		},
		FR: {
			x: round2(center.x + w * 0.5),
			y: round2(center.y + d * 0.5 + midH),
		},
		FL: {
			x: round2(center.x - w * 0.5),
			y: round2(center.y + d * 0.5 + midH),
		},
		TOP: {
			x: round2(center.x),
			y: round2(center.y),
		},
	};
}

/**
 * Returns the 4 geometric face-center port sockets (`nw`, `ne`, `se`, `sw`) adapted to a prism's
 * architectural shape (`cube`, `cylinder`, `stack`, `shard`, or `cluster`).
 */
export function getVisiblePortSockets(
	prism: PrismGeometry,
): VisiblePortSockets {
	return {
		nw: prism.ports.BL,
		ne: prism.ports.BR,
		se: prism.ports.FR,
		sw: prism.ports.FL,
	};
}

/**
 * Returns the 4 geometric face-center ports of a prism (never sharp diamond corners).
 */
export function getOuterRimPorts(prism: PrismGeometry): IsoPoint[] {
	const sockets = getVisiblePortSockets(prism);
	return [sockets.nw, sockets.ne, sockets.se, sockets.sw];
}

function pickFaceCenterPort(
	prism: PrismGeometry,
	target: IsoPoint,
): { point: IsoPoint; side: AxonPortSide } {
	const sockets = getVisiblePortSockets(prism);
	const dx = target.x - prism.center.x;
	const dy = target.y - prism.center.y;

	if (dx >= 0 && dy >= 0) {
		return { point: sockets.se, side: "se" };
	}
	if (dx < 0 && dy >= 0) {
		return { point: sockets.sw, side: "sw" };
	}
	if (dx >= 0 && dy < 0) {
		return { point: sockets.ne, side: "ne" };
	}
	return { point: sockets.nw, side: "nw" };
}

/**
 * Computes resolved prism geometry for a node (adapting to `shape` and `count`).
 */
export function computePrismGeometry(node: AxonNode): PrismGeometry {
	const w = node.width ?? DEFAULT_NODE_WIDTH;
	const d = node.depth ?? round2(w / 2);
	const h = node.height ?? DEFAULT_NODE_HEIGHT;
	const shape: AxonNodeShape = node.shape ?? "cube";
	const count: AxonShapeCount = node.count ?? 3;
	const { visualHeight, topLift } = computeShapeMetrics(shape, count, h);
	const center = projectIso(node.x, node.y);
	const ports = computeCubePorts(center, w, d, visualHeight, shape, count);

	return {
		node,
		center,
		w,
		d,
		h,
		shape,
		count,
		visualHeight,
		topLift,
		ports,
	};
}

/**
 * Axis-aligned bounding box intersection test.
 */
export function rectsIntersect(a: AxonRect, b: AxonRect): boolean {
	return (
		a.x < b.x + b.width &&
		a.x + a.width > b.x &&
		a.y < b.y + b.height &&
		a.y + a.height > b.y
	);
}

function rectIntersectionArea(a: AxonRect, b: AxonRect): number {
	const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
	if (ox <= 0) return 0;
	const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
	if (oy <= 0) return 0;
	return ox * oy;
}

function inflateRect(r: AxonRect, pad: number): AxonRect {
	return {
		x: r.x - pad,
		y: r.y - pad,
		width: r.width + pad * 2,
		height: r.height + pad * 2,
	};
}

/**
 * Exact Liang-Barsky line-segment vs. axis-aligned rectangle intersection test.
 */
export function segmentIntersectsRect(
	a: IsoPoint,
	b: IsoPoint,
	rect: AxonRect,
): boolean {
	const minX = rect.x;
	const maxX = rect.x + rect.width;
	const minY = rect.y;
	const maxY = rect.y + rect.height;
	let t0 = 0;
	let t1 = 1;
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const checks: ReadonlyArray<readonly [number, number]> = [
		[-dx, a.x - minX],
		[dx, maxX - a.x],
		[-dy, a.y - minY],
		[dy, maxY - a.y],
	];

	for (const [p, q] of checks) {
		if (Math.abs(p) < 1e-9) {
			if (q < 0) return false;
		} else {
			const r = q / p;
			if (p < 0) {
				if (r > t1) return false;
				if (r > t0) t0 = r;
			} else {
				if (r < t0) return false;
				if (r < t1) t1 = r;
			}
		}
	}

	return t0 <= t1;
}

function computePrismBodyRect(prism: PrismGeometry, margin = 8): AxonRect {
	const topEdge = prism.center.y - prism.d - prism.topLift;
	return {
		x: round1(prism.center.x - prism.w - margin),
		y: round1(topEdge - margin),
		width: round1(prism.w * 2 + margin * 2),
		height: round1(prism.d * 2 + prism.visualHeight + prism.topLift + margin * 2),
	};
}

function computePrismAccessoryRects(
	prism: PrismGeometry,
	margin = 4,
): AxonRect[] {
	const { node, center, d, visualHeight, topLift } = prism;
	const topEdge = center.y - d - topLift;
	const rects: AxonRect[] = [];
	if (node.badge) {
		const badgeWidth = Math.max(82, node.badge.length * 6.6 + 20);
		rects.push({
			x: round1(center.x - badgeWidth / 2 - margin),
			y: round1(topEdge - 28 - margin),
			width: round1(badgeWidth + margin * 2),
			height: round1(20 + margin * 2),
		});
	}
	if (node.subtitle) {
		const subWidth = Math.max(66, node.subtitle.length * 6.8 + 16);
		rects.push({
			x: round1(center.x - subWidth / 2 - margin),
			y: round1(center.y + d + visualHeight + 7 - margin),
			width: round1(subWidth + margin * 2),
			height: round1(18 + margin * 2),
		});
	}
	return rects;
}

/**
 * Computes obstacle bounding boxes for a node prism, its floating badge pill,
 * and its grounded subtitle — used by collision-free pipe & label placement.
 */
export function computeNodeObstacleRects(
	prism: PrismGeometry,
	margin = 6,
): AxonRect[] {
	return [
		computePrismBodyRect(prism, margin),
		...computePrismAccessoryRects(prism, margin),
	];
}

/**
 * Sorts nodes in Painter's algorithm order (back-to-front on the isometric plane)
 * so nearer prisms cleanly overlap farther prisms.
 */
export function sortNodesIsometric(nodes: AxonNode[]): AxonNode[] {
	return [...nodes].sort((a, b) => {
		const depthDiff = a.x + a.y - (b.x + b.y);
		if (Math.abs(depthDiff) > 1e-6) return depthDiff;
		if (Math.abs(a.y - b.y) > 1e-6) return a.y - b.y;
		return a.id.localeCompare(b.id);
	});
}

/**
 * Generates SVG path commands for a polyline with smooth quadratic rounded corners.
 */
export function isoRoundedPath(points: IsoPoint[], radius = 18): string {
	if (points.length === 0) return "";
	if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
	if (points.length === 2) {
		return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
	}

	let d = `M ${points[0].x} ${points[0].y}`;

	for (let i = 1; i < points.length - 1; i += 1) {
		const prev = points[i - 1];
		const curr = points[i];
		const next = points[i + 1];

		const v1x = curr.x - prev.x;
		const v1y = curr.y - prev.y;
		const len1 = Math.hypot(v1x, v1y);

		const v2x = next.x - curr.x;
		const v2y = next.y - curr.y;
		const len2 = Math.hypot(v2x, v2y);

		if (len1 < 1 || len2 < 1) {
			d += ` L ${curr.x} ${curr.y}`;
			continue;
		}

		const r = Math.min(radius, len1 * 0.45, len2 * 0.45);
		const startX = curr.x - (v1x / len1) * r;
		const startY = curr.y - (v1y / len1) * r;
		const endX = curr.x + (v2x / len2) * r;
		const endY = curr.y + (v2y / len2) * r;

		d += ` L ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`;
	}

	const last = points[points.length - 1];
	d += ` L ${last.x} ${last.y}`;
	return d;
}

/**
 * Routes an orthogonal 2:1 isometric path along U -> V -> U axes.
 */
export function isoPipePoints(
	start: IsoPoint,
	end: IsoPoint,
	t = 0.5,
): IsoPoint[] {
	const dx = end.x - start.x;
	const dy = end.y - start.y;
	const a = (dx + 2 * dy) / 4;
	const b = (2 * dy - dx) / 4;

	if (Math.abs(a) < 3 || Math.abs(b) < 3) {
		return [start, end];
	}

	const a1 = a * t;
	const a2 = a * (1 - t);
	const p1: IsoPoint = {
		x: round2(start.x + 2 * a1),
		y: round2(start.y + a1),
	};
	const p2: IsoPoint = {
		x: round2(p1.x - 2 * b),
		y: round2(p1.y + b),
	};
	const p3: IsoPoint = {
		x: round2(p2.x + 2 * a2),
		y: round2(p2.y + a2),
	};
	return [start, p1, p2, p3];
}

/**
 * Routes a V-axis-first orthogonal isometric connector (ideal for `sync` pipes).
 */
export function isoSidePipePoints(
	start: IsoPoint,
	end: IsoPoint,
	t = 0.5,
): IsoPoint[] {
	const dx = end.x - start.x;
	const dy = end.y - start.y;
	const a = (dx + 2 * dy) / 4;
	const b = (2 * dy - dx) / 4;

	if (Math.abs(a) < 3 || Math.abs(b) < 3) {
		return [start, end];
	}

	const b1 = b * t;
	const p1: IsoPoint = {
		x: round2(start.x - 2 * b1),
		y: round2(start.y + b1),
	};
	const p2: IsoPoint = {
		x: round2(p1.x + 2 * a),
		y: round2(p1.y + a),
	};
	return [start, p1, p2, end];
}

function preferredUpwardNormal(from: IsoPoint, to: IsoPoint): IsoPoint {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const dist = Math.hypot(dx, dy);
	if (dist < 1e-6) return { x: 0, y: -1 };
	const n1 = { x: -dy / dist, y: dx / dist };
	const n2 = { x: dy / dist, y: -dx / dist };
	return n1.y <= n2.y ? n1 : n2;
}

function getSideAxis(side: AxonPortSide): { axis: "U" | "V"; sign: 1 | -1 } {
	switch (side) {
		case "se":
			return { axis: "U", sign: 1 };
		case "nw":
			return { axis: "U", sign: -1 };
		case "sw":
			return { axis: "V", sign: 1 };
		case "ne":
			return { axis: "V", sign: -1 };
	}
}

function stepIsoAxis(
	pt: IsoPoint,
	axis: "U" | "V",
	amount: number,
): IsoPoint {
	if (axis === "U") {
		return {
			x: round2(pt.x + 2 * amount),
			y: round2(pt.y + amount),
		};
	}
	return {
		x: round2(pt.x - 2 * amount),
		y: round2(pt.y + amount),
	};
}

function simplifyOrthogonalPolyline(raw: IsoPoint[]): IsoPoint[] {
	if (raw.length <= 2) return raw;
	const deduped: IsoPoint[] = [raw[0]];
	for (let i = 1; i < raw.length; i += 1) {
		const prev = deduped[deduped.length - 1];
		const curr = raw[i];
		if (Math.hypot(curr.x - prev.x, curr.y - prev.y) >= 0.25) {
			deduped.push(curr);
		}
	}
	if (deduped.length <= 2) return deduped;

	const out: IsoPoint[] = [deduped[0]];
	for (let i = 1; i < deduped.length - 1; i += 1) {
		const a = out[out.length - 1];
		const b = deduped[i];
		const c = deduped[i + 1];
		const v1x = b.x - a.x;
		const v1y = b.y - a.y;
		const v2x = c.x - b.x;
		const v2y = c.y - b.y;
		const len1 = Math.hypot(v1x, v1y);
		const len2 = Math.hypot(v2x, v2y);
		if (len1 < 0.25 || len2 < 0.25) continue;
		const dot = (v1x * v2x + v1y * v2y) / (len1 * len2);
		// Merge strictly collinear forward segments (never merge 180° reversals)
		if (dot > 0.999) continue;
		out.push(b);
	}
	out.push(deduped[deduped.length - 1]);
	return out;
}

/**
 * Routes a strict 2:1 isometric orthogonal polyline between `start` and `end`
 * with mandatory outward perpendicular start stub (`faceNormal(startSide) * stubLen`)
 * and mandatory inward perpendicular end stub (`-faceNormal(endSide) * stubLen`).
 * Every segment stays strictly on the 2:1 isometric axes with zero 180° backtracks.
 */
export function routeOrthogonalWithStubs(
	start: IsoPoint,
	startSide: AxonPortSide,
	end: IsoPoint,
	endSide: AxonPortSide,
	t = 0.5,
	stubLen = PIPE_STUB_LENGTH,
): IsoPoint[] {
	const startInfo = getSideAxis(startSide);
	const endInfo = getSideAxis(endSide);
	const stubUnits = stubLen / Math.sqrt(5);

	const fromStub = stepIsoAxis(start, startInfo.axis, startInfo.sign * stubUnits);
	const toStub = stepIsoAxis(end, endInfo.axis, endInfo.sign * stubUnits);

	const dx = toStub.x - fromStub.x;
	const dy = toStub.y - fromStub.y;
	const a = (dx + 2 * dy) / 4;
	const b = (2 * dy - dx) / 4;

	const raw: IsoPoint[] = [start, fromStub];

	if (startInfo.axis === endInfo.axis) {
		const primaryAxis = startInfo.axis;
		const otherAxis: "U" | "V" = primaryAxis === "U" ? "V" : "U";
		const primary = primaryAxis === "U" ? a : b;
		const secondary = primaryAxis === "U" ? b : a;

		if (startInfo.sign === -endInfo.sign) {
			// Opposite-facing ports (e.g. se -> nw, sw -> ne)
			if (primary * startInfo.sign >= -0.25) {
				if (Math.abs(secondary) >= 0.25) {
					const p1 = stepIsoAxis(fromStub, primaryAxis, primary * t);
					const p2 = stepIsoAxis(p1, otherAxis, secondary);
					raw.push(p1, p2);
				}
			} else {
				// Target stub sits behind start stub along primary axis: detour cleanly along otherAxis
				if (Math.abs(secondary) >= 24) {
					const p1 = stepIsoAxis(fromStub, otherAxis, secondary * 0.5);
					const p2 = stepIsoAxis(p1, primaryAxis, primary);
					raw.push(p1, p2);
				} else {
					const detour = (secondary >= 0 ? 1 : -1) * 28;
					const p1 = stepIsoAxis(fromStub, otherAxis, detour);
					const p2 = stepIsoAxis(p1, primaryAxis, primary);
					raw.push(p1, p2);
				}
			}
		} else {
			// Same-facing U-bend (e.g. se -> se, sw -> sw)
			const safeSecondary =
				Math.abs(secondary) >= 2 ? secondary : secondary >= 0 ? 24 : -24;
			if (primary * startInfo.sign >= 0) {
				const p1 = stepIsoAxis(fromStub, primaryAxis, primary);
				if (Math.abs(secondary) < 2) {
					const p2 = stepIsoAxis(p1, otherAxis, safeSecondary);
					raw.push(p1, p2);
				} else {
					raw.push(p1);
				}
			} else {
				const p1 = stepIsoAxis(fromStub, otherAxis, safeSecondary);
				if (Math.abs(secondary) < 2) {
					const p2 = stepIsoAxis(p1, primaryAxis, primary);
					raw.push(p1, p2);
				} else {
					raw.push(p1);
				}
			}
		}
	} else {
		// Perpendicular-axis ports (e.g. se -> sw, ne -> nw, se -> ne)
		const dStart = startInfo.axis === "U" ? a : b;
		const dEnd = endInfo.axis === "U" ? a : b;
		const startForward = dStart * startInfo.sign >= -0.25;
		const endForward = dEnd * -endInfo.sign >= -0.25;

		if (startForward && endForward) {
			// Ideal single-elbow isometric L-bend (e.g. monolith.se -> commerce-api.sw)
			const corner = stepIsoAxis(fromStub, startInfo.axis, dStart);
			raw.push(corner);
		} else if (!startForward && endForward) {
			const p1 = stepIsoAxis(fromStub, endInfo.axis, dEnd * 0.5);
			const p2 = stepIsoAxis(p1, startInfo.axis, dStart);
			raw.push(p1, p2);
		} else {
			// Turn 90° onto endAxis first, then travel along startAxis to toStub
			const p1 = stepIsoAxis(fromStub, endInfo.axis, dEnd);
			raw.push(p1);
		}
	}

	raw.push(toStub, end);
	return simplifyOrthogonalPolyline(raw);
}

/**
 * Picks optimal start & end face-center ports between two isometric prisms based on grid delta
 * and architectural shape geometry (preferring visible curved side walls on cylinders).
 * Redirect arcs anchor strictly to exact face centers (never sharp diamond corners).
 */
export function selectPipePorts(
	from: PrismGeometry,
	to: PrismGeometry,
	kind: AxonPipe["kind"] = "flow",
): {
	start: IsoPoint;
	end: IsoPoint;
	startSide: AxonPortSide;
	endSide: AxonPortSide;
} {
	if (kind === "redirect") {
		const n = preferredUpwardNormal(from.center, to.center);
		const dist = Math.hypot(
			to.center.x - from.center.x,
			to.center.y - from.center.y,
		);
		const bow = Math.max(82, Math.min(165, dist * 0.42));
		const target: IsoPoint = {
			x: (from.center.x + to.center.x) / 2 + n.x * bow,
			y: (from.center.y + to.center.y) / 2 + n.y * bow,
		};
		const startPick = pickFaceCenterPort(from, target);
		const endPick = pickFaceCenterPort(to, target);
		return {
			start: startPick.point,
			end: endPick.point,
			startSide: startPick.side,
			endSide: endPick.side,
		};
	}

	const fromSockets = getVisiblePortSockets(from);
	const toSockets = getVisiblePortSockets(to);
	const du = to.node.x - from.node.x;
	const dv = to.node.y - from.node.y;

	// Cylinders expose wide, crisp visible curved flanks (`sw` left wall & `se` right wall).
	// When arriving from the left/lower-left (+V flank, dv < -0.15) into a cylinder,
	// enter visibly on its curved left wall (`sw`) instead of tucking awkwardly at `nw`.
	if (to.shape === "cylinder" && dv < -0.15) {
		if (du >= 0) {
			const startSide: AxonPortSide = Math.abs(du) >= Math.abs(dv) ? "se" : "ne";
			return {
				start: fromSockets[startSide],
				end: toSockets.sw,
				startSide,
				endSide: "sw",
			};
		}
		const startSide: AxonPortSide = Math.abs(du) >= Math.abs(dv) ? "nw" : "ne";
		return {
			start: fromSockets[startSide],
			end: toSockets.se,
			startSide,
			endSide: "se",
		};
	}

	if (Math.abs(du) >= Math.abs(dv)) {
		if (du >= 0) {
			return {
				start: fromSockets.se,
				end: toSockets.nw,
				startSide: "se",
				endSide: "nw",
			};
		}
		return {
			start: fromSockets.nw,
			end: toSockets.se,
			startSide: "nw",
			endSide: "se",
		};
	}

	if (dv >= 0) {
		return {
			start: fromSockets.sw,
			end: toSockets.ne,
			startSide: "sw",
			endSide: "ne",
		};
	}
	return {
		start: fromSockets.ne,
		end: toSockets.sw,
		startSide: "ne",
		endSide: "sw",
	};
}

function samplePolyline(
	points: IsoPoint[],
	t: number,
): { point: IsoPoint; tangent: IsoPoint; normal: IsoPoint } {
	if (points.length === 0) {
		return {
			point: { x: 0, y: 0 },
			tangent: { x: 1, y: 0 },
			normal: { x: 0, y: -1 },
		};
	}
	if (points.length === 1) {
		return {
			point: points[0],
			tangent: { x: 1, y: 0 },
			normal: { x: 0, y: -1 },
		};
	}

	const clampedT = Math.max(0, Math.min(1, t));
	let total = 0;
	const segLengths: number[] = [];
	for (let i = 0; i < points.length - 1; i += 1) {
		const len = Math.hypot(
			points[i + 1].x - points[i].x,
			points[i + 1].y - points[i].y,
		);
		segLengths.push(len);
		total += len;
	}

	if (total < 1e-6) {
		return {
			point: points[0],
			tangent: { x: 1, y: 0 },
			normal: { x: 0, y: -1 },
		};
	}

	const targetDist = total * clampedT;
	let acc = 0;
	for (let i = 0; i < segLengths.length; i += 1) {
		const len = segLengths[i];
		if (acc + len >= targetDist || i === segLengths.length - 1) {
			const ratio = len > 0 ? Math.max(0, Math.min(1, (targetDist - acc) / len)) : 0;
			const p0 = points[i];
			const p1 = points[i + 1];
			const dx = p1.x - p0.x;
			const dy = p1.y - p0.y;
			const segLen = Math.hypot(dx, dy) || 1;
			const tx = dx / segLen;
			const ty = dy / segLen;
			// Prefer upward normal for readability
			const n1 = { x: -ty, y: tx };
			const n2 = { x: ty, y: -tx };
			const normal = n1.y <= n2.y ? n1 : n2;
			return {
				point: {
					x: round1(p0.x + dx * ratio),
					y: round1(p0.y + dy * ratio),
				},
				tangent: { x: tx, y: ty },
				normal,
			};
		}
		acc += len;
	}

	return {
		point: points[points.length - 1],
		tangent: { x: 1, y: 0 },
		normal: { x: 0, y: -1 },
	};
}

function sampleQuadBezier(
	start: IsoPoint,
	ctrl: IsoPoint,
	end: IsoPoint,
	t: number,
	outwardNormal?: IsoPoint,
): { point: IsoPoint; tangent: IsoPoint; normal: IsoPoint } {
	const u = 1 - t;
	const x = u * u * start.x + 2 * u * t * ctrl.x + t * t * end.x;
	const y = u * u * start.y + 2 * u * t * ctrl.y + t * t * end.y;
	const dxdt = 2 * u * (ctrl.x - start.x) + 2 * t * (end.x - ctrl.x);
	const dydt = 2 * u * (ctrl.y - start.y) + 2 * t * (end.y - ctrl.y);
	const len = Math.hypot(dxdt, dydt) || 1;
	const tx = dxdt / len;
	const ty = dydt / len;
	const n1 = { x: -ty, y: tx };
	const n2 = { x: ty, y: -tx };
	let normal = n1.y <= n2.y ? n1 : n2;
	if (outwardNormal) {
		const dot1 = n1.x * outwardNormal.x + n1.y * outwardNormal.y;
		const dot2 = n2.x * outwardNormal.x + n2.y * outwardNormal.y;
		normal = dot1 >= dot2 ? n1 : n2;
	}
	return {
		point: { x: round1(x), y: round1(y) },
		tangent: { x: tx, y: ty },
		normal,
	};
}

/**
 * Samples a point, unit tangent, and unit normal at `t ∈ [0, 1]` along any pipe route.
 */
export function samplePipeRoute(
	route: PipeRouteGeometry,
	t: number,
): { point: IsoPoint; tangent: IsoPoint; normal: IsoPoint } {
	if (route.controlPoint) {
		return sampleQuadBezier(
			route.start,
			route.controlPoint,
			route.end,
			t,
			route.outwardNormal,
		);
	}
	return samplePolyline(route.polyline ?? [route.start, route.end], t);
}

function computeEndAngleDeg(
	points: IsoPoint[],
	fallbackStart: IsoPoint,
	fallbackEnd: IsoPoint,
): number {
	for (let i = points.length - 1; i >= 1; i -= 1) {
		const dx = points[i].x - points[i - 1].x;
		const dy = points[i].y - points[i - 1].y;
		if (Math.hypot(dx, dy) > 0.5) {
			return round1((Math.atan2(dy, dx) * 180) / Math.PI);
		}
	}
	return round1(
		(Math.atan2(
			fallbackEnd.y - fallbackStart.y,
			fallbackEnd.x - fallbackStart.x,
		) *
			180) /
			Math.PI,
	);
}

function uvFromPt(pt: IsoPoint): { u: number; v: number } {
	return {
		u: (2 * pt.y + pt.x) / 4,
		v: (2 * pt.y - pt.x) / 4,
	};
}

function ptFromUV(u: number, v: number): IsoPoint {
	return {
		x: round2(2 * (u - v)),
		y: round2(u + v),
	};
}

function sideToDir(side: AxonPortSide): 0 | 1 | 2 | 3 {
	switch (side) {
		case "se":
			return 0; // +U
		case "nw":
			return 1; // -U
		case "sw":
			return 2; // +V
		case "ne":
			return 3; // -V
	}
}

function uniqueSortedCoords(
	values: number[],
	pinned: number[],
	eps = 2.5,
): number[] {
	const sorted = [...values].sort((a, b) => a - b);
	const merged: number[] = [];
	for (const val of sorted) {
		if (merged.length === 0 || val - merged[merged.length - 1] > eps) {
			merged.push(val);
		}
	}
	// Guarantee exact pinned endpoints exist in the grid
	for (const p of pinned) {
		let found = false;
		for (let i = 0; i < merged.length; i += 1) {
			if (Math.abs(merged[i] - p) <= eps) {
				merged[i] = p;
				found = true;
				break;
			}
		}
		if (!found) merged.push(p);
	}
	merged.sort((a, b) => a - b);
	// Final dedupe after replacing pinned values
	const clean: number[] = [];
	for (const val of merged) {
		if (clean.length === 0 || Math.abs(val - clean[clean.length - 1]) > 1e-4) {
			clean.push(val);
		}
	}
	return clean;
}

function polylineHitsAnyRect(
	points: IsoPoint[],
	rects: AxonRect[],
	skipFirstSeg = false,
	skipLastSeg = false,
): boolean {
	if (rects.length === 0 || points.length < 2) return false;
	const startIdx = skipFirstSeg ? 1 : 0;
	const endIdx = skipLastSeg ? points.length - 2 : points.length - 1;
	for (let i = startIdx; i < endIdx; i += 1) {
		const a = points[i];
		const b = points[i + 1];
		for (const r of rects) {
			if (segmentIntersectsRect(a, b, r)) return true;
		}
	}
	return false;
}

function computeSelfCoreRect(prism: PrismGeometry): AxonRect {
	const { center, w, d, visualHeight } = prism;
	const hw = w * 0.52;
	const hd = d * 0.52;
	return {
		x: round1(center.x - hw),
		y: round1(center.y - hd),
		width: round1(hw * 2),
		height: round1(hd * 2 + visualHeight * 0.55),
	};
}

function routeOrthogonalHanan(
	start: IsoPoint,
	startSide: AxonPortSide,
	end: IsoPoint,
	endSide: AxonPortSide,
	otherBodyRects: AxonRect[],
	accessoryRects: AxonRect[],
	selfCoreRects: AxonRect[],
	stubLen = PIPE_STUB_LENGTH,
): { points: IsoPoint[]; cost: number; bodyHits: number } {
	const startInfo = getSideAxis(startSide);
	const endInfo = getSideAxis(endSide);
	const stubUnits = stubLen / Math.sqrt(5);

	const fromStub = stepIsoAxis(start, startInfo.axis, startInfo.sign * stubUnits);
	const toStub = stepIsoAxis(end, endInfo.axis, endInfo.sign * stubUnits);

	let stubHits = 0;
	for (const obs of otherBodyRects) {
		if (segmentIntersectsRect(start, fromStub, obs)) stubHits += 1;
		if (segmentIntersectsRect(toStub, end, obs)) stubHits += 1;
	}

	const startUV = uvFromPt(fromStub);
	const endUV = uvFromPt(toStub);

	const uCandidates: number[] = [
		startUV.u,
		endUV.u,
		(startUV.u + endUV.u) / 2,
	];
	const vCandidates: number[] = [
		startUV.v,
		endUV.v,
		(startUV.v + endUV.v) / 2,
	];

	const addRectCorridors = (rect: AxonRect, pads: readonly number[]) => {
		const rCorners: IsoPoint[] = [
			{ x: rect.x, y: rect.y },
			{ x: rect.x + rect.width, y: rect.y },
			{ x: rect.x + rect.width, y: rect.y + rect.height },
			{ x: rect.x, y: rect.y + rect.height },
		];
		let uMin = Number.POSITIVE_INFINITY;
		let uMax = Number.NEGATIVE_INFINITY;
		let vMin = Number.POSITIVE_INFINITY;
		let vMax = Number.NEGATIVE_INFINITY;
		for (const c of rCorners) {
			const uv = uvFromPt(c);
			if (uv.u < uMin) uMin = uv.u;
			if (uv.u > uMax) uMax = uv.u;
			if (uv.v < vMin) vMin = uv.v;
			if (uv.v > vMax) vMax = uv.v;
		}
		for (const pad of pads) {
			uCandidates.push(uMin - pad, uMax + pad);
			vCandidates.push(vMin - pad, vMax + pad);
		}
	};

	for (const r of otherBodyRects) {
		addRectCorridors(r, [10, 26]);
	}
	for (const r of selfCoreRects) {
		addRectCorridors(r, [16]);
	}

	const us = uniqueSortedCoords(uCandidates, [startUV.u, endUV.u]);
	const vs = uniqueSortedCoords(vCandidates, [startUV.v, endUV.v]);
	const nU = us.length;
	const nV = vs.length;

	const findNearestIdx = (arr: number[], target: number): number => {
		let best = 0;
		let bestDist = Number.POSITIVE_INFINITY;
		for (let i = 0; i < arr.length; i += 1) {
			const dist = Math.abs(arr[i] - target);
			if (dist < bestDist) {
				bestDist = dist;
				best = i;
			}
		}
		return best;
	};

	const startUi = findNearestIdx(us, startUV.u);
	const startVi = findNearestIdx(vs, startUV.v);
	const endUi = findNearestIdx(us, endUV.u);
	const endVi = findNearestIdx(vs, endUV.v);

	const startDir = sideToDir(startSide);
	const endDir = sideToDir(endSide);
	const endInwardDir = (endDir ^ 1) as 0 | 1 | 2 | 3;

	const totalStates = nU * nV * 4;
	const stateId = (ui: number, vi: number, dir: number) =>
		((ui * nV + vi) << 2) | dir;

	const dist = new Float64Array(totalStates);
	dist.fill(Number.POSITIVE_INFINITY);
	const prev = new Int32Array(totalStates);
	prev.fill(-1);
	const visited = new Uint8Array(totalStates);

	// Cache screen points for every grid intersection
	const gridPts: IsoPoint[] = new Array(nU * nV);
	for (let ui = 0; ui < nU; ui += 1) {
		for (let vi = 0; vi < nV; vi += 1) {
			gridPts[ui * nV + vi] = ptFromUV(us[ui], vs[vi]);
		}
	}

	// Simple binary min-heap for fast deterministic Dijkstra
	const heapIds: number[] = [];
	const heapCosts: number[] = [];
	const pushHeap = (id: number, cost: number) => {
		let i = heapIds.length;
		heapIds.push(id);
		heapCosts.push(cost);
		while (i > 0) {
			const p = (i - 1) >> 1;
			if (heapCosts[p] <= cost) break;
			heapIds[i] = heapIds[p];
			heapCosts[i] = heapCosts[p];
			i = p;
		}
		heapIds[i] = id;
		heapCosts[i] = cost;
	};
	const popHeap = (): number => {
		const top = heapIds[0];
		const lastId = heapIds.pop()!;
		const lastCost = heapCosts.pop()!;
		if (heapIds.length > 0) {
			let i = 0;
			const len = heapIds.length;
			while (true) {
				const l = (i << 1) + 1;
				const r = l + 1;
				let smallest = i;
				if (l < len && heapCosts[l] < lastCost) smallest = l;
				if (
					r < len &&
					heapCosts[r] < (smallest === i ? lastCost : heapCosts[l])
				) {
					smallest = r;
				}
				if (smallest === i) break;
				heapIds[i] = heapIds[smallest];
				heapCosts[i] = heapCosts[smallest];
				i = smallest;
			}
			heapIds[i] = lastId;
			heapCosts[i] = lastCost;
		}
		return top;
	};

	const initialState = stateId(startUi, startVi, startDir);
	dist[initialState] = 0;
	pushHeap(initialState, 0);

	const dU = [1, -1, 0, 0];
	const dV = [0, 0, 1, -1];
	const OBSTACLE_PENALTY = 1_000_000;
	const ACCESSORY_PENALTY = 180;
	const BEND_PENALTY = 68;

	let bestGoalState = -1;
	let bestGoalCost = Number.POSITIVE_INFINITY;

	while (heapIds.length > 0) {
		const cur = popHeap();
		if (visited[cur]) continue;
		visited[cur] = 1;

		const curCost = dist[cur];
		if (curCost >= bestGoalCost) break;

		const curDir = cur & 3;
		const cell = cur >> 2;
		const ui = Math.floor(cell / nV);
		const vi = cell % nV;

		if (ui === endUi && vi === endVi && cur !== initialState) {
			if (curDir !== endDir) {
				const finalTurn = curDir === endInwardDir ? 0 : BEND_PENALTY;
				const totalCost = curCost + finalTurn;
				if (totalCost < bestGoalCost) {
					bestGoalCost = totalCost;
					bestGoalState = cur;
				}
			}
			continue;
		}

		const pA = gridPts[ui * nV + vi];

		for (let ndir = 0; ndir < 4; ndir += 1) {
			// Strictly forbid 180° hairpin reversals
			if (ndir === (curDir ^ 1)) continue;
			const nui = ui + dU[ndir];
			const nvi = vi + dV[ndir];
			if (nui < 0 || nui >= nU || nvi < 0 || nvi >= nV) continue;

			// Do not step into goal with a direction that forces a 180° reversal on the final stub
			if (nui === endUi && nvi === endVi && ndir === endDir) continue;

			const pB = gridPts[nui * nV + nvi];
			const segLen = Math.hypot(pB.x - pA.x, pB.y - pA.y);
			let stepCost = segLen + (ndir !== curDir ? BEND_PENALTY : 0);

			let hitsBody = false;
			for (const obs of otherBodyRects) {
				if (segmentIntersectsRect(pA, pB, obs)) {
					hitsBody = true;
					break;
				}
			}
			if (!hitsBody) {
				for (const core of selfCoreRects) {
					if (segmentIntersectsRect(pA, pB, core)) {
						hitsBody = true;
						break;
					}
				}
			}
			if (hitsBody) {
				stepCost += OBSTACLE_PENALTY;
			} else {
				for (const acc of accessoryRects) {
					if (segmentIntersectsRect(pA, pB, acc)) {
						stepCost += ACCESSORY_PENALTY;
						break;
					}
				}
			}

			const nextState = stateId(nui, nvi, ndir);
			const nextCost = curCost + stepCost;
			if (nextCost < dist[nextState]) {
				dist[nextState] = nextCost;
				prev[nextState] = cur;
				pushHeap(nextState, nextCost);
			}
		}
	}

	if (bestGoalState === -1) {
		const fallback = routeOrthogonalWithStubs(
			start,
			startSide,
			end,
			endSide,
			0.5,
			stubLen,
		);
		return {
			points: fallback,
			cost: 10_000_000,
			bodyHits: 10,
		};
	}

	// Reconstruct grid points from goal back to start
	const gridPath: IsoPoint[] = [];
	let trace = bestGoalState;
	while (trace !== -1) {
		const cell = trace >> 2;
		const ui = Math.floor(cell / nV);
		const vi = cell % nV;
		gridPath.push(gridPts[ui * nV + vi]);
		if (trace === initialState) break;
		trace = prev[trace];
	}
	gridPath.reverse();

	const raw: IsoPoint[] = [start, fromStub, ...gridPath, toStub, end];
	const simplified = simplifyOrthogonalPolyline(raw);
	const bodyHits =
		stubHits +
		(polylineHitsAnyRect(simplified, otherBodyRects) ? 1 : 0);

	return {
		points: simplified,
		cost: bestGoalCost + stubHits * OBSTACLE_PENALTY,
		bodyHits,
	};
}

function buildOverheadArcRoute(
	from: PrismGeometry,
	to: PrismGeometry,
): PipeRouteGeometry {
	const start = getTopFacePadAnchor(from);
	const end = getTopFacePadAnchor(to);
	const dx = end.x - start.x;
	const dy = end.y - start.y;
	const dist = Math.hypot(dx, dy);
	const archHeight = Math.max(104, Math.min(220, dist * 0.44));
	const verticalness =
		dist > 1e-6 ? Math.max(0, 1 - Math.abs(dx) / (Math.abs(dy) + 1e-6)) : 0;
	const sideBow =
		verticalness > 0.35 ? -Math.min(54, dist * 0.22 * verticalness) : 0;
	const ctrl: IsoPoint = {
		x: round1((start.x + end.x) / 2 + sideBow),
		y: round1(Math.min(start.y, end.y) - archHeight),
	};
	const outwardNormal: IsoPoint = { x: 0, y: -1 };
	const midPoint = sampleQuadBezier(
		start,
		ctrl,
		end,
		0.5,
		outwardNormal,
	).point;
	const path = `M ${start.x} ${start.y} Q ${ctrl.x} ${ctrl.y} ${end.x} ${end.y}`;
	const endAngleDeg = round1(
		(Math.atan2(end.y - ctrl.y, end.x - ctrl.x) * 180) / Math.PI,
	);

	return {
		path,
		start,
		end,
		startSocket: { point: start, side: "top" },
		endSocket: { point: end, side: "top" },
		midPoint,
		labelPoint: midPoint,
		endAngleDeg,
		controlPoint: ctrl,
		outwardNormal,
	};
}

/**
 * Computes the complete SVG path, face-center endpoints, directional tangent angle,
 * and label midpoint for any pipe:
 * - Overhead arcs (`kind: "redirect"` or `transport: "udp" | "packet"`) launch from
 *   the exact geometric top-face center of `from` and arch cleanly overhead to the
 *   exact top-face center of `to`.
 * - Floor pipes (`kind: "flow"` / `"sync"`) stay strictly orthogonal on the 2:1
 *   isometric plane and automatically detour around intermediate node obstacles
 *   when `obstaclePrisms` is provided.
 */
export function computePipeRoute(
	pipe: AxonPipe,
	from: PrismGeometry,
	to: PrismGeometry,
	obstaclePrisms?: PrismGeometry[],
): PipeRouteGeometry {
	const kind = pipe.kind ?? "flow";
	const isPacket = pipe.transport === "udp" || pipe.transport === "packet";

	// Overhead curved arcs (both `kind: "redirect"` and periodic UDP/packet pipes)
	// always connect exact top-face center -> exact top-face center above the prisms.
	if (isPacket || kind === "redirect") {
		return buildOverheadArcRoute(from, to);
	}

	const defaultPick = selectPipePorts(from, to, kind);
	let start = defaultPick.start;
	let end = defaultPick.end;
	let startSide = defaultPick.startSide;
	let endSide = defaultPick.endSide;
	let points = routeOrthogonalWithStubs(
		start,
		startSide,
		end,
		endSide,
		0.5,
		PIPE_STUB_LENGTH,
	);

	const otherObstacles = (obstaclePrisms ?? []).filter(
		(p) => p.node.id !== from.node.id && p.node.id !== to.node.id,
	);

	if (otherObstacles.length > 0) {
		const otherBodyRects = otherObstacles.map((p) =>
			computePrismBodyRect(p, 8),
		);
		const selfCoreRects = [computeSelfCoreRect(from), computeSelfCoreRect(to)];

		const baselineHitsBody =
			polylineHitsAnyRect(points, otherBodyRects) ||
			polylineHitsAnyRect(points, selfCoreRects, true, true);

		if (baselineHitsBody) {
			const accessoryRects = otherObstacles.flatMap((p) =>
				computePrismAccessoryRects(p, 4),
			);
			const fromSockets = getVisiblePortSockets(from);
			const toSockets = getVisiblePortSockets(to);
			const du = to.node.x - from.node.x;
			const dv = to.node.y - from.node.y;

			// Build prioritized natural candidate port pairs (default first, then directional alternates)
			const candidateStartSides: AxonPortSide[] = [defaultPick.startSide];
			const pushUniqueSide = (arr: AxonPortSide[], s: AxonPortSide) => {
				if (!arr.includes(s)) arr.push(s);
			};
			pushUniqueSide(candidateStartSides, du >= 0 ? "se" : "nw");
			pushUniqueSide(candidateStartSides, dv >= 0 ? "sw" : "ne");

			const candidateEndSides: AxonPortSide[] = [defaultPick.endSide];
			pushUniqueSide(candidateEndSides, du >= 0 ? "nw" : "se");
			pushUniqueSide(candidateEndSides, dv >= 0 ? "ne" : "sw");

			let bestResult: {
				start: IsoPoint;
				end: IsoPoint;
				startSide: AxonPortSide;
				endSide: AxonPortSide;
				points: IsoPoint[];
				score: number;
			} | null = null;

			for (const sSide of candidateStartSides) {
				for (const eSide of candidateEndSides) {
					const sPt = fromSockets[sSide];
					const ePt = toSockets[eSide];
					const isDefaultPair =
						sSide === defaultPick.startSide && eSide === defaultPick.endSide;
					const routed = routeOrthogonalHanan(
						sPt,
						sSide,
						ePt,
						eSide,
						otherBodyRects,
						accessoryRects,
						selfCoreRects,
						PIPE_STUB_LENGTH,
					);
					// Mild bias toward the default port pair when obstacle-free costs are nearly equal
					const portSwitchBias = isDefaultPair ? 0 : 45;
					const totalScore = routed.cost + portSwitchBias;
					if (!bestResult || totalScore < bestResult.score) {
						bestResult = {
							start: sPt,
							end: ePt,
							startSide: sSide,
							endSide: eSide,
							points: routed.points,
							score: totalScore,
						};
					}
				}
			}

			if (bestResult) {
				start = bestResult.start;
				end = bestResult.end;
				startSide = bestResult.startSide;
				endSide = bestResult.endSide;
				points = bestResult.points;
			}
		}
	}

	const midPoint = samplePolyline(points, 0.5).point;
	const endAngleDeg = computeEndAngleDeg(points, start, end);

	return {
		path: isoRoundedPath(points, 16),
		start,
		end,
		startSocket: { point: start, side: startSide },
		endSocket: { point: end, side: endSide },
		midPoint,
		labelPoint: midPoint,
		endAngleDeg,
		polyline: points,
	};
}

/**
 * Estimates rendered pixel dimensions for a monospace floating pipe label pill.
 */
export function estimatePipeLabelSize(label: string): {
	width: number;
	height: number;
} {
	return {
		width: Math.max(58, Math.ceil(label.length * 6.8 + 20)),
		height: 20,
	};
}

function makeCenteredRect(
	pt: IsoPoint,
	width: number,
	height: number,
): AxonRect {
	return {
		x: round1(pt.x - width / 2),
		y: round1(pt.y - height / 2),
		width,
		height,
	};
}

/**
 * Resolves collision-free label placements for all labeled pipes against every
 * visible node prism, badge, subtitle, optional extra obstacles (e.g. zone labels),
 * and previously placed pipe labels.
 */
export function resolvePipeLabelPlacements(
	pipes: AxonPipe[],
	routes: Map<string, PipeRouteGeometry>,
	obstaclePrisms: PrismGeometry[],
	extraObstacles: AxonRect[] = [],
): Map<string, PipeLabelPlacement> {
	const placements = new Map<string, PipeLabelPlacement>();
	const obstacleRects = [
		...obstaclePrisms.flatMap((prism) => computeNodeObstacleRects(prism, 6)),
		...extraObstacles,
	];
	const placedRects: AxonRect[] = [];

	const candidateTs = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.2, 0.8];
	const flowOffsets = [-12, 12, 0, -24, 24, -36, 36, -50, 50, -68, 68];
	const redirectOffsets = [10, 0, 22, -14, 34, -26, 48, -40, 64, -56];

	const scoreRect = (
		rect: AxonRect,
		tBias: number,
		offsetBias: number,
	): { score: number; hasCollision: boolean } => {
		let penalty = 0;
		let hasCollision = false;

		for (const obs of obstacleRects) {
			const area = rectIntersectionArea(rect, obs);
			if (area > 0) {
				hasCollision = true;
				penalty += 10000 + area * 12;
			}
		}

		const paddedForLabels = inflateRect(rect, 3);
		for (const placed of placedRects) {
			const area = rectIntersectionArea(paddedForLabels, placed);
			if (area > 0) {
				hasCollision = true;
				penalty += 8000 + area * 12;
			}
		}

		return {
			score: penalty + tBias + offsetBias,
			hasCollision,
		};
	};

	for (const pipe of pipes) {
		if (!pipe.label) continue;
		const route = routes.get(pipe.id);
		if (!route) continue;

		const { width, height } = estimatePipeLabelSize(pipe.label);
		const isArc =
			pipe.kind === "redirect" ||
			pipe.transport === "udp" ||
			pipe.transport === "packet";
		const offsets = isArc ? redirectOffsets : flowOffsets;

		let bestPoint = route.labelPoint;
		let bestRect = makeCenteredRect(bestPoint, width, height);
		let bestScore = Number.POSITIVE_INFINITY;
		let bestHasCollision = true;

		for (const t of candidateTs) {
			const sample = samplePipeRoute(route, t);
			for (const offset of offsets) {
				const pt: IsoPoint = {
					x: round1(sample.point.x + sample.normal.x * offset),
					y: round1(sample.point.y + sample.normal.y * offset),
				};
				const rect = makeCenteredRect(pt, width, height);
				const { score, hasCollision } = scoreRect(
					rect,
					Math.abs(t - 0.5) * 42,
					Math.abs(offset) * 0.45,
				);
				if (score < bestScore) {
					bestScore = score;
					bestPoint = pt;
					bestRect = rect;
					bestHasCollision = hasCollision;
				}
			}
		}

		// Fallback radial search around path midpoint for extremely dense topologies
		if (bestHasCollision) {
			const anchor = samplePipeRoute(route, 0.5).point;
			const radii = [44, 68, 94, 124, 156];
			for (const radius of radii) {
				for (let step = 0; step < 16; step += 1) {
					const angle = (step / 16) * Math.PI * 2;
					const pt: IsoPoint = {
						x: round1(anchor.x + Math.cos(angle) * radius),
						y: round1(anchor.y + Math.sin(angle) * radius),
					};
					const rect = makeCenteredRect(pt, width, height);
					const { score, hasCollision } = scoreRect(rect, 0, radius * 0.6);
					if (score < bestScore) {
						bestScore = score;
						bestPoint = pt;
						bestRect = rect;
						bestHasCollision = hasCollision;
					}
				}
				if (!bestHasCollision) break;
			}
		}

		placedRects.push(bestRect);
		placements.set(pipe.id, {
			point: bestPoint,
			rect: bestRect,
			width,
			height,
		});
	}

	return placements;
}

const DEFAULT_ZONE_PADDING_GRID = 0.48;
const DEFAULT_ZONE_CORNER_RADIUS = 22;
const ZONE_GRID_TO_ISO_PX = 68;
const ZONE_PLINTH_LIP_PX = 5;

function isoFromOblique(s1: number, s2: number): IsoPoint {
	return {
		x: round1(s2 - s1),
		y: round1((s1 + s2) / 2),
	};
}

function estimateZoneLabelSize(displayLabel: string): {
	width: number;
	height: number;
} {
	return {
		width: Math.max(76, Math.ceil(displayLabel.length * 6.8 + 24)),
		height: 22,
	};
}

function midPt(a: IsoPoint, b: IsoPoint): IsoPoint {
	return {
		x: round1((a.x + b.x) / 2),
		y: round1((a.y + b.y) / 2),
	};
}

function shiftY(pt: IsoPoint, dy: number): IsoPoint {
	return { x: pt.x, y: round1(pt.y + dy) };
}

/**
 * Builds a closed 2:1 isometric parallelogram surface path with smooth quadratic
 * rounded corners, plus matching curved left/right 3D plinth lip paths.
 */
function buildRoundedZonePlatePaths(
	north: IsoPoint,
	east: IsoPoint,
	south: IsoPoint,
	west: IsoPoint,
	requestedRadius: number,
	lipPx: number,
): {
	surfacePath: string;
	leftLipPath: string;
	rightLipPath: string;
	effectiveRadius: number;
} {
	const pts = [north, east, south, west];
	const edgeLens = [
		Math.hypot(east.x - north.x, east.y - north.y),
		Math.hypot(south.x - east.x, south.y - east.y),
		Math.hypot(west.x - south.x, west.y - south.y),
		Math.hypot(north.x - west.x, north.y - west.y),
	];
	const minEdge = Math.min(...edgeLens);
	const r = Math.max(0, Math.min(requestedRadius, minEdge * 0.42));

	if (r <= 0.5) {
		const surfacePath = `M ${north.x} ${north.y} L ${east.x} ${east.y} L ${south.x} ${south.y} L ${west.x} ${west.y} Z`;
		const lipY = (pt: IsoPoint) => round1(pt.y + lipPx);
		const leftLipPath = `M ${west.x} ${west.y} L ${south.x} ${south.y} L ${south.x} ${lipY(south)} L ${west.x} ${lipY(west)} Z`;
		const rightLipPath = `M ${south.x} ${south.y} L ${east.x} ${east.y} L ${east.x} ${lipY(east)} L ${south.x} ${lipY(south)} Z`;
		return { surfacePath, leftLipPath, rightLipPath, effectiveRadius: 0 };
	}

	const cornerGeom = pts.map((curr, i) => {
		const prev = pts[(i + 3) % 4];
		const next = pts[(i + 1) % 4];
		const lenIn = Math.hypot(curr.x - prev.x, curr.y - prev.y) || 1;
		const lenOut = Math.hypot(next.x - curr.x, next.y - curr.y) || 1;
		const pIn: IsoPoint = {
			x: round1(curr.x - ((curr.x - prev.x) / lenIn) * r),
			y: round1(curr.y - ((curr.y - prev.y) / lenIn) * r),
		};
		const pOut: IsoPoint = {
			x: round1(curr.x + ((next.x - curr.x) / lenOut) * r),
			y: round1(curr.y + ((next.y - curr.y) / lenOut) * r),
		};
		const m01 = midPt(pIn, curr);
		const m12 = midPt(curr, pOut);
		const apex = midPt(m01, m12);
		return { pIn, ctrl: curr, pOut, m01, m12, apex };
	});

	const [cN, cE, cS, cW] = cornerGeom;
	const surfacePath = [
		`M ${cN.pOut.x} ${cN.pOut.y}`,
		`L ${cE.pIn.x} ${cE.pIn.y}`,
		`Q ${cE.ctrl.x} ${cE.ctrl.y} ${cE.pOut.x} ${cE.pOut.y}`,
		`L ${cS.pIn.x} ${cS.pIn.y}`,
		`Q ${cS.ctrl.x} ${cS.ctrl.y} ${cS.pOut.x} ${cS.pOut.y}`,
		`L ${cW.pIn.x} ${cW.pIn.y}`,
		`Q ${cW.ctrl.x} ${cW.ctrl.y} ${cW.pOut.x} ${cW.pOut.y}`,
		`L ${cN.pIn.x} ${cN.pIn.y}`,
		`Q ${cN.ctrl.x} ${cN.ctrl.y} ${cN.pOut.x} ${cN.pOut.y}`,
		"Z",
	].join(" ");

	// Rounded front-left lip (west apex -> south apex)
	// Walking clockwise: south->west is cS.pOut -> cW.pIn; wait:
	// clockwise order is north(0) -> east(1) -> south(2) -> west(3) -> north(0).
	// So the SW edge goes from cS.pOut to cW.pIn, and the SE edge goes from cE.pOut to cS.pIn!
	const wApexB = shiftY(cW.apex, lipPx);
	const wM01B = shiftY(cW.m01, lipPx);
	const wInB = shiftY(cW.pIn, lipPx);
	const sOutB = shiftY(cS.pOut, lipPx);
	const sM12B = shiftY(cS.m12, lipPx);
	const sApexB = shiftY(cS.apex, lipPx);

	const leftLipPath = [
		`M ${cS.apex.x} ${cS.apex.y}`,
		`Q ${cS.m12.x} ${cS.m12.y} ${cS.pOut.x} ${cS.pOut.y}`,
		`L ${cW.pIn.x} ${cW.pIn.y}`,
		`Q ${cW.m01.x} ${cW.m01.y} ${cW.apex.x} ${cW.apex.y}`,
		`L ${wApexB.x} ${wApexB.y}`,
		`Q ${wM01B.x} ${wM01B.y} ${wInB.x} ${wInB.y}`,
		`L ${sOutB.x} ${sOutB.y}`,
		`Q ${sM12B.x} ${sM12B.y} ${sApexB.x} ${sApexB.y}`,
		"Z",
	].join(" ");

	// Rounded front-right lip (east apex -> south apex)
	const eApexB = shiftY(cE.apex, lipPx);
	const eM12B = shiftY(cE.m12, lipPx);
	const eOutB = shiftY(cE.pOut, lipPx);
	const sInB = shiftY(cS.pIn, lipPx);
	const sM01B = shiftY(cS.m01, lipPx);

	const rightLipPath = [
		`M ${cE.apex.x} ${cE.apex.y}`,
		`Q ${cE.m12.x} ${cE.m12.y} ${cE.pOut.x} ${cE.pOut.y}`,
		`L ${cS.pIn.x} ${cS.pIn.y}`,
		`Q ${cS.m01.x} ${cS.m01.y} ${cS.apex.x} ${cS.apex.y}`,
		`L ${sApexB.x} ${sApexB.y}`,
		`Q ${sM01B.x} ${sM01B.y} ${sInB.x} ${sInB.y}`,
		`L ${eOutB.x} ${eOutB.y}`,
		`Q ${eM12B.x} ${eM12B.y} ${eApexB.x} ${eApexB.y}`,
		"Z",
	].join(" ");

	return {
		surfacePath,
		leftLipPath,
		rightLipPath,
		effectiveRadius: round1(r),
	};
}

/**
 * Builds an organic, scalloped 2:1 isometric cloud contour enclosing the
 * padded zone diamond (`north -> east -> south -> west`).
 */
function createZonePrng(seedText: string): () => number {
	let hash = 2166136261 >>> 0;
	for (let i = 0; i < seedText.length; i += 1) {
		hash ^= seedText.charCodeAt(i);
		hash = Math.imul(hash, 16777619) >>> 0;
	}
	let state = (hash || 0x9e3779b9) >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Evaluates a point along a smooth rounded-corner oblique perimeter at angle `theta`
 * in isometric `(s1, s2)` space, returning both position and outward unit normal.
 */
function sampleObliqueContourPoint(
	s1Mid: number,
	s2Mid: number,
	halfS1: number,
	halfS2: number,
	theta: number,
	power: number,
	scale: number,
): IsoPoint {
	const cosT = Math.cos(theta);
	const sinT = Math.sin(theta);
	const s1 =
		s1Mid +
		Math.sign(cosT) * Math.pow(Math.abs(cosT), 2 / power) * halfS1 * scale;
	const s2 =
		s2Mid +
		Math.sign(sinT) * Math.pow(Math.abs(sinT), 2 / power) * halfS2 * scale;
	return isoFromOblique(s1, s2);
}

/**
 * Builds an irregular, asymmetric cumulus cloud contour around a zone's oblique
 * isometric footprint. Uses a deterministic zone-ID PRNG to vary puff widths,
 * corner swell radii, outward bulge depths, and valley drift so corners never
 * look boxed or repetitive while cleanly enclosing every member node.
 */
function buildIsometricCloudPath(
	minS1: number,
	maxS1: number,
	minS2: number,
	maxS2: number,
	seedId: string,
): { surfacePath: string; puffPadX: number; puffPadY: number } {
	const rand = createZonePrng(`cloud:${seedId}`);
	const s1Mid = (minS1 + maxS1) / 2;
	const s2Mid = (minS2 + maxS2) / 2;
	const halfS1 = Math.max(24, (maxS1 - minS1) / 2);
	const halfS2 = Math.max(24, (maxS2 - minS2) / 2);
	const center = isoFromOblique(s1Mid, s2Mid);

	// Approximate isometric perimeter to choose a natural puff count
	const approxPerimeter =
		2 * (Math.hypot(maxS1 - minS1, (maxS1 - minS1) * 0.5) + Math.hypot(maxS2 - minS2, (maxS2 - minS2) * 0.5));
	const puffCount = Math.max(8, Math.min(18, Math.round(approxPerimeter / 108)));

	// Generate irregular angular steps around the oblique contour (breaks 4-corner symmetry!)
	const rawWeights: number[] = [];
	let weightSum = 0;
	for (let i = 0; i < puffCount; i += 1) {
		// Mix broad cumulus billows (1.45x) with smaller tucked puffs (0.62x)
		const w = 0.62 + rand() * 0.86;
		rawWeights.push(w);
		weightSum += w;
	}

	// Random angular start offset so puffs straddle corners unpredictably
	const startPhase = rand() * Math.PI * 2;
	const phiA = rand() * Math.PI * 2;
	const phiB = rand() * Math.PI * 2;

	// Build irregular valley anchor points around a soft superellipse (p = 3.0)
	const anchors: IsoPoint[] = [];
	let angleAcc = startPhase;
	for (let i = 0; i < puffCount; i += 1) {
		const theta = angleAcc;
		// Gentle low-frequency radial modulation guarantees >= 1.02 outward enclosure
		const radialScale =
			1.04 +
			0.055 * Math.sin(2 * theta + phiA) +
			0.04 * Math.cos(3 * theta + phiB) +
			rand() * 0.04;
		const pt = sampleObliqueContourPoint(
			s1Mid,
			s2Mid,
			halfS1,
			halfS2,
			theta,
			3.0,
			radialScale,
		);
		anchors.push({ x: round1(pt.x), y: round1(pt.y) });
		angleAcc += (rawWeights[i] / weightSum) * Math.PI * 2;
	}

	// Ensure clockwise/consistent outward normals relative to zone center
	let maxPuff = 24;
	const cmds: string[] = [`M ${anchors[0].x} ${anchors[0].y}`];

	for (let i = 0; i < anchors.length; i += 1) {
		const p0 = anchors[i];
		const p1 = anchors[(i + 1) % anchors.length];
		const segDx = p1.x - p0.x;
		const segDy = p1.y - p0.y;
		const segLen = Math.hypot(segDx, segDy) || 1;

		// Outward unit normal perpendicular to chord p0 -> p1 pointing away from center
		const midX = (p0.x + p1.x) / 2;
		const midY = (p0.y + p1.y) / 2;
		let nx = -segDy / segLen;
		let ny = segDx / segLen;
		if (nx * (midX - center.x) + ny * (midY - center.y) < 0) {
			nx = -nx;
			ny = -ny;
		}

		// Irregular billowing amplitude proportional to lobe chord length + organic variance
		const puffRatio = 0.28 + rand() * 0.22;
		const amp = Math.max(14, Math.min(44, segLen * puffRatio));
		if (amp > maxPuff) maxPuff = amp;

		// Asymmetric cubic Bézier handle lean for authentic hand-drawn cumulus lobes
		const lean1 = 0.14 + rand() * 0.14;
		const lean2 = 0.72 + rand() * 0.14;
		const amp1 = amp * (0.86 + rand() * 0.28);
		const amp2 = amp * (0.86 + rand() * 0.28);

		const c1: IsoPoint = {
			x: round1(p0.x + segDx * lean1 + nx * amp1),
			y: round1(p0.y + segDy * lean1 + ny * amp1),
		};
		const c2: IsoPoint = {
			x: round1(p0.x + segDx * lean2 + nx * amp2),
			y: round1(p0.y + segDy * lean2 + ny * amp2),
		};
		cmds.push(`C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p1.x} ${p1.y}`);
	}

	cmds.push("Z");
	return {
		surfacePath: cmds.join(" "),
		puffPadX: Math.ceil(maxPuff * 1.15),
		puffPadY: Math.ceil(maxPuff * 0.95),
	};
}

/**
 * Builds a smooth, continuous, irregular freeform organic contour (Risograph
 * ink-wash / topographic territory blob) with zero sharp corners or uniform
 * scallops. Uses a closed Catmull-Rom cubic Bézier spline over unevenly spaced,
 * multi-harmonic modulated oblique perimeter points.
 */
function buildIsometricOrganicPath(
	minS1: number,
	maxS1: number,
	minS2: number,
	maxS2: number,
	seedId: string,
): { surfacePath: string; padX: number; padY: number } {
	const rand = createZonePrng(`organic:${seedId}`);
	const s1Mid = (minS1 + maxS1) / 2;
	const s2Mid = (minS2 + maxS2) / 2;
	const halfS1 = Math.max(24, (maxS1 - minS1) / 2);
	const halfS2 = Math.max(24, (maxS2 - minS2) / 2);

	const pointCount = 15 + Math.floor(rand() * 4); // 15..18 control points for sculpted bays & promontories
	const startPhase = rand() * Math.PI * 2;
	const phi1 = rand() * Math.PI * 2;
	const phi2 = rand() * Math.PI * 2;
	const phi3 = rand() * Math.PI * 2;
	const phi4 = rand() * Math.PI * 2;
	const phi5 = rand() * Math.PI * 2;

	// Uneven angular spacing breaks symmetry cleanly
	const weights: number[] = [];
	let sum = 0;
	for (let i = 0; i < pointCount; i += 1) {
		const w = 0.68 + rand() * 0.64;
		weights.push(w);
		sum += w;
	}

	const pts: IsoPoint[] = [];
	let theta = startPhase;
	let maxScale = 1.22;
	for (let i = 0; i < pointCount; i += 1) {
		const rawWave =
			1.19 +
			0.075 * Math.sin(theta + phi1) +
			0.11 * Math.sin(2 * theta + phi2) +
			0.135 * Math.sin(3 * theta + phi3) +
			0.095 * Math.cos(4 * theta + phi4) +
			0.065 * Math.sin(5 * theta + phi5);
		const scale = Math.max(1.01, Math.min(1.48, rawWave));
		if (scale > maxScale) maxScale = scale;
		const pt = sampleObliqueContourPoint(
			s1Mid,
			s2Mid,
			halfS1,
			halfS2,
			theta,
			2.15,
			scale,
		);
		pts.push({ x: round1(pt.x), y: round1(pt.y) });
		theta += (weights[i] / sum) * Math.PI * 2;
	}

	// Closed Catmull-Rom -> cubic Bézier spline for silky C1 continuity
	const n = pts.length;
	const tension = 1 / 6;
	const cmds: string[] = [`M ${pts[0].x} ${pts[0].y}`];
	for (let i = 0; i < n; i += 1) {
		const pPrev = pts[(i - 1 + n) % n];
		const p0 = pts[i];
		const p1 = pts[(i + 1) % n];
		const pNext = pts[(i + 2) % n];
		const c1x = round1(p0.x + (p1.x - pPrev.x) * tension);
		const c1y = round1(p0.y + (p1.y - pPrev.y) * tension);
		const c2x = round1(p1.x - (pNext.x - p0.x) * tension);
		const c2y = round1(p1.y - (pNext.y - p0.y) * tension);
		cmds.push(`C ${c1x} ${c1y} ${c2x} ${c2y} ${p1.x} ${p1.y}`);
	}
	cmds.push("Z");

	const extraFactor = Math.max(0.14, maxScale - 1);
	const padX = Math.ceil(Math.max(22, (halfS1 + halfS2) * extraFactor * 0.72));
	const padY = Math.ceil(Math.max(18, (halfS1 + halfS2) * extraFactor * 0.45));
	return {
		surfacePath: cmds.join(" "),
		padX,
		padY,
	};
}

/**
 * Computes the 2:1 isometric floor plate (rounded by default) or scalloped cloud
 * contour, 3D plinth lip paths, and a collision-free perimeter label placement
 * for a single `AxonZone`.
 */
export function computeZonePlateGeometry(
	zone: AxonZone,
	prismMap: Map<string, PrismGeometry>,
	obstaclePrisms: PrismGeometry[] = [],
	placedLabelRects: AxonRect[] = [],
): ZonePlateGeometry | null {
	let minS1 = Number.POSITIVE_INFINITY;
	let maxS1 = Number.NEGATIVE_INFINITY;
	let minS2 = Number.POSITIVE_INFINITY;
	let maxS2 = Number.NEGATIVE_INFINITY;
	let count = 0;

	for (const nodeId of zone.nodes) {
		const prism = prismMap.get(nodeId);
		if (!prism) continue;
		count += 1;

		const yBase = prism.center.y + prism.visualHeight;
		const { x: cx } = prism.center;
		const { w, d, node } = prism;
		const baseCorners: IsoPoint[] = [
			{ x: cx, y: yBase - d },
			{ x: cx + w, y: yBase },
			{ x: cx, y: yBase + d + (node.subtitle ? 12 : 0) },
			{ x: cx - w, y: yBase },
		];
		for (const pt of baseCorners) {
			const s1 = pt.y - 0.5 * pt.x;
			const s2 = pt.y + 0.5 * pt.x;
			if (s1 < minS1) minS1 = s1;
			if (s1 > maxS1) maxS1 = s1;
			if (s2 < minS2) minS2 = s2;
			if (s2 > maxS2) maxS2 = s2;
		}
	}

	if (count === 0) return null;

	const paddingGrid = Math.max(0.15, zone.padding ?? DEFAULT_ZONE_PADDING_GRID);
	const padS = paddingGrid * ZONE_GRID_TO_ISO_PX;
	minS1 -= padS;
	maxS1 += padS;
	minS2 -= padS;
	maxS2 += padS;

	const north = isoFromOblique(minS1, minS2);
	const east = isoFromOblique(minS1, maxS2);
	const south = isoFromOblique(maxS1, maxS2);
	const west = isoFromOblique(maxS1, minS2);
	const corners: [IsoPoint, IsoPoint, IsoPoint, IsoPoint] = [
		north,
		east,
		south,
		west,
	];

	const shape = zone.shape ?? "plate";
	const isFaded = zone.borderStyle === "fade";
	let surfacePath: string;
	let leftLipPath = "";
	let rightLipPath = "";
	let cornerRadius = 0;
	let extraPadX = isFaded ? 14 : 0;
	let extraPadY = isFaded ? 14 : 0;

	if (shape === "cloud") {
		const cloud = buildIsometricCloudPath(minS1, maxS1, minS2, maxS2, zone.id);
		surfacePath = cloud.surfacePath;
		extraPadX += cloud.puffPadX;
		extraPadY += cloud.puffPadY;
	} else if (shape === "organic") {
		const blob = buildIsometricOrganicPath(minS1, maxS1, minS2, maxS2, zone.id);
		surfacePath = blob.surfacePath;
		extraPadX += blob.padX;
		extraPadY += blob.padY;
	} else {
		const requestedRadius = zone.cornerRadius ?? DEFAULT_ZONE_CORNER_RADIUS;
		const plate = buildRoundedZonePlatePaths(
			north,
			east,
			south,
			west,
			requestedRadius,
			ZONE_PLINTH_LIP_PX,
		);
		surfacePath = plate.surfacePath;
		cornerRadius = plate.effectiveRadius;
		if (!isFaded) {
			leftLipPath = plate.leftLipPath;
			rightLipPath = plate.rightLipPath;
		}
	}

	const xs = corners.map((c) => c.x);
	const ys = corners.map((c) => c.y);
	const minX = Math.min(...xs) - extraPadX;
	const maxX = Math.max(...xs) + extraPadX;
	const minY = Math.min(...ys) - extraPadY;
	const maxY =
		Math.max(...ys) +
		extraPadY +
		(shape === "plate" && !isFaded ? ZONE_PLINTH_LIP_PX : 0);
	const boundsRect: AxonRect = {
		x: round1(minX),
		y: round1(minY),
		width: round1(maxX - minX),
		height: round1(maxY - minY),
	};

	const area = round1((maxS1 - minS1) * (maxS2 - minS2));
	const displayLabel = zone.subtitle
		? `${zone.label} · ${zone.subtitle}`
		: zone.label;
	const { width, height } = estimateZoneLabelSize(displayLabel);

	const obstacleRects = obstaclePrisms.flatMap((prism) =>
		computeNodeObstacleRects(prism, 6),
	);

	const edges: Array<{
		from: IsoPoint;
		to: IsoPoint;
		normal: IsoPoint;
		edgeBias: number;
	}> = [
		{ from: west, to: north, normal: getFaceNormal("nw"), edgeBias: 0 },
		{ from: west, to: south, normal: getFaceNormal("sw"), edgeBias: 6 },
		{ from: north, to: east, normal: getFaceNormal("ne"), edgeBias: 12 },
		{ from: south, to: east, normal: getFaceNormal("se"), edgeBias: 18 },
	];
	const ts = [0.5, 0.32, 0.68, 0.18, 0.82];
	const isFreeformShape = shape === "cloud" || shape === "organic";
	const baseLabelOffset = isFreeformShape ? 26 : 14;
	const offsets = isFreeformShape ? [26, 36, 16, 48] : [14, 24, 0, 36];

	let bestPoint: IsoPoint = {
		x: round1((west.x + north.x) / 2 + edges[0].normal.x * baseLabelOffset),
		y: round1((west.y + north.y) / 2 + edges[0].normal.y * baseLabelOffset),
	};
	let bestRect = makeCenteredRect(bestPoint, width, height);
	let bestScore = Number.POSITIVE_INFINITY;

	for (const edge of edges) {
		for (const t of ts) {
			const anchorX = edge.from.x + (edge.to.x - edge.from.x) * t;
			const anchorY = edge.from.y + (edge.to.y - edge.from.y) * t;
			for (const offset of offsets) {
				const pt: IsoPoint = {
					x: round1(anchorX + edge.normal.x * offset),
					y: round1(anchorY + edge.normal.y * offset),
				};
				const rect = makeCenteredRect(pt, width, height);
				let penalty = 0;

				for (const obs of obstacleRects) {
					const overlap = rectIntersectionArea(rect, obs);
					if (overlap > 0) {
						penalty += 10000 + overlap * 12;
					}
				}
				const padded = inflateRect(rect, 4);
				for (const placed of placedLabelRects) {
					const overlap = rectIntersectionArea(padded, placed);
					if (overlap > 0) {
						penalty += 8000 + overlap * 12;
					}
				}

				const score =
					penalty +
					edge.edgeBias +
					Math.abs(t - 0.5) * 18 +
					Math.abs(offset - baseLabelOffset) * 0.4;
				if (score < bestScore) {
					bestScore = score;
					bestPoint = pt;
					bestRect = rect;
				}
			}
		}
	}

	return {
		zone,
		corners,
		shape,
		cornerRadius,
		surfacePath,
		leftLipPath,
		rightLipPath,
		boundsRect,
		area,
		labelPlacement: {
			point: bestPoint,
			rect: bestRect,
			width,
			height,
		},
		displayLabel,
	};
}

/**
 * Resolves all isometric zone plates for a spec, sorted from largest enclosing
 * footprint to smallest nested footprint so nested zones layer cleanly.
 */
export function resolveZonePlates(
	zones: AxonZone[] | undefined,
	prismMap: Map<string, PrismGeometry>,
	obstaclePrisms: PrismGeometry[] = [],
): ZonePlateGeometry[] {
	if (!zones || zones.length === 0) return [];
	const results: ZonePlateGeometry[] = [];
	const placedLabelRects: AxonRect[] = [];

	for (const zone of zones) {
		const plate = computeZonePlateGeometry(
			zone,
			prismMap,
			obstaclePrisms,
			placedLabelRects,
		);
		if (!plate) continue;
		placedLabelRects.push(plate.labelPlacement.rect);
		results.push(plate);
	}

	// Largest outer zones first so smaller nested zones render cleanly on top
	results.sort((a, b) => b.area - a.area);
	return results;
}

const DEFAULT_RING_LABEL_ANGLES = [52, 128, 90, 322, 218, 270] as const;
const RING_LABEL_CANDIDATE_ANGLES = [
	52, 128, 90, 322, 218, 270, 34, 146, 304, 236, 16, 164, 342, 198, 72, 108,
] as const;

/**
 * Projects a concentric circle (and optional inner hole) on the isometric plane
 * into exact 2:1 isometric ellipse semi-axes (`rx === 2 * ry`) centered at
 * `projectIso(center.x, center.y)`.
 */
export function projectRingEllipse(
	radius: number,
	innerRadius?: number,
	center?: { x: number; y: number },
): RingEllipseProjection {
	const projectedCenter = projectIso(center?.x ?? 0, center?.y ?? 0);
	const safeRadius = Math.max(0.05, radius);
	const safeInner =
		innerRadius !== undefined && innerRadius > 0 && innerRadius < safeRadius
			? innerRadius
			: 0;
	return {
		center: projectedCenter,
		rx: round2(safeRadius * ISO_RING_UNIT_RX),
		ry: round2(safeRadius * ISO_RING_UNIT_RY),
		innerRx: round2(safeInner * ISO_RING_UNIT_RX),
		innerRy: round2(safeInner * ISO_RING_UNIT_RY),
	};
}

/**
 * Builds a closed SVG elliptical path composed of two 180° arcs (immune to
 * single-arc start===end degeneracy).
 */
export function buildIsoEllipsePath(
	cx: number,
	cy: number,
	rx: number,
	ry: number,
): string {
	const xL = round2(cx - rx);
	const xR = round2(cx + rx);
	const cyR = round2(cy);
	const rxR = round2(rx);
	const ryR = round2(ry);
	return `M ${xL} ${cyR} A ${rxR} ${ryR} 0 1 0 ${xR} ${cyR} A ${rxR} ${ryR} 0 1 0 ${xL} ${cyR} Z`;
}

/**
 * Builds the annular band SVG path (outer ellipse + optional inner cutout for
 * `fill-rule="evenodd"`) so concentric deployment rings nest cleanly without
 * muddy stacked fills.
 */
export function buildRingBandPath(
	center: IsoPoint,
	rx: number,
	ry: number,
	innerRx = 0,
	innerRy = 0,
): string {
	const outer = buildIsoEllipsePath(center.x, center.y, rx, ry);
	if (innerRx > 0 && innerRy > 0) {
		const inner = buildIsoEllipsePath(center.x, center.y, innerRx, innerRy);
		return `${outer} ${inner}`;
	}
	return outer;
}

/**
 * Builds exact SVG paths for a ring's traffic-split rim arc AND tinted
 * directional sector wedge for any `trafficPercent` in `0..100`, cleanly
 * handling `0%`, `1..99%`, and `100%` without degenerate SVG arc artifacts.
 */
export function buildRingTrafficPaths(
	center: IsoPoint,
	rx: number,
	ry: number,
	trafficPercent: number,
	innerRx = 0,
	innerRy = 0,
	startAngleDeg = -90,
): RingTrafficPaths {
	const clamped = Number.isFinite(trafficPercent)
		? Math.max(0, Math.min(100, trafficPercent))
		: 0;

	if (clamped <= 0.05) {
		return {
			percent: 0,
			arcPath: "",
			wedgePath: "",
			startPoint: null,
			endPoint: null,
		};
	}

	const startRad = (startAngleDeg * Math.PI) / 180;
	const startPoint: IsoPoint = {
		x: round2(center.x + rx * Math.cos(startRad)),
		y: round2(center.y + ry * Math.sin(startRad)),
	};

	if (clamped >= 99.95) {
		return {
			percent: 100,
			arcPath: buildIsoEllipsePath(center.x, center.y, rx, ry),
			wedgePath: buildRingBandPath(center, rx, ry, innerRx, innerRy),
			startPoint,
			endPoint: null,
		};
	}

	const deltaRad = (clamped / 100) * Math.PI * 2;
	const endRad = startRad + deltaRad;
	const largeArc = clamped > 50 ? 1 : 0;
	const rxR = round2(rx);
	const ryR = round2(ry);

	const endPoint: IsoPoint = {
		x: round2(center.x + rx * Math.cos(endRad)),
		y: round2(center.y + ry * Math.sin(endRad)),
	};

	const arcPath = `M ${startPoint.x} ${startPoint.y} A ${rxR} ${ryR} 0 ${largeArc} 1 ${endPoint.x} ${endPoint.y}`;

	let wedgePath: string;
	if (innerRx > 0 && innerRy > 0) {
		const iRxR = round2(innerRx);
		const iRyR = round2(innerRy);
		const ix0 = round2(center.x + innerRx * Math.cos(startRad));
		const iy0 = round2(center.y + innerRy * Math.sin(startRad));
		const ix1 = round2(center.x + innerRx * Math.cos(endRad));
		const iy1 = round2(center.y + innerRy * Math.sin(endRad));
		wedgePath = [
			`M ${startPoint.x} ${startPoint.y}`,
			`A ${rxR} ${ryR} 0 ${largeArc} 1 ${endPoint.x} ${endPoint.y}`,
			`L ${ix1} ${iy1}`,
			`A ${iRxR} ${iRyR} 0 ${largeArc} 0 ${ix0} ${iy0}`,
			"Z",
		].join(" ");
	} else {
		wedgePath = [
			`M ${round2(center.x)} ${round2(center.y)}`,
			`L ${startPoint.x} ${startPoint.y}`,
			`A ${rxR} ${ryR} 0 ${largeArc} 1 ${endPoint.x} ${endPoint.y}`,
			"Z",
		].join(" ");
	}

	return {
		percent: round2(clamped),
		arcPath,
		wedgePath,
		startPoint,
		endPoint,
	};
}

/**
 * Estimates crisp SVG bounding dimensions for a ring's dual-compartment
 * callout pill (ring label + stage status/traffic badge).
 */
export function estimateRingLabelSize(
	label: string,
	badgeText = "",
): {
	width: number;
	height: number;
	labelWidth: number;
	badgeWidth: number;
} {
	const cleanLabel = label.trim();
	const cleanBadge = badgeText.trim();
	const labelWidth = Math.ceil(Math.max(52, cleanLabel.length * 6.0 + 18));
	const badgeWidth =
		cleanBadge.length > 0
			? Math.ceil(Math.max(42, cleanBadge.length * 5.7 + 14))
			: 0;
	const gap = badgeWidth > 0 ? 4 : 0;
	return {
		width: labelWidth + badgeWidth + gap + 6,
		height: 22,
		labelWidth,
		badgeWidth,
	};
}

function evaluateRingRimLabelPosition(
	center: IsoPoint,
	rx: number,
	ry: number,
	angleDeg: number,
	pillWidth: number,
	pillHeight: number,
): { rimAnchor: IsoPoint; point: IsoPoint; rect: AxonRect } {
	const rad = (angleDeg * Math.PI) / 180;
	const cosT = Math.cos(rad);
	const sinT = Math.sin(rad);
	const rimAnchor: IsoPoint = {
		x: round2(center.x + rx * cosT),
		y: round2(center.y + ry * sinT),
	};
	// Outward normal to the ellipse (x/rx)^2 + (y/ry)^2 = 1
	const nxRaw = cosT / Math.max(1, rx);
	const nyRaw = sinT / Math.max(1, ry);
	const nLen = Math.hypot(nxRaw, nyRaw) || 1;
	const nx = nxRaw / nLen;
	const ny = nyRaw / nLen;

	// Push outward far enough that the pill clears the outer rim stroke cleanly
	const pushX = nx * (pillWidth * 0.24 + 14);
	const pushY = ny * (pillHeight * 0.65 + 10);
	const point: IsoPoint = {
		x: round1(rimAnchor.x + pushX),
		y: round1(rimAnchor.y + pushY),
	};
	const rect = makeCenteredRect(point, pillWidth, pillHeight);
	return { rimAnchor, point, rect };
}

/**
 * Computes full 2:1 isometric ellipse geometry, annular band path, non-overlapping
 * outer rim callout anchor, and bounding box for a single `AxonRing`.
 */
export function computeRingGeometry(
	ring: AxonRing,
	ringIndex = 0,
	obstaclePrisms: PrismGeometry[] = [],
	placedLabelRects: AxonRect[] = [],
	sampleBadgeText = "100% GREEN",
): RingGeometry {
	const { center, rx, ry, innerRx, innerRy } = projectRingEllipse(
		ring.radius,
		ring.innerRadius,
		ring.center,
	);
	const outerRimPath = buildIsoEllipsePath(center.x, center.y, rx, ry);
	const innerRimPath =
		innerRx > 0 && innerRy > 0
			? buildIsoEllipsePath(center.x, center.y, innerRx, innerRy)
			: "";
	const bandPath = buildRingBandPath(center, rx, ry, innerRx, innerRy);

	const { width, height } = estimateRingLabelSize(ring.label, sampleBadgeText);

	const defaultAngle =
		DEFAULT_RING_LABEL_ANGLES[ringIndex % DEFAULT_RING_LABEL_ANGLES.length];
	const explicitAngle = ring.labelAngleDeg;

	let chosenAngle = explicitAngle ?? defaultAngle;
	let chosen = evaluateRingRimLabelPosition(
		center,
		rx,
		ry,
		chosenAngle,
		width,
		height,
	);

	if (explicitAngle === undefined) {
		const obstacleRects = obstaclePrisms.flatMap((prism) =>
			computeNodeObstacleRects(prism, 6),
		);
		const candidates = [
			defaultAngle,
			...RING_LABEL_CANDIDATE_ANGLES.filter((a) => a !== defaultAngle),
		];
		let bestScore = Number.POSITIVE_INFINITY;

		for (let i = 0; i < candidates.length; i += 1) {
			const angle = candidates[i];
			const evalPos = evaluateRingRimLabelPosition(
				center,
				rx,
				ry,
				angle,
				width,
				height,
			);
			let penalty = i * 4;

			for (const obs of obstacleRects) {
				const overlap = rectIntersectionArea(evalPos.rect, obs);
				if (overlap > 0) {
					penalty += 10000 + overlap * 12;
				}
			}
			const padded = inflateRect(evalPos.rect, 6);
			for (const placed of placedLabelRects) {
				const overlap = rectIntersectionArea(padded, placed);
				if (overlap > 0) {
					penalty += 12000 + overlap * 14;
				}
			}

			if (penalty < bestScore) {
				bestScore = penalty;
				chosenAngle = angle;
				chosen = evalPos;
				if (penalty === 0) break;
			}
		}
	}

	const minX = Math.min(center.x - rx - 10, chosen.rect.x - 6);
	const maxX = Math.max(center.x + rx + 10, chosen.rect.x + chosen.rect.width + 6);
	const minY = Math.min(center.y - ry - 10, chosen.rect.y - 6);
	const maxY = Math.max(
		center.y + ry + 10,
		chosen.rect.y + chosen.rect.height + 6,
	);

	return {
		ring,
		center,
		rx,
		ry,
		innerRx,
		innerRy,
		outerRimPath,
		innerRimPath,
		bandPath,
		rimAnchor: chosen.rimAnchor,
		labelAngleDeg: chosenAngle,
		labelPlacement: {
			point: chosen.point,
			rect: chosen.rect,
			width,
			height,
		},
		boundsRect: {
			x: round1(minX),
			y: round1(minY),
			width: round1(maxX - minX),
			height: round1(maxY - minY),
		},
	};
}

/**
 * Resolves all concentric isometric deployment rings for a spec, assigning
 * non-overlapping callout anchors and sorting from largest outer radius to
 * smallest inner radius so inner rings paint cleanly on top.
 */
export function resolveRingGeometries(
	rings: AxonRing[] | undefined,
	obstaclePrisms: PrismGeometry[] = [],
	stages?: AxonStage[],
): RingGeometry[] {
	if (!rings || rings.length === 0) return [];

	const placedLabelRects: AxonRect[] = [];
	const results: RingGeometry[] = [];

	rings.forEach((ring, idx) => {
		let longestBadge =
			ring.trafficPercent !== undefined
				? `${Math.round(ring.trafficPercent)}% CANARY`
				: "STANDBY";
		if (stages) {
			for (const stage of stages) {
				const st = stage.rings?.[ring.id];
				if (!st) continue;
				const candidate =
					st.badge ??
					(st.trafficPercent !== undefined
						? `${Math.round(st.trafficPercent)}% ${(st.status ?? "active").toUpperCase()}`
						: (st.status ?? "standby").toUpperCase());
				if (candidate.length > longestBadge.length) {
					longestBadge = candidate;
				}
			}
		}

		const geom = computeRingGeometry(
			ring,
			idx,
			obstaclePrisms,
			placedLabelRects,
			longestBadge,
		);
		placedLabelRects.push(geom.labelPlacement.rect);
		results.push(geom);
	});

	// Largest outer radius first so smaller inner rings paint cleanly on top
	results.sort((a, b) => {
		if (Math.abs(b.rx - a.rx) > 1e-6) return b.rx - a.rx;
		return a.ring.id.localeCompare(b.ring.id);
	});
	return results;
}

/**
 * Expands an auto-computed SVG viewBox to cleanly encompass extra bounding boxes
 * (such as elevated redirect arcs or resolved pipe labels) without clipping.
 */
export function expandViewBoxForRects(
	viewBox: AxonViewBoxObject,
	rects: AxonRect[],
	margin = 24,
): AxonViewBoxObject {
	if (rects.length === 0) return viewBox;
	let minX = viewBox.x;
	let minY = viewBox.y;
	let maxX = viewBox.x + viewBox.width;
	let maxY = viewBox.y + viewBox.height;

	for (const r of rects) {
		minX = Math.min(minX, Math.floor(r.x - margin));
		minY = Math.min(minY, Math.floor(r.y - margin));
		maxX = Math.max(maxX, Math.ceil(r.x + r.width + margin));
		maxY = Math.max(maxY, Math.ceil(r.y + r.height + margin));
	}

	return {
		x: minX,
		y: minY,
		width: Math.max(viewBox.width, maxX - minX),
		height: Math.max(viewBox.height, maxY - minY),
	};
}

/**
 * Computes a clean bounding viewBox from all nodes and optional deployment rings,
 * including badges, subtitles, cast shadows, ring ellipses, and outer rim label margins.
 */
export function computeAutoViewBox(
	nodes: AxonNode[],
	paddingX = 64,
	paddingY = 52,
	rings?: AxonRing[],
): AxonViewBoxObject {
	const hasRings = Boolean(rings && rings.length > 0);
	if (nodes.length === 0 && !hasRings) {
		return { x: 0, y: 0, width: 960, height: 560 };
	}

	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;

	for (const node of nodes) {
		const { center, w, d, visualHeight, topLift } = computePrismGeometry(node);
		const badgeHalfW = node.badge
			? Math.max(48, (node.badge.length * 6.6 + 22) / 2)
			: 0;
		const subtitleHalfW = node.subtitle
			? Math.max(w, (node.subtitle.length * 6.8 + 18) / 2)
			: w;
		const halfW = Math.max(w + 10, badgeHalfW, subtitleHalfW);

		const topReach = d + topLift + (node.badge ? 38 : 14);
		const bottomReach = d + visualHeight + (node.subtitle ? 36 : 16);

		minX = Math.min(minX, center.x - halfW);
		maxX = Math.max(maxX, center.x + halfW);
		minY = Math.min(minY, center.y - topReach);
		maxY = Math.max(maxY, center.y + bottomReach);
	}

	if (rings && rings.length > 0) {
		const ringGeoms = resolveRingGeometries(rings);
		for (const geom of ringGeoms) {
			const r = geom.boundsRect;
			minX = Math.min(minX, r.x - 16);
			maxX = Math.max(maxX, r.x + r.width + 16);
			minY = Math.min(minY, r.y - 14);
			maxY = Math.max(maxY, r.y + r.height + 14);
		}
	}

	let width = Math.ceil(maxX - minX + paddingX * 2);
	let height = Math.ceil(maxY - minY + paddingY * 2);
	let x = Math.floor(minX - paddingX);
	let y = Math.floor(minY - paddingY);

	// Keep a balanced editorial canvas aspect ratio for compact specs
	const minWidth = 760;
	const minHeight = 440;
	if (width < minWidth) {
		const diff = minWidth - width;
		x -= Math.floor(diff / 2);
		width = minWidth;
	}
	if (height < minHeight) {
		const diff = minHeight - height;
		y -= Math.floor(diff / 2);
		height = minHeight;
	}

	return { x, y, width, height };
}

export function compactIsoNodes(
	nodes: AxonNode[],
	pipes: AxonPipe[] = [],
	rings?: AxonRing[],
	mode: AxonLayoutMode = "auto",
): AxonNode[] {
	if (mode === "preserve" || nodes.length < 3 || (rings && rings.length > 0)) {
		return nodes;
	}
	let sumX = 0;
	let sumY = 0;
	let minX = Infinity;
	let maxX = -Infinity;
	let minY = Infinity;
	let maxY = -Infinity;
	for (const n of nodes) {
		sumX += n.x;
		sumY += n.y;
		if (n.x < minX) minX = n.x;
		if (n.x > maxX) maxX = n.x;
		if (n.y < minY) minY = n.y;
		if (n.y > maxY) maxY = n.y;
	}
	if (maxX - minX < 0.5 && maxY - minY < 0.5) return nodes;
	const cx = sumX / nodes.length;
	const cy = sumY / nodes.length;
	const idxById = new Map(nodes.map((n, i) => [n.id, i]));
	const pairs: Array<[number, number]> = [];
	for (const p of pipes) {
		const a = idxById.get(p.from);
		const b = idxById.get(p.to);
		if (a !== undefined && b !== undefined && a !== b) pairs.push([a, b]);
	}
	const baseVb = computeAutoViewBox(nodes);
	const baseMax = Math.max(baseVb.width, baseVb.height);
	let best = nodes;
	let bestScore = Math.max(baseVb.width, baseVb.height * 1.45);
	let bestMax = baseMax;
	const uMin = mode === "compact" ? 0.56 : 0.64;
	const vMin = mode === "compact" ? 0.62 : 0.7;
	const uSteps = [1, 0.92, 0.86, 0.8, 0.74, 0.68, 0.64, 0.6, 0.56];
	const vSteps = [1, 0.92, 0.86, 0.8, 0.74, 0.7, 0.66, 0.62];

	for (const su of uSteps) {
		if (su < uMin - 1e-6) continue;
		for (const sv of vSteps) {
			if (sv < vMin - 1e-6 || (su === 1 && sv === 1)) continue;
			const cand = nodes.map((n) => ({
				...n,
				x: round2(cx + (n.x - cx) * su),
				y: round2(cy + (n.y - cy) * sv),
			}));
			const prisms = cand.map(computePrismGeometry);
			const obs = prisms.map((p) => computeNodeObstacleRects(p, 14));
			let ok = true;
			outer: for (let i = 0; i < obs.length; i += 1) {
				for (let j = i + 1; j < obs.length; j += 1) {
					for (const ra of obs[i]) {
						for (const rb of obs[j]) {
							if (rectsIntersect(ra, rb)) {
								ok = false;
								break outer;
							}
						}
					}
				}
			}
			if (ok) {
				for (const [ai, bi] of pairs) {
					const pa = prisms[ai].center;
					const pb = prisms[bi].center;
					if (Math.hypot(pb.x - pa.x, pb.y - pa.y) < 176) {
						ok = false;
						break;
					}
				}
			}
			if (!ok) continue;
			const vb = computeAutoViewBox(cand);
			const score = Math.max(vb.width, vb.height * 1.45);
			if (score < bestScore) {
				bestScore = score;
				bestMax = Math.max(vb.width, vb.height);
				best = cand;
			}
		}
	}
	return bestMax <= baseMax * 0.97 ? best : nodes;
}

/**
 * Parses an explicit viewBox string or object, or auto-computes one from nodes and optional rings.
 */
export function resolveViewBox(
	viewBox: AxonViewBox | undefined,
	nodes: AxonNode[],
	rings?: AxonRing[],
): AxonViewBoxObject {
	if (!viewBox) {
		return computeAutoViewBox(nodes, 64, 52, rings);
	}

	if (typeof viewBox === "string") {
		const parts = viewBox
			.trim()
			.split(/[\s,]+/)
			.map((n) => Number(n));
		if (
			parts.length === 4 &&
			parts.every((n) => Number.isFinite(n)) &&
			parts[2] > 0 &&
			parts[3] > 0
		) {
			return {
				x: parts[0],
				y: parts[1],
				width: parts[2],
				height: parts[3],
			};
		}
		return computeAutoViewBox(nodes, 64, 52, rings);
	}

	return {
		x: viewBox.x,
		y: viewBox.y,
		width: viewBox.width,
		height: viewBox.height,
	};
}
