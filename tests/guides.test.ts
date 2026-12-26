import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	AxonBenchmark,
	type AxonBenchmarkProps,
	AxonMap,
	type AxonSoundEvent,
	type AxonSoundEventDetail,
	defineAxonSpec,
	headlessMigrationSpec,
	parseAxonSpec,
	renderStaticSvg,
} from "../src/index.js";
import {
	AxonBenchmark as CoreAxonBenchmark,
	AxonMap as CoreAxonMap,
	defineAxonSpec as coreDefineAxonSpec,
} from "../src/core.js";
import { AxonBenchmark as BenchmarkEntryComponent } from "../src/benchmarkEntry.js";

const rootDir = resolve(import.meta.dirname, "..");
const guidesDir = resolve(rootDir, "guides");

const GUIDE_FILES = ["nextjs.md", "astro.md", "mdx-docs.md"] as const;

interface PackageJsonShape {
	files?: string[];
	exports: Record<string, unknown>;
}

function parseAxonImports(markdown: string): Array<{
	specifier: string;
	runtimeSymbols: string[];
}> {
	const results: Array<{ specifier: string; runtimeSymbols: string[] }> = [];
	const importRe =
		/import\s+(?:\{([^}]+)\}\s+from\s+)?["'](@roier\/axon(?:\/[^"']+)?)["']\s*;/gs;

	for (const match of markdown.matchAll(importRe)) {
		const rawNamed = match[1];
		const specifier = match[2];
		if (!specifier) continue;

		const runtimeSymbols: string[] = [];
		if (rawNamed) {
			for (const part of rawNamed.split(",")) {
				const trimmed = part.trim();
				if (!trimmed || trimmed.startsWith("type ")) continue;
				const baseName = trimmed.split(/\s+as\s+/)[0]?.trim();
				if (baseName) {
					runtimeSymbols.push(baseName);
				}
			}
		}

		results.push({ specifier, runtimeSymbols });
	}

	return results;
}

