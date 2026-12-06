import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AxonMap as AxonMapCore } from "../src/core.js";
import {
	AxonMap,
	computeNodeObstacleRects,
	computePrismGeometry,
	computeZonePlateGeometry,
	createAxonBuilder,
	parseAxonSpec,
	rectsIntersect,
	renderStaticSvg,
	resolvePipeLabelPlacements,
	computePipeRoute,
	resolveZonePlates,
	type AxonSpec,
	type PrismGeometry,
} from "../src/index.js";

const ZONED_YAML = `
title: Multi-Region Cloud Topology
subtitle: Labeled isometric floor plates for Edge PoP and Private VPC
nodes:
  - id: edge
    title: Edge PoP
    badge: ANYCAST
    palette: vermilion
    shape: cluster
    count: 3
    x: 0
    y: 0
  - id: app
    title: SSR Runtime
    subtitle: Workers
    palette: plum
    shape: stack
    count: 3
    x: 1.5
    y: -0.5
  - id: db
    title: Primary DB
    subtitle: Postgres 17
    palette: emerald
    shape: cylinder
    x: 2.8
    y: 0.4
  - id: analytics
    title: Warehouse
    palette: cobalt
    x: 2.8
    y: 1.6
zones:
  - id: global-vpc
    label: Production VPC
    subtitle: 10.20.0.0/16
    nodes: [app, db, analytics]
    palette: ink
    borderStyle: dashed
    padding: 0.65
  - id: data-subnet
    label: Data Subnet
    nodes: [db, analytics]
    palette: emerald
    borderStyle: solid
    padding: 0.38
  - id: edge-pop
    label: Edge PoP
    nodes: [edge]
    palette: vermilion
    borderStyle: dotted
pipes:
  - id: edge-app
    from: edge
    to: app
    label: Edge Stream
    kind: flow
  - id: app-db
    from: app
    to: db
    label: Pooled SQL
    kind: sync
stages:
  - id: live
    label: 01 Live
    headline: Edge PoP routes into Production VPC and Data Subnet
    summary: Nested isometric floor plates separate edge, compute, and data tiers.
    activeNodes: [edge, app, db, analytics]
    activePipes: [edge-app, app-db]
  - id: edge-only
    label: 02 Maintenance
    headline: VPC subnet enters maintenance mode
    summary: All VPC nodes are hidden while Edge PoP remains active.
    activeNodes: [edge]
    activePipes: []
`;

