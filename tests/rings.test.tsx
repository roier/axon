import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AxonMap as AxonMapCore } from "../src/core.js";
import {
	AXON_EXAMPLES,
	AxonMap,
	ISO_RING_UNIT_RX,
	ISO_RING_UNIT_RY,
	RING_DEPLOYMENT_YAML,
	buildRingBandPath,
	buildRingTrafficPaths,
	computeAutoViewBox,
	computeNodeObstacleRects,
	computePrismGeometry,
	computeRingGeometry,
	createAxonBuilder,
	defineAxonSpec,
	parseAxonSpec,
	projectIso,
	projectRingEllipse,
	rectsIntersect,
	renderStaticSvg,
	resolveRingGeometries,
	ringDeploymentSpec,
	validateAxonSpec,
	type AxonRing,
	type AxonSpec,
} from "../src/index.js";

describe("Ring Deployment Map primitive (rings)", () => {
	it("projects true 2:1 isometric concentric ellipses and builds evenodd annular bands", () => {
		const center = { x: 1, y: -0.5 };
		const proj = projectRingEllipse(2.55, 1.35, center);
		const expectedCenter = projectIso(center.x, center.y);

		expect(proj.center).toEqual(expectedCenter);
		expect(proj.rx).toBeCloseTo(2.55 * ISO_RING_UNIT_RX, 2);
		expect(proj.ry).toBeCloseTo(2.55 * ISO_RING_UNIT_RY, 2);
		expect(proj.rx / proj.ry).toBeCloseTo(2, 5);
		expect(proj.innerRx / proj.innerRy).toBeCloseTo(2, 5);

		// Annular band contains two closed M ... Z subpaths for fill-rule="evenodd"
		const annular = buildRingBandPath(
			proj.center,
			proj.rx,
			proj.ry,
			proj.innerRx,
			proj.innerRy,
		);
		expect(annular.match(/M /g)?.length).toBe(2);
		expect(annular.match(/Z/g)?.length).toBe(2);

		// Solid inner disk (no innerRadius) contains a single closed ellipse subpath
		const disk = buildRingBandPath(proj.center, proj.rx, proj.ry);
		expect(disk.match(/M /g)?.length).toBe(1);
		expect(disk.match(/Z/g)?.length).toBe(1);
	});

	it("builds non-degenerate SVG traffic-split arcs and sector wedges for 0%, partial (10%, 65%), and 100%", () => {
		const center = { x: 0, y: 0 };
		const rx = 300;
		const ry = 150;
		const innerRx = 160;
		const innerRy = 80;

		// 0% produces empty paths
		const p0 = buildRingTrafficPaths(center, rx, ry, 0, innerRx, innerRy);
		expect(p0.percent).toBe(0);
		expect(p0.arcPath).toBe("");
		expect(p0.wedgePath).toBe("");
		expect(p0.endPoint).toBeNull();

		// 10% (small arc: largeArcFlag === 0)
		const p10 = buildRingTrafficPaths(center, rx, ry, 10, innerRx, innerRy);
		expect(p10.percent).toBe(10);
		expect(p10.arcPath).toContain(`A ${rx} ${ry} 0 0 1`);
		expect(p10.wedgePath).toContain(`A ${innerRx} ${innerRy} 0 0 0`);
		expect(p10.wedgePath.endsWith("Z")).toBe(true);
		expect(p10.startPoint).toEqual({ x: 0, y: -150 });
		expect(p10.endPoint).not.toBeNull();
		expect(p10.endPoint!.x).toBeGreaterThan(0);

		// 65% (large arc: largeArcFlag === 1)
		const p65 = buildRingTrafficPaths(center, rx, ry, 65, innerRx, innerRy);
		expect(p65.percent).toBe(65);
		expect(p65.arcPath).toContain(`A ${rx} ${ry} 0 1 1`);
		expect(p65.wedgePath).toContain(`A ${innerRx} ${innerRy} 0 1 0`);

		// Solid inner disk wedge starts from center
		const p25Disk = buildRingTrafficPaths(center, rx, ry, 25);
		expect(p25Disk.wedgePath.startsWith("M 0 0 L")).toBe(true);

		// 100% uses clean two-half-arc closed ellipse (never degenerate single 360° arc)
		const p100 = buildRingTrafficPaths(center, rx, ry, 100, innerRx, innerRy);
		expect(p100.percent).toBe(100);
		expect(p100.arcPath.match(/A /g)?.length).toBe(2);
		expect(p100.arcPath.endsWith("Z")).toBe(true);
		expect(p100.wedgePath.match(/M /g)?.length).toBe(2);
		expect(p100.endPoint).toBeNull();
	});

	it("sorts concentric rings outermost-to-innermost and places non-overlapping rim labels", () => {
		const rings: AxonRing[] = [
			{ id: "r0", label: "Ring 0 · Canary", radius: 1.35 },
			{ id: "r1", label: "Ring 1 · Early", radius: 2.55, innerRadius: 1.35 },
			{ id: "r2", label: "Ring 2 · GA Fleet", radius: 3.85, innerRadius: 2.55 },
		];
		const geoms = resolveRingGeometries(rings);
		expect(geoms.map((g) => g.ring.id)).toEqual(["r2", "r1", "r0"]);

		// Verify staggered default label rects never collide with each other
		for (let i = 0; i < geoms.length; i += 1) {
			for (let j = i + 1; j < geoms.length; j += 1) {
				expect(
					rectsIntersect(
						geoms[i].labelPlacement.rect,
						geoms[j].labelPlacement.rect,
					),
				).toBe(false);
			}
		}

		// Verify built-in ring-deployment example labels avoid all node prism bodies
		const prisms = ringDeploymentSpec.nodes.map((n) => computePrismGeometry(n));
		const nodeObstacles = prisms.flatMap((p) => computeNodeObstacleRects(p, 2));
		const exampleGeoms = resolveRingGeometries(
			ringDeploymentSpec.rings,
			prisms,
			ringDeploymentSpec.stages,
		);
		expect(exampleGeoms).toHaveLength(3);
		for (const g of exampleGeoms) {
			for (const obs of nodeObstacles) {
				expect(rectsIntersect(g.labelPlacement.rect, obs)).toBe(false);
			}
		}

		// Explicit labelAngleDeg is honored directly
		const custom = computeRingGeometry({
			id: "pinned",
			label: "Pinned Ring",
			radius: 2,
			labelAngleDeg: 180,
		});
		expect(custom.labelAngleDeg).toBe(180);
		expect(custom.rimAnchor.x).toBeLessThan(0);
		expect(Math.abs(custom.rimAnchor.y)).toBeLessThan(0.01);
	});

	it("expands computeAutoViewBox to encompass ring ellipse extents and outer rim labels", () => {
		const singleNode = [
			{ id: "core", title: "Core", palette: "cobalt" as const, x: 0, y: 0 },
		];
		const rings: AxonRing[] = [
			{ id: "outer", label: "Ring 2 · GA Fleet", radius: 3.85 },
		];

		const withoutRings = computeAutoViewBox(singleNode);
		const withRings = computeAutoViewBox(singleNode, 116, 96, rings);
		const geom = resolveRingGeometries(rings)[0];

		expect(withRings.width).toBeGreaterThan(withoutRings.width);
		expect(withRings.height).toBeGreaterThan(withoutRings.height);
		expect(withRings.x).toBeLessThanOrEqual(geom.boundsRect.x);
		expect(withRings.y).toBeLessThanOrEqual(geom.boundsRect.y);
		expect(withRings.x + withRings.width).toBeGreaterThanOrEqual(
			geom.boundsRect.x + geom.boundsRect.width,
		);
		expect(withRings.y + withRings.height).toBeGreaterThanOrEqual(
			geom.boundsRect.y + geom.boundsRect.height,
		);
	});

	it("validates rings and stage ring overrides strictly in validateAxonSpec", () => {
		const validBase: AxonSpec = {
			title: "Ring Validation",
			nodes: [{ id: "a", title: "A", palette: "emerald", x: 0, y: 0 }],
			rings: [
				{
					id: "ring-0",
					label: "Ring 0",
					radius: 1.35,
					nodes: ["a"],
					trafficPercent: 10,
				},
			],
			pipes: [],
			stages: [
				{
					id: "s1",
					label: "01 Canary",
					headline: "Canary live",
					summary: "10% traffic in Ring 0.",
					activeNodes: ["a"],
					activePipes: [],
					rings: {
						"ring-0": {
							status: "canary",
							trafficPercent: 10,
							badge: "10% GREEN",
						},
					},
				},
			],
		};

		expect(validateAxonSpec(validBase).error).toBeUndefined();

		// Duplicate ring ID
		expect(
			validateAxonSpec({
				...validBase,
				rings: [
					{ id: "r0", label: "One", radius: 1 },
					{ id: "r0", label: "Two", radius: 2 },
				],
			}).error,
		).toContain("Duplicate ring id");

		// innerRadius >= radius
		expect(
			validateAxonSpec({
				...validBase,
				rings: [{ id: "ring-0", label: "Bad", radius: 1.5, innerRadius: 1.5 }],
			}).error,
		).toContain("innerRadius");

		// Unknown node ref in ring.nodes
		expect(
			validateAxonSpec({
				...validBase,
				rings: [
					{ id: "ring-0", label: "Bad Node", radius: 1.5, nodes: ["ghost"] },
				],
			}).error,
		).toContain('unknown node "ghost"');

		// Out-of-bounds trafficPercent
		expect(
			validateAxonSpec({
				...validBase,
				rings: [{ id: "ring-0", label: "Bad Pct", radius: 1.5, trafficPercent: 140 }],
			}).error,
		).toContain("trafficPercent");

		// Unknown ring ID referenced in stage.rings
		expect(
			validateAxonSpec({
				...validBase,
				stages: [
					{
						...validBase.stages[0],
						rings: { "missing-ring": { status: "active" } },
					},
				],
			}).error,
		).toContain('unknown ring "missing-ring"');

		// Invalid ring status in stage.rings
		expect(
			validateAxonSpec({
				...validBase,
				stages: [
					{
						...validBase.stages[0],
						rings: {
							"ring-0": { status: "exploding" as "danger" },
						},
					},
				],
			}).error,
		).toContain("status");
	});

	it("supports fluent AxonBuilder.ring() and defineAxonSpec() with stage ring states", () => {
		const built = createAxonBuilder({
			title: "Builder Ring Spec",
			theme: "dark",
		})
			.node({ id: "router", title: "Router", palette: "cobalt", x: 0, y: -1.1 })
			.node({ id: "canary", title: "Canary", palette: "emerald", x: 0, y: 0 })
			.pipe({ id: "to-canary", from: "router", to: "canary", label: "10%" })
			.ring({
				id: "ring-0",
				label: "Ring 0 · Canary",
				radius: 1.35,
				nodes: ["canary"],
				borderStyle: "dashed",
				details: "Canary isolation cell.",
			})
			.ring({
				id: "ring-1",
				label: "Ring 1 · GA",
				radius: 2.6,
				innerRadius: 1.35,
				nodes: ["router"],
				borderStyle: "solid",
			})
			.stage({
				id: "canary-10",
				label: "01 Canary",
				headline: "Ring 0 serves 10% Green",
				summary: "Progressive delivery begins.",
				activeNodes: ["router", "canary"],
				activePipes: ["to-canary"],
				rings: {
					"ring-0": { status: "canary", trafficPercent: 10, badge: "10% GREEN" },
					"ring-1": { status: "gated", trafficPercent: 0, badge: "GATED" },
				},
			})
			.build();

		expect(built.rings).toHaveLength(2);
		expect(built.stages[0].rings?.["ring-0"]?.status).toBe("canary");

		const defined = defineAxonSpec({
			title: "Defined Ring Spec",
			nodes: [{ id: "n1", title: "Node", palette: "emerald", x: 0, y: 0 }],
			rings: [{ id: "r0", label: "Ring 0", radius: 1.4, nodes: ["n1"] }],
			stages: [
				{
					id: "s1",
					label: "01 Live",
					headline: "Live",
					summary: "Ring active.",
					activeNodes: ["n1"],
					activePipes: [],
					rings: { r0: { status: "active", trafficPercent: 100 } },
				},
			],
		});
		expect(defined.rings?.[0]?.id).toBe("r0");
		expect(defined.stages[0]?.rings?.r0?.trafficPercent).toBe(100);
	});

	it("renders rings on the floor layer across stages and themes in React SSR, @roier/axon/core, and renderStaticSvg", () => {
		const example = AXON_EXAMPLES.find((e) => e.id === "ring-deployment");
		expect(example).toBeDefined();
		expect(parseAxonSpec(RING_DEPLOYMENT_YAML).error).toBeUndefined();
		expect(ringDeploymentSpec.rings).toHaveLength(3);
		expect(ringDeploymentSpec.stages.map((s) => s.id)).toEqual([
			"stage-gate",
			"ring-0-canary",
			"ring-1-ga",
			"instant-rollback",
		]);

		for (const theme of ["light", "dark", "print"] as const) {
			const html = renderToStaticMarkup(
				createElement(AxonMap, {
					spec: ringDeploymentSpec,
					initialStage: "ring-0-canary",
					theme,
				}),
			);
			expect(html).toContain('class="axon-rings-layer"');
			expect(html).toContain('data-ring-id="ring-0"');
			expect(html).toContain('data-ring-status="canary"');
			expect(html).toContain('data-ring-traffic="10"');
			expect(html).toContain("Ring 0 · Canary");
			expect(html).toContain("10% GREEN");
			expect(html).toContain("axon-ring-sonar");
			expect(html).toContain("axon-ring-arc");
			expect(html).toContain("axon-ring-wedge");

			// Layering: rings strictly beneath pipes and prisms
			expect(html.indexOf("axon-rings-layer")).toBeLessThan(
				html.indexOf("axon-pipes-layer"),
			);
			expect(html.indexOf("axon-pipes-layer")).toBeLessThan(
				html.indexOf("axon-nodes-layer"),
			);
			// Paint order: outer ring-2 renders before ring-1 renders before inner ring-0
			expect(html.indexOf('data-ring-id="ring-2"')).toBeLessThan(
				html.indexOf('data-ring-id="ring-1"'),
			);
			expect(html.indexOf('data-ring-id="ring-1"')).toBeLessThan(
				html.indexOf('data-ring-id="ring-0"'),
			);

			// Static SVG parity
			const svg = renderStaticSvg(ringDeploymentSpec, {
				stage: "ring-0-canary",
				theme,
			});
			expect(svg).toContain('class="axon-rings-layer"');
			expect(svg).toContain('data-ring-id="ring-0"');
			expect(svg).toContain('data-ring-status="canary"');
			expect(svg).toContain("10% GREEN");
			expect(svg.indexOf("axon-rings-layer")).toBeLessThan(
				svg.indexOf("axon-pipes-layer"),
			);
		}

		// Stage switching: promoting (stage 3) and rollback (stage 4)
		const stage3Html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: ringDeploymentSpec,
				stage: "ring-1-ga",
			}),
		);
		expect(stage3Html).toContain('data-ring-status="promoting"');
		expect(stage3Html).toContain("65% GREEN");
		expect(stage3Html).toContain("35% GA WAVE");

		const stage4Html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: ringDeploymentSpec,
				stage: "instant-rollback",
			}),
		);
		expect(stage4Html).toContain('data-ring-status="rollback"');
		expect(stage4Html).toContain('data-ring-status="danger"');
		expect(stage4Html).toContain("ROLLED BACK");
		expect(stage4Html).toContain("SLO BREACH");
		expect(stage4Html).toContain("axon-ring-sonar--rollback");

		// Tree-shaken @roier/axon/core renders Ring Deployment maps cleanly
		const coreHtml = renderToStaticMarkup(
			createElement(AxonMapCore, {
				spec: ringDeploymentSpec,
				initialStage: "ring-0-canary",
			}),
		);
		expect(coreHtml).toContain('class="axon-rings-layer"');
		expect(coreHtml).toContain("10% GREEN");
	});
});
