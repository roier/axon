import { resolvePalette } from "./palettes.js";
import type { ResolvedAxonTheme } from "./themes.js";
import type {
	AxonPaletteName,
	AxonSoundEvent,
	AxonSoundEventDetail,
	AxonTheme,
} from "./types.js";

export interface AxonBenchmarkSeries {
	id: string;
	/** Display series name (e.g. "Legacy Liquid" | "Bun + Inline CSS") */
	label: string;
	/** Optional built-in Risograph or brand palette name */
	palette?: AxonPaletteName;
	/** Optional explicit CSS color override */
	color?: string;
}

export interface AxonBenchmarkRow {
	/** Metric name (e.g. "Largest Contentful Paint") */
	label: string;
	/** 0..100 normalized baseline bar length (typically 100) */
	baselinePct: number;
	/** 0..100 normalized candidate bar length (e.g. 17.3 for 0.9s vs 5.2s) */
	candidatePct: number;
	/** Optional upper range bound (0..100) rendered as a translucent tail segment behind candidate bar */
	candidateRangeEndPct?: number;
	/** Bold callout beside candidate bar (e.g. "5.7× faster") */
	deltaLabel: string;
	/** Optional muted suffix (e.g. "(5.2s → 0.9s)") */
	deltaDetail?: string;
	/** Optional exact tabular baseline value for screen readers & tooltips */
	baselineValue?: string;
	/** Optional exact tabular candidate value for screen readers & tooltips */
	candidateValue?: string;
}

export interface AxonBenchmarkGroup {
	/** Group heading (e.g. "In the browser") */
	title: string;
	/** Optional context note (e.g. "Mobile Moto G4 · Slow 4G") */
	subtitle?: string;
	rows: AxonBenchmarkRow[];
}

export interface AxonBenchmarkSpec {
	/** Bold editorial headline (e.g. "Up to 5.7× faster LCP, with 0 ms blocking time.") */
	headline: string;
	/** Optional exact substring inside `headline` emphasized in candidate accent color (no gradient text) */
	highlightText?: string;
	/** Ordered pair of [baseline, candidate] series definitions */
	series: [AxonBenchmarkSeries, AxonBenchmarkSeries];
	/** Grouped metric rows separated by crisp hairline dividers */
	groups: AxonBenchmarkGroup[];
	/** Bottom takeaway line */
	caption: string;
	/** Optional gentle replay cadence in ms when playing & visible (default: 4600) */
	loopMs?: number;
}

export interface AxonBenchmarkProps {
	spec: AxonBenchmarkSpec;
	/** Visual theme preset ("light" | "dark" | "print") or custom theme tokens */
	theme?: AxonTheme;
	/** Optional audio hook — plugs straight into Web Audio engines like Tono */
	onSoundEvent?: (event: AxonSoundEvent, detail?: AxonSoundEventDetail) => void;
	/** Optional extra CSS class on the root container */
	className?: string;
	/** Enable viewport-gated gentle replay loop (default: true; defaults paused under prefers-reduced-motion) */
	autoPlay?: boolean;
	/** Override replay cadence in milliseconds (defaults to spec.loopMs ?? 4600) */
	loopMs?: number;
}

export interface BenchmarkBarTiming {
	baselineScale: number;
	candidateScale: number;
	rangeEndScale: number | null;
	baselineDurationMs: number;
	candidateDurationMs: number;
	deltaRevealDelayMs: number;
}

export interface BenchmarkSeriesResolvedColors {
	baselineBar: string;
	baselineSwatch: string;
	candidateBar: string;
	candidateRangeBg: string;
	candidateAccentText: string;
	candidateSwatch: string;
}

/**
 * Clamps any numeric percentage cleanly to `[0, 100]` with NaN/Infinity safety.
 */
export function clampBenchmarkPct(value: number): number {
	if (!Number.isFinite(value)) return 0;
	return Math.max(0, Math.min(100, value));
}

/**
 * Computes GPU-composited `scaleX` targets and proportional exponential ease-out durations
 * so a short candidate bar finishes crisp and early while the slower baseline bar finishes later.
 */
export function computeBenchmarkBarTiming(
	baselinePct: number,
	candidatePct: number,
	candidateRangeEndPct?: number,
	baseDurationMs = 1050,
): BenchmarkBarTiming {
	const safeBase = clampBenchmarkPct(baselinePct);
	const safeCand = clampBenchmarkPct(candidatePct);
	const safeRange =
		candidateRangeEndPct !== undefined && Number.isFinite(candidateRangeEndPct)
			? Math.max(safeCand, clampBenchmarkPct(candidateRangeEndPct))
			: null;

	const maxPct = Math.max(safeBase, safeRange ?? safeCand, 1);
	const baselineRatio = safeBase / maxPct;
	const candidateRatio = safeCand / maxPct;

	// Scale duration proportionally so shorter bars finish decisively faster
	const baselineDurationMs = Math.round(
		Math.max(280, Math.min(1300, baseDurationMs * (0.28 + 0.72 * baselineRatio))),
	);
	const candidateDurationMs = Math.round(
		Math.max(220, Math.min(1100, baseDurationMs * (0.22 + 0.72 * candidateRatio))),
	);

	// Reveal delta callout right as the candidate bar lands
	const deltaRevealDelayMs = Math.max(120, Math.round(candidateDurationMs * 0.72));

	return {
		baselineScale: Number((safeBase / 100).toFixed(4)),
		candidateScale: Number((safeCand / 100).toFixed(4)),
		rangeEndScale:
			safeRange !== null && safeRange > safeCand
				? Number((safeRange / 100).toFixed(4))
				: null,
		baselineDurationMs,
		candidateDurationMs,
		deltaRevealDelayMs,
	};
}

