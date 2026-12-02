import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	AXON_ANIMATION_PRESETS,
	AXON_THEMES,
	AxonMap as CoreAxonMap,
	RISOGRAPH_PALETTES,
	computePrismGeometry,
	createAxonBuilder,
	defineAxonSpec,
	parseAxonJsonSpec,
} from "../src/core.js";

const distDir = resolve(import.meta.dirname, "../dist");

describe("@roier/axon/core tree-shaken entry point", () => {
	it("exports AxonMap, builders, themes, animations, palettes, and geometry without YAML", () => {
		const spec = createAxonBuilder({
			title: "Core Split Architecture",
			theme: "dark",
			animation: { preset: "crisp" },
		})
			.node({ id: "client", title: "Client", palette: "cobalt", x: 0, y: 0 })
			.node({
				id: "api",
				title: "Edge API",
				palette: "vermilion",
				shape: "cluster",
				count: 3,
				x: 1.5,
				y: 0,
			})
			.pipe({ id: "req", from: "client", to: "api", label: "HTTPS" })
			.stage({
				id: "live",
				label: "01 Live",
				headline: "Zero-YAML bundle active",
				summary: "Renders pre-typed specs with zero yaml parser overhead.",
				activeNodes: ["client", "api"],
				activePipes: ["req"],
			})
			.build();

		const inlineSpec = defineAxonSpec({
			title: "Define Spec Core",
			nodes: [{ id: "n1", title: "Node 1", palette: "emerald", x: 0, y: 0 }],
			stages: [
				{
					id: "s1",
					label: "01",
					headline: "Steady",
					summary: "Ready.",
					activeNodes: ["n1"],
					activePipes: [],
				},
			],
		});

		expect(AXON_THEMES.dark.paper).toBe("#12151C");
		expect(AXON_ANIMATION_PRESETS.crisp.dropDurationMs).toBe(420);
		expect(RISOGRAPH_PALETTES.vermilion.top).toBe("#FE5226");
		expect(computePrismGeometry(spec.nodes[0]).w).toBeGreaterThan(0);

		// Accepts typed AxonSpec object
		const objHtml = renderToStaticMarkup(
			createElement(CoreAxonMap, { spec }),
		);
		expect(objHtml).toContain("<svg");
		expect(objHtml).toContain("Core Split Architecture");
		expect(objHtml).toContain('data-theme="dark"');

		// Accepts JSON string
		const jsonHtml = renderToStaticMarkup(
			createElement(CoreAxonMap, { spec: JSON.stringify(inlineSpec) }),
		);
		expect(jsonHtml).toContain("<svg");
		expect(jsonHtml).toContain("Define Spec Core");

		// Rejects raw YAML string cleanly with actionable guidance
		const yamlCheck = parseAxonJsonSpec("title: Raw YAML\nnodes: []");
		expect(yamlCheck.error).toContain("@roier/axon");
		const yamlErrorHtml = renderToStaticMarkup(
			createElement(CoreAxonMap, { spec: "title: Raw YAML\nnodes: []" }),
		);
		expect(yamlErrorHtml).toContain('role="alert"');
		expect(yamlErrorHtml).toContain("@roier/axon");
	});

	it("ships dist/core.mjs with ZERO yaml parser code and dramatic size savings over dist/index.mjs", () => {
		const indexPath = resolve(distDir, "index.mjs");
		const corePath = resolve(distDir, "core.mjs");
		const coreDtsPath = resolve(distDir, "core.d.ts");
		const staticSvgPath = resolve(distDir, "renderStaticSvg.mjs");

		expect(existsSync(indexPath)).toBe(true);
		expect(existsSync(corePath)).toBe(true);
		expect(existsSync(coreDtsPath)).toBe(true);
		expect(existsSync(staticSvgPath)).toBe(true);

		const coreBundle = readFileSync(corePath, "utf8");
		expect(coreBundle).not.toContain("node_modules/yaml/");
		expect(coreBundle).not.toContain("YAMLParseError");
		expect(coreBundle).not.toContain("parseDocument");

		const indexBytes = statSync(indexPath).size;
		const coreBytes = statSync(corePath).size;
		const savedBytes = indexBytes - coreBytes;

		// Full bundle includes `yaml` (~120+ KB raw) + built-in examples; core strips them completely
		expect(coreBytes).toBeLessThan(indexBytes * 0.5);
		expect(savedBytes).toBeGreaterThan(100 * 1024);
	});
});
