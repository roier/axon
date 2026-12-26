# Next.js Integration Guide (App Router, RSC & SSR)

Render interactive isometric and 2D architecture diagrams in **Next.js** (App Router & Pages Router) with zero client-side YAML parser overhead, crisp `next/font` typography, URL stage deep-linking, and tactile Web Audio feedback via `@roier/tono`.

> Try the live YAML/JSON playground at **[lab.roier.systems/axon](https://lab.roier.systems/axon)** or read the engineering deep dive at **[blog.roier.systems/axon-declarative-isometric-architecture](https://blog.roier.systems/axon-declarative-isometric-architecture)**.

---

## Architecture Choice: Zero-YAML Client vs. Zero-JS Static SVG

| Pattern | Client Bundle Impact | Best For |
| --- | --- | --- |
| **RSC YAML parse + `@roier/axon/core` client island** | Omits `yaml` parser (~421 KiB raw vs ~842 KiB full) | Interactive stage stepping, hover spotlight, zoom/pan, live SSE telemetry |
| **Typed TS spec (`defineAxonSpec` / `createAxonBuilder`) + `@roier/axon/core`** | Same lean `@roier/axon/core` bundle, compile-time ID safety | Product architecture pages, engineering blogs, design docs |
| **Build-time / RSC `renderStaticSvg()`** | **0 B client JS** | Read-only RFC snapshots, RSS feeds, print-ready architecture posters |

---

## 1. Install & Load Styles

```bash
npm install @roier/axon
# Optional: tactile Web Audio micro-sounds (0 KB external audio assets)
npm install github:roier/tono
```

Import Axon's scoped stylesheet once in `app/layout.tsx` (or inside your client wrapper component). Every rule is scoped under `.axon-*` with zero Tailwind or CSS framework assumptions:

```tsx
// app/layout.tsx
import type { ReactNode } from "react";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";
import "@roier/axon/axon.css";

const sans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

Override Axon's `--axon-font-sans` and `--axon-font-mono` tokens in `app/globals.css` so diagrams inherit your self-hosted `next/font` families with zero layout shift:

```css
.axon-root {
  --axon-font-sans: var(--font-sans), system-ui, sans-serif;
  --axon-font-mono: var(--font-mono), ui-monospace, monospace;
}
```

---

## 2. Recommended Pattern: Parse YAML in a Server Component, Render with `@roier/axon/core`

Keep the `yaml` parser strictly on the server inside a **React Server Component (RSC)** and pass the validated `AxonSpec` object to a thin `"use client"` boundary that imports `AxonMap` from **`@roier/axon/core`**.

### Server Component (`app/architecture/page.tsx`)

```tsx
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseAxonSpec } from "@roier/axon";
import { AxonViewer } from "@/components/AxonViewer";

export default function ArchitecturePage() {
  const yamlSource = readFileSync(
    resolve(process.cwd(), "diagrams/edge-topology.yaml"),
    "utf8",
  );
  const { spec, error } = parseAxonSpec(yamlSource);

  if (error || !spec) {
    throw new Error(`Invalid Axon spec: ${error ?? "unknown error"}`);
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <AxonViewer spec={spec} theme="dark" />
    </main>
  );
}
```

### Client Boundary (`components/AxonViewer.tsx`)

```tsx
"use client";

import { useCallback } from "react";
import {
  AxonMap,
  type AxonSoundEvent,
  type AxonSoundEventDetail,
  type AxonSpec,
  type AxonTheme,
} from "@roier/axon/core";
import { play } from "@roier/tono";

interface AxonViewerProps {
  spec: AxonSpec;
  theme?: AxonTheme;
  enableSound?: boolean;
}

export function AxonViewer({
  spec,
  theme = "light",
  enableSound = true,
}: AxonViewerProps) {
  const handleSoundEvent = useCallback(
    (event: AxonSoundEvent, detail?: AxonSoundEventDetail) => {
      if (!enableSound) return;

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
          play("confirm", { pitch: detail?.pitch ?? 1.0, volume: 0.28 });
          break;
      }
    },
    [enableSound],
  );

  return (
    <AxonMap
      spec={spec}
      theme={theme}
      syncUrl={{ mode: "query", param: "stage", historyMode: "replace" }}
      onSoundEvent={handleSoundEvent}
    />
  );
}
```

> **SSR safety**: `AxonMap` uses React `useId()` for SVG `<defs>` (`clipPath`, `pattern`, `filter`) and guards all `window` / `document` / `matchMedia` access, so Next.js pre-renders the full `<svg>` + stage tabs + `aria-live="polite"` region cleanly on the server without hydration mismatches.

---

## 3. Typed Authoring in Next.js (`defineAxonSpec` + `@roier/axon/core`)

When specs live directly in TypeScript files, you never need `@roier/axon`'s YAML entry point on either client or server:

```ts
// diagrams/checkout.ts
import { defineAxonSpec } from "@roier/axon/core";

