# Axon Roadmap

Planned milestones and incremental improvements for **[@roier/axon](https://github.com/roier/axon)** ([Live Playground](https://lab.roier.systems/axon) · [Engineering Story](https://blog.roier.systems/axon-declarative-isometric-architecture)).

> Every unchecked item below is scoped as a self-contained, testable deliverable that preserves Axon's clean Risograph visual craft, SSR safety, and zero CSS framework lock-in.

## CI, Schema & Developer Tooling

- [x] **Strongly-Typed TypeScript Builder API (`createAxonBuilder()` & `defineAxonSpec()`)** — Immutable fluent builder and `const`-parameter object helper that narrow `NodeIds`, `PipeIds`, and custom palette names at compile time with `@ts-expect-error` type tests.
- [x] **GitHub Actions CI (typecheck, build, SSR & Vitest)** — Add `.github/workflows/ci.yml` running `npm run typecheck`, `npm run build`, `npm test`, and an explicit SSR `renderToStaticMarkup` check across Node 20 and 22.
- [x] **JSON Schema for VS Code YAML/JSON autocomplete (`axon.schema.json`)** — Publish a strict JSON Schema covering `AxonSpec`, nodes, pipes, stages, palettes, and metrics, with `yaml-language-server` instructions and schema validation tests.
- [x] **CLI static SVG exporter (`npx @roier/axon render spec.yaml --out diagram.svg`)** — Add `bin/axon.mjs` to compile any YAML/JSON spec (and optional `--stage <id>`) into a standalone, self-styled SVG file for READMEs, RFCs, and slide decks.
- [x] **Bundle tree-shaking split (optional YAML parser entry)** — Export a JSON-only entry point (`@roier/axon/core`) so applications passing pre-parsed `AxonSpec` objects avoid bundling the `yaml` parser.
- [x] **Docker Compose architecture extractor (`npx @roier/axon from-compose` & `fromDockerCompose()`)** — Parse `docker-compose.yml` / `compose.yaml` (`services`, `depends_on`, `networks`, `ports`, `volumes`, `image`, `deploy.replicas`) to infer isometric node shapes (`cylinder` for DBs, `stack` for queues/brokers, `cluster` for replicas, `shard` for storage), auto-layout collision-free coordinates, map `networks` to `zones`, and emit a ready-to-edit `AxonSpec` YAML or standalone SVG.
- [x] **Vendor-neutral Infrastructure Architect & Cost Estimator (`@roier/axon/architect`, `<AxonArchitect />`, & `npx @roier/axon architect`)** — Describe any app in plain Spanish or English and automatically generate unbiased hosting & framework architectures across 4 real strategies (Edge-Lean, Modern PaaS, VPS Sovereign, Hyperscaler), with per-layer provider swapping, multi-currency infra + dev estimates, collision-free `AxonSpec` generation, and YAML/Markdown/SVG CLI exports.

## Accessibility, Themes & Interaction

- [x] **Dark & print theme presets + custom theme tokens (`theme="light" | "dark" | "print" | AxonThemeTokens`)** — Scoped CSS custom-property theme presets (`AXON_THEMES`) in `src/themes.ts` and `src/axon.css` with deep obsidian dark mode, monochrome print mode, and custom token overrides.
- [x] **Customizable animations (`animation` presets & timing tokens)** — Configurable `crisp | smooth | dramatic | none` presets, custom drop duration/stagger/distance, exponential ease-out curves, pipe packet speed, and spotlight dimming opacity wired via CSS custom properties with `prefers-reduced-motion` support.
- [x] **Keyboard navigation & ARIA live announcements for stages and nodes** — Support Left/Right arrow keys for stage stepping, Tab/Enter focus on isometric prisms with visible focus indicators, and an `aria-live="polite"` region announcing stage changes and node metrics.
- [ ] **Controlled stage prop & pausable walkthrough mode** — Support external controlled `stage` state, optional URL query/hash synchronization helper, and an `autoPlayMs` presentation loop that respects `prefers-reduced-motion`.
- [x] **Declarative isometric zone plates (`zones`)** — Support grouping nodes onto labeled isometric floor plates (e.g., Edge PoP, VPC, Availability Zone) rendered beneath the prism layer.
- [ ] **Real-time live events, telemetry widgets & API connectors (`createAxonLive()`)** — Add an imperative live controller (`pulse(pipeId, payload)`, `setNodeMetric()`, `setNodeState()`, live clock/uptime widgets) plus pluggable `connectSSE()`, `connectWebSocket()`, and `connectPolling()` adapters so external APIs and webhooks (e.g., incoming WhatsApp messages, payments, health checks) trigger real-time pipe pulses, live node badges, and optional `@roier/tono` sound events.

## Examples & Integration Guides

- [ ] **Kubernetes & Service Mesh example (`examples/kubernetes-mesh.yaml`)** — Add a multi-stage rolling deployment and canary failover architecture diagram exported from `src/examples.ts` with parser & render tests.
- [ ] **Event-Driven Payments & Saga example (`examples/event-payments.yaml`)** — Add an idempotent ledger, webhook fan-out, and DLQ replay architecture diagram with realistic stage KPIs.
- [ ] **Multi-Region CDN & Origin Failover example (`examples/multi-region-cdn.yaml`)** — Add an active-active geo-routing, origin shield, and regional failover architecture diagram.
- [ ] **Framework & docs integration guides (`guides/nextjs.md`, `guides/astro.md`, `guides/mdx-docs.md`)** — Document SSR setup in Next.js, Astro, and MDX documentation sites, plus pairing `onSoundEvent` with `@roier/tono`.

## Geometry Reliability & Releases

- [x] **Collision-free label placement, outer-rim redirect arcs & overlap regression tests (`v1.2.0`)** — Anchored redirect arcs to outer cube rim shoulders, added explicit AABB collision avoidance for pipe labels against prisms/badges/subtitles/siblings, and verified zero overlap across every stage of all built-in examples.
- [x] **Non-obstructing docked inspector, directional connect draw-in & periodic UDP data spheres (`v1.2.0`)** — Moved the node inspector outside the SVG canvas into a zero-CLS docked bar, added `from → to` draw-in animations with arrival chevrons, and shipped `transport: "udp" | "packet"` periodic datagram spheres.
- [x] **Visible foreground circular port sockets, 5 architectural shapes (`cube`, `cylinder`, `stack`, `shard`, `cluster`) & lifecycle animations (`legacyNodes`, `destroyedNodes`, `destroyEffect`) (`v1.3.0`)** — Mounted circular origin/destination sockets and directional arrival chevrons in a dedicated foreground SVG layer (`axon-ports-layer`), shipped 5 distinct Risograph silhouettes with `count` (2–4), and added `legacyNodes` deprecation hatching plus `destroyedNodes` shatter/collapse/dissolve animations leaving dashed ghost footprints.
- [x] **`CHANGELOG.md` & `v1.1.0` / `v1.2.0` / `v1.3.0` / `v1.4.0` releases** — Documented TypeScript Builder, themes, animations, collision-free routing, docked inspector, directional draw-in, UDP data-sphere transport, foreground port sockets, architectural shapes, lifecycle decommission animations, GitHub Actions CI, JSON Schema, CLI static SVG exporter, `@roier/axon/core` split, and keyboard/ARIA accessibility.
