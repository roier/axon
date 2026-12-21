import { validateAxonSpec } from "./validate.js";
import type {
	AxonAnimationConfig,
	AxonNode,
	AxonPipe,
	AxonProjection,
	AxonRing,
	AxonRingStageState,
	AxonSpec,
	AxonStage,
	AxonStageMetric,
	AxonTheme,
	AxonViewBox,
	AxonZone,
	BrandPaletteName,
	BuiltInPaletteName,
	RisographPalette,
} from "./types.js";

type KnownPaletteName = BuiltInPaletteName | BrandPaletteName;

/**
 * Top-level metadata accepted by `createAxonBuilder().meta(...)`.
 */
export interface AxonBuilderMeta {
	/** Architecture map title */
	title: string;
	/** Optional subtitle displayed in the header bar */
	subtitle?: string;
	/** Rendering projection mode: 3D isometric ("iso", default) or 2D editorial flow ("2d") */
	projection?: AxonProjection;
	/** Optional SVG viewBox override (auto-computed cleanly from nodes if omitted) */
	viewBox?: AxonViewBox;
	/** Optional visual theme preset ("light" | "dark" | "print") or custom token overrides */
	theme?: AxonTheme;
	/** Optional animation preset and timing overrides */
	animation?: AxonAnimationConfig;
}

/**
 * Strongly-typed node input constrained to registered palettes.
 */
export interface AxonNodeInput<
	TId extends string = string,
	TPaletteName extends string = KnownPaletteName,
> extends Omit<AxonNode, "id" | "palette" | "metrics"> {
	readonly id: TId;
	readonly palette: NoInfer<TPaletteName>;
	readonly metrics?: Readonly<Record<string, string>>;
}

/**
 * Strongly-typed pipe input whose `from` and `to` endpoints only accept registered node IDs.
 */
export interface AxonPipeInput<
	TId extends string = string,
	TNodeId extends string = string,
> extends Omit<AxonPipe, "id" | "from" | "to"> {
	readonly id: TId;
	readonly from: NoInfer<TNodeId>;
	readonly to: NoInfer<TNodeId>;
}

/**
 * Strongly-typed isometric floor zone input constrained to registered node IDs and palettes.
 */
export interface AxonZoneInput<
	TId extends string = string,
	TNodeId extends string = string,
	TPaletteName extends string = KnownPaletteName,
> extends Omit<AxonZone, "id" | "nodes" | "palette"> {
	readonly id: TId;
	readonly nodes: ReadonlyArray<NoInfer<TNodeId>>;
	readonly palette?: NoInfer<TPaletteName>;
}

/**
 * Strongly-typed concentric deployment ring input constrained to registered node IDs and palettes.
 */
export interface AxonRingInput<
	TId extends string = string,
	TNodeId extends string = string,
	TPaletteName extends string = KnownPaletteName,
> extends Omit<AxonRing, "id" | "nodes" | "palette" | "center"> {
	readonly id: TId;
	readonly center?: Readonly<{ x: number; y: number }>;
	readonly nodes?: ReadonlyArray<NoInfer<TNodeId>>;
	readonly palette?: NoInfer<TPaletteName>;
}

/**
 * Strongly-typed stage input whose node, pipe, and ring references only accept registered IDs.
 */
export interface AxonStageInput<
	TId extends string = string,
	TNodeId extends string = string,
	TPipeId extends string = string,
	TRingId extends string = string,
> extends Omit<
		AxonStage,
		| "id"
		| "activeNodes"
		| "standbyNodes"
		| "legacyNodes"
		| "dangerNodes"
		| "destroyedNodes"
		| "activePipes"
		| "rings"
		| "metrics"
	> {
	readonly id: TId;
	readonly activeNodes: ReadonlyArray<NoInfer<TNodeId>>;
	readonly standbyNodes?: ReadonlyArray<NoInfer<TNodeId>>;
	readonly legacyNodes?: ReadonlyArray<NoInfer<TNodeId>>;
	readonly dangerNodes?: ReadonlyArray<NoInfer<TNodeId>>;
	readonly destroyedNodes?: ReadonlyArray<NoInfer<TNodeId>>;
	readonly activePipes: ReadonlyArray<NoInfer<TPipeId>>;
	readonly rings?: Readonly<
		Partial<Record<NoInfer<TRingId>, Readonly<AxonRingStageState>>>
	>;
	readonly metrics?: ReadonlyArray<AxonStageMetric>;
}

