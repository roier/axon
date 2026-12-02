import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	AXON_ANIMATION_PRESETS,
	AXON_THEMES,
	AxonMap,
	BUILT_IN_ANIMATION_PRESETS,
	BUILT_IN_THEME_NAMES,
	createAxonBuilder,
	defineAxonSpec,
	getAnimationCssVars,
	headlessMigrationSpec,
	isAnimationPreset,
	isBuiltInTheme,
	parseAxonSpec,
	resolveAnimationConfig,
	resolveTheme,
	type AxonThemeTokens,
} from "../src/index.js";

const CUSTOM_THEME: AxonThemeTokens = {
	paper: "#0D1117",
	ink: "#E6EDF3",
	inkMuted: "#8B949E",
	grid: "#38BDF8",
	surface: "#161B22",
	border: "rgba(230, 237, 243, 0.2)",
	accent: "#38BDF8",
	shadow: "rgba(1, 4, 9, 0.7)",
};

describe("Themes (AXON_THEMES & resolveTheme)", () => {
	it("exposes light, dark, and print built-in themes with all 8 tokens", () => {
		expect(BUILT_IN_THEME_NAMES).toEqual(["light", "dark", "print"]);
		expect(AXON_THEMES.light.paper).toBe("#FFF9D9");
		expect(AXON_THEMES.dark.paper).toBe("#12151C");
		expect(AXON_THEMES.print.paper).toBe("#FFFFFF");

		expect(isBuiltInTheme("light")).toBe(true);
		expect(isBuiltInTheme("dark")).toBe(true);
		expect(isBuiltInTheme("print")).toBe(true);
		expect(isBuiltInTheme("sepia")).toBe(false);
	});

	it("resolves built-in presets, custom tokens, and prop-over-spec precedence", () => {
		const defaultResolved = resolveTheme();
		expect(defaultResolved.name).toBe("light");
		expect(defaultResolved.customVars).toEqual({});

		const fromSpec = resolveTheme(undefined, "dark");
		expect(fromSpec.name).toBe("dark");
		expect(fromSpec.tokens.paper).toBe("#12151C");

		const propWins = resolveTheme("print", "dark");
		expect(propWins.name).toBe("print");
		expect(propWins.tokens.paper).toBe("#FFFFFF");

		const custom = resolveTheme(CUSTOM_THEME);
		expect(custom.name).toBe("custom");
		expect(custom.tokens).toEqual(CUSTOM_THEME);
		expect(custom.customVars["--axon-paper"]).toBe("#0D1117");
		expect(custom.customVars["--axon-ink"]).toBe("#E6EDF3");
		expect(custom.customVars["--axon-grid"]).toBe("#38BDF8");
		expect(custom.customVars["--axon-accent"]).toBe("#38BDF8");
		expect(custom.customVars["--axon-shadow"]).toBe("rgba(1, 4, 9, 0.7)");
	});
});

describe("Animations (AXON_ANIMATION_PRESETS & resolveAnimationConfig)", () => {
	it("exposes crisp, smooth, dramatic, and none presets with exponential ease-out curves", () => {
		expect(BUILT_IN_ANIMATION_PRESETS).toEqual([
			"crisp",
			"smooth",
			"dramatic",
			"none",
		]);
		expect(isAnimationPreset("crisp")).toBe(true);
		expect(isAnimationPreset("dramatic")).toBe(true);
		expect(isAnimationPreset("bounce")).toBe(false);

		expect(AXON_ANIMATION_PRESETS.crisp.easing).toBe(
			"cubic-bezier(0.16, 1, 0.3, 1)",
		);
		expect(AXON_ANIMATION_PRESETS.none.enabled).toBe(false);
		expect(AXON_ANIMATION_PRESETS.none.dropDurationMs).toBe(0);
	});

	it("merges preset defaults, spec.animation, and prop animation cleanly", () => {
		const resolved = resolveAnimationConfig(
			{ dropDurationMs: 360, spotlightDimOpacity: 0.3 },
			{ preset: "dramatic", dropStaggerMs: 70, pipeFlowSpeedSec: 1.5 },
		);

		expect(resolved.preset).toBe("dramatic");
		expect(resolved.enabled).toBe(true);
		expect(resolved.dropDurationMs).toBe(360);
		expect(resolved.dropStaggerMs).toBe(70);
		expect(resolved.dropDistancePx).toBe(
			AXON_ANIMATION_PRESETS.dramatic.dropDistancePx,
		);
		expect(resolved.pipeFlowSpeedSec).toBe(1.5);
		expect(resolved.spotlightDimOpacity).toBe(0.3);

		const cssVars = getAnimationCssVars(resolved);
		expect(cssVars).toEqual({
			"--axon-drop-duration": "360ms",
			"--axon-drop-distance": "48px",
			"--axon-easing": "cubic-bezier(0.12, 1, 0.24, 1)",
			"--axon-pipe-speed": "1.5s",
			"--axon-connect-duration": "760ms",
			"--axon-destroy-duration": "720ms",
			"--axon-spotlight-dim": "0.3",
		});

		const destroyResolved = resolveAnimationConfig({
			destroyEffect: "collapse",
			destroyDurationMs: 480,
		});
		expect(destroyResolved.destroyEffect).toBe("collapse");
		expect(destroyResolved.destroyDurationMs).toBe(480);

		const disabled = resolveAnimationConfig({ enabled: false });
		expect(disabled.enabled).toBe(false);
		expect(disabled.dropDurationMs).toBe(0);
		expect(disabled.pipeFlowSpeedSec).toBe(0);
		expect(disabled.destroyDurationMs).toBe(0);
	});
});