export const checkoutSpec = defineAxonSpec({
  title: "Edge Checkout Pipeline",
  theme: "dark",
  nodes: [
    { id: "shoppers", title: "Shoppers", palette: "cobalt", x: 0, y: 0 },
    { id: "edge", title: "Edge Worker", palette: "vermilion", shape: "cluster", x: 1.5, y: 0 },
    { id: "db", title: "Ledger DB", palette: "emerald", shape: "cylinder", x: 3, y: 0 },
  ],
  pipes: [
    { id: "req", from: "shoppers", to: "edge", label: "HTTPS", kind: "flow" },
    { id: "write", from: "edge", to: "db", label: "Idempotent TX", kind: "sync" },
  ],
  stages: [
    {
      id: "steady",
      label: "01 Steady State",
      headline: "Sub-20ms edge checkout with serialized writes",
      summary: "Requests terminate at the nearest PoP before committing idempotent orders.",
      activeNodes: ["shoppers", "edge", "db"],
      activePipes: ["req", "write"],
    },
  ],
});
```

---

## 4. Zero-JS Static SVG in Server Components

For read-only previews, OpenGraph/architecture snapshots, or pages with a strict zero-JS budget, render a standalone SVG directly in a Server Component using `renderStaticSvg`:

```tsx
import { renderStaticSvg, headlessMigrationSpec } from "@roier/axon";

export function StaticArchitecturePreview() {
  const svg = renderStaticSvg(headlessMigrationSpec, {
    stage: "headless-ssr",
    theme: "dark",
    width: 1120,
  });

  return (
    <figure
      className="overflow-hidden rounded-xl"
      aria-label="Headless commerce migration architecture diagram"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
```

---

## 5. Streaming Live Telemetry & Racing Benchmarks

- **Live webhook/SSE topologies**: Create a controller with `createAxonLive({ spec })` and connect an App Router Route Handler stream via `connectSSE(live, "/api/telemetry/stream")` inside `useEffect` in your `"use client"` component (pass `live={live}` and `liveWidgets={{ clock: { timeZone: "UTC" }, uptime: true, ticker: true }}` to `<AxonMap />`).
- **Before/After performance bars**: Import `AxonBenchmark` from **`@roier/axon/benchmark`** (`~25.9 KiB` raw, zero YAML) inside a `"use client"` wrapper for GPU-composited (`scaleX`) racing comparison bars.

---

## 6. Pairing `@roier/tono` Mute Controls in the App Header

Tono respects `prefers-reduced-motion: reduce`, unlocks `AudioContext` on the first user gesture, and persists mute state in `localStorage` (`tono:muted`). Add a native mute toggle anywhere in your Next.js header:

```tsx
"use client";

import { useEffect, useState } from "react";
import { isMuted, setMuted, subscribe } from "@roier/tono";

export function SoundToggleButton() {
  const [muted, setLocalMuted] = useState(false);

  useEffect(() => {
    setLocalMuted(isMuted());
    return subscribe(setLocalMuted);
  }, []);

  return (
    <button
      type="button"
      aria-pressed={!muted}
      onClick={() => setMuted(!muted)}
    >
      {muted ? "Sound: Off" : "Sound: On"}
    </button>
  );
}
```

---

## Troubleshooting

- **`Cannot find module '@roier/axon/axon.css'` or CSS ordering issues**: Import `@roier/axon/axon.css` once in `app/layout.tsx` rather than inside `globals.css` if your bundler resolves package CSS exports more reliably in JS/TSX.
- **Controlled stage + Next.js App Router `searchParams`**: Either let `<AxonMap syncUrl={{ mode: "query", param: "stage" }} />` manage `?stage=<id>` automatically, or pass `stage={stageFromRouter}` + `onStageChange={(id) => router.replace(...)}` for full Next.js router ownership.
- **2D editorial mode & `IntersectionObserver`**: `<AxonMap projection="2d" autoPlayMs={3500} />` automatically gates playback on viewport visibility and pauses cleanly when `prefers-reduced-motion: reduce` is active.
