# Astro Integration Guide (Static Islands, Zero-JS SVG & Starlight)

Use **@roier/axon** inside **Astro** sites and **Starlight** documentation with two complementary patterns: **0-byte JavaScript static SVGs** rendered at build time in `.astro` frontmatter, and **hydrated React islands** (`@astrojs/react` + `@roier/axon/core`) for interactive stage storytelling, pan/zoom, and tactile `@roier/tono` Web Audio.

> Try the live YAML/JSON playground at **[lab.roier.systems/axon](https://lab.roier.systems/axon)** or read the engineering deep dive at **[blog.roier.systems/axon-declarative-isometric-architecture](https://blog.roier.systems/axon-declarative-isometric-architecture)**.

---

## 1. Install Dependencies

```bash
npm install @roier/axon
# Required only if you want interactive client islands (skip for static SVG-only sites)
npx astro add react
# Optional: tactile Web Audio micro-sounds
npm install github:roier/tono
```

If your Astro site runs on SSR adapters (Cloudflare, Vercel, Node), ensure `@roier/axon` is processed cleanly by Vite SSR in `astro.config.mjs`:

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import react from "@astrojs/react";

export default defineConfig({
  integrations: [react()],
  vite: {
    ssr: {
      noExternal: ["@roier/axon"],
    },
  },
});
```

---

## 2. Pattern A: Zero-JS Build-Time Static SVG (`AxonStatic.astro`)

Because Astro `.astro` frontmatter executes strictly at build time (or on the server during SSR), importing `renderStaticSvg` and `parseAxonSpec` from `@roier/axon` ships **zero bytes of JavaScript** to the browser — including zero `yaml` parser code.

```astro
---
// src/components/AxonStatic.astro
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseAxonSpec, renderStaticSvg, type AxonProjection, type AxonTheme } from "@roier/axon";

interface Props {
  file: string;
  stage?: string | number;
  theme?: AxonTheme;
  projection?: AxonProjection;
  width?: number;
  caption?: string;
}

const {
  file,
  stage = 0,
  theme = "light",
  projection,
  width = 1200,
  caption,
} = Astro.props;

const raw = readFileSync(resolve(process.cwd(), file), "utf8");
const { spec, error } = parseAxonSpec(raw);

if (error || !spec) {
  throw new Error(`Failed to parse Axon diagram "${file}": ${error ?? "unknown error"}`);
}

const svg = renderStaticSvg(spec, { stage, theme, projection, width });
---

<figure class="axon-astro-figure">
  <div set:html={svg} />
  {caption && <figcaption>{caption}</figcaption>}
</figure>

<style>
  .axon-astro-figure {
    margin: 2rem 0;
  }
  .axon-astro-figure :global(svg) {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 12px;
  }
  .axon-astro-figure figcaption {
    margin-top: 0.75rem;
    font-size: 0.875rem;
    opacity: 0.78;
  }
</style>
```

Use it in any `.astro` or `.mdx` page:

```astro
---
import AxonStatic from "../components/AxonStatic.astro";
---

<AxonStatic
  file="src/diagrams/edge-caching.yaml"
  stage="tiered-shield"
  theme="dark"
  caption="Tiered Origin Shield collapsing concurrent PoP cache misses."
/>
```

---

## 3. Pattern B: Interactive React Island with `client:visible`

Parse YAML/JSON at build time inside Astro frontmatter, then pass the plain `AxonSpec` JSON object to a React island importing **`@roier/axon/core`**. This prevents Vite from bundling the `yaml` parser into your client island chunk.

### React Island (`src/components/AxonIsland.tsx`)

```tsx
import { useCallback } from "react";
import {
  AxonMap,
  type AxonProjection,
  type AxonSoundEvent,
  type AxonSoundEventDetail,
  type AxonSpec,
  type AxonTheme,
} from "@roier/axon/core";
import "@roier/axon/axon.css";
import { play } from "@roier/tono";

export interface AxonIslandProps {
  spec: AxonSpec;
  initialStage?: string | number;
  theme?: AxonTheme;
  projection?: AxonProjection;
  autoPlayMs?: number;
  sound?: boolean;
}

