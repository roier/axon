# Axon Roadmap

Planned milestones and incremental improvements for **[@roier/axon](https://github.com/roier/axon)** ([Live Playground](https://lab.roier.systems/axon) · [Engineering Story](https://blog.roier.systems/axon-declarative-isometric-architecture)).

> Every unchecked item below is scoped as a self-contained, testable deliverable that preserves Axon's clean Risograph visual craft, SSR safety, and zero CSS framework lock-in.

## CI, Schema & Developer Tooling

- [ ] **GitHub Actions CI (typecheck, build, SSR & Vitest)** — Add `.github/workflows/ci.yml` running `npm run typecheck`, `npm run build`, `npm test`, and an explicit SSR `renderToStaticMarkup` check across Node 20 and 22.
- [ ] **JSON Schema for VS Code YAML/JSON autocomplete (`axon.schema.json`)** — Publish a strict JSON Schema covering `AxonSpec`, nodes, pipes, stages, palettes, and metrics, with `yaml-language-server` instructions and schema validation tests.
- [ ] **CLI static SVG exporter (`npx @roier/axon render spec.yaml --out diagram.svg`)** — Add `bin/axon.mjs` to compile any YAML/JSON spec (and optional `--stage <id>`) into a standalone, self-styled SVG file for READMEs, RFCs, and slide decks.
- [ ] **Bundle tree-shaking split (optional YAML parser entry)** — Export a JSON-only entry point (`@roier/axon/core`) so applications passing pre-parsed `AxonSpec` objects avoid bundling the `yaml` parser.

## Accessibility, Themes & Interaction

- [ ] **Dark & print theme presets (`theme="light" | "dark" | "print"`)** — Add scoped CSS custom-property theme presets in `src/axon.css` with high-contrast dark surfaces and monochrome/print-safe strokes.
- [ ] **Keyboard navigation & ARIA live announcements for stages and nodes** — Support Left/Right arrow keys for stage stepping, Tab/Enter focus on isometric prisms with visible focus indicators, and an `aria-live="polite"` region announcing stage changes and node metrics.
- [ ] **Controlled stage prop & pausable walkthrough mode** — Support external controlled `stage` state, optional URL query/hash synchronization helper, and an `autoPlayMs` presentation loop that respects `prefers-reduced-motion`.
- [ ] **Declarative isometric zone plates (`zones`)** — Support grouping nodes onto labeled isometric floor plates (e.g., Edge PoP, VPC, Availability Zone) rendered beneath the prism layer.

## Examples & Integration Guides

- [ ] **Kubernetes & Service Mesh example (`examples/kubernetes-mesh.yaml`)** — Add a multi-stage rolling deployment and canary failover architecture diagram exported from `src/examples.ts` with parser & render tests.
- [ ] **Event-Driven Payments & Saga example (`examples/event-payments.yaml`)** — Add an idempotent ledger, webhook fan-out, and DLQ replay architecture diagram with realistic stage KPIs.
- [ ] **Multi-Region CDN & Origin Failover example (`examples/multi-region-cdn.yaml`)** — Add an active-active geo-routing, origin shield, and regional failover architecture diagram.
- [ ] **Framework & docs integration guides (`guides/nextjs.md`, `guides/astro.md`, `guides/mdx-docs.md`)** — Document SSR setup in Next.js, Astro, and MDX documentation sites, plus pairing `onSoundEvent` with `@roier/tono`.

## Geometry Reliability & Releases

- [ ] **Auto-layout overlap & label-clipping regression tests** — Expand `tests/geometry.test.ts` to test dense grids, negative coordinates, long pipe labels, and tight `viewBox` framing across wide and tall aspect ratios.
- [ ] **`CHANGELOG.md` & `v1.1.0` release** — Add `CHANGELOG.md`, update `README.md` with CLI/schema/theme docs, verify `npm run prepublishOnly`, and tag `v1.1.0`.
