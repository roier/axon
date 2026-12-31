# Changelog

All notable changes to **@roier/axon** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.14.0] — 2026-12-30

### Added
- **Smart Isometric Layout Compaction (`compactIsoNodes`, `AxonLayoutMode`)**:
  - Added `compactIsoNodes()` in [`src/geometry.ts`](./src/geometry.ts) and `layout?: "auto" | "compact" | "preserve"` on `AxonSpec` (validated in [`src/validate.ts`](./src/validate.ts) and documented in [`axon.schema.json`](./axon.schema.json)).
  - Automatically compacts overly-spread isometric node coordinates around their centroid when no explicit `viewBox` or concentric `rings` are set, dramatically reducing forced zoom-out while guaranteeing zero prism/badge/subtitle collisions and preserving relative topology, Painter's order, and pipe directions.

### Fixed
- **SVG Diagram Readability & Framing (`src/geometry.ts`, `src/renderPrimitives.ts`, `src/AxonMapCore.tsx`, `src/renderStaticSvg.ts`)**:
  - Tightened default `computeAutoViewBox()` padding (`116/96` -> `64/52`) and `computeStableViewBox()` expansion margin (`28` -> `18`), and bumped SVG typography sizes for node titles (`11.2–12.8px`), subtitles (`11.0px`), badges (`9.8px`), pipe labels (`10.0px`), and zone labels (`9.8px`) so diagrams stay crisp and readable in narrower article columns.
- **Bottom Node Inspector Dock Spacing & Long-Title Layout (`src/axon.css`, `src/AxonMapCore.tsx`)**:
  - Replaced the rigid desktop `height: 88px` clip on `.axon-inspector-dock` with smooth auto-measured height (`min-height: 84px`, `padding: 14px 16px`), fixed the `.axon-inspector-title-group` CSS cascade override, locked `.axon-inspector-title` against host-page `h4` styles, enabled clean flex-wrap on `.axon-inspector-row` for narrow columns, and expanded `.axon-inspector-details` to 3 lines so content never sits flush or clips against top/bottom borders.
- **Multi-Line Equal-Height Top Stepper Tabs (`src/axon.css`, `src/AxonMapCore.tsx`)**:
  - Wrapped stage tab labels in `.axon-step-btn-label` with balanced multi-line wrapping (`-webkit-line-clamp: 2`, `white-space: normal`, `text-wrap: balance`, `title={st.label}`) inside the stretched CSS grid rail so long stage names are never clipped on both edges while every sibling button and the sliding indicator maintain identical height.

## [1.13.1] — 2026-12-26

### Added
- **Framework & Docs Integration Guides (`guides/nextjs.md`, `guides/astro.md`, `guides/mdx-docs.md`)**:
  - Added [`guides/nextjs.md`](./guides/nextjs.md) covering Next.js App Router & RSC YAML parsing paired with `@roier/axon/core` client components, `next/font` CSS custom-property binding (`--axon-font-sans`, `--axon-font-mono`), zero-JS `renderStaticSvg()` Server Components, `syncUrl` query state, `@roier/axon/benchmark`, and `@roier/tono` audio controls.
  - Added [`guides/astro.md`](./guides/astro.md) covering zero-JS build-time SVG rendering (`AxonStatic.astro`), hydrated `@astrojs/react` islands (`client:visible` + `@roier/axon/core`), `@roier/axon/benchmark` islands, and both ESM and jsDelivr CDN `@roier/tono` pairing.
  - Added [`guides/mdx-docs.md`](./guides/mdx-docs.md) covering shared `<Axon />` / `<AxonBenchmark />` MDX wrappers for Fumadocs, Nextra, Docusaurus, and Starlight, strict TypeScript `createAxonTonoHandler()` mapping all 7 `AxonSoundEvent` hooks to `@roier/tono`, dark/print theme synchronization, and keyboard/ARIA checklists.
  - Added `tests/guides.test.ts` validating guide presence, live Roier Lab links, every documented `@roier/axon` subpath export and runtime symbol, and SSR rendering of documented patterns.
  - Added `"guides"` to `package.json` `"files"` so published npm/jsDelivr tarballs include the integration guides.

### Fixed
- **README `@roier/tono` Integration Example (`README.md`)**:
  - Updated Section 15 to use the real `@roier/tono` `play(...)` API across all 7 `AxonSoundEvent` triggers (`hover-tick`, `stage-drop`, `switch`, `zoom-in`, `zoom-out`, `packet-send`, `packet-arrive`) and linked the new framework guides.

## [1.13.0] — 2026-12-21

