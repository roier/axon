import { describe, expect, it } from "vitest";
import {
	createAxonBuilder,
	defineAxonSpec,
	parseAxonSpec,
	type AxonSpec,
	type RisographPalette,
} from "../src/index.js";

const OCEAN_PALETTE: RisographPalette = {
	top: "#E0F7FA",
	left: "#80DEEA",
	right: "#006064",
	titleColor: "#004D40",
	tagBg: "#004D40",
	tagText: "#FFF9D9",
};

describe("createAxonBuilder (fluent strongly-typed builder)", () => {
	it("builds a complete, validated AxonSpec with custom palettes, theme, and animations", () => {
		const spec = createAxonBuilder()
			.meta({
				title: "Typed Edge Pipeline",
				subtitle: "Compile-time checked nodes, pipes, and palettes",
				theme: "dark",
				animation: {
					preset: "smooth",
					dropDurationMs: 480,
					dropStaggerMs: 50,
				},
			})
			.palette("ocean", OCEAN_PALETTE)
			.palette("vermilion", { top: "#FF5C33" })
			.node({
				id: "client",
				title: "Client",
				badge: "BROWSER",
				palette: "ocean",
				x: 0,
				y: 0,
				metrics: { Protocol: "HTTP/3" },
			})
			.node({
				id: "edge",
				title: "Edge Router",
				palette: "vermilion",
				x: 1.5,
				y: 0,
			})
			.node({
				id: "origin",
				title: "Origin API",
				palette: "emerald",
				x: 3,
				y: 0,
			})
			.pipe({
				id: "client-edge",
				from: "client",
				to: "edge",
				label: "Anycast",
				kind: "flow",
			})
			.pipe({
				id: "edge-origin",
				from: "edge",
				to: "origin",
				label: "Origin Fetch",
				kind: "sync",
				transport: "udp",
				packetIntervalMs: 2000,
				packetDurationMs: 950,
				packetCount: 2,
				packetColor: "#146C3E",
			})
			.stage({
				id: "warmup",
				label: "01 Warmup",
				headline: "Cold cache fetches origin",
				summary: "First request populates regional edge cache.",
				activeNodes: ["client", "edge"],
				standbyNodes: ["origin"],
				activePipes: ["client-edge", "edge-origin"],
				metrics: [{ label: "TTFB", value: "110ms", tone: "warn" }],
			})
			.stage({
				id: "cached",
				label: "02 Edge Hit",
				headline: "Edge serves sub-20ms responses",
				summary: "Origin stays quiet while edge serves cached responses.",
				activeNodes: ["client", "edge"],
				standbyNodes: ["origin"],
				activePipes: ["client-edge"],
				metrics: [{ label: "TTFB", value: "18ms", tone: "good" }],
			})
			.build();

		expect(spec.title).toBe("Typed Edge Pipeline");
		expect(spec.theme).toBe("dark");
		expect(spec.animation?.preset).toBe("smooth");
		expect(spec.animation?.dropDurationMs).toBe(480);
		expect(spec.palettes?.ocean?.right).toBe("#006064");
		expect(spec.palettes?.vermilion?.top).toBe("#FF5C33");
		expect(spec.nodes).toHaveLength(3);
		expect(spec.pipes).toHaveLength(2);
		expect(spec.pipes[1]).toMatchObject({
			transport: "udp",
			packetIntervalMs: 2000,
			packetDurationMs: 950,
			packetCount: 2,
			packetColor: "#146C3E",
		});
		expect(spec.stages).toHaveLength(2);
		expect(parseAxonSpec(spec).error).toBeUndefined();
	});

	it("supports strongly-typed .zone() floor plates on AxonBuilder and defineAxonSpec", () => {
		const built = createAxonBuilder({ title: "VPC Topology" })
			.palette("ocean", OCEAN_PALETTE)
			.node({ id: "edge", title: "Edge", palette: "vermilion", x: 0, y: 0 })
			.node({ id: "app", title: "App", palette: "ocean", x: 1.5, y: 0 })
			.node({ id: "db", title: "DB", palette: "emerald", shape: "cylinder", x: 3, y: 0 })
			.pipe({ id: "edge-app", from: "edge", to: "app", label: "HTTPS" })
			.pipe({ id: "app-db", from: "app", to: "db", kind: "sync" })
			.zone({
				id: "edge-pop",
				label: "Edge PoP",
				nodes: ["edge"],
				palette: "vermilion",
				borderStyle: "dotted",
			})
			.zone({
				id: "private-vpc",
				label: "Private VPC",
				subtitle: "10.0.0.0/16",
				nodes: ["app", "db"],
				palette: "ocean",
				padding: 0.55,
			})
			.stage({
				id: "steady",
				label: "01 Steady",
				headline: "Zones group nodes cleanly",
				summary: "Traffic enters Edge PoP and reaches the private VPC.",
				activeNodes: ["edge", "app", "db"],
				activePipes: ["edge-app", "app-db"],
			})
			.build();

		expect(built.zones).toHaveLength(2);
		expect(built.zones?.[1]).toMatchObject({
			id: "private-vpc",
			label: "Private VPC",
			subtitle: "10.0.0.0/16",
			nodes: ["app", "db"],
			palette: "ocean",
			padding: 0.55,
		});

		const defined = defineAxonSpec({
			title: "Defined Zones",
			nodes: [
				{ id: "ingress", title: "Ingress", palette: "cobalt", x: 0, y: 0 },
				{ id: "worker", title: "Worker", palette: "emerald", x: 1.5, y: 0 },
			],
			zones: [
				{
					id: "cluster-zone",
					label: "Compute Zone",
					nodes: ["ingress", "worker"],
					borderStyle: "solid",
				},
			],
			stages: [
				{
					id: "s1",
					label: "01",
					headline: "Active",
					summary: "Cluster active.",
					activeNodes: ["ingress", "worker"],
					activePipes: [],
				},
			],
		});

		expect(defined.zones?.[0].borderStyle).toBe("solid");
		expect(parseAxonSpec(defined).error).toBeUndefined();
	});

	it("is immutable across branches and supports initialMeta shorthand", () => {
		const base = createAxonBuilder({ title: "Base Graph" })
			.node({ id: "a", title: "Node A", palette: "cobalt", x: 0, y: 0 })
			.node({ id: "b", title: "Node B", palette: "emerald", x: 1, y: 0 })
			.pipe({ id: "ab", from: "a", to: "b" });

		const branchOne = base
			.meta({ title: "Branch One", theme: "light" })
			.stage({
				id: "s1",
				label: "One",
				headline: "Branch one headline",
				summary: "Only branch one stage.",
				activeNodes: ["a", "b"],
				activePipes: ["ab"],
			})
			.build();

		const branchTwo = base
			.meta({ title: "Branch Two", theme: "print" })
			.node({ id: "c", title: "Node C", palette: "plum", x: 2, y: 0 })
			.stage({
				id: "s2",
				label: "Two",
				headline: "Branch two headline",
				summary: "Includes node C without mutating branch one.",
				activeNodes: ["a", "b", "c"],
				activePipes: ["ab"],
			})
			.build();

		expect(branchOne.title).toBe("Branch One");
		expect(branchOne.theme).toBe("light");
		expect(branchOne.nodes).toHaveLength(2);

		expect(branchTwo.title).toBe("Branch Two");
		expect(branchTwo.theme).toBe("print");
		expect(branchTwo.nodes).toHaveLength(3);
	});

	it("throws clear runtime errors when required sections are missing", () => {
		expect(() => createAxonBuilder().build()).toThrow(/meta/i);
		expect(() =>
			createAxonBuilder({ title: "No Nodes" }).build(),
		).toThrow(/nodes/i);
		expect(() =>
			createAxonBuilder({ title: "No Stages" })
				.node({ id: "a", title: "A", palette: "cobalt", x: 0, y: 0 })
				.build(),
		).toThrow(/stages/i);
	});
});