/**
 * Custom palette definition map: built-in presets accept partial overrides,
 * while brand-new custom palette keys require all 6 Risograph faces/ink tokens.
 */
export type AxonPalettesRecord<
	TPalettes extends Record<string, Partial<RisographPalette>>,
> = {
	[K in keyof TPalettes]: K extends KnownPaletteName
		? Partial<RisographPalette>
		: RisographPalette;
};

/**
 * Declarative spec input for `defineAxonSpec(...)` with strict cross-reference typing.
 */
export interface DefineAxonSpecInput<
	TNodeId extends string,
	TPipeId extends string,
	TPalettes extends Record<string, Partial<RisographPalette>>,
	TRingId extends string = never,
> {
	readonly title: string;
	readonly subtitle?: string;
	readonly projection?: AxonProjection;
	readonly viewBox?: AxonViewBox;
	readonly theme?: AxonTheme;
	readonly animation?: AxonAnimationConfig;
	readonly palettes?: TPalettes & AxonPalettesRecord<TPalettes>;
	readonly nodes: ReadonlyArray<
		Omit<AxonNode, "id" | "palette" | "metrics"> & {
			readonly id: TNodeId;
			readonly palette:
				| KnownPaletteName
				| (keyof NoInfer<TPalettes> & string);
			readonly metrics?: Readonly<Record<string, string>>;
		}
	>;
	readonly zones?: ReadonlyArray<
		Omit<AxonZone, "id" | "nodes" | "palette"> & {
			readonly id: string;
			readonly nodes: ReadonlyArray<NoInfer<TNodeId>>;
			readonly palette?:
				| KnownPaletteName
				| (keyof NoInfer<TPalettes> & string);
		}
	>;
	readonly rings?: ReadonlyArray<
		Omit<AxonRing, "id" | "nodes" | "palette" | "center"> & {
			readonly id: TRingId;
			readonly center?: Readonly<{ x: number; y: number }>;
			readonly nodes?: ReadonlyArray<NoInfer<TNodeId>>;
			readonly palette?:
				| KnownPaletteName
				| (keyof NoInfer<TPalettes> & string);
		}
	>;
	readonly pipes?: ReadonlyArray<
		Omit<AxonPipe, "id" | "from" | "to"> & {
			readonly id: TPipeId;
			readonly from: NoInfer<TNodeId>;
			readonly to: NoInfer<TNodeId>;
		}
	>;
	readonly stages: ReadonlyArray<
		Omit<
			AxonStage,
			| "id"
			| "activeNodes"
			| "standbyNodes"
			| "legacyNodes"
			| "dangerNodes"
			| "destroyedNodes"
			| "activePipes"
			| "rings"
			| "metrics"
		> & {
			readonly id: string;
			readonly activeNodes: ReadonlyArray<NoInfer<TNodeId>>;
			readonly standbyNodes?: ReadonlyArray<NoInfer<TNodeId>>;
			readonly legacyNodes?: ReadonlyArray<NoInfer<TNodeId>>;
			readonly dangerNodes?: ReadonlyArray<NoInfer<TNodeId>>;
			readonly destroyedNodes?: ReadonlyArray<NoInfer<TNodeId>>;
			readonly activePipes: ReadonlyArray<NoInfer<TPipeId>>;
			readonly rings?: Readonly<
				Partial<Record<NoInfer<TRingId>, Readonly<AxonRingStageState>>>
			>;
			readonly metrics?: ReadonlyArray<AxonStageMetric>;
		}
	>;
}

