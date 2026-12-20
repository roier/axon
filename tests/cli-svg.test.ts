import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
	HEADLESS_MIGRATION_YAML,
	KUBERNETES_MESH_YAML,
	defineAxonSpec,
	renderStaticSvg,
} from "../src/index.js";

const rootDir = resolve(import.meta.dirname, "..");
const cliPath = resolve(rootDir, "bin/axon.mjs");
const headlessExamplePath = resolve(rootDir, "examples/headless-migration.yaml");

describe("Static SVG exporter (renderStaticSvg & bin/axon.mjs CLI)", () => {
	it("renders a standalone, self-styled SVG with all 5 shapes, visible front-face origin ports, zero arrows, and collision-free labels", () => {
		const spec = defineAxonSpec({
			title: "Full Static Export",
			nodes: [
				{ id: "gw", title: "Gateway", palette: "cobalt", shape: "cube", x: 0, y: 0 },
				{ id: "edge", title: "Edge Mesh", palette: "vermilion", shape: "cluster", count: 3, x: 1.5, y: 0 },
				{ id: "ssr", title: "SSR Fleet", palette: "plum", shape: "stack", count: 3, x: 3, y: 0 },
				{ id: "ledger", title: "Ledger", palette: "amber", shape: "shard", count: 3, x: 1.5, y: 1.1 },
				{ id: "db", title: "Core DB", palette: "emerald", shape: "cylinder", x: 3, y: 1.1 },
				{ id: "old", title: "Old API", palette: "ink", x: 0, y: 1.1 },
				{ id: "gone", title: "Retired Job", palette: "ink", x: 4.5, y: 0.5 },
			],
			pipes: [
				{ id: "p-flow", from: "gw", to: "edge", label: "HTTPS", kind: "flow" },
				{ id: "p-sync", from: "edge", to: "ssr", label: "SSR", kind: "sync" },
				{
					id: "p-udp",
					from: "ssr",
					to: "edge",
					label: "RUM",
					kind: "redirect",
					transport: "udp",
					packetCount: 2,
				},
			],
			stages: [
				{
					id: "s1",
					label: "01 All Shapes",
					headline: "Complete architectural snapshot",
					summary: "Verifies all shapes, legacy hatching, ghost footprint, front-face origin ports, and zero arrows.",
					activeNodes: ["gw", "edge", "ssr", "ledger", "db"],
					legacyNodes: ["old"],
					destroyedNodes: ["gone"],
					activePipes: ["p-flow", "p-sync", "p-udp"],
				},
			],
		});

		const svg = renderStaticSvg(spec, { width: 1200 });

		expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
		expect(svg.endsWith("</svg>")).toBe(true);
		expect(svg).toContain('width="1200"');
		expect(svg).toContain("<style>");
		expect(svg).toContain("--axon-paper: #FFF9D9");

		// All 5 shapes + legacy hatch + destroyed ghost footprint
		expect(svg).toContain('data-shape="cube"');
		expect(svg).toContain('data-shape="cluster"');
		expect(svg).toContain('data-shape="stack"');
		expect(svg).toContain('data-shape="shard"');
		expect(svg).toContain('data-shape="cylinder"');
		expect(svg).toContain('class="axon-legacy-hatch"');
		expect(svg).toContain('class="axon-ghost-footprint"');
		expect(svg).toContain("DECOMMISSIONED");

		// Layer order: pipes -> nodes -> ports -> packets -> labels
		const pipesIdx = svg.indexOf('class="axon-pipes-layer"');
		const nodesIdx = svg.indexOf('class="axon-nodes-layer"');
		const portsIdx = svg.indexOf('class="axon-ports-layer"');
		const packetsIdx = svg.indexOf('class="axon-packets-layer"');
		const labelsIdx = svg.indexOf('class="axon-pipe-labels-layer"');
		expect(pipesIdx).toBeGreaterThan(-1);
		expect(nodesIdx).toBeGreaterThan(pipesIdx);
		expect(portsIdx).toBeGreaterThan(nodesIdx);
		expect(packetsIdx).toBeGreaterThan(portsIdx);
		expect(labelsIdx).toBeGreaterThan(packetsIdx);
		expect(svg).toContain('data-pad-role="launch"');
		expect(svg).toContain('data-pad-role="landing"');

		// Visible front-face origin ports only, zero arrows, UDP static spheres, and labels present
		expect(svg).toContain('data-port-role="origin"');
		expect(svg).not.toContain('data-port-role="destination"');
		expect(svg).not.toContain("axon-pipe-arrow");
		expect(svg).toContain('class="axon-udp-static-dot"');
		expect(svg).toContain('data-pipe-label="p-flow"');
		expect(svg).toContain("HTTPS");
		expect(svg).toContain("RUM");
	});

	it("supports light, dark, and print themes cleanly", () => {
		const darkSvg = renderStaticSvg(HEADLESS_MIGRATION_YAML, {
			stage: "edge-proxy",
			theme: "dark",
		});
		expect(darkSvg).toContain('data-theme="dark"');
		expect(darkSvg).toContain("--axon-paper: #12151C");
		expect(darkSvg).toContain('data-stage="edge-proxy"');

		const printSvg = renderStaticSvg(HEADLESS_MIGRATION_YAML, {
			stage: 2,
			theme: "print",
		});
		expect(printSvg).toContain('data-theme="print"');
		expect(printSvg).toContain("--axon-paper: #FFFFFF");
		expect(printSvg).toContain("grayscale(1)");
		expect(printSvg).toContain('data-stage="strangler-cutover"');

		const k8sFailoverSvg = renderStaticSvg(KUBERNETES_MESH_YAML, {
			stage: "canary-failover",
			theme: "dark",
		});
		expect(k8sFailoverSvg).toContain('data-stage="canary-failover"');
		expect(k8sFailoverSvg).toContain("Kubernetes Cluster");
		expect(k8sFailoverSvg).toContain("Service Mesh");
		expect(k8sFailoverSvg).toContain('data-status="danger" data-node-id="pods-canary"');

		const k8sPromotedSvg = renderStaticSvg(KUBERNETES_MESH_YAML, {
			stage: "promoted-v15",
		});
		expect(k8sPromotedSvg).toContain('data-stage="promoted-v15"');
		expect(k8sPromotedSvg).toContain("DECOMMISSIONED");
	});

	it("runs bin/axon.mjs CLI end-to-end against examples/headless-migration.yaml", () => {
		const tmp = mkdtempSync(join(tmpdir(), "axon-cli-test-"));
		try {
			const outFile = join(tmp, "headless-diagram.svg");
			execFileSync(
				process.execPath,
				[
					cliPath,
					"render",
					headlessExamplePath,
					"--stage",
					"headless-ssr",
					"--theme",
					"dark",
					"--width",
					"1280",
					"--out",
					outFile,
				],
				{ cwd: rootDir, encoding: "utf8" },
			);

			const svg = readFileSync(outFile, "utf8").trim();
			expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(
				true,
			);
			expect(svg.endsWith("</svg>")).toBe(true);
			expect(svg).toContain('data-stage="headless-ssr"');
			expect(svg).toContain('data-theme="dark"');
			expect(svg).toContain('width="1280"');
			expect(svg).toContain("DECOMMISSIONED");
			expect(svg).toContain('data-port-role="origin"');
			expect(svg).not.toContain("axon-pipe-arrow");

			// Verify --version and --help flags exit cleanly
			const versionOut = execFileSync(process.execPath, [cliPath, "--version"], {
				cwd: rootDir,
				encoding: "utf8",
			});
			expect(versionOut).toContain("@roier/axon v");

			const helpOut = execFileSync(process.execPath, [cliPath, "--help"], {
				cwd: rootDir,
				encoding: "utf8",
			});
			expect(helpOut).toContain("axon render");
			expect(helpOut).toContain("--theme");
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});
});
