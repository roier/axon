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
- **Risograph 3-Face Shading** — 8 curated printmaking palettes (`vermilion`, `cobalt`, `emerald`, `plum`, `amber`, `ink`, `danger`, `standby`) plus per-spec custom palette overrides.
- **Step-by-Step Architecture Storytelling** — Transition between stages with subtle drop-in animations, standby/danger palette shifts, animated packet flow pipes, elevated curved redirect arcs, and stage KPI strips.
- **Hover Spotlight & Stationary Hitboxes** — Hovering any node dims unrelated nodes and pipes and reveals a docked inspector card with `details` and `metrics` — zero hitbox jitter on hover.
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

### 3. Optional `Tono` Sound Integration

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
