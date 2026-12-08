import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AxonArchitect } from "../src/AxonArchitect.js";
import {
	ARCHITECTURE_STRATEGY_IDS,
	PROVIDER_CATALOG,
	analyzeAppDescription,
	architectureToYaml,
	formatQuoteMarkdown,
	getSlotOptions,
	planArchitecture,
	quoteArchitecture,
} from "../src/architect.js";
import {
	computeNodeObstacleRects,
	computePrismGeometry,
	rectsIntersect,
} from "../src/geometry.js";
import { parseAxonSpec } from "../src/parser.js";
import { renderStaticSvg } from "../src/renderStaticSvg.js";
import { validateAxonSpec } from "../src/validate.js";

const rootDir = resolve(import.meta.dirname, "..");
const binPath = resolve(rootDir, "bin/axon.mjs");
const distDir = resolve(rootDir, "dist");

describe("Axon Vendor-Neutral Infrastructure Architect & Quoter", () => {
	it("analyzes Spanish & English descriptions accurately into archetypes and capabilities", () => {
		const landing = analyzeAppDescription(
			"Quiero un sitio landing page con formulario de contacto y blog",
		);
		expect(landing.archetype).toBe("landing");
		expect(landing.trafficTier).toBe("hobby");
		expect(landing.slots).toContain("frontend");
		expect(landing.slots).toContain("email");
		expect(landing.slots).toContain("cms");
		expect(landing.recommendedFrameworks).toContain("Astro");

		const saas = analyzeAppDescription(
			"Una plataforma SaaS multi-tenant compleja con autenticación, suscripciones Stripe, base de datos Postgres, caché Redis, colas de trabajo e IA para 50k usuarios",
		);
		expect(saas.archetype).toBe("saas");
		expect(saas.trafficTier).toBe("startup");
		expect(saas.slots).toContain("auth");
		expect(saas.slots).toContain("payments");
		expect(saas.slots).toContain("database");
		expect(saas.slots).toContain("cache");
		expect(saas.slots).toContain("queue");
		expect(saas.slots).toContain("ai");

		const ecom = analyzeAppDescription(
			"Headless e-commerce storefront with catalog search, checkout, inventory, and image uploads",
		);
		expect(ecom.archetype).toBe("ecommerce");
		expect(ecom.slots).toContain("search");
		expect(ecom.slots).toContain("payments");
		expect(ecom.slots).toContain("storage");
		expect(ecom.recommendedFrameworks[0]).toBe("Shopify Hydrogen");
	});

	it("offers genuinely vendor-neutral choices across Edge, Modern PaaS, VPS Sovereign, and Hyperscalers", () => {
		const plan = planArchitecture(
			"Multi-tenant SaaS platform with auth, Postgres database, Redis cache, queues, and analytics",
			{ trafficTier: "startup" },
		);

		const hosts = ARCHITECTURE_STRATEGY_IDS.map(
			(id) =>
				plan.quotes[id].selections.find((s) => s.slot === "frontend")?.selected
					.vendor,
		);
		// Must not collapse to a single cloud vendor
		expect(new Set(hosts).size).toBe(4);
		expect(hosts).toContain("Cloudflare");
		expect(hosts).toContain("Vercel");
		expect(hosts).toContain("Hetzner / Self-Hosted");
		expect(hosts).toContain("Google Cloud");

		const dbs = ARCHITECTURE_STRATEGY_IDS.map(
			(id) =>
				plan.quotes[id].selections.find((s) => s.slot === "database")?.selected
					.id,
		);
		expect(new Set(dbs).size).toBe(4);

		// Every core infrastructure slot must have >= 3 real alternatives
		for (const slot of ["frontend", "compute", "database", "cache", "storage"] as const) {
			expect(getSlotOptions(slot).length).toBeGreaterThanOrEqual(4);
		}
		expect(PROVIDER_CATALOG.length).toBeGreaterThan(30);
	});

	it("supports mixing providers across ecosystems and currency conversion", () => {
		const mixedUsd = quoteArchitecture(
			"Plataforma SaaS con base de datos y autenticación",
			{
				strategy: "self-hosted-vps",
				trafficTier: "growth",
				overrides: {
					frontend: "cloudflare-pages",
					database: "neon-postgres",
					auth: "better-auth",
				},
				currency: "USD",
			},
		);

		const frontendSel = mixedUsd.selections.find((s) => s.slot === "frontend");
		const dbSel = mixedUsd.selections.find((s) => s.slot === "database");
		const authSel = mixedUsd.selections.find((s) => s.slot === "auth");
		expect(frontendSel?.selected.id).toBe("cloudflare-pages");
		expect(dbSel?.selected.id).toBe("neon-postgres");
		expect(authSel?.selected.id).toBe("better-auth");
		expect(authSel?.monthlyCost).toEqual([0, 0]);

		const mixedMxn = quoteArchitecture(mixedUsd.requirements, {
			strategy: "self-hosted-vps",
			overrides: {
				frontend: "cloudflare-pages",
				database: "neon-postgres",
				auth: "better-auth",
			},
			currency: "MXN",
		});
		expect(mixedMxn.summary.currency).toBe("MXN");
		expect(mixedMxn.summary.monthlyInfra[1]).toBeGreaterThan(
			mixedUsd.summary.monthlyInfra[1] * 10,
		);

		const md = formatQuoteMarkdown(mixedMxn);
		expect(md).toContain("Cloudflare Pages");
		expect(md).toContain("Neon Serverless Postgres");
		expect(md).toContain("MX$");
	});

	it("builds valid, collision-free AxonSpecs and round-trips YAML & static SVG cleanly", () => {
		const plan = planArchitecture(
			"Marketplace complejo con pagos, búsqueda, colas, almacenamiento de imágenes, auth y analytics",
			{ trafficTier: "growth", theme: "dark" },
		);

		for (const stratId of ARCHITECTURE_STRATEGY_IDS) {
			const quote = plan.quotes[stratId];
			const validation = validateAxonSpec(quote.spec);
			expect(
				validation.error,
				`strategy ${stratId} failed validation`,
			).toBeUndefined();
			expect(validation.spec).toBeDefined();

			// Verify zero node overlaps on the isometric plane
			const nodes = quote.spec.nodes;
			for (let i = 0; i < nodes.length; i += 1) {
				for (let j = i + 1; j < nodes.length; j += 1) {
					const a = nodes[i];
					const b = nodes[j];
					if (!a || !b) continue;
					const rectsA = computeNodeObstacleRects(computePrismGeometry(a), 2);
					const rectsB = computeNodeObstacleRects(computePrismGeometry(b), 2);
					for (const ra of rectsA) {
						for (const rb of rectsB) {
							expect(
								rectsIntersect(ra, rb),
								`nodes ${a.id} and ${b.id} overlap in ${stratId}`,
							).toBe(false);
						}
					}
				}
			}

			// Round-trip YAML export through Axon's YAML parser
			const yamlText = architectureToYaml(quote);
			const parsed = parseAxonSpec(yamlText);
			expect(parsed.error, `YAML round-trip error for ${stratId}`).toBeUndefined();
			expect(parsed.spec?.nodes.length).toBe(quote.spec.nodes.length);

			// Render static SVG cleanly
			const svg = renderStaticSvg(quote.spec, { theme: "dark" });
			expect(svg).toContain("<svg");
			expect(svg).toContain("</svg>");
		}

		// Comparison 4-stage spec must also validate and render to SVG
		const cmpValid = validateAxonSpec(plan.comparisonSpec);
		expect(cmpValid.error).toBeUndefined();
		expect(plan.comparisonSpec.stages.length).toBe(4);
		const cmpSvg = renderStaticSvg(plan.comparisonSpec);
		expect(cmpSvg).toContain("<svg");
	});

	it("renders <AxonArchitect /> via React SSR in both Spanish and English themes", () => {
		const esHtml = renderToStaticMarkup(
			createElement(AxonArchitect, {
				locale: "es",
				theme: "dark",
				initialCurrency: "MXN",
				initialDescription:
					"Sitio landing page editorial con formulario y blog",
			}),
		);
		expect(esHtml).toContain("Arquitecto de Infraestructura y Cotizador");
		expect(esHtml).toContain("Edge-Lean");
		expect(esHtml).toContain("VPS Sovereign");
		expect(esHtml).toContain("MX$");
		expect(esHtml).toContain("<svg");
		expect(esHtml).toContain('data-theme="dark"');

		const enHtml = renderToStaticMarkup(
			createElement(AxonArchitect, {
				locale: "en",
				theme: "light",
				initialStrategy: "self-hosted-vps",
			}),
		);
		expect(enHtml).toContain("Infrastructure Architect &amp; Cost Estimator");
		expect(enHtml).toContain("Hetzner");
		expect(enHtml).toContain("<svg");
	});

	it("ships standalone dist/architect.mjs and supports CLI `axon architect` & `axon quote`", () => {
		const archPath = resolve(distDir, "architect.mjs");
		const archDtsPath = resolve(distDir, "architect.d.ts");
		expect(existsSync(archPath)).toBe(true);
		expect(existsSync(archDtsPath)).toBe(true);
		expect(statSync(archPath).size).toBeLessThan(100 * 1024);

		const compareMd = execFileSync(
			process.execPath,
			[
				binPath,
				"architect",
				"Landing page con formulario y blog",
				"--compare",
			],
			{ encoding: "utf8" },
		);
		expect(compareMd).toContain("Vendor-Neutral Strategy Comparison");
		expect(compareMd).toContain("Edge-First & Lean");
		expect(compareMd).toContain("VPS Sovereign");

		const yamlOut = execFileSync(
			process.execPath,
			[
				binPath,
				"quote",
				"Plataforma SaaS con auth, Postgres y colas",
				"--strategy",
				"self-hosted-vps",
				"--format",
				"yaml",
			],
			{ encoding: "utf8" },
		);
		const parsed = parseAxonSpec(yamlOut);
		expect(parsed.error).toBeUndefined();
		expect(parsed.spec?.nodes.some((n) => n.title.includes("Hetzner"))).toBe(true);

		const svgOut = execFileSync(
			process.execPath,
			[
				binPath,
				"architect",
				"E-commerce headless con búsqueda",
				"--strategy",
				"edge-lean",
				"--format",
				"svg",
				"--theme",
				"dark",
			],
			{ encoding: "utf8" },
		);
		expect(svgOut).toContain("<svg");
		expect(svgOut).toContain("</svg>");
	});
});
