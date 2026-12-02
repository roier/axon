import { describe, expect, it } from "vitest";
import {
	ISO_U_DX,
	ISO_U_DY,
	ISO_V_DX,
	ISO_V_DY,
	computeAutoViewBox,
	computePipeRoute,
	computePrismGeometry,
	isoPipePoints,
	isoRoundedPath,
	projectIso,
	resolveViewBox,
	sortNodesIsometric,
	type AxonNode,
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
});