interface BuilderState {
	readonly meta?: AxonBuilderMeta;
	readonly projection?: AxonProjection;
	readonly palettes: Readonly<Record<string, Partial<RisographPalette>>>;
	readonly nodes: ReadonlyArray<AxonNode>;
	readonly zones: ReadonlyArray<AxonZone>;
	readonly rings: ReadonlyArray<AxonRing>;
	readonly pipes: ReadonlyArray<AxonPipe>;
	readonly stages: ReadonlyArray<AxonStage>;
}

function cloneStageRings(
	rings:
		| Readonly<Partial<Record<string, Readonly<AxonRingStageState>>>>
		| undefined,
): Record<string, AxonRingStageState> | undefined {
	if (!rings) return undefined;
	const out: Record<string, AxonRingStageState> = {};
	for (const [key, val] of Object.entries(rings)) {
		if (val) {
			out[key] = { ...val };
		}
	}
	return out;
}

/**
 * Immutable, compile-time checked fluent builder for `AxonSpec`.
 *
 * Every `.palette()`, `.node()`, `.pipe()`, `.ring()`, and `.stage()` call returns a new
 * builder instance whose TypeScript literal unions narrow automatically so
 * typos in palette names, pipe endpoints, ring references, or stage node/pipe lists fail at
 * compile time with instant IDE autocomplete.
 */
export class AxonBuilder<
	TNodeId extends string = never,
	TPipeId extends string = never,
	TPaletteName extends string = KnownPaletteName,
	TStageId extends string = never,
	TRingId extends string = never,
