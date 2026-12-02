import type {
	AxonAnimationConfig,
	AxonAnimationPreset,
	ResolvedAxonAnimation,
} from "./types.js";

/**
 * Curated exponential ease-out animation presets (zero bounce/elastic defaults).
 * All presets automatically yield to `prefers-reduced-motion: reduce`.
 */
export const AXON_ANIMATION_PRESETS: Record<
	AxonAnimationPreset,
	ResolvedAxonAnimation
> = {
	crisp: {
		enabled: true,
		preset: "crisp",
		dropDurationMs: 420,
		dropStaggerMs: 45,
		dropDistancePx: 22,
		easing: "cubic-bezier(0.16, 1, 0.3, 1)",
		pipeFlowSpeedSec: 1.4,
		connectDurationMs: 520,
		spotlightDimOpacity: 0.24,
	},
	smooth: {
		enabled: true,
		preset: "smooth",
		dropDurationMs: 560,
		dropStaggerMs: 60,
		dropDistancePx: 32,
		easing: "cubic-bezier(0.22, 1, 0.36, 1)",
		pipeFlowSpeedSec: 1.8,
		connectDurationMs: 640,
		spotlightDimOpacity: 0.28,
	},
	dramatic: {
		enabled: true,
		preset: "dramatic",
		dropDurationMs: 720,
		dropStaggerMs: 85,
		dropDistancePx: 48,
		easing: "cubic-bezier(0.12, 1, 0.24, 1)",
		pipeFlowSpeedSec: 1.1,
		connectDurationMs: 760,
		spotlightDimOpacity: 0.18,
	},
	none: {
		enabled: false,
		preset: "none",
		dropDurationMs: 0,
		dropStaggerMs: 0,
		dropDistancePx: 0,
		easing: "linear",
		pipeFlowSpeedSec: 0,
		connectDurationMs: 0,
		spotlightDimOpacity: 0.28,
	},
};

export const BUILT_IN_ANIMATION_PRESETS = Object.keys(
	AXON_ANIMATION_PRESETS,
) as AxonAnimationPreset[];

export function isAnimationPreset(value: string): value is AxonAnimationPreset {
	return Object.prototype.hasOwnProperty.call(AXON_ANIMATION_PRESETS, value);
}

function clampOpacity(value: number): number {
	return Math.max(0, Math.min(1, value));
}

function clampNonNegative(value: number): number {
	return Math.max(0, value);
}

/**
 * Resolves effective animation configuration by merging built-in preset defaults,
 * `spec.animation`, and `<AxonMap animation={...} />` prop overrides.
 */
export function resolveAnimationConfig(
	propAnimation?: AxonAnimationConfig,
	specAnimation?: AxonAnimationConfig,
): ResolvedAxonAnimation {
	const rawPreset = propAnimation?.preset ?? specAnimation?.preset ?? "crisp";
	const preset: AxonAnimationPreset = isAnimationPreset(rawPreset)
		? rawPreset
		: "crisp";
	const base = AXON_ANIMATION_PRESETS[preset];

	const enabled =
		propAnimation?.enabled ?? specAnimation?.enabled ?? base.enabled;

	const dropDurationMs = clampNonNegative(
		propAnimation?.dropDurationMs ??
			specAnimation?.dropDurationMs ??
			base.dropDurationMs,
	);
	const dropStaggerMs = clampNonNegative(
		propAnimation?.dropStaggerMs ??
			specAnimation?.dropStaggerMs ??
			base.dropStaggerMs,
	);
	const dropDistancePx = clampNonNegative(
		propAnimation?.dropDistancePx ??
			specAnimation?.dropDistancePx ??
			base.dropDistancePx,
	);
	const easing =
		propAnimation?.easing?.trim() ||
		specAnimation?.easing?.trim() ||
		base.easing;
	const pipeFlowSpeedSec = clampNonNegative(
		propAnimation?.pipeFlowSpeedSec ??
			specAnimation?.pipeFlowSpeedSec ??
			base.pipeFlowSpeedSec,
	);
	const connectDurationMs = clampNonNegative(
		propAnimation?.connectDurationMs ??
			specAnimation?.connectDurationMs ??
			base.connectDurationMs,
	);
	const spotlightDimOpacity = clampOpacity(
		propAnimation?.spotlightDimOpacity ??
			specAnimation?.spotlightDimOpacity ??
			base.spotlightDimOpacity,
	);

	return {
		enabled,
		preset,
		dropDurationMs: enabled ? dropDurationMs : 0,
		dropStaggerMs: enabled ? dropStaggerMs : 0,
		dropDistancePx: enabled ? dropDistancePx : 0,
		easing,
		pipeFlowSpeedSec: enabled ? pipeFlowSpeedSec : 0,
		connectDurationMs: enabled ? connectDurationMs : 0,
		spotlightDimOpacity,
	};
}

/**
 * Converts a resolved animation config into scoped CSS custom properties for `.axon-root`.
 */
export function getAnimationCssVars(
	animation: ResolvedAxonAnimation,
): Record<string, string> {
	return {
		"--axon-drop-duration": `${animation.dropDurationMs}ms`,
		"--axon-drop-distance": `${animation.dropDistancePx}px`,
		"--axon-easing": animation.easing,
		"--axon-pipe-speed": `${animation.pipeFlowSpeedSec}s`,
		"--axon-connect-duration": `${animation.connectDurationMs}ms`,
		"--axon-spotlight-dim": String(animation.spotlightDimOpacity),
	};
}
