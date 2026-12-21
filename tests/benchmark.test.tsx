import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	AxonBenchmark as BenchmarkEntryComponent,
	clampBenchmarkPct,
	computeBenchmarkBarTiming,
	resolveBenchmarkSeriesColors,
	splitHeadlineHighlight,
	type AxonBenchmarkSpec,
} from "../src/benchmarkEntry.js";
import { AxonBenchmark as CoreBenchmark } from "../src/core.js";
import { AxonBenchmark as RootBenchmark } from "../src/index.js";

const SAMPLE_BENCHMARK_SPEC: AxonBenchmarkSpec = {
	headline: "Up to 5.7× faster LCP, with 0 ms blocking time.",
	highlightText: "5.7× faster LCP",
	series: [
		{ id: "legacy", label: "Legacy Liquid" },
		{ id: "bun", label: "Bun + Inline CSS", palette: "vermilion" },
	],
	groups: [
		{
			title: "In the browser",
			subtitle: "Mobile Moto G4 · Slow 4G",
			rows: [
				{
					label: "Largest Contentful Paint",
					baselinePct: 100,
					candidatePct: 17.3,
					deltaLabel: "5.7× faster",
					deltaDetail: "(5.2s → 0.9s)",
					baselineValue: "5.2s",
					candidateValue: "0.9s",
				},
				{
					label: "Memory footprint",
					baselinePct: 100,
					candidatePct: 41,
					candidateRangeEndPct: 48,
					deltaLabel: "52% to 59% lower",
					deltaDetail: "steady-state RSS",
				},
			],
		},
		{
			title: "Over the wire & build",
			rows: [
				{
					label: "Critical Stylesheet",
					baselinePct: 100,
					candidatePct: 2.6,
					deltaLabel: "97% smaller",
					deltaDetail: "(184 KB → 4.8 KB)",
				},
			],
		},
	],
	caption:
		"Measured on throttled mobile hardware with identical catalog traffic and zero third-party script blockers.",
};

describe("<AxonBenchmark /> racing before/after comparison bars", () => {
	it("clamps percentages and computes proportional GPU scaleX race timings", () => {
		expect(clampBenchmarkPct(-12)).toBe(0);
		expect(clampBenchmarkPct(142)).toBe(100);
		expect(clampBenchmarkPct(Number.NaN)).toBe(0);
		expect(clampBenchmarkPct(42.5)).toBe(42.5);

		const fastRace = computeBenchmarkBarTiming(100, 17.3);
		expect(fastRace.baselineScale).toBe(1);
		expect(fastRace.candidateScale).toBe(0.173);
		expect(fastRace.rangeEndScale).toBeNull();
		// Shorter/faster candidate bar MUST finish strictly earlier than slower baseline bar
		expect(fastRace.candidateDurationMs).toBeLessThan(
			fastRace.baselineDurationMs,
		);
		expect(fastRace.deltaRevealDelayMs).toBeLessThan(
			fastRace.candidateDurationMs,
		);

		const withRange = computeBenchmarkBarTiming(100, 41, 48);
		expect(withRange.candidateScale).toBe(0.41);
		expect(withRange.rangeEndScale).toBe(0.48);

		// Range end smaller than candidate collapses cleanly to null
		expect(computeBenchmarkBarTiming(100, 50, 40).rangeEndScale).toBeNull();
	});

	it("splits highlightText safely and resolves WCAG AA theme series colors", () => {
		expect(
			splitHeadlineHighlight(
				"Up to 5.7× faster LCP, with 0 ms blocking time.",
				"5.7× faster LCP",
			),
		).toEqual({
			before: "Up to ",
			match: "5.7× faster LCP",
			after: ", with 0 ms blocking time.",
		});

		expect(splitHeadlineHighlight("Plain headline", "missing")).toEqual({
			before: "Plain headline",
			match: null,
			after: "",
		});

		const darkColors = resolveBenchmarkSeriesColors(
			SAMPLE_BENCHMARK_SPEC.series,
			"dark",
		);
		const lightColors = resolveBenchmarkSeriesColors(
			SAMPLE_BENCHMARK_SPEC.series,
			"light",
		);
		const printColors = resolveBenchmarkSeriesColors(
			SAMPLE_BENCHMARK_SPEC.series,
			"print",
		);

		expect(darkColors.candidateBar).toBe("#FF6B4A");
		expect(lightColors.candidateBar).toBe("#D93B12");
		expect(printColors.candidateBar).toBe("#111111");
	});

	it("renders semantic racing bars via GPU scaleX across root, core, and standalone entries", () => {
		expect(RootBenchmark).toBe(CoreBenchmark);
		expect(RootBenchmark).toBe(BenchmarkEntryComponent);

		for (const theme of ["dark", "light", "print"] as const) {
			const html = renderToStaticMarkup(
				createElement(BenchmarkEntryComponent, {
					spec: SAMPLE_BENCHMARK_SPEC,
					theme,
				}),
			);

			expect(html).toContain(`data-theme="${theme}"`);
			expect(html).toContain("axon-bench-highlight");
			expect(html).toContain("5.7× faster LCP");
			expect(html).toContain("Legacy Liquid");
			expect(html).toContain("Bun + Inline CSS");
			expect(html).toContain("In the browser");
			expect(html).toContain("Mobile Moto G4 · Slow 4G");
			expect(html).toContain("Over the wire &amp; build");
			expect(html).toContain("5.7× faster");
			expect(html).toContain("(5.2s → 0.9s)");
			expect(html).toContain("52% to 59% lower");
			expect(html).toContain("axon-bench-bar--range");
			expect(html).toContain("transform:scaleX(0.173)");
			expect(html).toContain("transform:scaleX(0.48)");
			expect(html).toContain("axon-bench-play-btn");
			expect(html).toContain(SAMPLE_BENCHMARK_SPEC.caption);
			// Screen-reader accessible summary
			expect(html).toContain("Legacy Liquid: 5.2s");
			expect(html).toContain("Bun + Inline CSS: 0.9s");
		}

		// autoPlay={false} renders initially paused with Replay control visible
		const pausedHtml = renderToStaticMarkup(
			createElement(BenchmarkEntryComponent, {
				spec: SAMPLE_BENCHMARK_SPEC,
				autoPlay: false,
			}),
		);
		expect(pausedHtml).toContain('data-paused="true"');
		expect(pausedHtml).toContain("Replay comparison race");
	});

	it("ships a lightweight standalone dist/benchmark.mjs bundle with zero yaml or isometric overhead", () => {
		const distDir = resolve(import.meta.dirname, "../dist");
		const benchPath = resolve(distDir, "benchmark.mjs");
		const benchDtsPath = resolve(distDir, "benchmarkEntry.d.ts");

		expect(existsSync(benchPath)).toBe(true);
		expect(existsSync(benchDtsPath)).toBe(true);

		const bundle = readFileSync(benchPath, "utf8");
		expect(bundle).not.toContain("node_modules/yaml/");
		expect(bundle).not.toContain("computePrismGeometry");

		const sizeBytes = statSync(benchPath).size;
		expect(sizeBytes).toBeLessThan(35 * 1024);
	});
});