### Added
- **2D Editorial Flow Mode (`projection: "2d"`, `AxonMap2D`, `src/geometry2d.ts`)**:
  - Extended declarative schema (`src/types.ts`, `src/validate.ts`, `src/builder.ts`, `axon.schema.json`) with `AxonProjection = "iso" | "2d"`, `projection` on `AxonSpec` and `<AxonMap projection={...} />`, fluent `.projection("2d")` on `createAxonBuilder()`, `AxonNode.kind` (`"box" | "pill" | "milestone" | "emphasis"`), `AxonNode.lane`, `AxonZone.banner`, `AxonZone.legend`, `AxonPipe.curve` (`"orthogonal" | "elbow" | "arc" | "rework"`), and `AxonStage.caption`.
  - Built 2D Cartesian & orthogonal routing engine (`src/geometry2d.ts`) projecting both native 2D specs and existing isometric specs cleanly onto a collision-free 2D grid with `10px` rounded-corner Manhattan paths, SVG directional arrowheads, dotted `"rework"` return arcs, sweeping `"arc"` feedback loops, centered non-overlapping pill labels, swimlane alignment, zone banners, and tight balanced `viewBox` computation.
  - Built interactive `<AxonMap2D />` renderer (`src/AxonMap2D.tsx`, wired in `src/AxonMapCore.tsx` + `src/axon.css`) with calm editorial card framing, optional zone legend dots, circular Pause/Play button, `IntersectionObserver` + visibility-gated auto-play loop (`prefers-reduced-motion: reduce` safe), synchronized bottom caption strip (`aria-live="polite"`), manual stage scrubber tabs, stationary-hitbox node hover/click spotlight, and WCAG AA (`>= 4.5:1`) contrast across `light`, `dark`, and `print` themes.
  - Added full static 2D SVG export support in `renderStaticSvg()` (`src/renderStaticSvg.ts`) via `spec.projection === "2d"` or `{ projection: "2d" }`.
  - Added built-in 2D showcase example `examples/closed-loop-factory-2d.yaml` (`CLOSED_LOOP_FACTORY_2D_YAML`, `closedLoopFactory2dSpec`, `AXON_EXAMPLES` entry `id: "closed-loop-factory"`).
- **`<AxonBenchmark />` Racing Before/After Comparison Bars (`src/benchmark.ts`, `src/AxonBenchmark.tsx`, `@roier/axon/benchmark`)**:
  - Added declarative `AxonBenchmarkSpec` (`AxonBenchmarkSeries`, `AxonBenchmarkRow`, `AxonBenchmarkGroup`, `AxonBenchmarkProps`) and GPU-composited (`transform: scaleX(...)`, `cubic-bezier(0.16, 1, 0.3, 1)`) racing horizontal comparison bar component where faster candidate bars finish crisp and early while slower baseline bars complete later.
  - Supports translucent range-band tails (`candidateRangeEndPct`), `highlightText` solid accent emphasis, circular Pause/Play & Replay controls, `IntersectionObserver` gating, `prefers-reduced-motion: reduce` settled fallback, `tabular-nums`, semantic `<dl>` accessibility, `onSoundEvent` Tono hook, zero mobile overflow at `375px`, and WCAG AA `dark` / `light` / `print` themes.
  - Exported from `@roier/axon`, `@roier/axon/core`, and standalone lightweight subpath `@roier/axon/benchmark` (`dist/benchmark.mjs`).

## [1.12.0] — 2026-12-21

### Added
- **Ring Deployment Map Topology Primitive (`rings`, `AxonRing`, `AxonRingStageState`, `AxonRingStatus`)**:
  - Added first-class declarative concentric deployment ring schema across `src/types.ts`, `src/validate.ts`, `src/builder.ts` (`.ring()` on `createAxonBuilder()` + `rings` on `defineAxonSpec()`), `axon.schema.json`, `@roier/axon`, and `@roier/axon/core`.
  - Implemented true `2:1` isometric concentric ellipse projection (`projectRingEllipse()`, `buildIsoEllipsePath()`, `buildRingBandPath()`, `buildRingTrafficPaths()`, `computeRingGeometry()`, `resolveRingGeometries()`) in `src/geometry.ts`:
    - Annular floor bands using `fill-rule="evenodd"` so nested rings layer without muddy fills.
    - Non-degenerate traffic-split rim arcs and directional sector wedges cleanly handling `0%`, `1..99%`, and `100%`.
    - Collision-free staggered outer rim callout pills (`labelAngleDeg` override supported) and expanded `computeAutoViewBox()` / `computeStableViewBox()` so rings and pills never clip.
  - Added `.axon-rings-layer` rendering beneath pipes and prisms (ordered outermost-to-innermost) in both `<AxonMap />` (`src/AxonMapCore.tsx` + `src/axon.css`) and `renderStaticSvg()` (`src/renderStaticSvg.ts`), featuring WCAG AA (`>= 4.5:1`) dual-compartment status/traffic pills across `light`, `dark`, and `print` themes, exponential ease-out sonar & rollback cutback pulses (`prefers-reduced-motion: reduce` safe), stationary hover hitboxes, node spotlighting, keyboard accessibility, and docked inspector telemetry.
  - Added built-in 3-ring, 4-stage showcase example `examples/ring-deployment.yaml` (`RING_DEPLOYMENT_YAML`, `ringDeploymentSpec`, `AXON_EXAMPLES` entry `id: "ring-deployment"`).

