import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	AXON_EXAMPLES,
	AxonMap,
	EDGE_CACHING_YAML,
	EVENT_CHECKOUT_JSON,
	HEADLESS_MIGRATION_YAML,
} from "../src/index.js";

describe("AxonMap React SSR rendering", () => {
	it("renders all 3 built-in example specs cleanly via renderToStaticMarkup", () => {
		for (const example of AXON_EXAMPLES) {
			const html = renderToStaticMarkup(
				createElement(AxonMap, { spec: example.spec }),
			);

			expect(html).toContain("<svg");
			expect(html).toContain(example.spec.title);
			expect(html).toContain(example.spec.stages[0].headline);
			expect(html).toContain('role="tablist"');
			expect(html).toContain("100%");

			// Every node prism is present in the SVG layer
			for (const node of example.spec.nodes) {
				expect(html).toContain(`data-node-id="${node.id}"`);
				expect(html).toContain(node.title);
			}

			// Every stage tab is rendered
			for (const stage of example.spec.stages) {
				expect(html).toContain(stage.label);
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
});
