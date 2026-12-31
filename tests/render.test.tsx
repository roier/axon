import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	AXON_EXAMPLES,
	AxonMap,
	EDGE_CACHING_YAML,
	EVENT_CHECKOUT_JSON,
	HEADLESS_MIGRATION_YAML,
	KUBERNETES_MESH_YAML,
	defineAxonSpec,
} from "../src/index.js";

describe("AxonMap React SSR rendering", () => {
	it("renders all 6 built-in example specs cleanly via renderToStaticMarkup", () => {
		expect(AXON_EXAMPLES).toHaveLength(6);
		for (const example of AXON_EXAMPLES) {
			const html = renderToStaticMarkup(
				createElement(AxonMap, { spec: example.spec }),
			);

			expect(html).toContain("<svg");
			expect(html).toContain(example.spec.title);
			if (example.spec.projection === "2d") {
				expect(html).toContain(
					example.spec.stages[0].caption ?? example.spec.stages[0].headline,
				);
				expect(html).toContain('data-projection="2d"');
			} else {
				expect(html).toContain(example.spec.stages[0].headline);
				expect(html).toContain("100%");
			}
			expect(html).toContain('role="tablist"');

			// Every node prism is present in the SVG layer
			for (const node of example.spec.nodes) {
				expect(html).toContain(`data-node-id="${node.id}"`);
				expect(html).toContain(node.title);
			}

			// Every stage tab is rendered (accounting for HTML entity escaping of &, <, >)
			for (const stage of example.spec.stages) {
				const escapedLabel = stage.label
					.replace(/&/g, "&amp;")
					.replace(/</g, "&lt;")
					.replace(/>/g, "&gt;");
				expect(html).toContain(escapedLabel);
			}
		}
	});

	it("renders directly from raw YAML and JSON strings across specific initialStage selectors", () => {
		const yamlHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: HEADLESS_MIGRATION_YAML,
				initialStage: "headless-ssr",
			}),
		);
		expect(yamlHtml).toContain("Unified Headless SSR reaches 100/100");
		expect(yamlHtml).toContain("04 / 04");

		const cachingHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: EDGE_CACHING_YAML,
				initialStage: 2,
			}),
		);
		expect(cachingHtml).toContain("Tiered Origin Shield");
		expect(cachingHtml).toContain("03 / 03");

		const jsonHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: EVENT_CHECKOUT_JSON,
				initialStage: "queued",
			}),
		);
		expect(jsonHtml).toContain("Durable event queue decouples");
		expect(jsonHtml).toContain("02 / 03");

		const k8sFailoverHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: KUBERNETES_MESH_YAML,
				initialStage: "canary-failover",
			}),
		);
		expect(k8sFailoverHtml).toContain("Elevated 5xx error budget triggers");
		expect(k8sFailoverHtml).toContain('data-status="danger" data-node-id="pods-canary"');
		expect(k8sFailoverHtml).toContain("Kubernetes Cluster");
		expect(k8sFailoverHtml).toContain("Service Mesh");
		expect(k8sFailoverHtml).toContain("03 / 04");

		const k8sPromotedHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: KUBERNETES_MESH_YAML,
				initialStage: "promoted-v15",
			}),
		);
		expect(k8sPromotedHtml).toContain('data-status="destroyed" data-node-id="pods-v1"');
		expect(k8sPromotedHtml).toContain("04 / 04");
	});

	it("renders danger, standby, and active node statuses accurately", () => {
		const html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: HEADLESS_MIGRATION_YAML,
				initialStage: "legacy",
			}),
		);
		expect(html).toContain('data-status="danger" data-node-id="monolith"');
		expect(html).toContain('data-status="hidden" data-node-id="headless"');
		expect(html).toContain('data-status="active" data-node-id="visitors"');
	});

	it("renders a crisp inline error state when given an invalid spec string", () => {
		const html = renderToStaticMarkup(
			createElement(AxonMap, { spec: "title: Broken\nnodes: []" }),
		);
		expect(html).toContain('role="alert"');
		expect(html).toContain("Axon Spec Error");
		expect(html).toContain("nodes");
	});

	it("honors showControls={false} and showNarrative={false}", () => {
		const html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: HEADLESS_MIGRATION_YAML,
				showControls: false,
				showNarrative: false,
			}),
		);
		expect(html).toContain("<svg");
		expect(html).not.toContain('role="tablist"');
		expect(html).not.toContain("axon-narrative");
	});

	it("renders the docked inspector strictly OUTSIDE .axon-stage-viewport with zero-CLS inner wrapper", () => {
		const html = renderToStaticMarkup(
			createElement(AxonMap, { spec: HEADLESS_MIGRATION_YAML }),
		);
		const viewportStart = html.indexOf('class="axon-viewport axon-stage-viewport"');
		const svgClose = html.indexOf("</svg>", viewportStart);
		const viewportClose = html.indexOf("</div>", svgClose);
		const inspectorStart = html.indexOf('class="axon-inspector axon-inspector-dock"');

		expect(viewportStart).toBeGreaterThan(-1);
		expect(inspectorStart).toBeGreaterThan(viewportClose);
		expect(html).toContain('class="axon-inspector-inner"');
		expect(html).toContain('class="axon-inspector-content"');
		expect(html).toContain(
			"Hover or click any block to inspect node details and metrics",
		);
	});

	it("renders directional connect draw-in attributes and periodic UDP data spheres with ZERO incoming arrows", () => {
		const html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: HEADLESS_MIGRATION_YAML,
				initialStage: "headless-ssr",
			}),
		);
		// Directional connect draw-in on active pipes, and strictly ZERO arrowheads
		expect(html).toContain('pathLength="100"');
		expect(html).toContain('data-pipe-connecting="true"');
		expect(html).not.toContain('class="axon-pipe-arrow"');

		// UDP periodic data spheres for rum-pulse (packetCount: 2)
		expect(html).toContain('data-transport="udp"');
		expect(html).toContain("<animateMotion");
		expect(html).toContain('keyPoints="0;1;1"');
		expect(html).toContain('class="axon-udp-packet"');
		expect(html).toContain('class="axon-udp-arrival"');
		expect(html).toContain('class="axon-udp-static-dot"');

		// When animations are disabled, static indicator renders with zero animateMotion
		const staticHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: HEADLESS_MIGRATION_YAML,
				initialStage: "headless-ssr",
				animation: { enabled: false },
			}),
		);
		expect(staticHtml).not.toContain("<animateMotion");
		expect(staticHtml).not.toContain('data-pipe-connecting="true"');
		expect(staticHtml).not.toContain('class="axon-pipe-arrow"');
		expect(staticHtml).toContain('class="axon-udp-static-dot"');
	});

	it("renders foreground .axon-ports-layer AFTER .axon-nodes-layer with origin & destination sockets on visible front walls and pipes emerging ABOVE port collars", () => {
		const html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: HEADLESS_MIGRATION_YAML,
				initialStage: "edge-proxy",
			}),
		);
		const pipesLayerIdx = html.indexOf('class="axon-pipes-layer"');
		const nodesLayerIdx = html.indexOf('class="axon-nodes-layer"');
		const portsLayerIdx = html.indexOf('class="axon-ports-layer"');
		const packetsLayerIdx = html.indexOf('class="axon-packets-layer"');
		const labelsLayerIdx = html.indexOf('class="axon-pipe-labels-layer"');

		expect(pipesLayerIdx).toBeGreaterThan(-1);
		expect(nodesLayerIdx).toBeGreaterThan(pipesLayerIdx);
		expect(portsLayerIdx).toBeGreaterThan(nodesLayerIdx);
		expect(packetsLayerIdx).toBeGreaterThan(portsLayerIdx);
		expect(labelsLayerIdx).toBeGreaterThan(packetsLayerIdx);

		// Visible front-face origin AND destination port sockets exist (e.g. monolith-api enters cylinder sw face)
		expect(html).toContain('data-port-role="origin"');
		expect(html).toContain('data-port-role="destination"');
		expect(html).not.toContain('class="axon-pipe-arrow"');

		// Within .axon-ports-layer, colored pipe streams emerge ABOVE port collars in z-order
		const portsSegment = html.slice(portsLayerIdx, packetsLayerIdx);
		const firstSocketIdx = portsSegment.indexOf('class="axon-port-socket"');
		const firstStreamAfterSocket = portsSegment.indexOf(
			'class="axon-pipe-stream"',
			firstSocketIdx,
		);
		expect(firstSocketIdx).toBeGreaterThan(-1);
		expect(firstStreamAfterSocket).toBeGreaterThan(firstSocketIdx);

		// A pipe exiting a rear face (nw) into a visible front face (se) emits destination socket only (no origin dot)
		const rearToFrontSpec = defineAxonSpec({
			title: "Rear To Front Pipe",
			nodes: [
				{ id: "a", title: "A", palette: "cobalt", x: 0, y: 0 },
				{ id: "b", title: "B", palette: "emerald", x: 2, y: 0 },
			],
			pipes: [
				{ id: "back-to-front", from: "b", to: "a", kind: "flow" },
			],
			stages: [
				{
					id: "s1",
					label: "01",
					headline: "Reverse pipe",
					summary: "Exits rear nw face of B into front se face of A.",
					activeNodes: ["a", "b"],
					activePipes: ["back-to-front"],
				},
			],
		});
		const rearHtml = renderToStaticMarkup(
			createElement(AxonMap, { spec: rearToFrontSpec }),
		);
		expect(rearHtml).not.toContain('data-port-role="origin"');
		expect(rearHtml).toContain('data-port-role="destination"');
		expect(rearHtml).not.toContain('class="axon-pipe-arrow"');

		// Event checkout stage 2 renders cube packets (packetShape: "cube")
		const cubeHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: EVENT_CHECKOUT_JSON,
				initialStage: "queued",
			}),
		);
		expect(cubeHtml).toContain('data-packet-shape="cube"');
	});

	it("renders all 5 architectural shapes plus legacy hatch and destroyed ghost footprints via SSR", () => {
		const spec = defineAxonSpec({
			title: "All Shapes & Lifecycle",
			nodes: [
				{ id: "n-cube", title: "Gateway", palette: "cobalt", shape: "cube", x: 0, y: 0 },
				{ id: "n-cyl", title: "Primary DB", palette: "emerald", shape: "cylinder", x: 1, y: 0 },
				{ id: "n-stack", title: "SSR Replicas", palette: "plum", shape: "stack", count: 3, x: 2, y: 0 },
				{ id: "n-shard", title: "Ledger Shards", palette: "amber", shape: "shard", count: 3, x: 3, y: 0 },
				{ id: "n-cluster", title: "Edge Mesh", palette: "vermilion", shape: "cluster", count: 3, x: 4, y: 0 },
				{ id: "n-old", title: "Old Monolith", palette: "ink", x: 1, y: 1 },
				{ id: "n-gone", title: "Retired Cron", palette: "ink", x: 2, y: 1 },
			],
			pipes: [
				{ id: "p1", from: "n-cube", to: "n-cyl", label: "SQL" },
				{ id: "p2", from: "n-cyl", to: "n-stack", label: "Hydrate" },
			],
			stages: [
				{
					id: "full",
					label: "01 Full",
					headline: "All architectural shapes active",
					summary: "Verifies cube, cylinder, stack, shard, cluster, legacy, and destroyed rendering.",
					activeNodes: ["n-cube", "n-cyl", "n-stack", "n-shard", "n-cluster"],
					legacyNodes: ["n-old"],
					destroyedNodes: ["n-gone"],
					activePipes: ["p1", "p2"],
				},
			],
		});

		const html = renderToStaticMarkup(createElement(AxonMap, { spec }));
		expect(html).toContain('data-shape="cube"');
		expect(html).toContain('data-shape="cylinder"');
		expect(html).toContain('data-shape="stack"');
		expect(html).toContain('data-shape="shard"');
		expect(html).toContain('data-shape="cluster"');
		expect(html).toContain('data-status="legacy" data-node-id="n-old"');
		expect(html).toContain('class="axon-legacy-hatch"');
		expect(html).toContain('data-status="destroyed" data-node-id="n-gone"');
		expect(html).toContain('class="axon-ghost-footprint"');
		expect(html).toContain("DECOMMISSIONED");

		// Verify built-in headless migration Stage 3 (legacy) and Stage 4 (destroyed)
		const stage3Html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: HEADLESS_MIGRATION_YAML,
				initialStage: "strangler-cutover",
			}),
		);
		expect(stage3Html).toContain('data-status="legacy" data-node-id="monolith"');

		const stage4Html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: HEADLESS_MIGRATION_YAML,
				initialStage: "headless-ssr",
			}),
		);
		expect(stage4Html).toContain('data-status="destroyed" data-node-id="monolith"');
		expect(stage4Html).toContain("DECOMMISSIONED");
	});

	it("renders multi-line equal-height stepper labels and compacts viewBox with readable SVG typography", () => {
		const spec = defineAxonSpec({
			title: "Vinyl Pipeline",
			nodes: [
				{ id: "a", title: "Store Feeds", subtitle: "Raw feeds", badge: "INGEST", palette: "amber", x: 0, y: 0 },
				{ id: "b", title: "Normalizer & Guard", subtitle: "Hygiene Gate", badge: "GATE", palette: "vermilion", x: 1.6, y: 0 },
				{ id: "c", title: "PostgreSQL 16", subtitle: "pg_trgm + pgvector", badge: "DB", palette: "cobalt", shape: "cylinder", x: 3.2, y: 0.6 },
				{ id: "d", title: "Bun LRU + Edge", subtitle: "Cached reads", badge: "CACHE", palette: "emerald", x: 4.8, y: 0.6 },
			],
			pipes: [
				{ id: "p1", from: "a", to: "b", label: "Sanitize" },
				{ id: "p2", from: "b", to: "c", label: "Upsert" },
				{ id: "p3", from: "c", to: "d", label: "Warm" },
			],
			stages: [
				{
					id: "s1",
					label: "01 Dirty Scraped Feeds",
					headline: "Stage 1",
					summary: "Ingest stage.",
					activeNodes: ["a", "b"],
					activePipes: ["p1"],
				},
				{
					id: "s2",
					label: "02 Hygiene Gate & 3,395 ID Purge",
					headline: "Stage 2",
					summary: "Hygiene stage.",
					activeNodes: ["a", "b", "c", "d"],
					activePipes: ["p1", "p2", "p3"],
				},
			],
		});

		const autoHtml = renderToStaticMarkup(createElement(AxonMap, { spec }));
		const preserveHtml = renderToStaticMarkup(
			createElement(AxonMap, { spec: { ...spec, layout: "preserve" } }),
		);

		// Multi-line stepper label span + full title tooltip
		expect(autoHtml).toContain('class="axon-step-btn-label"');
		expect(autoHtml).toContain('title="02 Hygiene Gate &amp; 3,395 ID Purge"');
		// Upgraded readable SVG label sizes
		expect(autoHtml).toContain('font-size="11.0"');
		expect(autoHtml).toContain('font-size="9.8"');
		expect(autoHtml).toContain('font-size="10.0"');

		// Auto-compacted viewBox is tighter than preserve mode
		const extractCanvasVb = (html: string) => {
			const svgTag = html.match(/<svg[^>]*class="axon-svg"[^>]*>/);
			expect(svgTag).toBeTruthy();
			const vb = svgTag![0].match(/viewBox="([^"]+)"/);
			expect(vb).toBeTruthy();
			return Number(vb![1].split(" ")[2]);
		};
		const autoW = extractCanvasVb(autoHtml);
		const preserveW = extractCanvasVb(preserveHtml);
		expect(autoW).toBeLessThan(preserveW);
	});
});