describe("declarative isometric zone plates (zones)", () => {
	it("parses and validates YAML zones, and rejects invalid zone definitions", () => {
		const parsed = parseAxonSpec(ZONED_YAML);
		expect(parsed.error).toBeUndefined();
		expect(parsed.spec?.zones).toHaveLength(3);
		expect(parsed.spec?.zones?.[0]).toMatchObject({
			id: "global-vpc",
			label: "Production VPC",
			subtitle: "10.20.0.0/16",
			nodes: ["app", "db", "analytics"],
			borderStyle: "dashed",
			padding: 0.65,
		});

		const base: AxonSpec = {
			title: "Zone Validation",
			nodes: [{ id: "a", title: "A", palette: "cobalt", x: 0, y: 0 }],
			pipes: [],
			stages: [
				{
					id: "s1",
					label: "01",
					headline: "H",
					summary: "S",
					activeNodes: ["a"],
					activePipes: [],
				},
			],
		};

		expect(
			parseAxonSpec({
				...base,
				zones: [{ id: "z1", label: "Empty", nodes: [] }],
			}).error,
		).toContain('"nodes"');

		expect(
			parseAxonSpec({
				...base,
				zones: [{ id: "z1", label: "Bad Ref", nodes: ["missing"] }],
			}).error,
		).toContain('unknown node "missing"');

		expect(
			parseAxonSpec({
				...base,
				zones: [
					{ id: "dup", label: "One", nodes: ["a"] },
					{ id: "dup", label: "Two", nodes: ["a"] },
				],
			}).error,
		).toContain("Duplicate zone id");

		expect(
			parseAxonSpec({
				...base,
				zones: [{ id: "z1", label: "Bad Pal", nodes: ["a"], palette: "neon" }],
			}).error,
		).toContain('unknown palette "neon"');

		expect(
			parseAxonSpec({
				...base,
				zones: [
					{
						id: "z1",
						label: "Bad Border",
						nodes: ["a"],
						borderStyle: "double" as "solid",
					},
				],
			}).error,
		).toContain("borderStyle");

		expect(
			parseAxonSpec({
				...base,
				zones: [{ id: "z1", label: "Bad Pad", nodes: ["a"], padding: 10 }],
			}).error,
		).toContain("padding");
	});

	it("computes strict 2:1 isometric zone plates sorted descending by area with collision-free labels", () => {
		const { spec } = parseAxonSpec(ZONED_YAML);
		expect(spec).toBeDefined();
		if (!spec) return;

		const prismMap = new Map<string, PrismGeometry>();
		const allPrisms: PrismGeometry[] = [];
		for (const node of spec.nodes) {
			const prism = computePrismGeometry(node);
			prismMap.set(node.id, prism);
			allPrisms.push(prism);
		}

		const plates = resolveZonePlates(spec.zones, prismMap, allPrisms);
		expect(plates).toHaveLength(3);

		// Largest enclosing zone ("global-vpc") must sort first so nested zones paint on top
		expect(plates[0].zone.id).toBe("global-vpc");
		expect(plates[0].area).toBeGreaterThan(plates[1].area);

		// Verify strict 2:1 isometric perimeter edges on every zone plate
		for (const plate of plates) {
			const [north, east, south, west] = plate.corners;
			const edges = [
				[north, east],
				[east, south],
				[south, west],
				[west, north],
			] as const;
			for (const [p1, p2] of edges) {
				const dx = Math.abs(p2.x - p1.x);
				const dy = Math.abs(p2.y - p1.y);
				expect(dx).toBeGreaterThan(0);
				expect(Math.abs(dx / dy - 2)).toBeLessThan(0.02);
			}
		}

		// Verify zone labels never intersect any node prism/badge/subtitle or sibling zone labels
		const nodeObstacles = allPrisms.flatMap((p) =>
			computeNodeObstacleRects(p, 2),
		);
		for (let i = 0; i < plates.length; i += 1) {
			const rect = plates[i].labelPlacement.rect;
			for (const obs of nodeObstacles) {
				expect(rectsIntersect(rect, obs)).toBe(false);
			}
			for (let j = i + 1; j < plates.length; j += 1) {
				expect(rectsIntersect(rect, plates[j].labelPlacement.rect)).toBe(false);
			}
		}

		// Verify pipe labels also avoid zone label rects
		const routes = new Map(
			spec.pipes.map((p) => [
				p.id,
				computePipeRoute(
					p,
					prismMap.get(p.from)!,
					prismMap.get(p.to)!,
					allPrisms,
				),
			]),
		);
		const pipeLabels = resolvePipeLabelPlacements(
			spec.pipes,
			routes,
			allPrisms,
			plates.map((p) => p.labelPlacement.rect),
		);
		for (const placement of pipeLabels.values()) {
			for (const plate of plates) {
				expect(
					rectsIntersect(placement.rect, plate.labelPlacement.rect),
				).toBe(false);
			}
		}

		// Single-node edge case returns null when node IDs don't match prismMap
		expect(
			computeZonePlateGeometry(
				{ id: "empty", label: "None", nodes: ["missing"] },
				prismMap,
			),
		).toBeNull();
	});

	it("renders .axon-zones-layer beneath pipes and prisms in React SSR (full + @roier/axon/core) and static SVG", () => {
		const spec = createAxonBuilder({ title: "Zone Render Check" })
			.node({ id: "gw", title: "Gateway", palette: "cobalt", x: 0, y: 0 })
			.node({ id: "svc", title: "Service", palette: "emerald", x: 1.5, y: 0 })
			.pipe({ id: "gw-svc", from: "gw", to: "svc", label: "gRPC" })
			.zone({
				id: "mesh",
				label: "Service Mesh",
				subtitle: "mTLS",
				nodes: ["gw", "svc"],
				palette: "plum",
			})
			.stage({
				id: "live",
				label: "01 Live",
				headline: "Mesh live",
				summary: "Both services inside the mesh zone.",
				activeNodes: ["gw", "svc"],
				activePipes: ["gw-svc"],
			})
			.stage({
				id: "empty-mesh",
				label: "02 Hidden",
				headline: "Mesh inactive",
				summary: "Services hidden in this stage.",
				activeNodes: [],
				activePipes: [],
			})
			.build();

		for (const theme of ["light", "dark", "print"] as const) {
			const html = renderToStaticMarkup(
				<AxonMap spec={spec} theme={theme} />,
			);
			expect(html).toContain('class="axon-zones-layer"');
			expect(html).toContain('data-zone-id="mesh"');
			expect(html).toContain("Service Mesh · mTLS");
			// Zones layer must render strictly before pipes and nodes layers
			expect(html.indexOf("axon-zones-layer")).toBeLessThan(
				html.indexOf("axon-pipes-layer"),
			);
			expect(html.indexOf("axon-pipes-layer")).toBeLessThan(
				html.indexOf("axon-nodes-layer"),
			);

			const svg = renderStaticSvg(spec, { theme, stage: "live" });
			expect(svg).toContain('class="axon-zones-layer"');
			expect(svg).toContain('data-zone-id="mesh"');
			expect(svg).toContain('data-zone-active="true"');
			expect(svg).toContain("Service Mesh · mTLS");
			expect(svg.indexOf("axon-zones-layer")).toBeLessThan(
				svg.indexOf("axon-pipes-layer"),
			);
		}

		// Inactive zone when all enclosed nodes are hidden in stage 2
		const inactiveSvg = renderStaticSvg(spec, { stage: "empty-mesh" });
		expect(inactiveSvg).toContain('data-zone-active="false"');
		expect(inactiveSvg).toContain("axon-zone-plate--inactive");

		// Tree-shaken @roier/axon/core renders zones without YAML
		const coreHtml = renderToStaticMarkup(<AxonMapCore spec={spec} />);
		expect(coreHtml).toContain('class="axon-zones-layer"');
		expect(coreHtml).toContain("Service Mesh · mTLS");
	});

	it("supports rounded plate corners by default, soft fade borders, irregular cumulus cloud, and freeform organic zone shapes", () => {
		const spec = createAxonBuilder({ title: "Zone Shapes & Fade" })
			.node({ id: "edge", title: "Edge", palette: "vermilion", x: 0, y: 0 })
			.node({ id: "api", title: "API", palette: "cobalt", x: 1.5, y: 0 })
			.node({ id: "mesh", title: "Mesh", palette: "plum", x: 1.5, y: 1.4 })
			.node({ id: "db", title: "DB", palette: "emerald", shape: "cylinder", x: 3, y: 0 })
			.zone({
				id: "z-rounded",
				label: "Rounded Plate",
				nodes: ["api"],
				palette: "cobalt",
			})
			.zone({
				id: "z-fade",
				label: "Faded Boundary",
				nodes: ["db"],
				palette: "emerald",
				borderStyle: "fade",
			})
			.zone({
				id: "z-cloud",
				label: "Edge Cloud",
				nodes: ["edge"],
				palette: "vermilion",
				shape: "cloud",
				borderStyle: "dashed",
			})
			.zone({
				id: "z-organic",
				label: "Async Mesh",
				nodes: ["mesh"],
				palette: "plum",
				shape: "organic",
				borderStyle: "dashed",
			})
			.stage({
				id: "s1",
				label: "01 Live",
				headline: "All zone variants",
				summary: "Verifies rounded plate, fade border, irregular cloud, and organic contour.",
				activeNodes: ["edge", "api", "mesh", "db"],
				activePipes: [],
			})
			.build();

		const prismMap = new Map(
			spec.nodes.map((n) => [n.id, computePrismGeometry(n)]),
		);
		const plates = resolveZonePlates(spec.zones, prismMap, [...prismMap.values()]);
		const rounded = plates.find((p) => p.zone.id === "z-rounded")!;
		const faded = plates.find((p) => p.zone.id === "z-fade")!;
		const cloud = plates.find((p) => p.zone.id === "z-cloud")!;
		const organic = plates.find((p) => p.zone.id === "z-organic")!;

		// Default plates have rounded quadratic corners
		expect(rounded.shape).toBe("plate");
		expect(rounded.cornerRadius).toBeGreaterThan(0);
		expect(rounded.surfacePath).toContain("Q ");

		// Faded boundary omits hard plinth lips
		expect(faded.leftLipPath).toBe("");
		expect(faded.rightLipPath).toBe("");

		// Cloud shape generates irregular cubic cumulus puffs without rigid Q corner caps
		expect(cloud.shape).toBe("cloud");
		expect(cloud.surfacePath).toContain("C ");
		expect(cloud.surfacePath).not.toContain("Q ");
		expect(cloud.leftLipPath).toBe("");

		// Organic shape generates a continuous irregular cubic spline contour
		expect(organic.shape).toBe("organic");
		expect(organic.surfacePath).toContain("C ");
		expect(organic.surfacePath).not.toContain("Q ");
		expect(organic.leftLipPath).toBe("");

		// Different zone IDs yield distinct deterministic organic silhouettes
		const cloudAlt = computeZonePlateGeometry(
			{ id: "z-cloud-b", label: "Other Cloud", nodes: ["edge"], shape: "cloud" },
			prismMap,
		);
		expect(cloudAlt?.surfacePath).not.toBe(cloud.surfacePath);

		const html = renderToStaticMarkup(<AxonMap spec={spec} />);
		expect(html).toContain('data-zone-shape="cloud"');
		expect(html).toContain('data-zone-shape="organic"');
		expect(html).toContain('data-zone-border="fade"');
		expect(html).toContain("_zone_fade");

		const svg = renderStaticSvg(spec);
		expect(svg).toContain('data-zone-shape="cloud"');
		expect(svg).toContain('data-zone-shape="organic"');
		expect(svg).toContain('data-zone-border="fade"');
		expect(svg).toContain("_zone_fade");
	});
});