## [1.11.0] — 2026-12-20

### Added
- **Kubernetes & Service Mesh Canary Rollout Example (`examples/kubernetes-mesh.yaml`, `KUBERNETES_MESH_YAML`, `kubernetesMeshSpec`)**:
  - Added a 4-stage Kubernetes + Istio service mesh architecture example (`01 Baseline v1.4`, `02 Canary 15%`, `03 Auto Failover`, `04 Rolling v1.5`) modeling weighted Envoy traffic shifting, Prometheus SLO probing, automatic circuit-breaker outlier failover, and zero-downtime v1.4 pod decommissioning.
  - Showcases nested `Kubernetes Cluster` (`plate`) and `Service Mesh` (`organic`) zone plates, `cluster`/`stack`/`cylinder`/`cube` shapes, `prometheus` and `postgres` brand palettes, `udp` telemetry pulses, `dangerNodes`, and `destroyedNodes`.
  - Exported `KUBERNETES_MESH_YAML` and `kubernetesMeshSpec` from `src/examples.ts` and `src/index.ts`, appended to `AXON_EXAMPLES`, and documented in `README.md`.
  - Expanded parser, JSON Schema Draft 2020-12 validation, geometry collision-free label placement, React SSR, and static SVG CLI tests.

## [1.10.0] — 2026-12-16

### Added
- **Real-Time Live Events, Telemetry Widgets & API Connectors (`src/live.ts`, `src/liveReact.ts`, `@roier/axon/live`)**:
  - Added strict TypeScript, zero-dependency, SSR-safe imperative live controller `createAxonLive<NodeIds, PipeIds>()` with `pulse(pipeId, payload)`, `setNodeMetric()`, `clearNodeMetric()`, `setNodeBadge()`, `setNodeState()`, `clearNode()`, `setWidget()`, `removeWidget()`, `setConnectionStatus()`, `applyEvent()`, `reset()`, and `destroy()`.
  - Added pluggable real-time transport adapters: `connectSSE()` (Server-Sent Events with named event listeners and custom parser/mapper), `connectWebSocket()` (WebSocket with exponential-backoff auto-reconnect, keepalive heartbeats, and `send()`), and `connectPolling()` (HTTP `fetch` or async fetcher polling with `pause()`, `resume()`, `trigger()`, visibility-aware throttling, and `stopOnError`), plus declarative `applyLiveEvent()` batch/event support.
  - Added React `useAxonLive()` hook and `<AxonMap live={...} liveWidgets={...} />` integration (`src/AxonMapCore.tsx`, `src/axon.css`):
    - On-demand `requestAnimationFrame` `<LivePipePulseLayer />` rendering traveling Risograph spheres/cubes along any active or dormant pipe route with arrival ripples and `packet-send` / `packet-arrive` `onSoundEvent` hooks (compatible with `@roier/tono` and `prefers-reduced-motion: reduce`).
    - Real-time node badge pills (`.axon-node-badge--live`), node status transitions (`active`, `standby`, `legacy`, `danger`, `destroyed`, `hidden`), and live docked inspector metrics.
    - Scoped `.axon-live-bar` telemetry strip featuring live connection status indicator, event pulse ticker, custom telemetry KPI widgets, tabular-nums uptime/event counter, and live clock widget across `light`, `dark`, and `print` themes.
  - Published zero-React, zero-YAML standalone subpath export `@roier/axon/live` (`dist/live.mjs` + `dist/live.d.ts`) alongside `@roier/axon` and `@roier/axon/core`.

## [1.9.0] — 2026-12-12

### Added
- **Controlled Stage Prop, URL Query/Hash Sync & Pausable Walkthrough Mode (`src/stageSync.ts`, `<AxonMap />`)**:
  - Added strict TypeScript URL synchronization helpers (`readStageFromUrl()`, `writeStageToUrl()`, `resolveStageUrlOptions()`) and React state hook (`useAxonStage()`) exported from both `@roier/axon` and `@roier/axon/core` supporting `?stage=<id>` query parameters, `#stage=<id>` hash parameters, bare `#<id>` hashes, `replaceState`/`pushState` history modes, and SSR safety.
  - Added `syncUrl?: boolean | AxonStageUrlOptions` on `<AxonMap />` for automatic mount hydration, stage URL updates, and browser Back/Forward (`popstate` / `hashchange`) synchronization.
  - Added pausable presentation walkthrough props on `<AxonMap />` (`autoPlayMs`, `autoPlayLoop`, `autoPlayPaused`, `defaultAutoPlayPaused`, `onAutoPlayChange`) with an accessible stationary-hitbox Play/Pause button inside `.axon-nav-group`, automatic pause during canvas hover or node pinning, and automatic suppression under `prefers-reduced-motion: reduce`.
  - Ensured external controlled `stage` prop updates cleanly reset zoom, pan, and stale node inspection state across transitions.

