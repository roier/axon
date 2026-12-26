<p align="center">
  <img src="./assets/banner.svg" alt="Axon — Declarative JSON/YAML Interactive Isometric Architecture Storyteller" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/roier/axon/actions/workflows/ci.yml"><img src="https://github.com/roier/axon/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

<p align="center">
  <a href="https://lab.roier.systems/axon"><strong>Live Interactive Playground</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="https://blog.roier.systems/axon-declarative-isometric-architecture"><strong>How It Was Built (Engineering Story)</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="https://lab.roier.systems"><strong>Full Roier Lab Suite</strong></a>
</p>

# Axon

**Declarative JSON / YAML → Interactive Isometric Architecture Storyteller** for React & the web.

Write clean architecture diagrams in YAML or JSON, step through migrations and failure modes stage-by-stage, and render tactile **Risograph 3-face isometric prisms** with animated directional pipes, curved redirect arcs, hover spotlight inspection, and pan/zoom — zero CSS framework lock-in.

> Try the live YAML/JSON playground at **[lab.roier.systems/axon](https://lab.roier.systems/axon)** or read the engineering deep dive: **[How Axon Was Built](https://blog.roier.systems/axon-declarative-isometric-architecture)**.

---

## Features

- **2D Editorial Flow Mode (`projection: "2d"`)** — Render any native 2D spec or toggle any existing isometric spec into a crisp 2D editorial schematic with rounded-corner orthogonal routing, dotted `rework` return loops, swimlane labels (`agent 1`, `agent 2`), zone banners & legend dots, viewport-gated auto-play with circular Pause/Play controls, synchronized bottom caption strip, and static 2D SVG export (`renderStaticSvg(..., { projection: "2d" })`).
- **Racing Before/After Comparison Bars (`<AxonBenchmark />` & `@roier/axon/benchmark`)** — GPU-composited (`transform: scaleX(...)`) horizontal benchmark bars with proportional exponential ease-out timing, optional translucent range tails, Pause/Play & Replay controls, `IntersectionObserver` gating, `tabular-nums`, and WCAG AA `dark`, `light`, and `print` themes.
- **Declarative YAML + JSON Schema** — Author nodes on a simple 2D `(x, y)` grid; Axon projects everything onto a true `2:1` isometric plane (or clean 2D editorial grid), sorts prisms back-to-front, and auto-computes a tight SVG `viewBox`.
- **Strongly-Typed TypeScript Builder (`createAxonBuilder` & `defineAxonSpec`)** — Zero prop guessing: node IDs, pipe IDs, and custom palette names narrow into TypeScript literal unions so typos in `from`, `to`, `activeNodes`, or `activePipes` fail at compile time with instant IDE autocomplete.
- **Built-In Themes & Custom Tokens** — Switch seamlessly between `light` (warm Risograph `#FFF9D9`), `dark` (deep obsidian `#12151C` with crisp luminous ink strokes), `print` (high-contrast monochrome editorial), or pass custom `AxonThemeTokens`.
- **Customizable Animations** — Configure `crisp`, `smooth`, `dramatic`, or `none` motion presets plus drop duration, stagger, distance, exponential ease-out curves, pipe packet speed, and spotlight dimming opacity — always honoring `prefers-reduced-motion`.
- **Architectural Isometric Shapes (`shape` & `count`)** — Model real infrastructure visually with 5 Risograph silhouettes: `cube` (services/gateways), `cylinder` (databases/storage), `stack` (2–4 auto-scaled replica wafers), `shard` (2–4 partitioned slices), and `cluster` (2–4 raised PoP/mesh sub-cubes on a plinth).
- **Declarative Isometric Zone Plates (`zones`)** — Group nodes onto labeled 2:1 isometric floor plates (`Edge PoP`, `Production VPC`, `Availability Zone`) with 3D Risograph plinth lips, `dashed | solid | dotted` borders, descending-area nesting, and collision-free perimeter labels rendered beneath pipes and prisms.
- **Concentric Ring Deployment Maps (`rings`)** — Visualize progressive delivery and Blue-Green Ring Deployments (`Ring 0 Canary → Ring 1 Early Adopters → Ring 2 GA Fleet → Instant Rollback`) with true 2:1 isometric annular bands (`fill-rule="evenodd"`), `0–100%` traffic-split rim arcs & directional sector wedges, sonar/cutback pulse motion, non-overlapping rim pills, and interactive hover/click ring spotlighting.
- **Dead-Center Front-Face Ports & Perspective Rear Entries** — Outgoing pipes on visible front walls (`se` / `sw`) mount onto a crisp circular origin socket dead-center on the face (adapted to `cube`, `cylinder`, `stack` middle wafer, `shard` middle slice, and `cluster` base plinth), while rear-face (`nw` / `ne`) entries tuck cleanly behind the isometric silhouette with zero arrowheads or floating rim dots.
- **Node Lifecycle Animations (`legacyNodes` & `destroyedNodes`)** — Transition services into `legacyNodes` (smooth muted Risograph settle + subtle diagonal top-face hatch) or decommission them via `destroyedNodes` with configurable `destroyEffect` (`shatter`, `collapse`, or `dissolve`) that leaves behind a clean dashed `DECOMMISSIONED` ghost footprint on the isometric grid.
- **Risograph 3-Face Shading** — 8 curated printmaking palettes (`vermilion`, `cobalt`, `emerald`, `plum`, `amber`, `ink`, `danger`, `standby`) plus per-spec custom palette overrides.
- **Step-by-Step Architecture Storytelling** — Transition between stages with subtle drop-in animations, standby/danger palette shifts, directional `from → to` pipe draw-in, persistent TCP streams, periodic UDP data spheres, face-center curved redirect arcs, and stage KPI strips.
- **Zero-Overlap Routing & Collision-Free Labels** — Curved redirect arcs and UDP data spheres route strictly from face center to face center (never sharp diamond corners) and a bounding-box collision pass keeps every pipe label clear of all prisms, badges, subtitles, and sibling labels.
- **Non-Obstructing Docked Inspector & Stationary Hitboxes** — Hovering or clicking any node spotlights connected edges and updates a dedicated zero-CLS docked inspector bar below the canvas — never covering a single pixel of the SVG diagram.
- **Pan, Zoom, Keyboard Navigation & ARIA Live Announcements** — Smooth zoom toolbar (`-` / `100%` / `+`), drag-to-pan, `Cmd/Ctrl + Scroll`, double-click zoom, `ArrowLeft` / `ArrowRight` stage stepping when focused, keyboard-focusable isometric nodes (`Tab` + `Enter` / `Space` to pin/unpin inspection with visible `:focus-visible` outlines), `Escape` to reset, and a visually-hidden `aria-live="polite"` region announcing stage changes and node metrics.
- **Controlled Stage, URL Sync & Pausable Walkthrough (`autoPlayMs`, `syncUrl`, `useAxonStage`)** — Drive `<AxonMap stage={...} />` from external state, sync the active stage to `?stage=<id>` or `#stage=<id>` with Back/Forward support, or run an accessible `autoPlayMs` presentation loop with Play/Pause controls that pauses on hover/pin and respects `prefers-reduced-motion`.
- **CLI Static SVG Exporter (`npx @roier/axon render`)** — Compile any YAML or JSON spec into a standalone, self-styled `<svg>` file for READMEs, RFCs, and slide decks (`--stage`, `--theme`, `--width`, `--out`).
- **Docker Compose Extractor (`npx @roier/axon from-compose`)** — Convert any `docker-compose.yml` / `compose.yaml` into a collision-free isometric `AxonSpec` YAML or standalone SVG with inferred shapes (`cylinder`, `stack`, `cluster`, `shard`), network `zones`, and multi-stage storytelling.
- **Vendor-Neutral Infrastructure Architect & Quoter (`<AxonArchitect />`, `@roier/axon/architect`, & `npx @roier/axon architect`)** — Describe any app in plain English or Spanish (landing page, headless e-commerce, complex SaaS, AI app) and let Axon design the isometric architecture with **zero AWS/GCP bias** — comparing Edge-Lean (Cloudflare/Turso), Modern PaaS (Vercel/Fly/Neon/Supabase), VPS Sovereign (Hetzner/Coolify/Docker), and Hyperscaler (GCP/AWS) options side-by-side with live per-layer provider & framework swapping and monthly/dev cost quotes.
- **JSON Schema for VS Code Autocomplete (`axon.schema.json`)** — Draft 2020-12 JSON Schema exported via `@roier/axon/schema` for instant YAML/JSON IntelliSense via `yaml-language-server`.
- **Tree-Shaken Core Entry (`@roier/axon/core`)** — Import `AxonMap`, `createAxonBuilder`, `defineAxonSpec`, themes, animations, palettes, and geometry **without bundling the `yaml` parser** (saving 240+ KiB raw).
- **Real-Time Live Events, Telemetry Widgets & API Connectors (`createAxonLive()`)** — Stream live webhook/API traffic onto any diagram with `pulse()`, `setNodeMetric()`, `setNodeBadge()`, `setNodeState()`, live clock/uptime/KPI widgets, and pluggable `connectSSE()`, `connectWebSocket()`, and `connectPolling()` adapters (also available zero-React via `@roier/axon/live`).
- **Optional Tactile Audio Hook** — Emits semantic sound events (`hover-tick`, `stage-drop`, `switch`, `zoom-in`, `zoom-out`, `packet-send`, `packet-arrive`) that plug directly into Web Audio engines like **Tono**.
- **Standalone & SSR-Safe** — Self-contained `dist/axon.css` with scoped `.axon-*` classes, `prefers-reduced-motion` support, and unique React `useId()` SVG definitions.

---

## Install

```bash
npm install @roier/axon
```

---

## Quick Start

### 1. Define your architecture in YAML (or JSON)

```yaml
title: Headless Commerce Migration
subtitle: Strangler-fig transition to 100/100 Edge SSR
nodes:
  - id: shoppers
    title: Global Shoppers
    badge: ENTRY
    palette: cobalt
    x: 0
    y: 0
  - id: edge
    title: Edge Proxy
    subtitle: Smart Path Router
    badge: EDGE POP
    palette: vermilion
    x: 1.5
    y: -0.7
    details: Splits traffic cleanly by route with < 3ms overhead.
    metrics:
      PoPs: 310+ cities
      Overhead: < 3ms
  - id: monolith
    title: Legacy Monolith
    badge: LEGACY
    palette: ink
    x: 1.5
    y: 0.9
  - id: core
    title: Commerce Core
    badge: GRAPHQL
    palette: emerald
    x: 3
    y: 0.1
pipes:
  - id: to-monolith
    from: shoppers
    to: monolith
    label: 100% Legacy
    kind: flow
    color: "#C8281D"
  - id: to-edge
    from: shoppers
    to: edge
    label: Anycast
    kind: flow
  - id: edge-core
    from: edge
    to: core
    label: SSR Stream
    kind: sync
  - id: cutover
    from: monolith
    to: edge
    label: 301 Cutover
    kind: redirect
stages:
  - id: legacy
    label: 01 Legacy
    headline: Coupled monolith slows mobile checkout
    summary: All traffic hits the uncached legacy storefront directly.
    activeNodes: [shoppers, core]
    dangerNodes: [monolith]
    activePipes: [to-monolith]
    metrics:
      - label: Mobile LCP
        value: 4.8s
        tone: warn
  - id: headless
    label: 02 Edge SSR
    headline: Traffic streams through Edge Proxy at 100/100 Lighthouse
    summary: Legacy routes move to standby while 301 redirects consolidate SEO equity.
    activeNodes: [shoppers, edge, core]
    standbyNodes: [monolith]
    activePipes: [to-edge, edge-core, cutover]
    metrics:
      - label: Mobile LCP
        value: 0.9s
        tone: good
```

### 2. Render in React

```tsx
import { AxonMap, HEADLESS_MIGRATION_YAML } from "@roier/axon";
import "@roier/axon/axon.css";

export function ArchitectureDiagram() {
  return (
    <AxonMap
      spec={HEADLESS_MIGRATION_YAML}
      initialStage="legacy"
      onStageChange={(stageId, index) => {
        console.log("Active stage:", stageId, index);
      }}
    />
  );
}
```

### 3. Strongly-Typed TypeScript Builder API (Zero Prop Guessing)

Author diagrams directly in TypeScript with full compile-time validation and IDE autocomplete for **node IDs**, **pipe IDs**, **custom palettes**, **themes**, and **animations**.

#### Fluent Immutable Builder (`createAxonBuilder`)

```ts
import { createAxonBuilder } from "@roier/axon";

export const edgePipelineSpec = createAxonBuilder()
  .meta({
    title: "Edge Commerce Pipeline",
    subtitle: "Compile-time validated topology",
    theme: "dark",
    animation: { preset: "crisp", dropDurationMs: 420, pipeFlowSpeedSec: 1.4 },
  })
  // Registers "ocean" into the TypeScript palette union
  .palette("ocean", {
    top: "#E0F7FA",
    left: "#80DEEA",
    right: "#006064",
    titleColor: "#004D40",
    tagBg: "#004D40",
    tagText: "#FFF9D9",
  })
  // Every .node() narrows the NodeIds literal union
  .node({ id: "shoppers", title: "Shoppers", palette: "ocean", x: 0, y: 0 })
  .node({ id: "edge", title: "Edge Proxy", palette: "vermilion", x: 1.5, y: 0 })
  .node({ id: "origin", title: "Origin Core", palette: "emerald", x: 3, y: 0 })
  // `from` and `to` ONLY accept "shoppers" | "edge" | "origin" (typo = TS error!)
  .pipe({ id: "to-edge", from: "shoppers", to: "edge", label: "Anycast" })
  .pipe({ id: "to-origin", from: "edge", to: "origin", kind: "sync" })
  // `activeNodes` / `standbyNodes` / `dangerNodes` ONLY accept registered NodeIds
  // `activePipes` ONLY accepts "to-edge" | "to-origin"
  .stage({
    id: "live",
    label: "01 Edge Hit",
    headline: "Sub-20ms edge responses",
    summary: "Shoppers terminate at the nearest edge PoP.",
    activeNodes: ["shoppers", "edge"],
    standbyNodes: ["origin"],
    activePipes: ["to-edge"],
  })
  .build();
```

#### Declarative Object Helper (`defineAxonSpec`)

Prefer a single object literal? `defineAxonSpec()` uses TypeScript `const` type parameters to infer node IDs, pipe IDs, and custom palettes automatically:

```ts
import { defineAxonSpec } from "@roier/axon";

export const meshSpec = defineAxonSpec({
  title: "Service Mesh",
  theme: "print",
  nodes: [
    { id: "ingress", title: "Ingress", palette: "cobalt", x: 0, y: 0 },
    { id: "worker", title: "Worker", palette: "emerald", x: 1.5, y: 0 },
  ],
  pipes: [
    { id: "mtls", from: "ingress", to: "worker", label: "mTLS" },
  ],
  stages: [
    {
      id: "steady",
      label: "01 Steady",
      headline: "Zero-trust mesh routing",
      summary: "All east-west traffic is authenticated.",
      activeNodes: ["ingress", "worker"],
      activePipes: ["mtls"],
    },
  ],
});
```

---

### 4. Themes (`light`, `dark`, `print` & Custom Tokens)

Set `theme` either in your `AxonSpec` (YAML, JSON, or TypeScript) or directly on `<AxonMap theme={...} />` (the component prop overrides `spec.theme`):

```tsx
import { AxonMap, headlessMigrationSpec, type AxonThemeTokens } from "@roier/axon";
import "@roier/axon/axon.css";

// Built-in presets: "light" | "dark" | "print"
<AxonMap spec={headlessMigrationSpec} theme="dark" />;
<AxonMap spec={headlessMigrationSpec} theme="print" />;

// Or pass custom scoped CSS theme tokens
const midnightBlueprint: AxonThemeTokens = {
  paper: "#0D1117",
  ink: "#E6EDF3",
  inkMuted: "#8B949E",
  grid: "#38BDF8",
  surface: "#161B22",
  border: "rgba(230, 237, 243, 0.2)",
  accent: "#38BDF8",
  shadow: "rgba(1, 4, 9, 0.7)",
};

<AxonMap spec={headlessMigrationSpec} theme={midnightBlueprint} />;
```

---

### 5. Customizable Animations & Pipe Transport (`tcp` vs `udp`)

Fine-tune prism drop-in motion, directional pipe connect draw-in (`connectDurationMs`), pipe packet flow speed, and spotlight dimming on either `spec.animation` or `<AxonMap animation={...} />`. All presets use exponential ease-out curves (never bounce) and automatically yield to `prefers-reduced-motion: reduce`.

Pipes support two transport modes:
- **`tcp` / `stream` *(default)*** — Persistent directional dashed stream with `from → to` connect draw-in and clean arrow-free perspective entry.
- **`udp` / `packet`** — Lightweight dotted guide route that periodically fires Risograph data spheres (`packetIntervalMs`, `packetDurationMs`, `packetCount` 1–4, `packetColor`) from `from → to` with a destination arrival pulse (and a static midpoint indicator under `prefers-reduced-motion: reduce`).

```yaml
pipes:
  - id: rum-pulse
    from: headless
    to: edge
    label: RUM Pulse
    kind: redirect
    transport: udp          # "tcp" | "udp" | "stream" | "packet"
    packetIntervalMs: 2000  # launch cadence in ms (default: 2200)
    packetDurationMs: 950   # travel duration in ms (default: 1100)
    packetCount: 2          # 1–4 staggered spheres per burst (default: 1)
    packetColor: "#FE5226"  # optional custom sphere fill
```

```tsx
<AxonMap
  spec={headlessMigrationSpec}
  animation={{
    preset: "smooth", // "crisp" | "smooth" | "dramatic" | "none"
    dropDurationMs: 420,
    dropStaggerMs: 45,
    dropDistancePx: 22,
    easing: "cubic-bezier(0.16, 1, 0.3, 1)",
    pipeFlowSpeedSec: 1.8,
    connectDurationMs: 520,
    destroyEffect: "shatter", // "shatter" | "collapse" | "dissolve"
    destroyDurationMs: 560,
    spotlightDimOpacity: 0.28,
  }}
/>
```

| Preset | `dropDurationMs` | `dropStaggerMs` | `dropDistancePx` | `pipeFlowSpeedSec` | `connectDurationMs` | `destroyDurationMs` | `spotlightDimOpacity` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `crisp` *(default)* | `420` | `45` | `22` | `1.4` | `520` | `560` | `0.24` |
| `smooth` | `560` | `60` | `32` | `1.8` | `640` | `640` | `0.28` |
| `dramatic` | `720` | `85` | `48` | `1.1` | `760` | `720` | `0.18` |
| `none` | `0` | `0` | `0` | `0` *(disabled)* | `0` | `0` | `0.28` |

### 6. Architectural Shapes (`shape` & `count`) & Node Lifecycle (`legacyNodes` / `destroyedNodes`)

Each node accepts an optional `shape` (`"cube" | "cylinder" | "stack" | "shard" | "cluster"`, default `"cube"`) and optional `count` (`2 | 3 | 4`, default `3` for `stack`, `shard`, and `cluster`). Stages support both `legacyNodes` (deprecated muted prism with diagonal top-face hatch) and `destroyedNodes` (triggers `destroyEffect: "shatter" | "collapse" | "dissolve"` when transitioning from a visible state and settles into a dashed `DECOMMISSIONED` ghost footprint):

```yaml
nodes:
  - id: edge
    title: Edge Proxy
    palette: vermilion
    shape: cluster   # plinth + 3 raised sub-cubes
    count: 3
    x: 1.5
    y: -0.8
  - id: ssr
    title: Headless SSR
    palette: plum
    shape: stack     # 3 air-gapped replica wafers
    count: 3
    x: 3
    y: -0.8
  - id: db
    title: Commerce Core
    palette: emerald
    shape: cylinder  # database cylinder with platter grooves
    x: 4.5
    y: 0
  - id: ledger
    title: Ledger DB
    palette: cobalt
    shape: shard     # 3 partitioned vertical slices
    count: 3
    x: 3
    y: 1.1
stages:
  - id: deprecate
    label: 03 Cutover
    headline: Legacy monolith enters deprecation
    summary: Old monolith shifts into muted hatched legacy state.
    activeNodes: [edge, ssr, db]
    legacyNodes: [monolith]
    activePipes: [edge-ssr, ssr-db]
  - id: decommission
    label: 04 Retired
    headline: Legacy monolith decommissioned
    summary: Monolith shatters into 6 geometric Risograph shards, leaving a dashed ghost footprint.
    activeNodes: [edge, ssr, db]
    destroyedNodes: [monolith]
    activePipes: [edge-ssr, ssr-db]
```

### 7. Declarative Isometric Zone Plates (`zones`)

Group nodes into labeled architectural boundaries (`Edge PoP`, `VPC`, `Subnet`, `Availability Zone`) on the isometric floor beneath pipes and prisms. Nested zones automatically sort largest-first so inner subnets layer cleanly on top of outer VPC plates, and zone label pills automatically avoid prisms, subtitles, and pipe labels:

```yaml
zones:
  - id: prod-vpc
    label: Production VPC
    subtitle: 10.20.0.0/16
    nodes: [ssr, db, analytics]
    palette: ink
    borderStyle: dashed
    padding: 0.65
  - id: data-subnet
    label: Data Subnet
    nodes: [db, analytics]
    palette: emerald
    borderStyle: solid
    padding: 0.38
```

You can also author zones with compile-time node ID and palette checking via `createAxonBuilder().zone({ ... })` or `defineAxonSpec({ zones: [...] })`.

### 7b. Concentric Ring Deployment Maps (`rings`)

Model progressive delivery and Blue-Green Ring Deployments (`Ring 0 · Canary → Ring 1 · Early Adopters → Ring 2 · GA Fleet → Instant Rollback`) directly on the 2:1 isometric floor layer beneath pipes and prisms. Each ring supports per-stage `status` (`active`, `canary`, `promoting`, `standby`, `danger`, `rollback`, `gated`), `trafficPercent` (`0–100`) progress arcs + directional sector wedges, custom `badge` pills, and interactive hover/click spotlighting of member `nodes`:

```yaml
rings:
  - id: ring-0
    label: Ring 0 · Canary
    radius: 1.35
    nodes: [canary-core]
    labelAngleDeg: 72
  - id: ring-1
    label: Ring 1 · Early Adopters
    innerRadius: 1.35
    radius: 2.55
    nodes: [edge-router, early-ring, slo-guard]
  - id: ring-2
    label: Ring 2 · GA Fleet
    innerRadius: 2.55
    radius: 3.85
    nodes: [ga-us-eu, blue-stable]
stages:
  - id: ring-0-canary
    label: 02 Ring 0 (10%)
    headline: Edge Router shifts 10% canary slice into Ring 0
    summary: Live SLO telemetry evaluates v2.4 before Ring 1 promotion.
    activeNodes: [edge-router, canary-core, slo-guard, blue-stable]
    activePipes: [router-canary, router-blue, canary-slo]
    rings:
      ring-0: { status: canary, trafficPercent: 10, badge: "10% GREEN" }
      ring-1: { status: gated, trafficPercent: 0, badge: "SLO GATE" }
      ring-2: { status: active, trafficPercent: 100, badge: "90% BLUE" }
```

Also available with compile-time ring ID autocomplete via `createAxonBuilder().ring({ ... })` and `defineAxonSpec({ rings: [...] })`.

---

### 8. CLI Static SVG Exporter (`npx @roier/axon render`)

Export any YAML or JSON Axon spec into a standalone, self-contained `<svg>` file with embedded theme styles, Risograph paper backdrop, all 5 shapes, dead-center front-face origin ports, hidden rear-face entries, zero arrows, and collision-free labels — ideal for READMEs, RFCs, and slide decks:

```bash
# Render default stage to a standalone SVG file
npx @roier/axon render examples/headless-migration.yaml --out diagram.svg

# Select a specific stage ID or 0-based index, theme preset, and output width
npx @roier/axon render examples/headless-migration.yaml \
  --stage headless-ssr \
  --theme dark \
  --width 1280 \
  --out headless-dark.svg

# Pipe from stdin to stdout (e.g. monochrome print theme)
cat architecture.json | npx @roier/axon render - --theme print > print.svg
```

| Flag | Short | Description |
| --- | --- | --- |
| `--out <file>` | `-o` | Write standalone SVG to file (prints to `stdout` when omitted) |
| `--stage <id\|index>` | `-s` | Stage ID or 0-based numeric index (default: `0`) |
| `--theme <preset>` | `-t` | Surface theme override: `light`, `dark`, or `print` |
| `--width <px>` | `-w` | Explicit SVG width in pixels (height scales proportionally from `viewBox`) |
| `--help` | `-h` | Display CLI usage and examples |
| `--version` | `-v` | Print installed `@roier/axon` version |

You can also invoke `renderStaticSvg(specOrYaml, options)` programmatically in Node scripts or build pipelines:

```ts
import { renderStaticSvg, HEADLESS_MIGRATION_YAML } from "@roier/axon";

const svg = renderStaticSvg(HEADLESS_MIGRATION_YAML, {
  stage: "headless-ssr",
  theme: "dark",
  width: 1200,
});
```

---

### 9. Docker Compose Architecture Extractor (`npx @roier/axon from-compose`)

Turn any `docker-compose.yml` or `compose.yaml` into an interactive Axon YAML spec or standalone SVG diagram in one command. Axon infers Risograph shapes (`cylinder` for Postgres/Redis, `stack` for Kafka/RabbitMQ, `cluster` for `deploy.replicas`, `shard` for MinIO/search), maps Compose `networks` into isometric `zones`, extracts ports/volumes/images into inspector `metrics`, and runs a collision-free topological layout:

```bash
# Emit a ready-to-edit Axon YAML spec with VS Code schema autocomplete
npx @roier/axon from-compose docker-compose.yml --out architecture.axon.yaml

# Render directly from Docker Compose to a dark-mode standalone SVG
npx @roier/axon from-compose compose.yaml --theme dark --width 1280 --out stack.svg

# Pipe Compose YAML from stdin to JSON
cat compose.yaml | npx @roier/axon from-compose - --format json > stack.json
```

Or invoke `fromDockerCompose()` / `fromDockerComposeToYaml()` programmatically in TypeScript (also available without React via `@roier/axon/compose`):

```ts
import { fromDockerCompose, fromDockerComposeToYaml } from "@roier/axon";

const spec = fromDockerCompose(composeYamlString, {
  theme: "dark",
  includeZones: true,
});
const axonYaml = fromDockerComposeToYaml(composeYamlString);
```

---

### 10. Vendor-Neutral Infrastructure Architect & Cost Estimator (`<AxonArchitect />` & `npx @roier/axon architect`)

Describe any application in plain English or Spanish and let Axon generate the full isometric infrastructure, recommended frameworks, and itemized monthly + development cost quote across **4 unbiased hosting strategies** (never defaulting blindly to AWS or GCP):

1. **Edge-First & Lean** — Cloudflare Pages/Workers, D1/Turso, R2, Better Auth, Faro (`$0–$20/mo` for lean launches).
2. **Modern PaaS / Fast Ship** — Vercel, Fly.io, Neon/Supabase, Upstash, Clerk, Resend.
3. **VPS Sovereign / Flat-Rate** — Hetzner + Coolify/Docker, self-hosted Postgres/Valkey/MinIO/BullMQ, predictable flat bills.
4. **Hyperscaler (GCP / AWS)** — Cloud Run, Cloud SQL / RDS, CloudFront, enterprise IAM/VPC when compliance requires it.

#### Interactive React Component

```tsx
import { AxonArchitect } from "@roier/axon";
import "@roier/axon/axon.css";

export function StackQuoter() {
  return (
    <AxonArchitect
      locale="es"
      initialCurrency="USD"
      initialDescription="Plataforma SaaS multi-tenant con autenticación, Stripe, Postgres, caché Redis y colas"
      onQuoteChange={(quote) => {
        console.log(quote.strategy.name, quote.summary.monthlyInfra);
      }}
    />
  );
}
```

#### Programmatic Engine (`@roier/axon/architect` — Zero React, Zero YAML)

```ts
import { planArchitecture, quoteArchitecture, formatQuoteMarkdown } from "@roier/axon/architect";

// Compare all 4 strategies side-by-side
const plan = planArchitecture("Landing page editorial con blog y formulario de contacto", {
  currency: "MXN",
});

// Mix and match providers freely across ecosystems
const customQuote = quoteArchitecture(plan.requirements, {
  strategy: "self-hosted-vps",
  overrides: {
    frontend: "cloudflare-pages",
    database: "neon-postgres",
  },
});

console.log(formatQuoteMarkdown(customQuote));
```

#### CLI (`axon architect` / `axon quote`)

```bash
# Compare all 4 unbiased hosting strategies as a Markdown table
npx @roier/axon architect "Landing page con blog y formulario" --compare

# Quote a complex SaaS on VPS Sovereign in MXN and export Axon YAML or SVG
npx @roier/axon quote "SaaS multi-tenant con auth, Stripe, Postgres y colas" \
  --strategy self-hosted-vps --currency MXN --out saas-quote.md

npx @roier/axon architect "E-commerce headless con buscador" \
  --strategy edge-lean --theme dark --out architecture.svg
```

---

### 11. Tree-Shaken Core Bundle (`@roier/axon/core`)

If your React application authors diagrams in TypeScript (`createAxonBuilder` / `defineAxonSpec`) or passes pre-parsed JSON `AxonSpec` objects, import from **`@roier/axon/core`** to omit the bundled `yaml` parser and built-in YAML examples completely (saving **240+ KiB raw**):

```tsx
import { AxonMap, createAxonBuilder } from "@roier/axon/core";
import "@roier/axon/axon.css";

const spec = createAxonBuilder({ title: "Edge Pipeline", theme: "dark" })
  .node({ id: "client", title: "Client", palette: "cobalt", x: 0, y: 0 })
  .node({ id: "edge", title: "Edge PoP", palette: "vermilion", shape: "cluster", x: 1.5, y: 0 })
  .pipe({ id: "req", from: "client", to: "edge", label: "HTTPS" })
  .stage({
    id: "live",
    label: "01 Live",
    headline: "Zero-YAML client bundle",
    summary: "Passes typed specs directly to @roier/axon/core.",
    activeNodes: ["client", "edge"],
    activePipes: ["req"],
  })
  .build();

export function LeanDiagram() {
  return <AxonMap spec={spec} />;
}
```

---

### 11. VS Code YAML / JSON Autocomplete (`axon.schema.json`)

Axon publishes a strict **JSON Schema Draft 2020-12** at [`axon.schema.json`](./axon.schema.json) (also exported as `@roier/axon/schema`).

For **YAML** files with the [Red Hat YAML VS Code extension](https://marketplace.visualstudio.com/items?itemName=redhat.vscode-yaml), add this modeline at the top of your `.yaml` file for instant validation, hover docs, and autocomplete:

```yaml
# yaml-language-server: $schema=https://raw.githubusercontent.com/roier/axon/main/axon.schema.json
title: My Architecture
```

Or bind it locally in **JSON** specs:

```json
{
  "$schema": "./node_modules/@roier/axon/axon.schema.json",
  "title": "My Architecture"
}
```

---

### 12. Keyboard Navigation & Accessibility

`<AxonMap />` supports full keyboard operation and screen-reader announcements out of the box:

- **`ArrowLeft` / `ArrowRight`** (and **`Home` / `End`**): Step backward and forward through architecture stages whenever the map container or any control inside it has focus (automatically ignored while typing inside `<input>`, `<textarea>`, `<select>`, or `contentEditable` fields).
- **`Tab`**: Focus visible isometric prism nodes (`role="button"`, `tabIndex={0}`, status-aware `aria-label`, `aria-pressed`) with crisp `:focus-visible` accent outlines across all 5 shapes and decommissioned ghost footprints.
- **`Enter` / `Space`**: Pin or unpin inspection and zoom on the focused node.
- **`Escape`**: Clear pinned node inspection and reset zoom to `100%`.
- **ARIA Live Region**: A visually-hidden `aria-live="polite"` status region announces every stage change (e.g., `"Stage 2 of 4: 02 Edge Proxy — ..."`) as well as focused and pinned node details and telemetry metrics.

---

### 13. Controlled Stage, URL Sync & Pausable Walkthrough Mode

Drive `<AxonMap />` from external React state, synchronize active stages with URL query/hash parameters (with browser Back/Forward support), or enable an accessible `autoPlayMs` presentation loop:

```tsx
import { AxonMap, headlessMigrationSpec, useAxonStage } from "@roier/axon/core";
import "@roier/axon/axon.css";

export function PresentationDiagram() {
  const walkthrough = useAxonStage(headlessMigrationSpec, {
    initialStage: "legacy",
    autoPlayMs: 4500,
    syncUrl: { mode: "query", param: "stage", historyMode: "replace" },
  });

  return (
    <AxonMap
      spec={headlessMigrationSpec}
      stage={walkthrough.stageId}
      onStageChange={(id) => walkthrough.setStage(id)}
      autoPlayMs={4500}
      autoPlayPaused={walkthrough.paused}
      onAutoPlayChange={walkthrough.setPaused}
    />
  );
}
```

Or enable built-in uncontrolled walkthrough & URL sync directly on `<AxonMap />`:

```tsx
<AxonMap
  spec={headlessMigrationSpec}
  autoPlayMs={4000}
  syncUrl={{ mode: "hash", param: "stage" }}
/>
```

- Automatically pauses while hovering the canvas or inspecting a pinned node, and starts paused under `prefers-reduced-motion: reduce`.
- Pure SSR-safe helpers `readStageFromUrl()` and `writeStageToUrl()` are also exported from `@roier/axon` and `@roier/axon/core`.

---

### 14. Real-Time Live Events, Telemetry Widgets & API Connectors (`createAxonLive()`)

Drive live operational topologies from webhooks, Server-Sent Events, WebSockets, or HTTP health checks with `createAxonLive()` (also exported standalone with zero React/YAML via `@roier/axon/live`):

```tsx
import { useEffect, useMemo } from "react";
import {
  AxonMap,
  connectSSE,
  connectPolling,
  createAxonLive,
} from "@roier/axon/core";
import "@roier/axon/axon.css";

export function LiveWebhookTopology({ spec }) {
  const live = useMemo(
    () =>
      createAxonLive({
        spec,
        widgets: [{ id: "region", label: "POP", value: "DFW", tone: "neutral" }],
      }),
    [spec],
  );

  useEffect(() => {
    // 1. Stream incoming WhatsApp / Stripe events via SSE
    const sse = connectSSE(live, "/api/webhooks/stream", {
      eventNames: ["whatsapp", "payment"],
      onMessage(data, ctrl, meta) {
        if (meta.eventName === "whatsapp") {
          ctrl.pulse("wa-ingest", {
            label: "WA +1",
            targetBadge: "MSG IN",
            count: 2,
          });
        } else {
          ctrl.pulse("pay-settle", { label: `$${data.amount}`, color: "#146C3E" });
          ctrl.setNodeMetric("stripe", "Volume", data.dailyTotal);
        }
      },
    });

    // 2. Poll health checks every 5s
    const poller = connectPolling(live, "/api/health", {
      intervalMs: 5000,
      onData(health, ctrl) {
        ctrl.setNodeState("router", health.ok ? "active" : "danger");
        ctrl.setNodeMetric("router", "P99", `${health.p99Ms}ms`);
      },
    });

    return () => {
      sse.close();
      poller.close();
      live.destroy();
    };
  }, [live]);

  return (
    <AxonMap
      spec={spec}
      live={live}
      liveWidgets={{ clock: { timeZone: "UTC" }, uptime: true, ticker: true }}
      onSoundEvent={(event, detail) => {
        if (event === "packet-arrive") {
          // Optional @roier/tono tactile ping
        }
      }}
    />
  );
}
```

- **Imperative API**: `live.pulse(pipeId, payload)`, `live.setNodeMetric(nodeId, key, value)`, `live.setNodeBadge(nodeId, badge)`, `live.setNodeState(nodeId, state)`, `live.setWidget(id, { label, value, tone })`, `live.applyEvent(...)`, and `useAxonLive(live)`.
- **Connectors**: `connectSSE()`, `connectWebSocket()` (with exponential-backoff reconnect & heartbeats), and `connectPolling()` (visibility-aware with `pause()` / `resume()` / `trigger()`).

---

### 15. Optional `Tono` Sound Integration

Connect Axon's `onSoundEvent` callback to **[Tono](https://github.com/roier/tono)** (`~2.5 KB` gzipped, zero external audio files) for crisp tactile Web Audio feedback:

```tsx
import { AxonMap, edgeCachingSpec } from "@roier/axon";
import "@roier/axon/axon.css";
import { play } from "@roier/tono";

export function TactileDiagram() {
  return (
    <AxonMap
      spec={edgeCachingSpec}
      onSoundEvent={(event, detail) => {
        switch (event) {
          case "hover-tick":
            play("hover-tick", { volume: 0.55 });
            break;
          case "stage-drop":
            play("stage-drop", { volume: 0.75 });
            break;
          case "switch":
            play("switch", { volume: 0.7 });
            break;
          case "zoom-in":
            play("zoom-in", { volume: 0.65 });
            break;
          case "zoom-out":
            play("zoom-out", { volume: 0.65 });
            break;
          case "packet-send":
            play("tap", { pitch: detail?.pitch ?? 1.08, volume: 0.35 });
            break;
          case "packet-arrive":
            play("confirm", { pitch: detail?.pitch ?? 1, volume: 0.28 });
            break;
        }
      }}
    />
  );
}
```

---

### 16. Framework & Docs Integration Guides

Step-by-step SSR, zero-YAML client bundle, and `@roier/tono` audio guides live in [`guides/`](./guides):

- **[Next.js Integration Guide](./guides/nextjs.md)** — App Router RSC YAML parsing + `@roier/axon/core` client islands, `next/font` CSS tokens, and zero-JS `renderStaticSvg()` Server Components.
- **[Astro Integration Guide](./guides/astro.md)** — Zero-JS `AxonStatic.astro` build-time SVGs, `client:visible` `@astrojs/react` islands, `@roier/axon/benchmark`, and CDN/ESM Tono pairing.
- **[MDX Docs Integration Guide](./guides/mdx-docs.md)** — Shared `<Axon />` MDX wrappers for Fumadocs, Nextra, Docusaurus, and Starlight with dark/print theme sync and `createAxonTonoHandler()`.

---

## Schema Reference

### `AxonSpec`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `title` | `string` | Yes | Map heading displayed in the canvas header |
| `subtitle` | `string` | No | Concise descriptive subtitle |
| `viewBox` | `string \| { x, y, width, height }` | No | Auto-computed from nodes if omitted |
| `theme` | `"light" \| "dark" \| "print" \| Partial<AxonThemeTokens>` | No | Built-in surface theme preset or custom CSS token overrides |
| `animation` | `AxonAnimationConfig` | No | Motion preset (`crisp`, `smooth`, `dramatic`, `none`) and timing overrides |
| `palettes` | `Record<string, Partial<RisographPalette>>` | No | Override built-ins or define custom palettes |
| `nodes` | `AxonNode[]` | Yes | Prisms placed on the `2:1` isometric `(x, y)` grid |
| `zones` | `AxonZone[]` | No | Labeled isometric floor plates grouping nodes (`VPC`, `Edge PoP`, `Subnet`) |
| `rings` | `AxonRing[]` | No | Concentric isometric deployment rings (`Ring 0 Canary`, `Ring 1 Early`, `Ring 2 GA`) with per-stage traffic-split arcs |
| `pipes` | `AxonPipe[]` | No | Directional `flow`, elevated `redirect`, or `sync` connectors |
| `stages` | `AxonStage[]` | Yes | Ordered narrative steps controlling active, standby, and danger states |

### Built-In Risograph Palettes

| Palette | Top | Left | Right | Best For |
| --- | --- | --- | --- | --- |
| `vermilion` | `#FE5226` | `#D93B12` | `#9A280B` | Edge proxies, brokers, primary actors |
| `cobalt` | `#EDF5FF` | `#A8CCF7` | `#1B5FB3` | Clients, visitors, entry points |
| `emerald` | `#E2F7EC` | `#7FD3A7` | `#146C3E` | Databases, commerce cores, healthy backends |
| `plum` | `#F7EEFA` | `#D8B3E6` | `#6F2C8C` | SSR runtimes, shields, replay workers |
| `amber` | `#FFFDF2` | `#F6DF9A` | `#C49123` | DNS, gateways, payment processors |
| `ink` | `#3D5163` | `#273745` | `#16212B` | Ingress APIs, routers, control planes |
| `danger` | `#FDECEB` | `#F5B4B0` | `#C8281D` | Bottlenecks, legacy silos, failure states |
| `standby` | `#F4EFE6` | `#DFD5C5` | `#9D8E7A` | Draining or deprecated components |

### Default Infrastructure Brand Palettes (`BRAND_PALETTES`)

Axon also ships 20 curated Risograph brand palettes that can be used directly in `palette:` (and are inferred automatically by `fromDockerCompose()`): `redis` (`#E6372C`), `rabbitmq` (`#FF7A1A`), `postgres` (`#4B7FA8`), `nginx` (`#009639`), `minio` (`#D63653`), `kafka`, `redpanda`, `nats`, `valkey`, `mysql`, `mongodb`, `clickhouse`, `traefik`, `caddy`, `elastic`, `grafana`, `prometheus`, `memcached`, `supabase`, and `cloudflare`.

### Built-In Examples

All 5 examples live in [`examples/`](./examples) and are exported from `@roier/axon`:

1. [`examples/headless-migration.yaml`](./examples/headless-migration.yaml) — 4-stage strangler-fig migration (`HEADLESS_MIGRATION_YAML` / `headlessMigrationSpec`)
2. [`examples/edge-caching.yaml`](./examples/edge-caching.yaml) — 3-stage multi-region L1/L2 caching (`EDGE_CACHING_YAML` / `edgeCachingSpec`)
3. [`examples/event-checkout.json`](./examples/event-checkout.json) — 3-stage event-driven checkout & DLQ replay (`EVENT_CHECKOUT_JSON` / `eventCheckoutSpec`)
4. [`examples/kubernetes-mesh.yaml`](./examples/kubernetes-mesh.yaml) — 4-stage Kubernetes service mesh rolling deployment & canary failover (`KUBERNETES_MESH_YAML` / `kubernetesMeshSpec`)
5. [`examples/ring-deployment.yaml`](./examples/ring-deployment.yaml) — 4-stage concentric Blue/Green Ring Deployment & sub-2s rollback (`RING_DEPLOYMENT_YAML` / `ringDeploymentSpec`)

---

## Development

```bash
npm install
npm run typecheck
npm run build
npm test
```

---

## Part of [Roier Lab](https://lab.roier.systems)

Explore the sibling open-source tools in the **[Roier Lab Suite](https://lab.roier.systems)**:

| Tool | What It Does | Live Demo | GitHub |
| :--- | :--- | :--- | :--- |
| **Tono** | Tactile Web Audio micro-sound UI kit — 1-line CDN + HTML attributes, 0 KB assets | [lab.roier.systems/tono](https://lab.roier.systems/tono) | [roier/tono](https://github.com/roier/tono) |
| **Faro** | Strips legacy JS polyfills from Cloudflare Web Analytics beacon for 100/100 Lighthouse | [lab.roier.systems/faro](https://lab.roier.systems/faro) | [roier/faro](https://github.com/roier/faro) |
| **Tipo** | Zero-CLS self-hosted font metric & CSS fallback override generator | [lab.roier.systems/tipo](https://lab.roier.systems/tipo) | [roier/tipo](https://github.com/roier/tipo) |

## License

[MIT](./LICENSE) © 2026 [Roier](https://lab.roier.systems/axon)
