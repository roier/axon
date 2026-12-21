import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
	CLOSED_LOOP_FACTORY_2D_YAML,
	EDGE_CACHING_YAML,
	EVENT_CHECKOUT_JSON,
	HEADLESS_MIGRATION_YAML,
	KUBERNETES_MESH_YAML,
	RING_DEPLOYMENT_YAML,
	closedLoopFactory2dSpec,
	kubernetesMeshSpec,
	parseAxonSpec,
	ringDeploymentSpec,
} from "../src/index.js";

const examplesDir = resolve(import.meta.dirname, "../examples");

describe("parseAxonSpec", () => {
	it("parses built-in YAML examples and matches disk files byte-for-byte", () => {
		const migrationDisk = readFileSync(
			resolve(examplesDir, "headless-migration.yaml"),
			"utf8",
		);
		const cachingDisk = readFileSync(
			resolve(examplesDir, "edge-caching.yaml"),
			"utf8",
		);
		const k8sDisk = readFileSync(
			resolve(examplesDir, "kubernetes-mesh.yaml"),
			"utf8",
		);
		const ringDisk = readFileSync(
			resolve(examplesDir, "ring-deployment.yaml"),
			"utf8",
		);
		const factory2dDisk = readFileSync(
			resolve(examplesDir, "closed-loop-factory-2d.yaml"),
			"utf8",
		);

		expect(migrationDisk).toBe(HEADLESS_MIGRATION_YAML);
		expect(cachingDisk).toBe(EDGE_CACHING_YAML);
		expect(k8sDisk).toBe(KUBERNETES_MESH_YAML);
		expect(ringDisk).toBe(RING_DEPLOYMENT_YAML);
		expect(factory2dDisk).toBe(CLOSED_LOOP_FACTORY_2D_YAML);

		const migration = parseAxonSpec(migrationDisk);
		expect(migration.error).toBeUndefined();
		expect(migration.spec?.title).toBe("Headless Commerce Migration");
		expect(migration.spec?.nodes).toHaveLength(6);
		expect(migration.spec?.stages).toHaveLength(4);

		const caching = parseAxonSpec(cachingDisk);
		expect(caching.error).toBeUndefined();
		expect(caching.spec?.title).toBe("Multi-Region Edge Caching");
		expect(caching.spec?.stages).toHaveLength(3);

		const k8s = parseAxonSpec(k8sDisk);
		expect(k8s.error).toBeUndefined();
		expect(k8s.spec?.title).toBe("Kubernetes Service Mesh Rollout");
		expect(k8s.spec?.nodes).toHaveLength(6);
		expect(k8s.spec?.zones).toHaveLength(2);
		expect(k8s.spec?.pipes).toHaveLength(8);
		expect(k8s.spec?.stages).toHaveLength(4);
		expect(kubernetesMeshSpec.stages.map((s) => s.id)).toEqual([
			"steady-v1",
			"canary-rollout",
			"canary-failover",
			"promoted-v15",
		]);

		const ring = parseAxonSpec(ringDisk);
		expect(ring.error).toBeUndefined();
		expect(ring.spec?.title).toBe("Blue/Green Ring Deployment");
		expect(ring.spec?.rings).toHaveLength(3);
		expect(ringDeploymentSpec.stages.map((s) => s.id)).toEqual([
			"stage-gate",
			"ring-0-canary",
			"ring-1-ga",
			"instant-rollback",
		]);

		const factory2d = parseAxonSpec(factory2dDisk);
		expect(factory2d.error).toBeUndefined();
		expect(factory2d.spec?.projection).toBe("2d");
		expect(factory2d.spec?.title).toBe("Closed-Loop Software Factory (2D)");
		expect(factory2d.spec?.zones).toHaveLength(2);
		expect(closedLoopFactory2dSpec.stages).toHaveLength(4);
	});

	it("parses built-in JSON example and matches disk file byte-for-byte", () => {
		const checkoutDisk = readFileSync(
			resolve(examplesDir, "event-checkout.json"),
			"utf8",
		);
		expect(checkoutDisk).toBe(EVENT_CHECKOUT_JSON);

		const checkout = parseAxonSpec(checkoutDisk);
		expect(checkout.error).toBeUndefined();
		expect(checkout.spec?.title).toBe("Event-Driven Checkout Pipeline");
		expect(checkout.spec?.nodes).toHaveLength(6);
		expect(checkout.spec?.pipes).toHaveLength(8);
		expect(checkout.spec?.stages).toHaveLength(3);
	});

	it("supports custom palettes and preset overrides", () => {
		const yamlSpec = `
title: Custom Palette Test
palettes:
  vermilion:
    top: "#FF4411"
  ocean:
    top: "#E0F7FA"
    left: "#80DEEA"
    right: "#006064"
    titleColor: "#004D40"
    tagBg: "#004D40"
    tagText: "#FFF9D9"
nodes:
  - id: a
    title: Ingress
    palette: ocean
    x: 0
    y: 0
  - id: b
    title: Worker
    palette: vermilion
    x: 1
    y: 0
pipes:
  - id: p1
    from: a
    to: b
stages:
  - id: s1
    label: Live
    headline: Live Traffic
    summary: Routing through custom ocean node.
    activeNodes: [a, b]
    activePipes: [p1]
`;
		const result = parseAxonSpec(yamlSpec);
		expect(result.error).toBeUndefined();
		expect(result.spec?.palettes?.ocean?.right).toBe("#006064");
		expect(result.spec?.palettes?.vermilion?.top).toBe("#FF4411");
	});

	it("returns clear validation errors for malformed input and bad references", () => {
		expect(parseAxonSpec("   ").error).toMatch(/empty/i);
		expect(parseAxonSpec("{ invalid json").error).toMatch(/JSON parse error/i);
		expect(parseAxonSpec("title: [\nunclosed").error).toMatch(
			/YAML parse error/i,
		);

		// Missing title
		expect(
			parseAxonSpec(
				JSON.stringify({ nodes: [], pipes: [], stages: [] }),
			).error,
		).toMatch(/title/i);

		// Duplicate node ID
		const dupNode = parseAxonSpec(`
title: Dup Test
nodes:
  - id: n1
    title: One
    palette: cobalt
    x: 0
    y: 0
  - id: n1
    title: Two
    palette: emerald
    x: 1
    y: 0
stages:
  - id: s1
    label: Step 1
    headline: Test
    summary: Test
    activeNodes: [n1]
    activePipes: []
`);
		expect(dupNode.error).toMatch(/Duplicate node id "n1"/i);

		// Unknown palette
		const badPalette = parseAxonSpec(`
title: Bad Palette
nodes:
  - id: n1
    title: One
    palette: neon-laser
    x: 0
    y: 0
stages:
  - id: s1
    label: Step 1
    headline: Test
    summary: Test
    activeNodes: [n1]
    activePipes: []
`);
		expect(badPalette.error).toMatch(/unknown palette "neon-laser"/i);

		// Pipe referencing unknown node
		const badPipe = parseAxonSpec(`
title: Bad Pipe
nodes:
  - id: n1
    title: One
    palette: cobalt
    x: 0
    y: 0
pipes:
  - id: p1
    from: n1
    to: ghost
stages:
  - id: s1
    label: Step 1
    headline: Test
    summary: Test
    activeNodes: [n1]
    activePipes: [p1]
`);
		expect(badPipe.error).toMatch(/unknown node "ghost"/i);

		// Stage referencing unknown pipe
		const badStagePipe = parseAxonSpec(`
title: Bad Stage Pipe
nodes:
  - id: n1
    title: One
    palette: cobalt
    x: 0
    y: 0
pipes: []
stages:
  - id: s1
    label: Step 1
    headline: Test
    summary: Test
    activeNodes: [n1]
    activePipes: [missing-pipe]
`);
		expect(badStagePipe.error).toMatch(/unknown pipe "missing-pipe"/i);

		// Invalid viewBox
		const badViewBox = parseAxonSpec(`
title: Bad ViewBox
viewBox: "0 0 -100 500"
nodes:
  - id: n1
    title: One
    palette: cobalt
    x: 0
    y: 0
stages:
  - id: s1
    label: Step 1
    headline: Test
    summary: Test
    activeNodes: [n1]
    activePipes: []
`);
		expect(badViewBox.error).toMatch(/viewBox/i);
	});

	it("parses and validates UDP/packet pipe transport options in YAML and JSON", () => {
		const yaml = `
title: UDP Transport Test
nodes:
  - id: a
    title: Producer
    palette: cobalt
    x: 0
    y: 0
  - id: b
    title: Collector
    palette: emerald
    x: 1.5
    y: 0
pipes:
  - id: p-udp
    from: a
    to: b
    label: Telemetry
    transport: udp
    packetIntervalMs: 1800
    packetDurationMs: 900
    packetCount: 3
    packetColor: "#FE5226"
  - id: p-packet
    from: b
    to: a
    transport: packet
    packetCount: 2
stages:
  - id: s1
    label: Live
    headline: Datagram pulses
    summary: Periodic UDP spheres.
    activeNodes: [a, b]
    activePipes: [p-udp, p-packet]
`;
		const ok = parseAxonSpec(yaml);
		expect(ok.error).toBeUndefined();
		expect(ok.spec?.pipes[0]).toMatchObject({
			id: "p-udp",
			transport: "udp",
			packetIntervalMs: 1800,
			packetDurationMs: 900,
			packetCount: 3,
			packetColor: "#FE5226",
		});
		expect(ok.spec?.pipes[1]?.transport).toBe("packet");

		const badTransport = parseAxonSpec(yaml.replace("transport: udp", "transport: quic"));
		expect(badTransport.error).toMatch(/transport/i);

		const badCount = parseAxonSpec(yaml.replace("packetCount: 3", "packetCount: 9"));
		expect(badCount.error).toMatch(/packetCount/i);

		const badInterval = parseAxonSpec(
			yaml.replace("packetIntervalMs: 1800", "packetIntervalMs: -50"),
		);
		expect(badInterval.error).toMatch(/packetIntervalMs/i);
	});

	it("parses and validates architectural shapes, count, legacyNodes, destroyedNodes, and destroyEffect", () => {
		const yaml = `
title: Shapes & Lifecycle Spec
animation:
  destroyEffect: collapse
  destroyDurationMs: 480
nodes:
  - id: db
    title: Primary DB
    palette: emerald
    shape: cylinder
    x: 0
    y: 0
  - id: workers
    title: Workers
    palette: plum
    shape: stack
    count: 4
    x: 1
    y: 0
  - id: shards
    title: Ledger Shards
    palette: cobalt
    shape: shard
    count: 3
    x: 2
    y: 0
  - id: edge
    title: Edge Mesh
    palette: vermilion
    shape: cluster
    count: 2
    x: 3
    y: 0
  - id: legacy-app
    title: Old Monolith
    palette: ink
    x: 1
    y: 1
stages:
  - id: s1
    label: 01 Deprecate
    headline: Legacy enters deprecation
    summary: Monolith moves to legacyNodes.
    activeNodes: [db, workers, shards, edge]
    legacyNodes: [legacy-app]
    activePipes: []
  - id: s2
    label: 02 Retire
    headline: Legacy decommissioned
    summary: Monolith moves to destroyedNodes.
    activeNodes: [db, workers, shards, edge]
    destroyedNodes: [legacy-app]
    activePipes: []
`;
		const ok = parseAxonSpec(yaml);
		expect(ok.error).toBeUndefined();
		expect(ok.spec?.animation?.destroyEffect).toBe("collapse");
		expect(ok.spec?.animation?.destroyDurationMs).toBe(480);
		expect(ok.spec?.nodes.map((n) => [n.shape, n.count])).toEqual([
			["cylinder", undefined],
			["stack", 4],
			["shard", 3],
			["cluster", 2],
			[undefined, undefined],
		]);
		expect(ok.spec?.stages[0]?.legacyNodes).toEqual(["legacy-app"]);
		expect(ok.spec?.stages[1]?.destroyedNodes).toEqual(["legacy-app"]);

		expect(
			parseAxonSpec(yaml.replace("shape: cylinder", "shape: pyramid")).error,
		).toMatch(/shape/i);
		expect(parseAxonSpec(yaml.replace("count: 4", "count: 9")).error).toMatch(
			/count/i,
		);
		expect(
			parseAxonSpec(yaml.replace("destroyEffect: collapse", "destroyEffect: zap"))
				.error,
		).toMatch(/destroyEffect/i);
		expect(
			parseAxonSpec(yaml.replace("legacyNodes: [legacy-app]", "legacyNodes: [ghost]"))
				.error,
		).toMatch(/unknown node "ghost"/i);
		expect(
			parseAxonSpec(
				yaml.replace("destroyedNodes: [legacy-app]", "destroyedNodes: [ghost]"),
			).error,
		).toMatch(/unknown node "ghost"/i);
	});
});