## [1.8.0] — 2026-12-08

### Added
- **Vendor-Neutral Infrastructure Architect & Cost Estimator (`@roier/axon/architect`, `<AxonArchitect />`, & CLI `axon architect` / `axon quote`)**:
  - Added strict TypeScript, zero-dependency, vendor-neutral architecture planning and quoting engine (`src/architect.ts` -> `dist/architect.{mjs,d.ts}`) supporting bilingual natural-language app descriptions (Spanish & English) across 8 archetypes (`landing`, `content-site`, `ecommerce`, `saas`, `api-backend`, `realtime-platform`, `ai-app`, `marketplace`), 14 architectural layers, and 35+ real-world provider options spanning **Edge-First & Lean** (Cloudflare Pages/Workers/D1/R2/Turso), **Modern PaaS** (Vercel, Netlify, Fly.io, Render/Railway, Neon, Supabase, Upstash, Clerk, Resend), **VPS Sovereign / Flat-Rate** (Hetzner + Coolify/Docker, self-hosted Postgres/Valkey/MinIO/BullMQ/Better Auth), and **Hyperscalers** (GCP Cloud Run/Cloud SQL, AWS ECS/RDS/CloudFront).
  - Generates collision-free multi-stage `AxonSpec` diagrams (`quoteArchitecture()`, `planArchitecture()`), 4-strategy side-by-side comparison diagrams, multi-currency quotes (`USD`, `MXN`, `EUR`), framework recommendations, honest trade-offs, and YAML / Markdown exports (`architectureToYaml()`, `formatQuoteMarkdown()`).
  - Added interactive `<AxonArchitect />` React component (`src/AxonArchitect.tsx` + scoped `.axon-architect*` styles in `src/axon.css`) supporting `locale="en" | "es"`, live natural-language description input, 4 strategy tabs with live monthly cost ranges, per-layer provider & framework swapping, comparison view toggle, and 1-click Copy YAML / Copy Markdown Quote — verified with `impeccable detect` (0 anti-patterns).
  - Extended `bin/axon.mjs` CLI with `axon architect "<description>"` and alias `axon quote "<description>"` supporting `--strategy`, `--scale`, `--currency`, `--compare`, `--format markdown|yaml|json|svg`, `--theme`, `--width`, and `--out`.

## [1.7.0] — 2026-12-06

### Added & Improved
- **Irregular Cumulus `cloud` & Freeform `organic` Zone Shapes (`AxonZoneShape = "plate" | "cloud" | "organic"`)**:
  - Redesigned `shape: "cloud"` in `src/geometry.ts` using a deterministic zone-ID PRNG over a smooth superellipse perimeter with uneven angular puff spans, varied cumulus billow amplitudes, and asymmetric Bézier handles — eliminating uniform boxy 4-corner scallops.
  - Added new `shape: "organic"` freeform contour built via a closed Catmull-Rom cubic Bézier spline over multi-harmonic modulated oblique perimeter points for smooth, hand-drawn irregular territory zones (supporting `dashed`, `solid`, `dotted`, and `fade` borders).
  - Updated all built-in examples (`headless-migration.yaml`, `edge-caching.yaml`, `event-checkout.json`) and `fromDockerCompose()` to showcase `plate`, `fade`, `cloud`, and `organic` zones naturally across examples.

## [1.6.2] — 2026-12-06

### Fixed
- **Balanced Top-Face Pad & Title Centering (`getTopFacePadAnchor()`, `getTopFaceTitleY()`)**:
  - When a non-cluster entity displays a top-face title alongside an overhead launch/landing dot (redirect arcs or UDP/packet launches), shifted the dot anchor upward (`cy - 8` on standard prisms) and paired it with `titleY = cy + 13` so there is ~7.9px of crisp vertical breathing space between the dot and the title letters while keeping the combined `[dot + gap + title]` composition vertically centered on the top diamond (`~24px` top and bottom margins).
  - Kept cluster and untitled entities anchored at the raw geometric top-face center `getTopFaceCenter()`.

## [1.6.1] — 2026-12-06

