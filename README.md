<p align="center">
  <img src="./assets/banner.svg" alt="Axon — Declarative JSON/YAML Interactive Isometric Architecture Storyteller" width="100%" />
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

- **Declarative YAML + JSON Schema** — Author nodes on a simple 2D `(x, y)` grid; Axon projects everything onto a true `2:1` isometric plane, sorts prisms back-to-front, and auto-computes a tight SVG `viewBox`.
- **Strongly-Typed TypeScript Builder (`createAxonBuilder` & `defineAxonSpec`)** — Zero prop guessing: node IDs, pipe IDs, and custom palette names narrow into TypeScript literal unions so typos in `from`, `to`, `activeNodes`, or `activePipes` fail at compile time with instant IDE autocomplete.
- **Built-In Themes & Custom Tokens** — Switch seamlessly between `light` (warm Risograph `#FFF9D9`), `dark` (deep obsidian `#12151C` with crisp luminous ink strokes), `print` (high-contrast monochrome editorial), or pass custom `AxonThemeTokens`.
- **Customizable Animations** — Configure `crisp`, `smooth`, `dramatic`, or `none` motion presets plus drop duration, stagger, distance, exponential ease-out curves, pipe packet speed, and spotlight dimming opacity — always honoring `prefers-reduced-motion`.
- **Architectural Isometric Shapes (`shape` & `count`)** — Model real infrastructure visually with 5 Risograph silhouettes: `cube` (services/gateways), `cylinder` (databases/storage), `stack` (2–4 auto-scaled replica wafers), `shard` (2–4 partitioned slices), and `cluster` (2–4 raised PoP/mesh sub-cubes on a plinth).
- **Dead-Center Front-Face Ports & Perspective Rear Entries** — Outgoing pipes on visible front walls (`se` / `sw`) mount onto a crisp circular origin socket dead-center on the face (adapted to `cube`, `cylinder`, `stack` middle wafer, `shard` middle slice, and `cluster` base plinth), while rear-face (`nw` / `ne`) entries tuck cleanly behind the isometric silhouette with zero arrowheads or floating rim dots.
- **Node Lifecycle Animations (`legacyNodes` & `destroyedNodes`)** — Transition services into `legacyNodes` (smooth muted Risograph settle + subtle diagonal top-face hatch) or decommission them via `destroyedNodes` with configurable `destroyEffect` (`shatter`, `collapse`, or `dissolve`) that leaves behind a clean dashed `DECOMMISSIONED` ghost footprint on the isometric grid.
- **Risograph 3-Face Shading** — 8 curated printmaking palettes (`vermilion`, `cobalt`, `emerald`, `plum`, `amber`, `ink`, `danger`, `standby`) plus per-spec custom palette overrides.
- **Step-by-Step Architecture Storytelling** — Transition between stages with subtle drop-in animations, standby/danger palette shifts, directional `from → to` pipe draw-in, persistent TCP streams, periodic UDP data spheres, face-center curved redirect arcs, and stage KPI strips.
- **Zero-Overlap Routing & Collision-Free Labels** — Curved redirect arcs and UDP data spheres route strictly from face center to face center (never sharp diamond corners) and a bounding-box collision pass keeps every pipe label clear of all prisms, badges, subtitles, and sibling labels.
- **Non-Obstructing Docked Inspector & Stationary Hitboxes** — Hovering or clicking any node spotlights connected edges and updates a dedicated zero-CLS docked inspector bar below the canvas — never covering a single pixel of the SVG diagram.
- **Pan, Zoom & Keyboard Navigation** — Smooth zoom toolbar (`-` / `100%` / `+`), drag-to-pan, `Cmd/Ctrl + Scroll`, double-click zoom, click-to-focus, and `Escape` to reset.
- **Optional Tactile Audio Hook** — Emits semantic sound events (`hover-tick`, `stage-drop`, `switch`, `zoom-in`, `zoom-out`) that plug directly into Web Audio engines like **Tono**.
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

---

### 7. Optional `Tono` Sound Integration

Connect Axon's `onSoundEvent` callback to **[Tono](https://github.com/roier/tono)** (or any Web Audio engine) for crisp tactile audio feedback:

```tsx
import { AxonMap, edgeCachingSpec } from "@roier/axon";
import "@roier/axon/axon.css";
import { tono } from "@roier/tono";

export function TactileDiagram() {
  return (
    <AxonMap
      spec={edgeCachingSpec}
      onSoundEvent={(event) => {
        switch (event) {
          case "hover-tick":
            tono.tick();
            break;
          case "stage-drop":
            tono.drop();
            break;
          case "switch":
            tono.click();
            break;
          case "zoom-in":
            tono.rise();
            break;
          case "zoom-out":
            tono.fall();
            break;
        }
      }}
    />
  );
}
```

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

### Built-In Examples

All 3 examples live in [`examples/`](./examples) and are exported from `@roier/axon`:

1. [`examples/headless-migration.yaml`](./examples/headless-migration.yaml) — 4-stage strangler-fig migration (`HEADLESS_MIGRATION_YAML` / `headlessMigrationSpec`)
2. [`examples/edge-caching.yaml`](./examples/edge-caching.yaml) — 3-stage multi-region L1/L2 caching (`EDGE_CACHING_YAML` / `edgeCachingSpec`)
3. [`examples/event-checkout.json`](./examples/event-checkout.json) — 3-stage event-driven checkout & DLQ replay (`EVENT_CHECKOUT_JSON` / `eventCheckoutSpec`)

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
