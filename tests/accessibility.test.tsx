import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	AxonMap,
	HEADLESS_MIGRATION_YAML,
	headlessMigrationSpec,
} from "../src/index.js";
import {
	formatNodeAnnouncement,
	formatStageAnnouncement,
} from "../src/renderPrimitives.js";

describe("Keyboard navigation & ARIA live announcements", () => {
	it("renders a focusable root container, keyboard-focusable visible nodes, and a visually-hidden aria-live polite region", () => {
		const stage1Html = renderToStaticMarkup(
			createElement(AxonMap, { spec: HEADLESS_MIGRATION_YAML }),
		);

		// Root map container is focusable for ArrowLeft / ArrowRight stage stepping
		expect(stage1Html).toContain('tabindex="0"');
		expect(stage1Html).toContain('aria-label="Headless Commerce Migration"');

		// Visually-hidden ARIA polite live region announces initial stage
		expect(stage1Html).toContain('class="axon-sr-only axon-live-region"');
		expect(stage1Html).toContain('role="status"');
		expect(stage1Html).toContain('aria-live="polite"');
		expect(stage1Html).toContain('aria-atomic="true"');
		expect(stage1Html).toContain(
			"Stage 1 of 4: 01 Legacy — Coupled monolith suffers from script bloat and redirect loops",
		);

		// Stage 2 announcement via initialStage
		const stage2Html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: HEADLESS_MIGRATION_YAML,
				initialStage: "edge-proxy",
			}),
		);
		expect(stage2Html).toContain(
			"Stage 2 of 4: 02 Edge Proxy — Introduce an edge proxy ahead of the monolith with zero downtime",
		);

		// Visible nodes have role="button", tabIndex="0", aria-label, and aria-pressed="false"
		expect(stage2Html).toContain(
			'class="axon-node-interactive" role="button" tabindex="0" aria-label="Edge Proxy — Smart Path Router" aria-pressed="false"',
		);
		expect(stage2Html).toContain(
			'aria-label="Headless SSR — Streaming React Edge (Standby)"',
		);

		// Hidden nodes in Stage 1 must NOT be tabbable
		const headlessHiddenIdx = stage1Html.indexOf(
			'data-status="hidden" data-node-id="headless"',
		);
		expect(headlessHiddenIdx).toBeGreaterThan(-1);
		const hiddenSlice = stage1Html.slice(
			headlessHiddenIdx,
			headlessHiddenIdx + 260,
		);
		expect(hiddenSlice).not.toContain('tabindex="0"');
	});

	it("formats concise stage and node announcements including status, metrics, and pinned state", () => {
		const stage = headlessMigrationSpec.stages[1];
		expect(formatStageAnnouncement(stage, 1, 4)).toBe(
			"Stage 2 of 4: 02 Edge Proxy — Introduce an edge proxy ahead of the monolith with zero downtime",
		);

		const edgeNode = headlessMigrationSpec.nodes.find((n) => n.id === "edge");
		expect(edgeNode).toBeDefined();
		if (edgeNode) {
			const focusedMsg = formatNodeAnnouncement(edgeNode, "active", false);
			expect(focusedMsg).toContain("Edge Proxy");
			expect(focusedMsg).toContain("PoPs: 310+ cities");
			expect(focusedMsg).not.toContain("Pinned");

			const pinnedMsg = formatNodeAnnouncement(edgeNode, "active", true);
			expect(pinnedMsg).toContain("Edge Proxy (Pinned)");
			expect(pinnedMsg).toContain("Overhead: < 3ms");

			const destroyedMsg = formatNodeAnnouncement(
				edgeNode,
				"destroyed",
				false,
			);
			expect(destroyedMsg).toContain("Edge Proxy (Decommissioned)");
		}
	});

	it("ships crisp :focus-visible outline and .axon-sr-only rules in axon.css", () => {
		const css = readFileSync(
			resolve(import.meta.dirname, "../src/axon.css"),
			"utf8",
		);
		expect(css).toContain(".axon-sr-only");
		expect(css).toContain(".axon-root:focus-visible");
		expect(css).toContain(".axon-node-interactive:focus-visible");
		expect(css).toContain(".axon-node-interactive:focus-visible .axon-ghost-footprint");
	});
});
