import { describe, expect, it } from "vitest";
import {
	AXON_EXAMPLES,
	ISO_U_DX,
	ISO_U_DY,
	ISO_V_DX,
	ISO_V_DY,
	compactIsoNodes,
	computeAutoViewBox,
	computeNodeObstacleRects,
	computePipeRoute,
	computePrismGeometry,
	getFaceNormal,
	getTopFaceCenter,
	getTopFacePadAnchor,
	getTopFaceTitleY,
	getVisiblePortSockets,
	isoPipePoints,
	isoRoundedPath,
	projectIso,
	rectsIntersect,
	resolvePipeLabelPlacements,
	resolveViewBox,
	segmentIntersectsRect,
	sortNodesIsometric,
	type AxonNode,
	type AxonNodeShape,
	type AxonPortSide,
	type PipeRouteGeometry,
	type PrismGeometry,
} from "../src/index.js";

describe("isometric projection & geometry", () => {
	it("projects 2D coordinates onto a strict 2:1 isometric grid", () => {
		expect(projectIso(0, 0)).toEqual({ x: 0, y: 0 });
		expect(projectIso(1, 0)).toEqual({ x: ISO_U_DX, y: ISO_U_DY });
		expect(projectIso(0, 1)).toEqual({ x: ISO_V_DX, y: ISO_V_DY });

		// Verify 2:1 slope along both U and V axes
		expect(ISO_U_DX / ISO_U_DY).toBe(2);
		expect(Math.abs(ISO_V_DX) / ISO_V_DY).toBe(2);

		const diag = projectIso(2, 1);
		expect(diag).toEqual({
			x: 2 * ISO_U_DX + ISO_V_DX,
			y: 2 * ISO_U_DY + ISO_V_DY,
		});
	});

	it("sorts nodes back-to-front using Painter's algorithm (x + y ascending)", () => {
		const nodes: AxonNode[] = [
			{ id: "front", title: "Front", palette: "emerald", x: 3, y: 1 },
			{ id: "back", title: "Back", palette: "cobalt", x: 0, y: 0 },
			{ id: "mid", title: "Mid", palette: "vermilion", x: 1, y: 1 },
		];
		const sorted = sortNodesIsometric(nodes);
		expect(sorted.map((n) => n.id)).toEqual(["back", "mid", "front"]);
	});

	it("builds rounded orthogonal flow paths and elevated curved redirect arcs", () => {
		const a = computePrismGeometry({
			id: "a",
			title: "A",
			palette: "cobalt",
			x: 0,
			y: 0,
		});
		const b = computePrismGeometry({
			id: "b",
			title: "B",
			palette: "vermilion",
			x: 2,
			y: 1,
		});

		const flowRoute = computePipeRoute(
			{ id: "p-flow", from: "a", to: "b", kind: "flow" },
			a,
			b,
		);
		expect(flowRoute.path.startsWith("M ")).toBe(true);
		expect(flowRoute.path).toContain("Q ");

		const redirectRoute = computePipeRoute(
			{ id: "p-redirect", from: "a", to: "b", kind: "redirect" },
			a,
			b,
		);
		expect(redirectRoute.path).toMatch(/^M .+ Q .+$/);
		// Redirect arc label lifts cleanly above both node centers
		expect(redirectRoute.labelPoint.y).toBeLessThan(
			Math.max(a.center.y, b.center.y),
		);

		const straightPoints = isoPipePoints({ x: 0, y: 0 }, { x: 100, y: 50 });
		expect(straightPoints).toHaveLength(2);
		expect(isoRoundedPath(straightPoints)).toBe("M 0 0 L 100 50");
	});

	it("auto-computes a bounding viewBox covering all prisms, badges, and subtitles", () => {
		const nodes: AxonNode[] = [
			{
				id: "n1",
				title: "Edge",
				badge: "EDGE POP",
				subtitle: "310+ cities",
				palette: "vermilion",
				x: 0,
				y: 0,
			},
			{
				id: "n2",
				title: "Core",
				palette: "emerald",
				x: 4,
				y: 1,
			},
		];

		const vb = computeAutoViewBox(nodes);
		expect(vb.width).toBeGreaterThanOrEqual(760);
		expect(vb.height).toBeGreaterThanOrEqual(440);

		for (const node of nodes) {
			const geom = computePrismGeometry(node);
			expect(geom.center.x - geom.w).toBeGreaterThan(vb.x);
			expect(geom.center.x + geom.w).toBeLessThan(vb.x + vb.width);
			expect(geom.center.y - geom.d).toBeGreaterThan(vb.y);
			expect(geom.center.y + geom.d + geom.h).toBeLessThan(vb.y + vb.height);
		}

		// Explicit string viewBox override parses cleanly
		expect(resolveViewBox("10 20 1200 680", nodes)).toEqual({
			x: 10,
			y: 20,
			width: 1200,
			height: 680,
		});
	});

	it("anchors ALL overhead curved pipes (redirect & UDP/packet) to exact top-face centers with upward arches", () => {
		for (const example of AXON_EXAMPLES) {
			if (example.spec.projection === "2d") continue;
			const prisms = new Map<string, PrismGeometry>();
			for (const node of example.spec.nodes) {
				prisms.set(node.id, computePrismGeometry(node));
			}
			const allPrisms = [...prisms.values()];

			const targetPipes = example.spec.pipes.filter(
				(p) =>
					p.kind === "redirect" ||
					p.transport === "udp" ||
					p.transport === "packet",
			);
			expect(targetPipes.length).toBeGreaterThan(0);

			for (const pipe of targetPipes) {
				const from = prisms.get(pipe.from)!;
				const to = prisms.get(pipe.to)!;
				const route = computePipeRoute(pipe, from, to, allPrisms);

				// Every overhead curve (redirect or UDP/packet) launches and lands at the balanced top-face pad anchor
				expect(route.startSocket.side).toBe("top");
				expect(route.endSocket.side).toBe("top");
				expect(route.start).toEqual(getTopFacePadAnchor(from));
				expect(route.end).toEqual(getTopFacePadAnchor(to));
				expect(route.controlPoint).toBeDefined();
				expect(route.controlPoint!.y).toBeLessThan(
					Math.min(route.start.y, route.end.y) - 80,
				);
				expect(Number.isFinite(route.endAngleDeg)).toBe(true);

				// Non-cluster titled entities lift the dot above center.y and balance [dot + gap + title] around center.y
				for (const endpoint of [from, to]) {
					const pad = getTopFacePadAnchor(endpoint);
					const titleY = getTopFaceTitleY(endpoint, true);
					if (endpoint.shape !== "cluster") {
						expect(pad.y).toBeLessThan(endpoint.center.y);
						const dotTop = pad.y - 4.9;
						const dotBottom = pad.y + 4.9;
						const titleCapTop = titleY - 8.2;
						expect(titleCapTop - dotBottom).toBeGreaterThanOrEqual(7);
						expect(Math.abs((dotTop + titleY) / 2 - endpoint.center.y)).toBeLessThan(1);
					} else {
						expect(pad).toEqual(getTopFaceCenter(endpoint));
					}
				}
			}
		}
	});

	it("routes orthogonal pipes cleanly around intermediate obstacle prisms without passing underneath unrelated nodes", () => {
		const nginx = computePrismGeometry({
			id: "nginx",
			title: "Nginx",
			palette: "vermilion",
			x: 0,
			y: 0,
		});
		const web = computePrismGeometry({
			id: "web",
			title: "Web",
			palette: "cobalt",
			x: 1.48,
			y: 0,
		});
		const api = computePrismGeometry({
			id: "api",
			title: "API",
			palette: "cobalt",
			shape: "cluster",
			count: 3,
			x: 2.96,
			y: 0,
		});

		const route = computePipeRoute(
			{ id: "nginx-api", from: "nginx", to: "api", kind: "flow" },
			nginx,
			api,
			[nginx, web, api],
		);
		expect(route.polyline).toBeDefined();
		const pts = route.polyline!;
		expect(pts.length).toBeGreaterThan(2);

		const webBody = computeNodeObstacleRects(web, 2)[0];
		for (let i = 0; i < pts.length - 1; i += 1) {
			expect(
				segmentIntersectsRect(pts[i], pts[i + 1], webBody),
				"nginx-to-api orthogonal pipe must detour around Web prism body",
			).toBe(false);
		}
	});

	it("projects every non-arc pipe strictly perpendicular outward from start face and inward to end face across all 3 examples", () => {
		let checkedCount = 0;

		for (const example of AXON_EXAMPLES) {
			const prisms = new Map<string, PrismGeometry>();
			for (const node of example.spec.nodes) {
				prisms.set(node.id, computePrismGeometry(node));
			}
			const allPrisms = [...prisms.values()];

			for (const pipe of example.spec.pipes) {
				const isArc =
					pipe.kind === "redirect" ||
					pipe.transport === "udp" ||
					pipe.transport === "packet";
				if (isArc) continue;

				const from = prisms.get(pipe.from)!;
				const to = prisms.get(pipe.to)!;
				const route = computePipeRoute(pipe, from, to, allPrisms);
				const pts = route.polyline;
				expect(pts, `${example.id}:${pipe.id} missing polyline`).toBeDefined();
				expect(pts!.length).toBeGreaterThanOrEqual(2);

				const startSide = route.startSocket.side as AxonPortSide;
				const endSide = route.endSocket.side as AxonPortSide;
				expect(["nw", "ne", "se", "sw"]).toContain(startSide);
				expect(["nw", "ne", "se", "sw"]).toContain(endSide);

				const nStart = getFaceNormal(startSide);
				const nEnd = getFaceNormal(endSide);

				const sDx = pts![1].x - pts![0].x;
				const sDy = pts![1].y - pts![0].y;
				const sLen = Math.hypot(sDx, sDy);
				expect(sLen, `${example.id}:${pipe.id} start stub too short`).toBeGreaterThanOrEqual(24);
				const startDot = (sDx / sLen) * nStart.x + (sDy / sLen) * nStart.y;
				expect(
					startDot,
					`${example.id}:${pipe.id} start tangent not perpendicular outward from ${startSide}`,
				).toBeGreaterThan(0.98);

				const last = pts!.length - 1;
				const eDx = pts![last].x - pts![last - 1].x;
				const eDy = pts![last].y - pts![last - 1].y;
				const eLen = Math.hypot(eDx, eDy);
				expect(eLen, `${example.id}:${pipe.id} end stub too short`).toBeGreaterThanOrEqual(24);
				const endDot = (eDx / eLen) * nEnd.x + (eDy / eLen) * nEnd.y;
				expect(
					endDot,
					`${example.id}:${pipe.id} final incoming vector not perpendicular inward to ${endSide}`,
				).toBeLessThan(-0.98);

				checkedCount += 1;
			}
		}

		expect(checkedCount).toBeGreaterThanOrEqual(15);

		// Verify visible left curved-wall (`sw`) entry on cylinders arriving from left/lower-left
		const headless = AXON_EXAMPLES.find((e) => e.id === "headless-migration")!.spec;
		const hPrisms = new Map(
			headless.nodes.map((n) => [n.id, computePrismGeometry(n)]),
		);
		const monolithApi = headless.pipes.find((p) => p.id === "monolith-api")!;
		const monolithRoute = computePipeRoute(
			monolithApi,
			hPrisms.get(monolithApi.from)!,
			hPrisms.get(monolithApi.to)!,
			[...hPrisms.values()],
		);
		expect(monolithRoute.startSocket.side).toBe("se");
		expect(monolithRoute.endSocket.side).toBe("sw");
	});

	it("places all pipe labels with zero intersection against any node prism, badge, subtitle, or sibling label", () => {
		for (const example of AXON_EXAMPLES) {
			const spec = example.spec;
			const prismMap = new Map<string, PrismGeometry>();
			for (const node of spec.nodes) {
				prismMap.set(node.id, computePrismGeometry(node));
			}

			for (const stage of spec.stages) {
				const visibleIds = new Set<string>([
					...stage.activeNodes,
					...(stage.standbyNodes ?? []),
					...(stage.legacyNodes ?? []),
					...(stage.dangerNodes ?? []),
				]);
				const visiblePrisms = spec.nodes
					.filter((n) => visibleIds.has(n.id))
					.map((n) => prismMap.get(n.id)!);

				const activePipes = spec.pipes.filter((p) =>
					stage.activePipes.includes(p.id),
				);
				const routes = new Map<string, PipeRouteGeometry>();
				for (const pipe of activePipes) {
					routes.set(
						pipe.id,
						computePipeRoute(
							pipe,
							prismMap.get(pipe.from)!,
							prismMap.get(pipe.to)!,
							visiblePrisms,
						),
					);
				}

				const placements = resolvePipeLabelPlacements(
					activePipes,
					routes,
					visiblePrisms,
				);
				const obstacleRects = visiblePrisms.flatMap((p) =>
					computeNodeObstacleRects(p, 2),
				);
				const placedList = [...placements.entries()];

				for (const [pipeId, placement] of placedList) {
					for (const obs of obstacleRects) {
						expect(
							rectsIntersect(placement.rect, obs),
							`${example.id} stage "${stage.id}" pipe "${pipeId}" label overlaps a node prism/badge/subtitle`,
						).toBe(false);
					}
				}

				for (let i = 0; i < placedList.length; i += 1) {
					for (let j = i + 1; j < placedList.length; j += 1) {
						expect(
							rectsIntersect(placedList[i][1].rect, placedList[j][1].rect),
							`${example.id} stage "${stage.id}" pipes "${placedList[i][0]}" & "${placedList[j][0]}" labels overlap`,
						).toBe(false);
					}
				}
			}
		}
	});

	it("computes exact geometric face-center port sockets across all 5 architectural shapes", () => {
		// 1. Cube: dead-center horizontally (50%) and vertically (50%) on each wall
		const cube = computePrismGeometry({
			id: "n-cube",
			title: "Cube",
			palette: "cobalt",
			shape: "cube",
			width: 80,
			height: 30,
			x: 1,
			y: 0,
		});
		const cubeSockets = getVisiblePortSockets(cube);
		// se face: top edge mid = (cx+40, cy+20), bottom edge mid = (cx+40, cy+50) -> center = (cx+40, cy+35)
		expect(cubeSockets.se).toEqual({
			x: cube.center.x + 40,
			y: cube.center.y + 20 + 15,
		});
		expect(cubeSockets.sw).toEqual({
			x: cube.center.x - 40,
			y: cube.center.y + 20 + 15,
		});
		// Rear faces (nw, ne): exact center of back wall (tucked behind top diamond)
		expect(cubeSockets.nw).toEqual({
			x: cube.center.x - 40,
			y: cube.center.y - 20 + 15,
		});
		expect(cubeSockets.ne).toEqual({
			x: cube.center.x + 40,
			y: cube.center.y - 20 + 15,
		});

		// 2. Cylinder: mid-height along curved wall
		const cyl = computePrismGeometry({
			id: "n-cyl",
			title: "Cylinder",
			palette: "emerald",
			shape: "cylinder",
			width: 80,
			height: 32,
			x: 1,
			y: 0,
		});
		const cylSockets = getVisiblePortSockets(cyl);
		const cylRx = 80 * 0.88;
		const cylRy = 40 * 0.88;
		expect(cylSockets.se.y).toBeCloseTo(
			cyl.center.y + cylRy * Math.SQRT1_2 + cyl.visualHeight * 0.5,
			1,
		);
		expect(cylSockets.nw.y).toBeCloseTo(
			cyl.center.y - cylRy * Math.SQRT1_2 + cyl.visualHeight * 0.5,
			1,
		);
		expect(cylSockets.se.x).toBeCloseTo(cyl.center.x + cylRx * Math.SQRT1_2, 1);

		// 3. Stack (count=3): exact middle wafer (tier 1) face center
		const stack = computePrismGeometry({
			id: "n-stack",
			title: "Stack",
			palette: "plum",
			shape: "stack",
			count: 3,
			width: 80,
			height: 34,
			x: 1,
			y: 0,
		});
		const stackSockets = getVisiblePortSockets(stack);
		// count=3 -> slabH=12, slabGap=6, midTierIdx=1 -> midH = 18 + 6 = 24
		expect(stackSockets.se).toEqual({
			x: stack.center.x + 40,
			y: stack.center.y + 20 + 24,
		});

		// 4. Shard (count=3): exact middle shard face center
		const shard = computePrismGeometry({
			id: "n-shard",
			title: "Shard",
			palette: "amber",
			shape: "shard",
			count: 3,
			width: 80,
			height: 34,
			x: 1,
			y: 0,
		});
		const shardSockets = getVisiblePortSockets(shard);
		expect(shardSockets.sw).toEqual({
			x: shard.center.x - 40,
			y: shard.center.y + 20 + shard.visualHeight * 0.5,
		});

		// 5. Cluster: base plinth front face center
		const cluster = computePrismGeometry({
			id: "n-cluster",
			title: "Cluster",
			palette: "vermilion",
			shape: "cluster",
			count: 3,
			width: 80,
			height: 32,
			x: 1,
			y: 0,
		});
		const clusterSockets = getVisiblePortSockets(cluster);
		expect(clusterSockets.se).toEqual({
			x: cluster.center.x + 40,
			y: cluster.center.y + 20 + cluster.visualHeight * 0.5,
		});

		const shapes: AxonNodeShape[] = [
			"cube",
			"cylinder",
			"stack",
			"shard",
			"cluster",
		];
		for (const shape of shapes) {
			const prism = computePrismGeometry({
				id: `shape-${shape}`,
				title: shape,
				palette: "cobalt",
				shape,
				count: 3,
				x: 1,
				y: 0,
			});
			const sockets = getVisiblePortSockets(prism);
			expect(sockets.nw.x).toBeLessThan(prism.center.x);
			expect(sockets.ne.x).toBeGreaterThan(prism.center.x);
			expect(sockets.se.x).toBeGreaterThan(prism.center.x);
			expect(sockets.sw.x).toBeLessThan(prism.center.x);
			// Front faces sit strictly inside the visible wall vertical span (not on the bottom edge)
			const frontTopY =
				shape === "cylinder"
					? prism.center.y + prism.d * 0.88 * Math.SQRT1_2
					: prism.center.y + prism.d * 0.5;
			expect(sockets.se.y).toBeGreaterThan(frontTopY);
			expect(sockets.se.y).toBeLessThan(frontTopY + prism.visualHeight - 2);
		}

		// Verify route startSocket / endSocket align with pipe endpoints
		const from = computePrismGeometry({
			id: "edge",
			title: "Edge",
			palette: "vermilion",
			shape: "cluster",
			x: 0,
			y: 0,
		});
		const to = computePrismGeometry({
			id: "db",
			title: "DB",
			palette: "emerald",
			shape: "cylinder",
			x: 1.5,
			y: 0,
		});
		const route = computePipeRoute(
			{ id: "p1", from: "edge", to: "db", kind: "flow" },
			from,
			to,
		);
		expect(route.startSocket.side).toBe("se");
		expect(route.endSocket.side).toBe("nw");
		expect(route.startSocket.point).toEqual(route.start);
		expect(route.endSocket.point).toEqual(route.end);
	});

	it("compacts overly-spread isometric pipelines via compactIsoNodes() with zero overlaps", () => {
		const spreadNodes: AxonNode[] = [
			{ id: "feeds", title: "Store Feeds", subtitle: "Dirty Scraped Data", badge: "INGEST", palette: "amber", x: 0, y: 0 },
			{ id: "norm", title: "Normalizer & Guard", subtitle: "3,395 ID Purge", badge: "HYGIENE GATE", palette: "vermilion", x: 1.5, y: 0 },
			{ id: "clip", title: "CLIP ViT-B/32", subtitle: "512-dim Embeddings", badge: "EMBED", palette: "plum", x: 1.5, y: 1.4 },
			{ id: "pg", title: "PostgreSQL 16", subtitle: "pg_trgm + pgvector", badge: "STORAGE", palette: "cobalt", shape: "cylinder", x: 3.1, y: 0.7 },
			{ id: "lru", title: "Bun LRU + Edge", subtitle: "Cloudflare Cache", badge: "READ CACHE", palette: "emerald", x: 4.7, y: 0.7 },
			{ id: "fleet", title: "Storefront Fleet", subtitle: "Multi-Store Reads", badge: "CLIENTS", palette: "ink", x: 6.2, y: 0.7 },
		];
		const pipes = [
			{ id: "p1", from: "feeds", to: "norm" },
			{ id: "p2", from: "norm", to: "clip" },
			{ id: "p3", from: "norm", to: "pg" },
			{ id: "p4", from: "pg", to: "lru" },
			{ id: "p5", from: "lru", to: "fleet" },
		];

		const baseVb = computeAutoViewBox(spreadNodes);
		const compacted = compactIsoNodes(spreadNodes, pipes, undefined, "auto");
		const compactVb = computeAutoViewBox(compacted);

		// Compaction meaningfully reduces viewBox width so labels stay readable
		expect(compactVb.width).toBeLessThan(baseVb.width * 0.85);
		expect(compactVb.height).toBeLessThan(baseVb.height);

		// Preserves relative X ordering and guarantees zero obstacle intersections
		for (let i = 1; i < spreadNodes.length; i += 1) {
			if (spreadNodes[i].x > spreadNodes[i - 1].x) {
				expect(compacted[i].x).toBeGreaterThan(compacted[i - 1].x);
			}
		}
		const obs = compacted.map((n) =>
			computeNodeObstacleRects(computePrismGeometry(n), 10),
		);
		for (let i = 0; i < obs.length; i += 1) {
			for (let j = i + 1; j < obs.length; j += 1) {
				for (const ra of obs[i]) {
					for (const rb of obs[j]) {
						expect(rectsIntersect(ra, rb)).toBe(false);
					}
				}
			}
		}

		// Preserve mode returns original coordinates untouched
		expect(compactIsoNodes(spreadNodes, pipes, undefined, "preserve")).toBe(
			spreadNodes,
		);
	});
});