> {
	readonly #state: BuilderState;

	constructor(state?: BuilderState) {
		this.#state = state ?? {
			palettes: {},
			nodes: [],
			zones: [],
			rings: [],
			pipes: [],
			stages: [],
		};
	}

	/**
	 * Sets diagram title, subtitle, optional viewBox, theme, and animation config.
	 */
	meta(
		meta: AxonBuilderMeta,
	): AxonBuilder<TNodeId, TPipeId, TPaletteName, TStageId, TRingId> {
		return new AxonBuilder({
			...this.#state,
			projection: meta.projection ?? this.#state.projection,
			meta: {
				...this.#state.meta,
				...meta,
			},
		});
	}

	/**
	 * Sets the diagram projection mode ("iso" for 3D isometric or "2d" for editorial 2D flow).
	 */
	projection(
		mode: AxonProjection,
	): AxonBuilder<TNodeId, TPipeId, TPaletteName, TStageId, TRingId> {
		return new AxonBuilder({
			...this.#state,
			projection: mode,
			meta: this.#state.meta
				? { ...this.#state.meta, projection: mode }
				: undefined,
		});
	}

	/**
	 * Registers a custom Risograph palette (full 6-token definition) or overrides
	 * a built-in palette (partial definition), adding `name` to allowed node palettes.
	 */
	palette<const TName extends string>(
		name: TName,
		definition: TName extends KnownPaletteName
			? Partial<RisographPalette>
			: RisographPalette,
	): AxonBuilder<TNodeId, TPipeId, TPaletteName | TName, TStageId, TRingId> {
		return new AxonBuilder({
			...this.#state,
			palettes: {
				...this.#state.palettes,
				[name]: { ...definition },
			},
		});
	}

	/**
	 * Adds an isometric prism node and registers its literal `id` into `TNodeId`.
	 */
	node<const TId extends string>(
		node: AxonNodeInput<TId, TPaletteName>,
	): AxonBuilder<TNodeId | TId, TPipeId, TPaletteName, TStageId, TRingId> {
		const normalized: AxonNode = {
			...node,
			metrics: node.metrics ? { ...node.metrics } : undefined,
		};
		return new AxonBuilder({
			...this.#state,
			nodes: [...this.#state.nodes, normalized],
		});
	}

	/**
	 * Connects two already-registered nodes and registers the pipe's literal `id` into `TPipeId`.
	 */
	pipe<const TId extends string>(
		pipe: AxonPipeInput<TId, TNodeId>,
	): AxonBuilder<TNodeId, TPipeId | TId, TPaletteName, TStageId, TRingId> {
		const normalized: AxonPipe = { ...pipe };
		return new AxonBuilder({
			...this.#state,
			pipes: [...this.#state.pipes, normalized],
		});
	}

	/**
	 * Groups already-registered nodes onto a labeled isometric floor plate zone.
	 */
	zone<const TId extends string>(
		zone: AxonZoneInput<TId, TNodeId, TPaletteName>,
	): AxonBuilder<TNodeId, TPipeId, TPaletteName, TStageId, TRingId> {
		const normalized: AxonZone = {
			...zone,
			nodes: [...zone.nodes],
		};
		return new AxonBuilder({
			...this.#state,
			zones: [...this.#state.zones, normalized],
		});
	}

	/**
	 * Adds a concentric isometric deployment ring and registers its literal `id` into `TRingId`.
	 */
	ring<const TId extends string>(
		ring: AxonRingInput<TId, TNodeId, TPaletteName>,
	): AxonBuilder<TNodeId, TPipeId, TPaletteName, TStageId, TRingId | TId> {
		const normalized: AxonRing = {
			...ring,
			center: ring.center ? { x: ring.center.x, y: ring.center.y } : undefined,
			nodes: ring.nodes ? [...ring.nodes] : undefined,
		};
		return new AxonBuilder({
			...this.#state,
			rings: [...this.#state.rings, normalized],
		});
	}

	/**
	 * Adds a storytelling stage referencing only registered node, pipe, and ring IDs.
	 */
	stage<const TId extends string>(
		stage: AxonStageInput<TId, TNodeId, TPipeId, TRingId>,
	): AxonBuilder<TNodeId, TPipeId, TPaletteName, TStageId | TId, TRingId> {
		const normalized: AxonStage = {
			...stage,
			activeNodes: [...stage.activeNodes],
			standbyNodes: stage.standbyNodes ? [...stage.standbyNodes] : undefined,
			legacyNodes: stage.legacyNodes ? [...stage.legacyNodes] : undefined,
			dangerNodes: stage.dangerNodes ? [...stage.dangerNodes] : undefined,
			destroyedNodes: stage.destroyedNodes
				? [...stage.destroyedNodes]
				: undefined,
			activePipes: [...stage.activePipes],
			rings: cloneStageRings(stage.rings),
			metrics: stage.metrics ? stage.metrics.map((m) => ({ ...m })) : undefined,
		};
		return new AxonBuilder({
			...this.#state,
			stages: [...this.#state.stages, normalized],
		});
	}

	/**
	 * Finalizes, validates, and returns a normalized `AxonSpec`.
	 * Throws a descriptive `Error` if required fields (such as `meta.title`, nodes,
	 * or stages) are missing or contain invalid runtime values.
	 */
	build(): AxonSpec {
		const meta = this.#state.meta;
		if (!meta || !meta.title || meta.title.trim().length === 0) {
			throw new Error(
				'AxonBuilder.build() requires `.meta({ title: "..." })` with a non-empty title.',
			);
		}

		const hasPalettes = Object.keys(this.#state.palettes).length > 0;
		const hasZones = this.#state.zones.length > 0;
		const hasRings = this.#state.rings.length > 0;
		const candidate: AxonSpec = {
			title: meta.title,
			subtitle: meta.subtitle,
			projection: this.#state.projection ?? meta.projection,
			viewBox: meta.viewBox,
			theme: meta.theme,
			animation: meta.animation,
			palettes: hasPalettes ? { ...this.#state.palettes } : undefined,
			nodes: this.#state.nodes.map((n) => ({
				...n,
				metrics: n.metrics ? { ...n.metrics } : undefined,
			})),
			zones: hasZones
				? this.#state.zones.map((z) => ({
						...z,
						nodes: [...z.nodes],
					}))
				: undefined,
			rings: hasRings
				? this.#state.rings.map((r) => ({
						...r,
						center: r.center ? { x: r.center.x, y: r.center.y } : undefined,
						nodes: r.nodes ? [...r.nodes] : undefined,
					}))
				: undefined,
			pipes: this.#state.pipes.map((p) => ({ ...p })),
			stages: this.#state.stages.map((s) => ({
				...s,
				activeNodes: [...s.activeNodes],
				standbyNodes: s.standbyNodes ? [...s.standbyNodes] : undefined,
				legacyNodes: s.legacyNodes ? [...s.legacyNodes] : undefined,
				dangerNodes: s.dangerNodes ? [...s.dangerNodes] : undefined,
				destroyedNodes: s.destroyedNodes ? [...s.destroyedNodes] : undefined,
				activePipes: [...s.activePipes],
				rings: cloneStageRings(s.rings),
				metrics: s.metrics ? s.metrics.map((m) => ({ ...m })) : undefined,
			})),
		};

		const parsed = validateAxonSpec(candidate);
		if (parsed.error || !parsed.spec) {
			throw new Error(`Invalid AxonSpec: ${parsed.error ?? "Unknown error"}`);
		}
		return parsed.spec;
	}
}

