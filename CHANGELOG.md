# Changelog

All notable changes to **@roier/axon** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