### Added
- **Default Technology Brand Palettes (`BRAND_PALETTES` & `inferBrandPalette()`)**:
  - Added 20 built-in Risograph 3-face brand palettes (`redis`, `rabbitmq`, `postgres`, `nginx`, `minio`, `kafka`, `redpanda`, `nats`, `valkey`, `mysql`, `mongodb`, `clickhouse`, `traefik`, `caddy`, `elastic`, `grafana`, `prometheus`, `memcached`, `supabase`, `cloudflare`) exported from `@roier/axon` and `@roier/axon/core`.
  - Differentiated iconic orange/red-orange services by default — **Redis** renders in fiery Redis red-orange (`#E6372C`) while **RabbitMQ** renders in warm tangerine orange (`#FF7A1A`), **PostgreSQL** in steel blue (`#4B7FA8`), **NGINX** in emerald green (`#009639`), and **MinIO** in ruby-magenta (`#D63653`).
  - Wired `inferBrandPalette()` into `fromDockerCompose()`, `resolvePalette()`, `validateAxonSpec()`, `createAxonBuilder()`, `defineAxonSpec()`, and `axon.schema.json`.

## [1.6.0] — 2026-12-06

### Added
- **Docker Compose Architecture Extractor (`fromDockerCompose()`, `fromDockerComposeToYaml()`, & `npx @roier/axon from-compose`)**:
  - Added strict TypeScript extractor in `src/compose.ts` (exported from `@roier/axon` and standalone zero-React `@roier/axon/compose` / `dist/compose.mjs`) parsing `docker-compose.yml` / `compose.yaml` (`services`, `depends_on` list and condition maps, `links`, `networks`, `ports`, `expose`, `volumes`, `image`, `deploy.replicas`, `scale`).
  - Automatically infers architectural isometric shapes (`cylinder` for databases and caches, `stack` for message brokers/queues/workers, `cluster` with replica `count` for scaled services, `shard` for object/vector/search storage, `cube` for gateways, frontends, APIs, and telemetry), Risograph palettes, service telemetry `metrics`, and protocol-aware `pipes`.
  - Computes cycle-safe topological layered `(x, y)` coordinates with network-contiguous ordering and a `computeNodeObstacleRects` collision-resolution pass guaranteeing zero overlap across prisms, badges, subtitles, and pipe labels.
  - Maps Compose `networks` to declarative isometric `zones` and generates multi-stage storytelling (`01 Full Stack`, `02 Compute & Edge`, `03 Data & State`) when compute and data/async tiers are both present.
  - Extended `bin/axon.mjs` CLI with `axon from-compose <docker-compose.yml|->` supporting `--out`, `--format yaml|json|svg`, `--theme`, `--width`, `--stage`, `--title`, `--subtitle`, `--no-zones`, and `--no-stages`.

## [1.5.0] — 2026-12-05

### Added
- **Declarative Isometric Zone Plates (`zones`)**:
  - Added `AxonZone` and `AxonZoneBorderStyle` (`"dashed" | "solid" | "dotted"`) on `AxonSpec.zones`, supporting `id`, `label`, optional `subtitle` (e.g. CIDR or region), `nodes`, `palette`, `color`, `borderStyle`, and `padding`.
  - Implemented `computeZonePlateGeometry()` and `resolveZonePlates()` in `src/geometry.ts` projecting exact 2:1 isometric floor parallelograms with subtle 3D plinth lips around grouped nodes, descending area depth sorting so nested zones (e.g. VPC enclosing Data Subnet) layer cleanly, and collision-free perimeter label pills that avoid all prisms, badges, subtitles, sibling zone labels, and pipe labels.
  - Updated `computeStableViewBox()` and `resolvePipeLabelPlacements()` in `src/renderPrimitives.ts` and `src/geometry.ts` so zone plates and their labels never clip or overlap pipe labels.
  - Added compile-time typed `.zone()` method on `createAxonBuilder()` and `zones` support on `defineAxonSpec()` (`src/builder.ts`), strict runtime validation in `src/validate.ts`, and `AxonZone` schema definitions in `axon.schema.json`.
  - Rendered `<g class="axon-zones-layer">` beneath `.axon-pipes-layer` and `.axon-nodes-layer` in both `<AxonMap />` (`src/AxonMapCore.tsx` + `src/axon.css`) and `renderStaticSvg()` (`src/renderStaticSvg.ts`), including spotlight dimming and inactive-stage muting across `light`, `dark`, and `print` themes.

## [1.4.1] — 2026-12-03

### Fixed
- **Perpendicular Face Stubs & Cylinder Side Entry (`src/geometry.ts`, `src/AxonMapCore.tsx`, `src/renderStaticSvg.ts`)**:
  - Enforced strictly perpendicular outgoing/incoming pipe stubs aligned with each isometric face normal so connections leave every face cleanly without skewed elbows.
  - Corrected side-face entry geometry for `cylinder` nodes so incoming and outgoing pipes anchor seamlessly to the curved cylinder wall.