export function AxonIsland({
  spec,
  initialStage,
  theme,
  projection,
  autoPlayMs,
  sound = true,
}: AxonIslandProps) {
  const handleSoundEvent = useCallback(
    (event: AxonSoundEvent, detail?: AxonSoundEventDetail) => {
      if (!sound) return;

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
    [sound],
  );

  return (
    <AxonMap
      spec={spec}
      initialStage={initialStage}
      theme={theme}
      projection={projection}
      autoPlayMs={autoPlayMs}
      syncUrl={{ mode: "hash", param: "stage" }}
      onSoundEvent={handleSoundEvent}
    />
  );
}
```

### Astro Wrapper (`src/components/AxonDiagram.astro`)

```astro
---
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseAxonSpec, type AxonProjection, type AxonTheme } from "@roier/axon";
import { AxonIsland } from "./AxonIsland";

interface Props {
  file: string;
  initialStage?: string | number;
  theme?: AxonTheme;
  projection?: AxonProjection;
  autoPlayMs?: number;
  sound?: boolean;
}

const { file, initialStage, theme, projection, autoPlayMs, sound = true } = Astro.props;
const raw = readFileSync(resolve(process.cwd(), file), "utf8");
const { spec, error } = parseAxonSpec(raw);

if (error || !spec) {
  throw new Error(`Invalid Axon spec "${file}": ${error ?? "unknown error"}`);
}
---

<AxonIsland
  client:visible
  spec={spec}
  initialStage={initialStage}
  theme={theme}
  projection={projection}
  autoPlayMs={autoPlayMs}
  sound={sound}
/>
```

> **`client:visible` vs `client:load`**: Prefer `client:visible` for below-the-fold diagrams and `AxonBenchmark` racing bars so Astro hydrates them right as the reader scrolls into view. Use `client:load` only for hero diagrams above the fold.

---

## 4. Racing Before/After Benchmarks in Astro (`@roier/axon/benchmark`)

Use the standalone `@roier/axon/benchmark` entry (`~25.9 KiB` raw) when an article only needs animated before/after bar comparisons without isometric/2D node maps:

```tsx
// src/components/BenchmarkIsland.tsx
import {
  AxonBenchmark,
  type AxonBenchmarkSpec,
  type AxonTheme,
} from "@roier/axon/benchmark";
import "@roier/axon/axon.css";
import { play } from "@roier/tono";

export function BenchmarkIsland({
  spec,
  theme = "dark",
}: {
  spec: AxonBenchmarkSpec;
  theme?: AxonTheme;
}) {
  return (
    <AxonBenchmark
      spec={spec}
      theme={theme}
      onSoundEvent={(event) => {
        if (event === "switch") play("switch", { volume: 0.6 });
        if (event === "stage-drop") play("stage-drop", { volume: 0.65 });
      }}
    />
  );
}
```

---

## 5. Optional Zero-Bundle Tono CDN Pairing in Astro Layouts

If you already load `@roier/tono` globally in your Astro `BaseLayout.astro` via jsDelivr CDN (`~2.5 KB` gzipped) for buttons and links across your site, you can also attach a `[data-tono-toggle]` mute switch in your navbar and forward `onSoundEvent` directly to `window.Tono`:

```astro
<!-- src/layouts/BaseLayout.astro -->
<header>
  <button type="button" data-tono-toggle>Sound</button>
</header>

<script
  defer
  src="https://cdn.jsdelivr.net/gh/roier/tono@1.4.1/dist/tono.min.js"
  integrity="sha384-CowErpUbiSTyYG8FV0F6n6mJUgrQlus1IRNzKI9BFzH9G5ndCG0WdgAkSv2iI80N"
  crossorigin="anonymous"
></script>
```

Inside your React island:

```tsx
onSoundEvent={(event, detail) => {
  const tono = (window as unknown as {
    Tono?: { play: (preset: string, opts?: { pitch?: number; volume?: number }) => boolean };
  }).Tono;
  if (!tono) return;

  if (event === "packet-send") {
    tono.play("tap", { pitch: detail?.pitch ?? 1.08, volume: 0.35 });
  } else if (event === "packet-arrive") {
    tono.play("confirm", { pitch: detail?.pitch ?? 1, volume: 0.28 });
  } else {
    tono.play(event, { volume: 0.7 });
  }
}}
```