describe("defineAxonSpec (declarative object-literal helper)", () => {
	it("infers literal unions and builds a validated AxonSpec", () => {
		const spec: AxonSpec = defineAxonSpec({
			title: "Declarative Service Mesh",
			subtitle: "Zero prop guessing with const type parameters",
			theme: "print",
			animation: { preset: "crisp", pipeFlowSpeedSec: 1.2 },
			palettes: {
				coral: {
					top: "#FFE5DF",
					left: "#FFB2A1",
					right: "#C73E23",
					titleColor: "#7A1D0D",
					tagBg: "#7A1D0D",
					tagText: "#FFFFFF",
				},
			},
			nodes: [
				{ id: "ingress", title: "Ingress", palette: "coral", x: 0, y: 0 },
				{ id: "mesh", title: "Mesh Proxy", palette: "ink", x: 1.5, y: 0 },
				{ id: "db", title: "Ledger DB", palette: "emerald", x: 3, y: 0 },
			],
			pipes: [
				{ id: "in-mesh", from: "ingress", to: "mesh", label: "mTLS" },
				{ id: "mesh-db", from: "mesh", to: "db", kind: "sync" },
			],
			stages: [
				{
					id: "steady",
					label: "01 Steady",
					headline: "Encrypted east-west traffic",
					summary: "All pods communicate over mTLS.",
					activeNodes: ["ingress", "mesh", "db"],
					activePipes: ["in-mesh", "mesh-db"],
				},
				{
					id: "failover",
					label: "02 Failover",
					headline: "Database under pressure",
					summary: "Mesh sheds non-critical reads.",
					activeNodes: ["ingress", "mesh"],
					dangerNodes: ["db"],
					activePipes: ["in-mesh"],
				},
			],
		});

		expect(spec.title).toBe("Declarative Service Mesh");
		expect(spec.theme).toBe("print");
		expect(spec.animation?.pipeFlowSpeedSec).toBe(1.2);
		expect(spec.nodes.map((n) => n.id)).toEqual(["ingress", "mesh", "db"]);
		expect(spec.pipes.map((p) => p.id)).toEqual(["in-mesh", "mesh-db"]);
		expect(spec.stages).toHaveLength(2);
	});

	it("supports specs without pipes", () => {
		const spec = defineAxonSpec({
			title: "Standalone Node",
			nodes: [{ id: "solo", title: "Solo", palette: "amber", x: 0, y: 0 }],
			stages: [
				{
					id: "only",
					label: "Only",
					headline: "Single node",
					summary: "No pipes required.",
					activeNodes: ["solo"],
					activePipes: [],
				},
			],
		});

		expect(spec.pipes).toEqual([]);
		expect(spec.nodes).toHaveLength(1);
	});
});