- **Zero-Flicker Stage Reassembly & Top-Center UDP Arcs (`src/AxonMapCore.tsx`, `src/axon.css`)**:
  - Eliminated flicker when stepping backward/forward across decommissioned/restored nodes.
  - Anchored UDP / packet data-sphere arcs to top-center face attachment points for cleaner isometric readability.

## [1.4.0] — 2026-12-02

### Added
- **GitHub Actions CI & Strict JSON Schema (`axon.schema.json`)**:
  - Added `.github/workflows/ci.yml` verifying `npm run typecheck`, `npm run build`, `npm test`, Node SSR `renderToStaticMarkup` (full + `@roier/axon/core`), and CLI SVG export across Node `20` and `22`.
  - Published strict JSON Schema Draft 2020-12 at `axon.schema.json` (exported via `@roier/axon/schema` and included in npm `files`) covering `AxonSpec`, `nodes`, `pipes`, `stages`, `palettes`, `theme`, and `animation` for instant VS Code YAML/JSON autocomplete (`yaml-language-server`) with full schema validation tests across all 3 built-in examples.
- **CLI Static SVG Exporter (`bin/axon.mjs` & `renderStaticSvg`)**:
  - Added zero-extra-dependency standalone static SVG renderer (`src/renderStaticSvg.ts` -> `dist/renderStaticSvg.mjs`) and registered CLI binary `bin/axon.mjs` (`"bin": { "axon": "./bin/axon.mjs" }`) for `npx @roier/axon render spec.yaml --out diagram.svg`.
  - Supports `--out <file>`, `--stage <id|index>`, `--theme light|dark|print`, `--width <px>`, `--help`, and `--version`, producing self-contained SVGs with embedded theme styles, Risograph paper backdrop, all 5 shapes (`cube`, `cylinder`, `stack`, `shard`, `cluster`), dead-center front-face origin port dots, hidden rear-face entries, zero arrows, and collision-free pipe labels.
- **Bundle Tree-Shaking Split (`@roier/axon/core`)**:
  - Split pure spec validation (`src/validate.ts`), shared render primitives (`src/renderPrimitives.ts`), and zero-YAML `AxonMapCore` (`src/AxonMapCore.tsx`) so `@roier/axon/core` (`dist/core.mjs` + `dist/core.d.ts`) exports `AxonMap`, `createAxonBuilder`, `defineAxonSpec`, themes, animations, palettes, and geometry with **zero `yaml` parser code** — reducing raw bundle size from `403.2 KiB` (`dist/index.mjs`) to `158.3 KiB` (`dist/core.mjs`, ~61% smaller).
- **Keyboard Navigation & ARIA Live Announcements (`src/AxonMapCore.tsx`, `src/axon.css`)**:
  - Added `ArrowLeft` / `ArrowRight` (plus `Home` / `End`) keyboard stage stepping when the map container or its controls are focused, safely ignoring key events inside `<input>`, `<textarea>`, `<select>`, and `contentEditable` elements.
  - Enhanced keyboard-focusable isometric node groups (`tabIndex={0}`, `role="button"`, status-aware `aria-label`, `aria-pressed`) with crisp `:focus-visible` outlines across all 5 shapes and decommissioned ghost footprints, plus `Enter` / `Space` to pin/unpin inspection.
  - Added a visually-hidden `.axon-sr-only.axon-live-region` (`role="status"`, `aria-live="polite"`, `aria-atomic="true"`) announcing stage transitions (`"Stage 2 of 4: 02 Edge Proxy — ..."`) and focused/pinned node details and metrics.

## [1.3.1] — 2026-12-02

### Fixed
- **Dead-Center Visible Front-Face Origin Ports (`src/geometry.ts`, `src/AxonMap.tsx`)**:
  - Updated `computeCubePorts()` and `getVisiblePortSockets()` to compute the exact geometric center (`50%` horizontal, `50%` vertical) of all 4 vertical side faces (`nw`, `ne`, `se`, `sw`) across every architectural shape (`cube`, `cylinder`, `stack` middle wafer, `shard` middle slice, and `cluster` base plinth).
  - Mounted the circular origin port dot strictly at the dead-center of visible front faces (`se` / `sw`) in `.axon-ports-layer`, paired with per-node front-wall `<clipPath>` overlays and crisp paper casings so outgoing pipes emerge cleanly from the center of color-matched front walls.
- **Arrow-Free Incoming Pipes & Natural Rear-Face Perspective Occlusion**:
  - Removed all incoming arrowheads/chevrons (`.axon-pipe-arrow`) across every pipe type.
  - Pipes entering or exiting rear faces (`nw` / `ne`) route directly to the exact rear face center behind the top plane with zero floating rim dots or arrows, naturally tucking behind the isometric prism silhouette.
