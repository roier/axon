import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	AXON_EXAMPLES,
	AxonMap,
	CLOSED_LOOP_FACTORY_2D_YAML,
	buildRounded2DPath,
	closedLoopFactory2dSpec,
	compute2DLayout,
	createAxonBuilder,
	defineAxonSpec,
	headlessMigrationSpec,
	parseAxonSpec,
	renderStaticSvg,
} from "../src/index.js";

function rectsOverlap(
	a: { x: number; y: number; width: number; height: number },
	b: { x: number; y: number; width: number; height: number },
): boolean {
	return !(
		a.x + a.width <= b.x ||
		b.x + b.width <= a.x ||
		a.y + a.height <= b.y ||
		b.y + b.height <= a.y
	);
}

describe("Axon 2D Editorial Flow Mode (projection: '2d')", () => {
	it("parses and validates 2D schema fields (projection, kind, lane, banner, legend, curve, caption) and rejects invalid values", () => {
		const parsed = parseAxonSpec(CLOSED_LOOP_FACTORY_2D_YAML);
		expect(parsed.error).toBeUndefined();
		expect(parsed.spec?.projection).toBe("2d");
		expect(parsed.spec?.nodes[0]?.kind).toBe("emphasis");
		expect(parsed.spec?.nodes[1]?.lane).toBe("agent 1");
		expect(parsed.spec?.zones?.[0]?.banner).toBe(
			"Agents claim tasks on a shared message board",
		);
		expect(parsed.spec?.zones?.[0]?.legend).toBe(true);
		expect(
			parsed.spec?.pipes.find((p) => p.id === "a1-rework")?.curve,
		).toBe("rework");
		expect(parsed.spec?.stages[0]?.caption).toContain("Parallel agent lanes");

		// Invalid projection
		expect(
			parseAxonSpec(
				CLOSED_LOOP_FACTORY_2D_YAML.replace("projection: 2d", "projection: 3d"),
			).error,
		).toMatch(/projection/i);

		// Invalid node kind
		expect(
			parseAxonSpec(
				CLOSED_LOOP_FACTORY_2D_YAML.replace("kind: emphasis", "kind: hexagon"),
			).error,
		).toMatch(/kind/i);

		// Invalid pipe curve
		expect(
			parseAxonSpec(
				CLOSED_LOOP_FACTORY_2D_YAML.replace("curve: rework", "curve: spiral"),
			).error,
		).toMatch(/curve/i);

		// Invalid zone legend type
		expect(
			parseAxonSpec(
				CLOSED_LOOP_FACTORY_2D_YAML.replace("legend: true", 'legend: "yes"'),
			).error,
		).toMatch(/legend/i);
	});

	it("supports fluent .projection('2d') in createAxonBuilder() and projection in defineAxonSpec()", () => {
		const built = createAxonBuilder({ title: "Builder 2D Flow" })
			.projection("2d")
			.node({
				id: "spec",
				title: "Specs",
				palette: "cobalt",
				kind: "emphasis",
				x: 0,
				y: 0,
			})
			.node({
				id: "code",
				title: "Code",
				palette: "emerald",
				kind: "box",
				lane: "worker 1",
				x: 1,
				y: 0,
			})
			.node({
				id: "main",
				title: "main",
				palette: "ink",
				kind: "milestone",
				x: 2,
				y: 0,
			})
			.zone({
				id: "work",
				label: "Work",
				banner: "Shared queue",
				legend: true,
				nodes: ["code"],
				palette: "emerald",
			})
			.pipe({
				id: "p1",
				from: "spec",
				to: "code",
				curve: "orthogonal",
			})
			.pipe({
				id: "p2",
				from: "code",
				to: "main",
				curve: "elbow",
			})
			.stage({
				id: "s1",
				label: "01 Build",
				headline: "Build runs",
				summary: "Code flows into main.",
				caption: "Specs dispatch to worker 1 and land on main.",
				activeNodes: ["spec", "code", "main"],
				activePipes: ["p1", "p2"],
			})
			.build();

		expect(built.projection).toBe("2d");
		expect(built.nodes[0]?.kind).toBe("emphasis");
		expect(built.nodes[1]?.lane).toBe("worker 1");
		expect(built.zones?.[0]?.banner).toBe("Shared queue");
		expect(built.zones?.[0]?.legend).toBe(true);
		expect(built.stages[0]?.caption).toContain("worker 1");

		const inline = defineAxonSpec({
			title: "Inline 2D",
			projection: "2d",
			nodes: [
				{ id: "a", title: "Start", palette: "cobalt", kind: "pill", x: 0, y: 0 },
				{ id: "b", title: "End", palette: "emerald", kind: "milestone", x: 1, y: 0 },
			],
			pipes: [{ id: "ab", from: "a", to: "b", curve: "arc", label: "Loop" }],
			stages: [
				{
					id: "run",
					label: "01 Run",
					headline: "Running",
					summary: "Inline 2D spec.",
					activeNodes: ["a", "b"],
					activePipes: ["ab"],
				},
			],
		});
		expect(inline.projection).toBe("2d");
		expect(inline.pipes[0]?.curve).toBe("arc");
	});

	it("computes collision-free 2D layout, swimlanes, zone banners, rounded orthogonal paths, and rework arcs", () => {
		const layout = compute2DLayout(closedLoopFactory2dSpec);

		// Zero overlapping 2D cards across the entire factory spec
		for (let i = 0; i < layout.nodes.length; i += 1) {
			for (let j = i + 1; j < layout.nodes.length; j += 1) {
				expect(
					rectsOverlap(layout.nodes[i].rect, layout.nodes[j].rect),
				).toBe(false);
			}
		}

		// Swimlanes and zones resolved cleanly
		expect(layout.lanes.map((l) => l.label)).toEqual([
			"agent 1",
			"agent 2",
			"agent N",
		]);
		expect(layout.zones).toHaveLength(2);
		expect(layout.zones[0]?.bannerRect).toBeDefined();
		expect(layout.zones[0]?.bannerRect?.width).toBeGreaterThan(200);

		// Orthogonal bends emit rounded Q corners, rework drops beneath row, arc loops beneath zones
		const fanRoute = layout.pipeRoutes.get("specs-a1");
		expect(fanRoute).toBeDefined();
		expect(fanRoute?.path).toContain("Q ");

		const reworkRoute = layout.pipeRoutes.get("a1-rework");
		expect(reworkRoute).toBeDefined();
		expect(reworkRoute?.curve).toBe("rework");
		expect(reworkRoute?.fromSide).toBe("bottom");
		expect(reworkRoute?.toSide).toBe("bottom");
		expect(reworkRoute?.arrowAngleDeg).toBe(-90);

		const feedbackRoute = layout.pipeRoutes.get("spec-feedback");
		expect(feedbackRoute).toBeDefined();
		expect(feedbackRoute?.curve).toBe("arc");
		expect(feedbackRoute!.bounds.y + feedbackRoute!.bounds.height).toBeGreaterThan(
			layout.zones[0]!.rect.y + layout.zones[0]!.rect.height,
		);

		// Non-overlapping pill label for feedback loop
		const feedbackLabel = layout.pipeLabels.get("spec-feedback");
		expect(feedbackLabel?.text).toBe("New failing spec");
		for (const n of layout.nodes) {
			expect(rectsOverlap(feedbackLabel!.rect, n.rect)).toBe(false);
		}

		// ViewBox wraps all nodes & zones cleanly
		for (const n of layout.nodes) {
			expect(n.rect.x).toBeGreaterThanOrEqual(layout.viewBox.x);
			expect(n.rect.y).toBeGreaterThanOrEqual(layout.viewBox.y);
			expect(n.rect.x + n.rect.width).toBeLessThanOrEqual(
				layout.viewBox.x + layout.viewBox.width,
			);
			expect(n.rect.y + n.rect.height).toBeLessThanOrEqual(
				layout.viewBox.y + layout.viewBox.height,
			);
		}

		// Rounded path helper handles L-bend elbows cleanly
		const elbow = buildRounded2DPath([
			{ x: 0, y: 0 },
			{ x: 100, y: 0 },
			{ x: 100, y: 80 },
		]);
		expect(elbow).toContain("Q 100 0");
	});

	it("projects ALL existing isometric built-in examples cleanly into 2D with zero overlapping cards", () => {
		for (const example of AXON_EXAMPLES) {
			const layout = compute2DLayout(example.spec);
			expect(layout.nodes.length).toBe(example.spec.nodes.length);
			for (let i = 0; i < layout.nodes.length; i += 1) {
				for (let j = i + 1; j < layout.nodes.length; j += 1) {
					expect(
						rectsOverlap(layout.nodes[i].rect, layout.nodes[j].rect),
					).toBe(false);
				}
			}
			expect(layout.viewBox.width).toBeGreaterThan(100);
			expect(layout.viewBox.height).toBeGreaterThan(80);
		}
	});

	it("renders interactive 2D editorial UI (legend dots, Pause/Play button, caption bar, themes, prop override)", () => {
		const html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: closedLoopFactory2dSpec,
				theme: "dark",
			}),
		);

		expect(html).toContain('data-projection="2d"');
		expect(html).toContain('data-theme="dark"');
		expect(html).toContain("Closed-Loop Software Factory (2D)");
		expect(html).toContain("axon-2d-legend");
		expect(html).toContain("Fix");
		expect(html).toContain("Find");
		expect(html).toContain("Agents claim tasks on a shared message board");
		expect(html).toContain("agent 1");
		expect(html).toContain("agent N");
		expect(html).toContain("axon-2d-play-btn");
		expect(html).toContain('aria-live="polite"');
		expect(html).toContain(
			"Parallel agent lanes claim open specs from the shared board",
		);
		expect(html).toContain('data-pipe-curve="rework"');
		expect(html).toContain("New failing spec");

		// Explicit autoPlayMs={0} hides the Play/Pause button cleanly
		const noAutoPlay = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: closedLoopFactory2dSpec,
				autoPlayMs: 0,
			}),
		);
		expect(noAutoPlay).not.toContain("axon-2d-play-btn");

		// Prop override toggles any existing isometric spec into 2D mode on the fly
		const toggledIso = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				projection: "2d",
				theme: "print",
			}),
		);
		expect(toggledIso).toContain('data-projection="2d"');
		expect(toggledIso).toContain('data-theme="print"');
		expect(toggledIso).toContain("Global Shoppers");
		expect(toggledIso).toContain("Headless SSR");
	});

	it("exports standalone static 2D SVGs via renderStaticSvg() across light, dark, and print themes", () => {
		for (const theme of ["light", "dark", "print"] as const) {
			const svg = renderStaticSvg(closedLoopFactory2dSpec, {
				stage: "check-and-rework",
				theme,
				width: 960,
			});
			expect(svg).toContain("<svg ");
			expect(svg).toContain('data-projection="2d"');
			expect(svg).toContain(`data-theme="${theme}"`);
			expect(svg).toContain('data-stage="check-and-rework"');
			expect(svg).toContain('width="960"');
			expect(svg).toContain("Agents claim tasks on a shared message board");
			expect(svg).toContain('data-pipe-curve="rework"');
			expect(svg).toContain("agent 2");
		}

		// Static SVG also supports projection="2d" override on an isometric spec
		const isoAs2dSvg = renderStaticSvg(headlessMigrationSpec, {
			projection: "2d",
			stage: "headless-ssr",
		});
		expect(isoAs2dSvg).toContain('data-projection="2d"');
		expect(isoAs2dSvg).toContain("Headless SSR");
	});
});