// ---------------------------------------------------------------------------
// Compile-time type safety assertions (verified by `npm run typecheck`)
// Every `@ts-expect-error` below MUST produce a TypeScript error or tsc fails!
// ---------------------------------------------------------------------------
function _compileTimeTypeSafetyChecks() {
	const twoNodes = createAxonBuilder({ title: "Type Safety" })
		.node({ id: "alpha", title: "Alpha", palette: "cobalt", x: 0, y: 0 })
		.node({ id: "beta", title: "Beta", palette: "emerald", x: 1, y: 0 });

	// 1. Invalid `from` node ID in builder.pipe()
	twoNodes.pipe({
		id: "bad-from",
		// @ts-expect-error "alpah" is not a registered node ID
		from: "alpah",
		to: "beta",
	});

	// 2. Invalid `to` node ID in builder.pipe()
	twoNodes.pipe({
		id: "bad-to",
		from: "alpha",
		// @ts-expect-error "gamma" is not a registered node ID
		to: "gamma",
	});

	// 2b. Invalid `transport` mode in builder.pipe()
	twoNodes.pipe({
		id: "bad-transport",
		from: "alpha",
		to: "beta",
		// @ts-expect-error "quic" is not a valid AxonPipeTransport
		transport: "quic",
	});

	// 3. Invalid unregistered palette name in builder.node()
	twoNodes.node({
		id: "gamma",
		title: "Gamma",
		// @ts-expect-error "neon-laser" is not a built-in or registered custom palette
		palette: "neon-laser",
		x: 2,
		y: 0,
	});

	// 4. Incomplete custom palette definition in builder.palette()
	createAxonBuilder().palette(
		"incomplete",
		// @ts-expect-error custom palette must provide all 6 RisographPalette fields
		{ top: "#FFFFFF" },
	);

	const withPipe = twoNodes.pipe({
		id: "link-1",
		from: "alpha",
		to: "beta",
	});

	// 5. Invalid node ID in stage.activeNodes
	withPipe.stage({
		id: "s1",
		label: "S1",
		headline: "H",
		summary: "S",
		// @ts-expect-error "ghost" is not a registered node ID
		activeNodes: ["alpha", "ghost"],
		activePipes: ["link-1"],
	});

	// 6. Invalid node ID in stage.standbyNodes and stage.dangerNodes
	withPipe.stage({
		id: "s2",
		label: "S2",
		headline: "H",
		summary: "S",
		activeNodes: ["alpha"],
		// @ts-expect-error "missing-standby" is not a registered node ID
		standbyNodes: ["missing-standby"],
		// @ts-expect-error "missing-danger" is not a registered node ID
		dangerNodes: ["missing-danger"],
		activePipes: ["link-1"],
	});

	// 7. Invalid pipe ID in stage.activePipes
	withPipe.stage({
		id: "s3",
		label: "S3",
		headline: "H",
		summary: "S",
		activeNodes: ["alpha", "beta"],
		// @ts-expect-error "link-999" is not a registered pipe ID
		activePipes: ["link-999"],
	});

	// 8. Invalid theme preset / animation preset in builder.meta()
	createAxonBuilder().meta({
		title: "Bad Theme",
		// @ts-expect-error "midnight" is not a valid theme preset
		theme: "midnight",
	});
	createAxonBuilder().meta({
		title: "Bad Anim",
		// @ts-expect-error "bouncy" is not a valid animation preset
		animation: { preset: "bouncy" },
	});

	// 9. defineAxonSpec compile-time checks for pipes, stages, palettes, themes, animations
	defineAxonSpec({
		title: "Invalid Pipe Ref",
		nodes: [
			{ id: "a", title: "A", palette: "cobalt", x: 0, y: 0 },
			{ id: "b", title: "B", palette: "emerald", x: 1, y: 0 },
		],
		pipes: [
			{
				id: "p1",
				from: "a",
				// @ts-expect-error "nonexistent" is not in nodes
				to: "nonexistent",
			},
		],
		stages: [
			{
				id: "s1",
				label: "01",
				headline: "H",
				summary: "S",
				// @ts-expect-error "ghost-node" is not in nodes
				activeNodes: ["a", "ghost-node"],
				// @ts-expect-error "ghost-pipe" is not in pipes
				activePipes: ["ghost-pipe"],
			},
		],
	});

	defineAxonSpec({
		title: "Invalid Palette Ref",
		nodes: [
			{
				id: "a",
				title: "A",
				// @ts-expect-error "ultraviolet" is not built-in or declared in palettes
				palette: "ultraviolet",
				x: 0,
				y: 0,
			},
		],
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
	});

	// 10. Calling .pipe() before registering any nodes fails at compile time
	createAxonBuilder({ title: "No Nodes Yet" }).pipe({
		id: "early-pipe",
		// @ts-expect-error no node IDs have been registered yet (never)
		from: "a",
		// @ts-expect-error no node IDs have been registered yet (never)
		to: "b",
	});

	// 11. Invalid theme, animation preset, standbyNodes, and dangerNodes in defineAxonSpec
	defineAxonSpec({
		title: "Invalid Theme & Stage Refs",
		// @ts-expect-error "sepia" is not a built-in theme name
		theme: "sepia",
		animation: {
			// @ts-expect-error "springy" is not a valid animation preset
			preset: "springy",
		},
		nodes: [{ id: "only", title: "Only", palette: "cobalt", x: 0, y: 0 }],
		stages: [
			{
				id: "s1",
				label: "01",
				headline: "H",
				summary: "S",
				activeNodes: ["only"],
				// @ts-expect-error "missing-s" is not in nodes
				standbyNodes: ["missing-s"],
				// @ts-expect-error "missing-d" is not in nodes
				dangerNodes: ["missing-d"],
				// @ts-expect-error "missing-legacy" is not in nodes
				legacyNodes: ["missing-legacy"],
				// @ts-expect-error "missing-destroyed" is not in nodes
				destroyedNodes: ["missing-destroyed"],
				activePipes: [],
			},
		],
	});

	// 12. Invalid architectural shape, count, destroyEffect, legacyNodes, and destroyedNodes in builder
	twoNodes.node({
		id: "bad-shape",
		title: "Bad Shape",
		palette: "cobalt",
		// @ts-expect-error "pyramid" is not a valid AxonNodeShape
		shape: "pyramid",
		x: 2,
		y: 0,
	});
	twoNodes.node({
		id: "bad-count",
		title: "Bad Count",
		palette: "emerald",
		shape: "stack",
		// @ts-expect-error 7 is not a valid AxonShapeCount (2 | 3 | 4)
		count: 7,
		x: 2,
		y: 1,
	});
	createAxonBuilder().meta({
		title: "Bad Destroy Effect",
		animation: {
			// @ts-expect-error "explode" is not a valid AxonDestroyEffect
			destroyEffect: "explode",
		},
	});
	withPipe.stage({
		id: "s-lifecycle",
		label: "Lifecycle",
		headline: "H",
		summary: "S",
		activeNodes: ["alpha"],
		// @ts-expect-error "missing-legacy" is not a registered node ID
		legacyNodes: ["missing-legacy"],
		// @ts-expect-error "missing-destroyed" is not a registered node ID
		destroyedNodes: ["missing-destroyed"],
		activePipes: ["link-1"],
	});

	// 13. Invalid shape & count in defineAxonSpec
	defineAxonSpec({
		title: "Invalid Shape In Define",
		nodes: [
			{
				id: "db",
				title: "DB",
				palette: "emerald",
				// @ts-expect-error "cone" is not a valid AxonNodeShape
				shape: "cone",
				// @ts-expect-error 5 is not a valid AxonShapeCount
				count: 5,
				x: 0,
				y: 0,
			},
		],
		stages: [
			{
				id: "s1",
				label: "01",
				headline: "H",
				summary: "S",
				activeNodes: ["db"],
				activePipes: [],
			},
		],
	});

	// 14. Invalid zone node references, palettes, and borderStyle in builder & defineAxonSpec
	twoNodes.zone({
		id: "bad-zone-node",
		label: "Bad Zone",
		// @ts-expect-error "ghost" is not a registered node ID
		nodes: ["alpha", "ghost"],
	});
	twoNodes.zone({
		id: "bad-zone-palette",
		label: "Bad Zone Palette",
		nodes: ["alpha"],
		// @ts-expect-error "neon" is not a registered palette
		palette: "neon",
	});
	twoNodes.zone({
		id: "bad-zone-border",
		label: "Bad Zone Border",
		nodes: ["beta"],
		// @ts-expect-error "double" is not a valid AxonZoneBorderStyle
		borderStyle: "double",
	});
	defineAxonSpec({
		title: "Invalid Zone Define",
		nodes: [{ id: "only", title: "Only", palette: "cobalt", x: 0, y: 0 }],
		zones: [
			{
				id: "z1",
				label: "Zone",
				// @ts-expect-error "missing" is not in nodes
				nodes: ["only", "missing"],
				// @ts-expect-error "unknown" is not a valid palette
				palette: "unknown",
			},
		],
		stages: [
			{
				id: "s1",
				label: "01",
				headline: "H",
				summary: "S",
				activeNodes: ["only"],
				activePipes: [],
			},
		],
	});
}

void _compileTimeTypeSafetyChecks;