- **Face-Center Routing for UDP / Packet & Curved Redirect Pipes**:
  - Updated `selectPipePorts()` and `computePipeRoute()` so `udp` / `packet` spheres and `kind: "redirect"` arcs anchor strictly to exact face centers (`nw | ne | se | sw`) — never sharp diamond corners — while preserving zero-collision pipe label placement.
- **Zero-CLS + Smoothly Animated Inspector Dock (`src/AxonMap.tsx`, `src/axon.css`)**:
  - Locked `.axon-inspector-dock` to a consistent `88px` height on desktop (`>= 640px`) for `0.000` CLS across all node hover/click transitions, with a `ResizeObserver`-measured smooth height transition (`240ms cubic-bezier(0.16, 1, 0.3, 1)`) on narrow viewports and subtle content opacity fades respecting `prefers-reduced-motion: reduce`.

## [1.3.0] — 2026-12-02

### Added
- **Visible Foreground Circular Port Sockets (`axon-ports-layer` & `getVisiblePortSockets`)**:
  - Computed shape-aware visible surface attachment sockets (`nw`/`ne` on visible top-rim edges so they are never occluded behind blocks, and `se`/`sw` on visible front lower-wall rims so pipes emerge directly out of mounted sockets).
  - Rendered a dedicated foreground `<g className="axon-ports-layer">` after `<g className="axon-nodes-layer">` displaying high-contrast paper-backed origin (`from`) and destination (`to`) circular sockets, directional arrival chevrons, and foreground UDP arrival ripples — all inheriting smooth hover spotlight dimming.
  - Exported `getVisiblePortSockets`, `computeShapeMetrics`, `AxonPortSide`, `VisiblePortSockets`, and `PipePortSocket` from `src/geometry.ts`.
- **Node Lifecycle Animations (`legacyNodes`, `destroyedNodes`, `destroyEffect`, `destroyDurationMs`)**:
  - Added compile-time typed `legacyNodes` and `destroyedNodes` on `AxonStage`, `AxonBuilder.stage()`, `defineAxonSpec()`, and YAML/JSON parser validation.
  - Transitioning `active`/`danger` → `legacy` triggers a crisp `.axon-node--deprecating` settle animation, muted Risograph palette shift, and subtle diagonal ink hatch overlay on the top face.
  - Transitioning any visible node → `destroyed` triggers a configurable geometric decommission animation (`destroyEffect: "shatter" | "collapse" | "dissolve"`, default `"shatter"`, `560ms`, exponential ease-out) with 6 Risograph vector shards bursting outward and settling cleanly into a dashed `DECOMMISSIONED` ghost footprint on the isometric grid (respecting `prefers-reduced-motion: reduce` and `animation.enabled === false`, with clean drop-in restoration when stepping backward).
- **5 Architectural Isometric Shapes (`shape` & `count`)**:
  - Extended `AxonNode` with `shape?: "cube" | "cylinder" | "stack" | "shard" | "cluster"` (default `"cube"`) and `count?: 2 | 3 | 4` (default `3`).
  - Implemented museum-grade 3-tone Risograph SVG silhouettes for `cylinder` (curved lit/shaded wall + database platter grooves), `stack` (air-gapped stacked replica wafers with recessed shadows), `shard` (parallel vertical partition slices with crisp seams), and `cluster` (isometric plinth with raised sub-cubes and mesh traces), with shape-aware port sockets, obstacle rects, and auto-viewBox calculations.
- **Examples & Tests**:
  - Upgraded `headless-migration.yaml`, `edge-caching.yaml`, and `event-checkout.json` to showcase all 5 shapes, `legacyNodes` (Stage 3), and `destroyedNodes` (Stage 4).
  - Expanded Vitest suite to 36 tests plus strict `@ts-expect-error` compile-time checks for `shape`, `count`, `destroyEffect`, `legacyNodes`, and `destroyedNodes`.

## [1.2.0] — 2026-12-02

### Added
- **Periodic UDP / Packet Data-Sphere Transport Mode (`transport: "udp" | "packet"`)**:
  - Extended `AxonPipe` across TypeScript types, YAML/JSON parser, `createAxonBuilder()`, `defineAxonSpec()`, and SVG renderer with `transport?: "tcp" | "udp" | "stream" | "packet"`, `packetIntervalMs`, `packetDurationMs`, `packetCount` (1–4 staggered spheres per burst), and `packetColor`.
  - Renders lightweight dotted guide routes with periodic Risograph data spheres (`<animateMotion>` + synchronized destination arrival pulse rings) and automatic static dot fallback under `prefers-reduced-motion: reduce` or `animation={{ enabled: false }}`.
- **Directional Pipe Connect Draw-In & Arrival Chevrons**:
  - Newly active pipes smoothly draw in from `from` → `to` (`pathLength="100"`, `--axon-connect-duration`, exponential ease-out) on initial mount and stage transitions before handing off into continuous directional TCP streams or periodic UDP spheres, accompanied by a crisp directional arrival chevron at the destination port.
  - Added `connectDurationMs` to `AxonAnimationConfig` and `--axon-connect-duration` CSS variable.
