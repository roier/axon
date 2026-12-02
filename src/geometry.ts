import type {
	AxonNode,
	AxonPipe,
	AxonViewBox,
	AxonViewBoxObject,
} from "./types.js";

export interface IsoPoint {
	x: number;
	y: number;
}

export interface PrismGeometry {
	node: AxonNode;
	center: IsoPoint;
	w: number;
	d: number;
	h: number;
	ports: CubePorts;
}

export interface CubePorts {
	/** Back-Left edge midpoint */
	BL: IsoPoint;
	/** Back-Right edge midpoint */
	BR: IsoPoint;
	/** Front-Right edge midpoint */
	FR: IsoPoint;
	/** Front-Left edge midpoint */
	FL: IsoPoint;
	/** Center of top diamond face */
	TOP: IsoPoint;
}

export interface PipeRouteGeometry {
	path: string;
	start: IsoPoint;
	end: IsoPoint;
	labelPoint: IsoPoint;
}

/** Standard 2:1 isometric projection basis vectors */
export const ISO_U_DX = 200;
export const ISO_U_DY = 100;
export const ISO_V_DX = -152;
export const ISO_V_DY = 76;

export const DEFAULT_NODE_WIDTH = 74;
export const DEFAULT_NODE_HEIGHT = 28;

/**
 * Projects 2D grid coordinates (x = U-axis down-right, y = V-axis down-left)
 * into crisp 2:1 isometric SVG coordinates.
 */
export function projectIso(x: number, y: number): IsoPoint {
	return {
		x: Number((x * ISO_U_DX + y * ISO_V_DX).toFixed(2)),
		y: Number((x * ISO_U_DY + y * ISO_V_DY).toFixed(2)),
	};
}

/**
 * Computes the 4 isometric side ports and top anchor for a prism centered at `center`.
 */
export function computeCubePorts(
	center: IsoPoint,
	w: number,
	d: number,
	h: number,
): CubePorts {
	return {
		BL: {
			x: Number((center.x - w * 0.5).toFixed(2)),
			y: Number((center.y - d * 0.5 + h * 0.44).toFixed(2)),
		},
		BR: {
			x: Number((center.x + w * 0.5).toFixed(2)),
			y: Number((center.y - d * 0.5 + h * 0.44).toFixed(2)),
		},
		FR: {
			x: Number((center.x + w * 0.5).toFixed(2)),
			y: Number((center.y + d * 0.5 + h * 0.52).toFixed(2)),
		},
		FL: {
			x: Number((center.x - w * 0.5).toFixed(2)),
			y: Number((center.y + d * 0.5 + h * 0.52).toFixed(2)),
		},
		TOP: {
			x: Number(center.x.toFixed(2)),
			y: Number((center.y - d * 0.2).toFixed(2)),
		},
	};
}

/**
 * Computes resolved prism geometry for a node.
 */
export function computePrismGeometry(node: AxonNode): PrismGeometry {
	const w = node.width ?? DEFAULT_NODE_WIDTH;
	const d = node.depth ?? Number((w / 2).toFixed(2));
	const h = node.height ?? DEFAULT_NODE_HEIGHT;
	const center = projectIso(node.x, node.y);
	const ports = computeCubePorts(center, w, d, h);

	return {
		node,
		center,
		w,
		d,
		h,
		ports,
	};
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
		x: Number((start.x + 2 * a1).toFixed(2)),
		y: Number((start.y + a1).toFixed(2)),
	};
	const p2: IsoPoint = {
		x: Number((p1.x - 2 * b).toFixed(2)),
		y: Number((p1.y + b).toFixed(2)),
	};
	const p3: IsoPoint = {
		x: Number((p2.x + 2 * a2).toFixed(2)),
		y: Number((p2.y + a2).toFixed(2)),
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
		x: Number((start.x - 2 * b1).toFixed(2)),
		y: Number((start.y + b1).toFixed(2)),
	};
	const p2: IsoPoint = {
		x: Number((p1.x + 2 * a).toFixed(2)),
		y: Number((p1.y + a).toFixed(2)),
	};
	return [start, p1, p2, end];
}

/**
 * Picks optimal start & end ports between two isometric prisms based on grid delta.
 */