describe("Parser support for theme & animation in YAML/JSON", () => {
	it("parses valid theme and animation configuration from YAML", () => {
		const yaml = `
title: YAML Theme & Motion Test
theme: dark
animation:
  preset: smooth
  dropDurationMs: 500
  dropStaggerMs: 55
  dropDistancePx: 28
  easing: cubic-bezier(0.16, 1, 0.3, 1)
  pipeFlowSpeedSec: 1.8
  spotlightDimOpacity: 0.28
nodes:
  - id: a
    title: Ingress
    palette: cobalt
    x: 0
    y: 0
stages:
  - id: s1
    label: Live
    headline: Running
    summary: Active stage.
    activeNodes: [a]
    activePipes: []
`;
		const res = parseAxonSpec(yaml);
		expect(res.error).toBeUndefined();
		expect(res.spec?.theme).toBe("dark");
		expect(res.spec?.animation).toEqual({
			preset: "smooth",
			dropDurationMs: 500,
			dropStaggerMs: 55,
			dropDistancePx: 28,
			easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			pipeFlowSpeedSec: 1.8,
			spotlightDimOpacity: 0.28,
		});
	});

	it("returns clear validation errors for invalid theme or animation fields", () => {
		const base = `
title: Invalid Config
nodes:
  - id: a
    title: A
    palette: cobalt
    x: 0
    y: 0
stages:
  - id: s1
    label: S1
    headline: H
    summary: S
    activeNodes: [a]
    activePipes: []
`;
		expect(parseAxonSpec(`theme: neon\n${base}`).error).toMatch(/theme/i);
		expect(
			parseAxonSpec(`theme:\n  unknownToken: "#fff"\n${base}`).error,
		).toMatch(/unknown token/i);
		expect(
			parseAxonSpec(`animation:\n  preset: elastic\n${base}`).error,
		).toMatch(/animation\.preset/i);
		expect(
			parseAxonSpec(`animation:\n  spotlightDimOpacity: 1.5\n${base}`).error,
		).toMatch(/spotlightDimOpacity/i);
	});
});

describe("AxonMap SSR rendering with themes, animations, and builder specs", () => {
	it("renders all 3 built-in themes and custom theme tokens cleanly via SSR", () => {
		for (const preset of BUILT_IN_THEME_NAMES) {
			const html = renderToStaticMarkup(
				createElement(AxonMap, {
					spec: headlessMigrationSpec,
					theme: preset,
				}),
			);
			expect(html).toContain(`data-theme="${preset}"`);
			expect(html).toContain('fill="var(--axon-paper, #FFF9D9)"');
		}

		const customHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				theme: CUSTOM_THEME,
			}),
		);
		expect(customHtml).toContain('data-theme="custom"');
		expect(customHtml).toContain("--axon-paper:#0D1117");
		expect(customHtml).toContain("--axon-ink:#E6EDF3");
		expect(customHtml).toContain("--axon-accent:#38BDF8");
	});

	it("renders custom animation CSS variables and disables pipe animation when motion is off", () => {
		const animatedHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				animation: {
					preset: "dramatic",
					dropDurationMs: 640,
					dropDistancePx: 36,
					pipeFlowSpeedSec: 2.1,
					spotlightDimOpacity: 0.25,
				},
			}),
		);
		expect(animatedHtml).toContain('data-animation-preset="dramatic"');
		expect(animatedHtml).toContain('data-motion="on"');
		expect(animatedHtml).toContain("--axon-drop-duration:640ms");
		expect(animatedHtml).toContain("--axon-drop-distance:36px");
		expect(animatedHtml).toContain("--axon-pipe-speed:2.1s");
		expect(animatedHtml).toContain("--axon-spotlight-dim:0.25");
		expect(animatedHtml).toContain('data-animated="true"');

		const staticHtml = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: headlessMigrationSpec,
				animation: { preset: "none" },
			}),
		);
		expect(staticHtml).toContain('data-animation-preset="none"');
		expect(staticHtml).toContain('data-motion="off"');
		expect(staticHtml).not.toContain('data-animated="true"');
	});

	it("renders specs created by createAxonBuilder() and defineAxonSpec() end-to-end", () => {
		const builtSpec = createAxonBuilder({
			title: "Builder SSR Test",
			theme: "dark",
			animation: { preset: "smooth" },
		})
			.node({ id: "web", title: "Web App", palette: "cobalt", x: 0, y: 0 })
			.node({ id: "api", title: "GraphQL API", palette: "emerald", x: 1.5, y: 0 })
			.pipe({ id: "req", from: "web", to: "api", label: "HTTPS" })
			.stage({
				id: "live",
				label: "01 Live",
				headline: "Builder rendered",
				summary: "End-to-end builder output renders cleanly.",
				activeNodes: ["web", "api"],
				activePipes: ["req"],
			})
			.build();

		const builtHtml = renderToStaticMarkup(
			createElement(AxonMap, { spec: builtSpec }),
		);
		expect(builtHtml).toContain('data-theme="dark"');
		expect(builtHtml).toContain('data-animation-preset="smooth"');
		expect(builtHtml).toContain("Builder SSR Test");
		expect(builtHtml).toContain('data-node-id="web"');
		expect(builtHtml).toContain('data-pipe-id="req"');

		const definedSpec = defineAxonSpec({
			title: "Define SSR Test",
			theme: "print",
			nodes: [{ id: "svc", title: "Service", palette: "vermilion", x: 0, y: 0 }],
			stages: [
				{
					id: "s1",
					label: "Stage 1",
					headline: "Defined spec rendered",
					summary: "Works with print theme.",
					activeNodes: ["svc"],
					activePipes: [],
				},
			],
		});

		const definedHtml = renderToStaticMarkup(
			createElement(AxonMap, { spec: definedSpec }),
		);
		expect(definedHtml).toContain('data-theme="print"');
		expect(definedHtml).toContain("Define SSR Test");
	});
});