- **Collision-Free Pipe & Label Placement Engine (`src/geometry.ts`)**:
  - Exported `resolvePipeLabelPlacements`, `computeNodeObstacleRects`, `getOuterRimPorts`, `samplePipeRoute`, `estimatePipeLabelSize`, `expandViewBoxForRects`, and `rectsIntersect`.
  - Automatically checks every pipe label against all visible node prisms, badges, subtitles, and sibling labels to guarantee zero overlap across every stage.

### Fixed
- **Zero Cube / Label Overlap on Redirect Arcs**:
  - Redirect arcs now anchor strictly to outer cube rim shoulder ports (never to the center of the top face) and choose the clearest outward arch around intermediate cubes.
- **Non-Obstructing Docked Inspector Bar (0 CLS)**:
  - Moved the node inspector strictly outside `.axon-viewport` into a dedicated fixed-height docked bar between the SVG canvas and the narrative footer so hovering or clicking any cube never covers a single pixel of the diagram and causes zero layout shift.
- **Built-In Examples & Regression Coverage**:
  - Updated `headless-migration.yaml`, `edge-caching.yaml`, and `event-checkout.json` to demonstrate both persistent TCP streams and periodic UDP data spheres.
  - Expanded Vitest coverage to 32 tests including zero-collision geometry assertions across all stages of all built-in specs.

## [1.1.0] — 2026-12-02

### Added
- **Strongly-Typed TypeScript Builder API (`src/builder.ts`)**:
  - `createAxonBuilder()` immutable fluent builder (`.meta()`, `.palette()`, `.node()`, `.pipe()`, `.stage()`, `.build()`) that narrows literal unions on every call so invalid node IDs in pipes/stages, unknown pipe IDs in stages, or unregistered custom palettes fail at TypeScript compile time with instant IDE autocomplete.
  - `defineAxonSpec()` declarative object-literal helper using TypeScript `const` type parameters and `NoInfer` for zero-guesswork inline spec authoring.
- **Built-In Themes & Custom Theme Tokens (`src/themes.ts`)**:
  - Added `theme?: "light" | "dark" | "print" | Partial<AxonThemeTokens>` support on both `AxonSpec` (YAML/JSON/TS) and `<AxonMap theme={...} />` prop.
  - Exported `AXON_THEMES` (`light` warm Risograph `#FFF9D9`, `dark` deep obsidian `#12151C` with crisp luminous ink strokes, `print` high-contrast monochrome editorial), `BUILT_IN_THEME_NAMES`, `THEME_TOKEN_KEYS`, `isBuiltInTheme`, and `resolveTheme`.
- **Customizable Animations (`src/animations.ts`)**:
  - Added `AxonAnimationConfig` (`enabled`, `preset`, `dropDurationMs`, `dropStaggerMs`, `dropDistancePx`, `easing`, `pipeFlowSpeedSec`, `spotlightDimOpacity`) on both `AxonSpec` and `<AxonMap animation={...} />` prop.
  - Exported `AXON_ANIMATION_PRESETS` (`crisp`, `smooth`, `dramatic`, `none`), `BUILT_IN_ANIMATION_PRESETS`, `isAnimationPreset`, `resolveAnimationConfig`, and `getAnimationCssVars`.
  - Wired scoped CSS custom properties (`--axon-drop-duration`, `--axon-drop-distance`, `--axon-easing`, `--axon-pipe-speed`, `--axon-spotlight-dim`) into `src/axon.css` with exponential ease-out curves and automatic `prefers-reduced-motion: reduce` support.
- **Tests & Compile-Time Type Verification**:
  - Added `tsconfig.typecheck.json` so `npm run typecheck` enforces `@ts-expect-error` compile-time type tests across `tests/`.
  - Added `tests/builder.test.ts` and `tests/themes-animations.test.tsx` (27 total Vitest unit, SSR, and parser tests).

## [1.0.0] — 2026-12-01

### Added
- Initial public release of **@roier/axon**: declarative YAML & JSON interactive isometric architecture storyteller for React.
- 2:1 isometric prism projection, Painter's algorithm depth sorting, auto-computed SVG `viewBox`, orthogonal rounded pipes, and elevated curved redirect arcs.
- 8 built-in Risograph 3-face shading palettes (`vermilion`, `cobalt`, `emerald`, `plum`, `amber`, `ink`, `danger`, `standby`) plus custom palette overrides.
- Step-by-step storytelling controls, hover/click spotlight with stationary hitboxes, docked inspector card, pan & zoom, and semantic `onSoundEvent` audio hook.
- Three built-in examples (`headless-migration.yaml`, `edge-caching.yaml`, `event-checkout.json`).