/**
 * Splits a headline around the first occurrence of `highlightText` so the matched
 * phrase can be rendered in crisp solid accent color without `dangerouslySetInnerHTML`.
 */
export function splitHeadlineHighlight(
	headline: string,
	highlightText?: string,
): { before: string; match: string | null; after: string } {
	if (!highlightText || highlightText.trim().length === 0) {
		return { before: headline, match: null, after: "" };
	}
	const idx = headline.indexOf(highlightText);
	if (idx === -1) {
		return { before: headline, match: null, after: "" };
	}
	return {
		before: headline.slice(0, idx),
		match: highlightText,
		after: headline.slice(idx + highlightText.length),
	};
}

type BenchAccentTuple = readonly [bar: string, text: string, range: string];

const BENCH_LIGHT: Record<string, BenchAccentTuple> = {
	vermilion: ["#D93B12", "#A82B0A", "rgba(217, 59, 18, 0.24)"],
	emerald: ["#146C3E", "#0E5731", "rgba(20, 108, 62, 0.24)"],
	cobalt: ["#1B5FB3", "#13478A", "rgba(27, 95, 179, 0.24)"],
	plum: ["#6F2C8C", "#531E6B", "rgba(111, 44, 140, 0.24)"],
	amber: ["#B45309", "#853D06", "rgba(180, 83, 9, 0.26)"],
	ink: ["#273745", "#16212B", "rgba(39, 55, 69, 0.24)"],
	danger: ["#C8281D", "#961D14", "rgba(200, 40, 29, 0.24)"],
};

const BENCH_DARK: Record<string, BenchAccentTuple> = {
	vermilion: ["#FF6B4A", "#FF866A", "rgba(255, 107, 74, 0.28)"],
	emerald: ["#34D399", "#6EE7B7", "rgba(52, 211, 153, 0.26)"],
	cobalt: ["#60A5FA", "#93C5FD", "rgba(96, 165, 250, 0.26)"],
	plum: ["#C084FC", "#D8B4FE", "rgba(192, 132, 252, 0.28)"],
	amber: ["#FBBF24", "#FDE047", "rgba(251, 191, 36, 0.28)"],
	ink: ["#CBD5E1", "#F1F5F9", "rgba(203, 213, 225, 0.26)"],
	danger: ["#F87171", "#FCA5A5", "rgba(248, 113, 113, 0.28)"],
};

export function resolveBenchmarkSeriesColors(
	series: [AxonBenchmarkSeries, AxonBenchmarkSeries],
	themeName: ResolvedAxonTheme["name"],
): BenchmarkSeriesResolvedColors {
	const [baseline, candidate] = series;

	if (themeName === "print") {
		return {
			baselineBar: "#9A9A9A",
			baselineSwatch: "#9A9A9A",
			candidateBar: "#111111",
			candidateRangeBg: "rgba(17, 17, 17, 0.24)",
			candidateAccentText: "#111111",
			candidateSwatch: "#111111",
		};
	}

	const isDark = themeName === "dark";
	const baselineBar =
		baseline.color ??
		(isDark ? "rgba(148, 163, 184, 0.42)" : "rgba(30, 18, 13, 0.22)");
	const baselineSwatch =
		baseline.color ?? (isDark ? "#64748B" : "#A69888");

	const candKey = candidate.palette ?? "vermilion";
	const p = (isDark ? BENCH_DARK : BENCH_LIGHT)[candKey];

	if (candidate.color) {
		return {
			baselineBar,
			baselineSwatch,
			candidateBar: candidate.color,
			candidateRangeBg:
				p?.[2] ??
				(isDark ? "rgba(255, 107, 74, 0.26)" : "rgba(217, 59, 18, 0.22)"),
			candidateAccentText: candidate.color,
			candidateSwatch: candidate.color,
		};
	}

	if (p) {
		return {
			baselineBar,
			baselineSwatch,
			candidateBar: p[0],
			candidateRangeBg: p[2],
			candidateAccentText: p[1],
			candidateSwatch: p[0],
		};
	}

	const riso = resolvePalette(candKey);
	const fallbackBar = isDark ? riso.left : riso.right;
	return {
		baselineBar,
		baselineSwatch,
		candidateBar: fallbackBar,
		candidateRangeBg: isDark
			? "rgba(148, 163, 184, 0.24)"
			: "rgba(30, 18, 13, 0.18)",
		candidateAccentText: fallbackBar,
		candidateSwatch: fallbackBar,
	};
}