export function selectPipePorts(
	from: PrismGeometry,
	to: PrismGeometry,
	kind: AxonPipe["kind"] = "flow",
): { start: IsoPoint; end: IsoPoint } {
	if (kind === "redirect") {
		return {
			start: {
				x: from.center.x,
				y: Number((from.center.y - from.d * 0.25).toFixed(2)),
			},
			end: {
				x: to.center.x,
				y: Number((to.center.y - to.d * 0.25).toFixed(2)),
			},
		};
	}

	const du = to.node.x - from.node.x;
	const dv = to.node.y - from.node.y;

	if (Math.abs(du) >= Math.abs(dv)) {
		if (du >= 0) {
			return { start: from.ports.FR, end: to.ports.BL };
		}
		return { start: from.ports.BL, end: to.ports.FR };
	}

	if (dv >= 0) {
		return { start: from.ports.FL, end: to.ports.BR };
	}
	return { start: from.ports.BR, end: to.ports.FL };
}

function polylineMidpoint(points: IsoPoint[]): IsoPoint {
	if (points.length === 0) return { x: 0, y: 0 };
	if (points.length === 1) return points[0];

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

	if (total < 1e-6) return points[0];
	const half = total / 2;
	let acc = 0;
	for (let i = 0; i < segLengths.length; i += 1) {
		const len = segLengths[i];
		if (acc + len >= half) {
			const ratio = len > 0 ? (half - acc) / len : 0;
			return {
				x: Number(
					(points[i].x + (points[i + 1].x - points[i].x) * ratio).toFixed(1),
				),
				y: Number(
					(points[i].y + (points[i + 1].y - points[i].y) * ratio).toFixed(1),
				),
			};
		}
		acc += len;
	}

	return points[Math.floor(points.length / 2)];
}

/**
 * Computes the complete SVG path, endpoints, and label midpoint for any pipe.
 */
export function computePipeRoute(
	pipe: AxonPipe,
	from: PrismGeometry,
	to: PrismGeometry,
): PipeRouteGeometry {
	const kind = pipe.kind ?? "flow";
	const { start, end } = selectPipePorts(from, to, kind);

	if (kind === "redirect") {
		const dist = Math.hypot(end.x - start.x, end.y - start.y);
		const lift = Math.max(48, Math.min(130, dist * 0.34));
		const ctrlX = Number(((start.x + end.x) / 2).toFixed(1));
		const ctrlY = Number((Math.min(start.y, end.y) - lift).toFixed(1));
		const path = `M ${start.x} ${start.y} Q ${ctrlX} ${ctrlY} ${end.x} ${end.y}`;
		// Quadratic Bezier point at t = 0.5
		const labelPoint: IsoPoint = {
			x: Number((0.25 * start.x + 0.5 * ctrlX + 0.25 * end.x).toFixed(1)),
			y: Number((0.25 * start.y + 0.5 * ctrlY + 0.25 * end.y).toFixed(1)),
		};
		return { path, start, end, labelPoint };
	}

	const points =
		kind === "sync"
			? isoSidePipePoints(start, end, 0.5)
			: isoPipePoints(start, end, 0.5);

	return {
		path: isoRoundedPath(points, 18),
		start,
		end,
		labelPoint: polylineMidpoint(points),
	};
}

/**
 * Computes a clean bounding viewBox from all nodes including badges, subtitles,
 * cast shadows, and breathing room for redirect arcs.
 */
export function computeAutoViewBox(
	nodes: AxonNode[],
	paddingX = 116,
	paddingY = 96,
): AxonViewBoxObject {
	if (nodes.length === 0) {
		return { x: 0, y: 0, width: 960, height: 560 };
	}

	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;

	for (const node of nodes) {
		const { center, w, d, h } = computePrismGeometry(node);
		const badgeHalfW = node.badge
			? Math.max(46, (node.badge.length * 6.0 + 20) / 2)
			: 0;
		const subtitleHalfW = node.subtitle
			? Math.max(w, (node.subtitle.length * 6.0 + 16) / 2)
			: w;
		const halfW = Math.max(w + 10, badgeHalfW, subtitleHalfW);

		const topReach = d + (node.badge ? 34 : 14);
		const bottomReach = d + h + (node.subtitle ? 32 : 16);

		minX = Math.min(minX, center.x - halfW);
		maxX = Math.max(maxX, center.x + halfW);
		minY = Math.min(minY, center.y - topReach);
		maxY = Math.max(maxY, center.y + bottomReach);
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

/**
 * Parses an explicit viewBox string or object, or auto-computes one from nodes.
 */
export function resolveViewBox(
	viewBox: AxonViewBox | undefined,
	nodes: AxonNode[],
): AxonViewBoxObject {
	if (!viewBox) {
		return computeAutoViewBox(nodes);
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
		return computeAutoViewBox(nodes);
	}

	return {
		x: viewBox.x,
		y: viewBox.y,
		width: viewBox.width,
		height: viewBox.height,
	};
}
