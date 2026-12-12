import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	AxonMap as CoreAxonMap,
	readStageFromUrl as coreReadStageFromUrl,
	resolveStageUrlOptions as coreResolveStageUrlOptions,
	useAxonStage as coreUseAxonStage,
	writeStageToUrl as coreWriteStageToUrl,
} from "../src/core.js";
import {
	AxonMap,
	createAxonBuilder,
	headlessMigrationSpec,
	readStageFromUrl,
	resolveStageUrlOptions,
	useAxonStage,
	writeStageToUrl,
} from "../src/index.js";

describe("Controlled stage prop, URL synchronization & pausable walkthrough mode", () => {
	it("normalizes syncUrl options cleanly", () => {
		expect(resolveStageUrlOptions(undefined)).toBeNull();
		expect(resolveStageUrlOptions(false)).toBeNull();
		expect(resolveStageUrlOptions(true)).toEqual({
			mode: "query",
			param: "stage",
			historyMode: "replace",
		});
		expect(
			resolveStageUrlOptions({
				mode: "hash",
				param: "step",
				historyMode: "push",
			}),
		).toEqual({
			mode: "hash",
			param: "step",
			historyMode: "push",
		});
	});

	it("reads stage IDs safely from query, hash param, and bare hash URLs (SSR-safe)", () => {
		expect(readStageFromUrl()).toBeNull();

		expect(
			readStageFromUrl({
				url: "https://lab.roier.systems/axon?tab=demo&stage=edge-proxy#section",
				stages: headlessMigrationSpec.stages,
			}),
		).toBe("edge-proxy");

		expect(
			readStageFromUrl({
				url: "https://lab.roier.systems/axon?step=headless-ssr",
				mode: "query",
				param: "step",
				stages: headlessMigrationSpec.stages,
			}),
		).toBe("headless-ssr");

		expect(
			readStageFromUrl({
				url: "https://lab.roier.systems/axon?foo=1#panel=diagram&stage=strangler-cutover",
				mode: "hash",
				stages: headlessMigrationSpec.stages,
			}),
		).toBe("strangler-cutover");

		expect(
			readStageFromUrl({
				url: "https://lab.roier.systems/axon#edge-proxy",
				mode: "hash",
				param: "",
				stages: headlessMigrationSpec.stages,
			}),
		).toBe("edge-proxy");

		// Filters out unknown stage IDs when stages list is provided
		expect(
			readStageFromUrl({
				url: "https://lab.roier.systems/axon?stage=non-existent",
				stages: headlessMigrationSpec.stages,
			}),
		).toBeNull();
	});

	it("writes stage IDs to query or hash URLs while preserving existing params", () => {
		expect(writeStageToUrl("edge-proxy")).toBeNull();

		expect(
			writeStageToUrl("headless-ssr", {
				url: "https://lab.roier.systems/axon?theme=dark#top",
				mode: "query",
				apply: false,
			}),
		).toBe("https://lab.roier.systems/axon?theme=dark&stage=headless-ssr#top");

		expect(
			writeStageToUrl("edge-proxy", {
				url: "/docs/architecture?theme=print#zoom=1",
				mode: "hash",
				apply: false,
			}),
		).toBe("/docs/architecture?theme=print#zoom=1&stage=edge-proxy");

		expect(
			writeStageToUrl("strangler-cutover", {
				url: "/docs/architecture?theme=light",
				mode: "hash",
				param: "",
				apply: false,
			}),
		).toBe("/docs/architecture?theme=light#strangler-cutover");
	});

	it("supports controlled stage prop overriding initialStage via string ID or numeric index", () => {
		const byIdHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				initialStage: "legacy",
				stage: "headless-ssr",
			}),
		);
		expect(byIdHtml).toContain("04 / 04");
		expect(byIdHtml).toContain("04 Headless 100");

		const byIndexHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				initialStage: 0,
				stage: 1,
			}),
		);
		expect(byIndexHtml).toContain("02 / 04");
		expect(byIndexHtml).toContain("02 Edge Proxy");
	});

	it("renders pausable walkthrough Play/Pause controls when autoPlayMs > 0 across multi-stage specs", () => {
		const playingHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				autoPlayMs: 3500,
			}),
		);
		expect(playingHtml).toContain('data-autoplay="playing"');
		expect(playingHtml).toContain('class="axon-nav-btn axon-play-btn"');
		expect(playingHtml).toContain('aria-label="Pause walkthrough"');
		expect(playingHtml).toContain('aria-pressed="true"');
		expect(playingHtml).toContain(">Pause<");

		const defaultPausedHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				autoPlayMs: 3500,
				defaultAutoPlayPaused: true,
			}),
		);
		expect(defaultPausedHtml).toContain('data-autoplay="paused"');
		expect(defaultPausedHtml).toContain('aria-label="Play walkthrough"');
		expect(defaultPausedHtml).toContain('aria-pressed="false"');
		expect(defaultPausedHtml).toContain(">Play<");

		const controlledPausedHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				autoPlayMs: 3500,
				autoPlayPaused: true,
			}),
		);
		expect(controlledPausedHtml).toContain('data-autoplay="paused"');
		expect(controlledPausedHtml).toContain('aria-label="Play walkthrough"');

		// Disabled when autoPlayMs is 0 or omitted
		const noAutoplayHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				autoPlayMs: 0,
			}),
		);
		expect(noAutoplayHtml).not.toContain("axon-play-btn");
		expect(noAutoplayHtml).not.toContain("data-autoplay");

		// Disabled for single-stage specs
		const singleStageSpec = createAxonBuilder({ title: "Single Stage" })
			.node({ id: "app", title: "App", palette: "cobalt", x: 0, y: 0 })
			.stage({
				id: "only",
				label: "01 Only",
				headline: "Single stage",
				summary: "Nothing to step through.",
				activeNodes: ["app"],
				activePipes: [],
			})
			.build();
		const singleHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: singleStageSpec,
				autoPlayMs: 3000,
			}),
		);
		expect(singleHtml).not.toContain("axon-play-btn");
	});

	it("exports URL sync helpers and useAxonStage from both @roier/axon and @roier/axon/core", () => {
		expect(coreReadStageFromUrl).toBe(readStageFromUrl);
		expect(coreWriteStageToUrl).toBe(writeStageToUrl);
		expect(coreResolveStageUrlOptions).toBe(resolveStageUrlOptions);
		expect(coreUseAxonStage).toBe(useAxonStage);

		const coreHtml = renderToStaticMarkup(
			createElement(CoreAxonMap, {
				spec: headlessMigrationSpec,
				stage: "edge-proxy",
				autoPlayMs: 4000,
			}),
		);
		expect(coreHtml).toContain("02 / 04");
		expect(coreHtml).toContain('data-autoplay="playing"');
		expect(coreHtml).toContain("axon-play-btn");
	});
});