/**
 * Creates a strongly-typed, immutable fluent builder for authoring `AxonSpec`
 * diagrams with compile-time validation and IDE autocomplete for node IDs,
 * pipe IDs, ring IDs, and custom Risograph palettes.
 */
export function createAxonBuilder(
	initialMeta?: AxonBuilderMeta,
): AxonBuilder<never, never, KnownPaletteName, never, never> {
	const builder = new AxonBuilder<
		never,
		never,
		KnownPaletteName,
		never,
		never
	>();
	return initialMeta ? builder.meta(initialMeta) : builder;
}

/**
 * Declarative TypeScript helper for authoring an `AxonSpec` as a single object
 * literal with instant compile-time autocomplete and cross-reference validation
 * for node IDs, pipe IDs, ring IDs, custom palettes, themes, and animations.
 */
export function defineAxonSpec<
	const TNodeId extends string,
	const TPipeId extends string = never,
	const TPalettes extends Record<string, Partial<RisographPalette>> = Record<
		never,
		never
	>,
	const TRingId extends string = never,
>(spec: DefineAxonSpecInput<TNodeId, TPipeId, TPalettes, TRingId>): AxonSpec {
	const candidate: AxonSpec = {
		title: spec.title,
		subtitle: spec.subtitle,
		projection: spec.projection,
		viewBox: spec.viewBox,
		theme: spec.theme,
		animation: spec.animation,
		palettes: spec.palettes
			? Object.fromEntries(
					Object.entries(spec.palettes).map(([k, v]) => [k, { ...v }]),
				)
			: undefined,
		nodes: spec.nodes.map((node) => ({
			...node,
			metrics: node.metrics ? { ...node.metrics } : undefined,
		})),
		zones: spec.zones
			? spec.zones.map((zone) => ({
					...zone,
					nodes: [...zone.nodes],
				}))
			: undefined,
		rings: spec.rings
			? spec.rings.map((ring) => ({
					...ring,
					center: ring.center
						? { x: ring.center.x, y: ring.center.y }
						: undefined,
					nodes: ring.nodes ? [...ring.nodes] : undefined,
				}))
			: undefined,
		pipes: (spec.pipes ?? []).map((pipe) => ({ ...pipe })),
		stages: spec.stages.map((stage) => ({
			...stage,
			activeNodes: [...stage.activeNodes],
			standbyNodes: stage.standbyNodes ? [...stage.standbyNodes] : undefined,
			legacyNodes: stage.legacyNodes ? [...stage.legacyNodes] : undefined,
			dangerNodes: stage.dangerNodes ? [...stage.dangerNodes] : undefined,
			destroyedNodes: stage.destroyedNodes
				? [...stage.destroyedNodes]
				: undefined,
			activePipes: [...stage.activePipes],
			rings: cloneStageRings(stage.rings),
			metrics: stage.metrics ? stage.metrics.map((m) => ({ ...m })) : undefined,
		})),
	};

	const parsed = validateAxonSpec(candidate);
	if (parsed.error || !parsed.spec) {
		throw new Error(`Invalid AxonSpec: ${parsed.error ?? "Unknown error"}`);
	}
	return parsed.spec;
}
