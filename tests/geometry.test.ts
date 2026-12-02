import { describe, expect, it } from "vitest";
import {
	AXON_EXAMPLES,
	ISO_U_DX,
	ISO_U_DY,
	ISO_V_DX,
	ISO_V_DY,
	computeAutoViewBox,
	computeNodeObstacleRects,
	computePipeRoute,
	computePrismGeometry,
	getVisiblePortSockets,
	headlessMigrationSpec,
	isoPipePoints,
	isoRoundedPath,
	projectIso,
	rectsIntersect,
	resolvePipeLabelPlacements,
	resolveViewBox,
	sortNodesIsometric,
	type AxonNode,
	type AxonNodeShape,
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

	it("anchors redirect arcs to outer cube rim shoulders (never top-face center)", () => {
		const prisms = new Map<string, PrismGeometry>();
		for (const node of headlessMigrationSpec.nodes) {
			prisms.set(node.id, computePrismGeometry(node));
		}
		const allPrisms = [...prisms.values()];

		const redirects = headlessMigrationSpec.pipes.filter(
			(p) => p.kind === "redirect",
		);
		expect(redirects.length).toBeGreaterThan(0);

		for (const pipe of redirects) {
			const from = prisms.get(pipe.from)!;
			const to = prisms.get(pipe.to)!;
			const route = computePipeRoute(pipe, from, to, allPrisms);

			// Endpoints must sit on the outer rim, never near center title
			expect(Math.abs(route.start.x - from.center.x)).toBeGreaterThanOrEqual(
				from.w * 0.5,
			);
			expect(Math.abs(route.end.x - to.center.x)).toBeGreaterThanOrEqual(
				to.w * 0.5,
			);
			expect(Number.isFinite(route.endAngleDeg)).toBe(true);
		}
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

	it("computes visible unoccluded surface port sockets across all 5 architectural shapes", () => {
		const shapes: AxonNodeShape[] = [
			"cube",
			"cylinder",
			"stack",
			"shard",
			"cluster",
		];

		for (const shape of shapes) {
			const prism = computePrismGeometry({
				id: `n-${shape}`,
				title: shape,
				palette: "cobalt",
				shape,
				count: 3,
				x: 1,
				y: 0,
			});
			const sockets = getVisiblePortSockets(prism);

			// Back-facing sockets (nw, ne) sit strictly on the visible top-rim edge (y < center.y), never behind the block
			expect(sockets.nw.y).toBeLessThan(prism.center.y);
			expect(sockets.ne.y).toBeLessThan(prism.center.y);
			expect(sockets.nw.x).toBeLessThan(prism.center.x);
			expect(sockets.ne.x).toBeGreaterThan(prism.center.x);

			// Front-facing sockets (se, sw) sit on the visible lower-wall rim (y > center.y + d * 0.4)
			expect(sockets.se.y).toBeGreaterThan(prism.center.y + prism.d * 0.4);
			expect(sockets.sw.y).toBeGreaterThan(prism.center.y + prism.d * 0.4);
			expect(sockets.se.x).toBeGreaterThan(prism.center.x);
			expect(sockets.sw.x).toBeLessThan(prism.center.x);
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
});