describe("Framework & Docs Integration Guides", () => {
	it("ships guides/nextjs.md, guides/astro.md, and guides/mdx-docs.md with live Roier Lab links", () => {
		const pkg = JSON.parse(
			readFileSync(resolve(rootDir, "package.json"), "utf8"),
		) as PackageJsonShape;
		expect(pkg.files).toContain("guides");

		for (const file of GUIDE_FILES) {
			const fullPath = resolve(guidesDir, file);
			expect(existsSync(fullPath)).toBe(true);
			const content = readFileSync(fullPath, "utf8");
			expect(content.length).toBeGreaterThan(1500);
			expect(content).toContain("https://lab.roier.systems/axon");
			expect(content).toContain(
				"https://blog.roier.systems/axon-declarative-isometric-architecture",
			);
			expect(content).toContain("onSoundEvent");
			expect(content).toContain("@roier/tono");
		}
	});

	it("only references valid package.json exports and real runtime symbols across all guides", async () => {
		const pkg = JSON.parse(
			readFileSync(resolve(rootDir, "package.json"), "utf8"),
		) as PackageJsonShape;

		const fullMod = (await import("../src/index.js")) as Record<
			string,
			unknown
		>;
		const coreMod = (await import("../src/core.js")) as Record<string, unknown>;
		const benchmarkMod = (await import("../src/benchmarkEntry.js")) as Record<
			string,
			unknown
		>;
		const liveMod = (await import("../src/live.js")) as Record<string, unknown>;

		const moduleMap: Record<string, Record<string, unknown>> = {
			"@roier/axon": fullMod,
			"@roier/axon/core": coreMod,
			"@roier/axon/benchmark": benchmarkMod,
			"@roier/axon/live": liveMod,
		};

		for (const file of GUIDE_FILES) {
			const content = readFileSync(resolve(guidesDir, file), "utf8");
			const imports = parseAxonImports(content);
			expect(imports.length).toBeGreaterThan(0);

			for (const entry of imports) {
				const subpath =
					entry.specifier === "@roier/axon"
						? "."
						: `.${entry.specifier.slice("@roier/axon".length)}`;

				expect(
					Object.prototype.hasOwnProperty.call(pkg.exports, subpath),
				).toBe(true);

				if (entry.runtimeSymbols.length > 0) {
					const mod = moduleMap[entry.specifier];
					expect(mod).toBeDefined();
					for (const symbol of entry.runtimeSymbols) {
						expect(mod?.[symbol]).toBeDefined();
					}
				}
			}
		}
	});

	it("verifies SSR patterns documented in guides (core split, static SVG, 2D mode, benchmark, and onSoundEvent typing)", () => {
		const soundEvents: Array<{
			event: AxonSoundEvent;
			detail?: AxonSoundEventDetail;
		}> = [];
		const handleSound = (
			event: AxonSoundEvent,
			detail?: AxonSoundEventDetail,
		): void => {
			soundEvents.push({ event, detail });
		};

		const spec = coreDefineAxonSpec({
			title: "Docs Guide SSR Topology",
			theme: "dark",
			nodes: [
				{ id: "client", title: "Docs Reader", palette: "cobalt", x: 0, y: 0 },
				{
					id: "edge",
					title: "Edge Cache",
					palette: "vermilion",
					shape: "cluster",
					x: 1.5,
					y: 0,
				},
			],
			pipes: [{ id: "req", from: "client", to: "edge", label: "HTTPS" }],
			stages: [
				{
					id: "live",
					label: "01 Live",
					headline: "Docs render cleanly on server and client",
					summary: "Static markup hydrates into an interactive core island.",
					activeNodes: ["client", "edge"],
					activePipes: ["req"],
				},
			],
		});

		const coreHtml = renderToStaticMarkup(
			createElement(CoreAxonMap, {
				spec,
				theme: "dark",
				syncUrl: { mode: "hash", param: "stage" },
				onSoundEvent: handleSound,
			}),
		);
		expect(coreHtml).toContain("<svg");
		expect(coreHtml).toContain("Docs Guide SSR Topology");
		expect(coreHtml).toContain('aria-live="polite"');

		const fullHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				projection: "2d",
				theme: "print",
			}),
		);
		expect(fullHtml).toContain('data-projection="2d"');

		const parsed = parseAxonSpec(
			JSON.stringify(
				defineAxonSpec({
					title: "Parsed",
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
				}),
			),
		);
		expect(parsed.error).toBeUndefined();
		expect(parsed.spec).toBeDefined();

		const staticSvg = renderStaticSvg(headlessMigrationSpec, {
			stage: "headless-ssr",
			theme: "dark",
			width: 1120,
		});
		expect(staticSvg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(
			true,
		);
		expect(staticSvg).toContain('width="1120"');

		const benchmarkProps: AxonBenchmarkProps = {
			spec: {
				headline: "2× smaller client JS with @roier/axon/core",
				highlightText: "2× smaller client JS",
				series: [
					{ id: "full", label: "Full (@roier/axon)", palette: "ink" },
					{ id: "core", label: "Core (@roier/axon/core)", palette: "vermilion" },
				],
				groups: [
					{
						title: "Raw ESM Bundle",
						rows: [
							{
								label: "Client JS",
								baselinePct: 100,
								candidatePct: 50,
								deltaLabel: "2.0× smaller",
								baselineValue: "842 KiB",
								candidateValue: "421 KiB",
							},
						],
					},
				],
				caption: "Parse YAML on the server and pass AxonSpec to @roier/axon/core.",
			},
			theme: "dark" as const,
			onSoundEvent: handleSound,
		};
		expect(
			renderToStaticMarkup(createElement(AxonBenchmark, benchmarkProps)),
		).toContain("2× smaller client JS");
		expect(
			renderToStaticMarkup(
				createElement(BenchmarkEntryComponent, benchmarkProps),
			),
		).toContain("421 KiB");
		expect(
			renderToStaticMarkup(createElement(CoreAxonBenchmark, benchmarkProps)),
		).toContain("Client JS");
	});
});
