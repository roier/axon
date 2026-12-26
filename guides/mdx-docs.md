# MDX Documentation Integration Guide (Fumadocs, Nextra, Docusaurus & Starlight)

Embed interactive **Axon** architecture diagrams, 2D editorial flows, racing benchmark bars, and tactile `@roier/tono` audio directly inside `.mdx` engineering docs, RFCs, and changelogs — with automatic dark-mode sync, print fallback, and zero layout shift.

> Try the live YAML/JSON playground at **[lab.roier.systems/axon](https://lab.roier.systems/axon)** or read the engineering deep dive at **[blog.roier.systems/axon-declarative-isometric-architecture](https://blog.roier.systems/axon-declarative-isometric-architecture)**.

---

## 1. Create a Shared `<Axon>` MDX Component + Tono Audio Helper

Create a reusable strict TypeScript sound helper (`lib/axonSound.ts`) and a lightweight MDX component (`components/mdx/Axon.tsx`) backed by **`@roier/axon/core`** so your docs client bundle never pulls in the `yaml` parser.

### `lib/axonSound.ts`

```ts
import type { AxonSoundEvent, AxonSoundEventDetail } from "@roier/axon/core";
import { play } from "@roier/tono";

export interface AxonTonoOptions {
  enabled?: boolean;
  volume?: number;
}

/**
 * Maps every semantic AxonSoundEvent to a synthesized @roier/tono preset.
 * Respects Tono's global mute state and prefers-reduced-motion automatically.
 */
export function createAxonTonoHandler(options: AxonTonoOptions = {}) {
  const { enabled = true, volume = 0.7 } = options;

  return (event: AxonSoundEvent, detail?: AxonSoundEventDetail): void => {
    if (!enabled) return;

    switch (event) {
      case "hover-tick":
        play("hover-tick", { volume: 0.5 * volume });
        break;
      case "stage-drop":
        play("stage-drop", { volume: 0.85 * volume });
        break;
      case "switch":
        play("switch", { volume: 0.8 * volume });
        break;
      case "zoom-in":
        play("zoom-in", { volume: 0.75 * volume });
        break;
      case "zoom-out":
        play("zoom-out", { volume: 0.75 * volume });
        break;
      case "packet-send":
        play("tap", { pitch: detail?.pitch ?? 1.08, volume: 0.4 * volume });
        break;
      case "packet-arrive":
        play("confirm", { pitch: detail?.pitch ?? 1.0, volume: 0.32 * volume });
        break;
    }
  };
}
```

### `components/mdx/Axon.tsx`

```tsx
"use client";

import { useMemo } from "react";
import {
  AxonMap,
  type AxonProjection,
  type AxonSpec,
  type AxonTheme,
} from "@roier/axon/core";
import "@roier/axon/axon.css";
import { createAxonTonoHandler } from "@/lib/axonSound";

export interface MdxAxonProps {
  spec: AxonSpec;
  theme?: AxonTheme;
  projection?: AxonProjection;
  initialStage?: string | number;
  autoPlayMs?: number;
  sound?: boolean;
  caption?: string;
}

export function Axon({
  spec,
  theme,
  projection,
  initialStage,
  autoPlayMs,
  sound = true,
  caption,
}: MdxAxonProps) {
  const onSoundEvent = useMemo(
    () => createAxonTonoHandler({ enabled: sound }),
    [sound],
  );

  return (
    <figure className="my-8 not-prose">
      <AxonMap
        spec={spec}
        theme={theme}
        projection={projection}
        initialStage={initialStage}
        autoPlayMs={autoPlayMs}
        syncUrl={{ mode: "hash", param: "stage", historyMode: "replace" }}
        onSoundEvent={onSoundEvent}
      />
      {caption && (
        <figcaption className="mt-2.5 text-sm opacity-75">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
```

> **Typography tip (`not-prose`)**: In Tailwind Typography (`@tailwindcss/typography`), wrapping `<AxonMap />` in `not-prose` prevents `.prose` rules from overriding table/heading/margin spacing inside Axon's docked inspector and narrative footer.

---

## 2. Register in Your MDX Provider

### Nextra / Fumadocs (`mdx-components.tsx`)

```tsx
import type { MDXComponents } from "mdx/types";
import { Axon } from "@/components/mdx/Axon";
import { AxonBenchmark } from "@roier/axon/benchmark";

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    ...components,
    Axon,
    AxonBenchmark,
  };
}
```

### Docusaurus (`src/theme/MDXComponents.tsx`)

```tsx
import MDXComponents from "@theme-original/MDXComponents";
import { useColorMode } from "@docusaurus/theme-common";
import { AxonMap, type AxonSpec } from "@roier/axon/core";
import { AxonBenchmark, type AxonBenchmarkSpec } from "@roier/axon/benchmark";
import "@roier/axon/axon.css";
import { createAxonTonoHandler } from "@site/src/lib/axonSound";

const handleSound = createAxonTonoHandler();

function DocsAxon({ spec }: { spec: AxonSpec }) {
  const { colorMode } = useColorMode();
  return (
    <div style={{ margin: "1.75rem 0" }}>
      <AxonMap
        spec={spec}
        theme={colorMode === "dark" ? "dark" : "light"}
        onSoundEvent={handleSound}
      />
    </div>
  );
}

function DocsBenchmark({ spec }: { spec: AxonBenchmarkSpec }) {
  const { colorMode } = useColorMode();
  return (
    <div style={{ margin: "1.75rem 0" }}>
      <AxonBenchmark
        spec={spec}
        theme={colorMode === "dark" ? "dark" : "light"}
        onSoundEvent={handleSound}
      />
    </div>
  );
}

export default {
  ...MDXComponents,
  Axon: DocsAxon,
  AxonBenchmark: DocsBenchmark,
};
```

---

## 3. Authoring Diagrams Inside `.mdx` Files

### Option A: Import Type-Safe Specs Alongside Prose

```mdx
import { ringDeploymentSpec } from "@roier/axon"; // pre-parsed built-in spec (or import your own local ./diagrams/canary-rollout.ts built with defineAxonSpec from "@roier/axon/core")
import { canaryRolloutSpec } from "./diagrams/canary-rollout";

# Progressive Ring Rollouts

Use Arrow Left / Arrow Right or click any stage pill below to trace how traffic shifts from **Ring 0 (Canary)** through **Ring 2 (GA)** and triggers sub-2s rollback on SLO breach.

<Axon
  spec={canaryRolloutSpec}
  caption="Interactive 4-stage Ring Deployment topology with live SLO gates."
/>
```

### Option B: Load `.yaml` Specs at Build Time (Vite `?raw` or Next.js RSC)

In Vite-based docs (Astro Starlight, VitePress, Docusaurus with raw asset rules), or in Next.js App Router / RSC MDX, keep `parseAxonSpec` on the build/server side so `.yaml` specs stay clean on disk with VS Code autocomplete (`axon.schema.json`):

```yaml
# yaml-language-server: $schema=https://raw.githubusercontent.com/roier/axon/main/axon.schema.json
title: Documentation Search Pipeline
projection: 2d
nodes:
  - id: mdx
    title: MDX Docs
    palette: cobalt
    x: 0
    y: 0
  - id: indexer
    title: Build Indexer
    palette: vermilion
    x: 1
    y: 0
  - id: edge
    title: Edge Search
    palette: emerald
    x: 2
    y: 0
pipes:
  - id: build
    from: mdx
    to: indexer
    label: AST Extract
    curve: orthogonal
  - id: publish
    from: indexer
    to: edge
    label: Shard Push
    curve: orthogonal
stages:
  - id: index
    label: 01 Build & Publish
    headline: Docs compile into sharded edge search indexes at build time
    summary: MDX content extracts headings and tokens during CI and pushes immutable shards to the edge.
    caption: MDX AST compiles search shards during CI before publishing to edge storage.
    activeNodes: [mdx, indexer, edge]
    activePipes: [build, publish]
```

And export pre-rendered SVG for RSS/PDF/print or parse on the server:

```bash
# Optional: generate a print-ready static SVG snapshot for RFCs or PDF exports
npx @roier/axon render docs/diagrams/search-pipeline.yaml --theme print --out static/img/search-pipeline.svg
```

---

## 4. Docs Dark-Mode & Print-Stylesheet Synchronization

If your MDX framework toggles `dark` on `<html>` (`class="dark"` or `data-theme="dark"`), read it in your wrapper and pass `theme="dark"` or `theme="light"` to `<AxonMap />` / `<AxonBenchmark />`. When generating printable PDFs or RFCs, pass `theme="print"` for crisp monochrome high-contrast Risograph ink strokes.

```tsx
// Example for next-themes (Fumadocs / Nextra)
"use client";

import { useTheme } from "next-themes";
import { AxonMap, type AxonSpec } from "@roier/axon/core";

export function ThemeAwareAxon({ spec }: { spec: AxonSpec }) {
  const { resolvedTheme } = useTheme();
  return (
    <AxonMap
      spec={spec}
      theme={resolvedTheme === "dark" ? "dark" : "light"}
    />
  );
}
```

---

## 5. Accessibility & Keyboard Checklist for Documentation Pages

- **Stage stepping**: Focused `<AxonMap />` containers respond to `ArrowLeft`, `ArrowRight`, `Home`, and `End` without capturing keystrokes inside search inputs (`<input>`, `<textarea>`, `<select>`, `contentEditable`).
- **Prism focus**: Readers can `Tab` directly onto every isometric prism (`role="button"`, `aria-pressed`) and press `Enter` or `Space` to pin its inspector metrics, or `Escape` to reset zoom and unpin.
- **Screen-reader announcements**: Stage transitions and focused node metrics announce via a built-in `aria-live="polite"` status region.
- **Reduced motion**: Both Axon (`crisp`/`smooth`/`dramatic` presets + `autoPlayMs` + `AxonBenchmark`) and `@roier/tono` automatically respect `prefers-reduced-motion: reduce`.
