import type {
	AxonTheme,
	AxonThemeTokens,
	BuiltInThemeName,
} from "./types.js";

/**
 * Curated surface themes for Axon architecture diagrams:
 * - `light`: Warm Risograph printmaking paper (`#FFF9D9`) with vermilion accents
 * - `dark`: Deep obsidian (`#12151C`) with crisp luminous ink strokes
 * - `print`: High-contrast monochrome editorial canvas for RFCs and printouts
 */
export const AXON_THEMES: Record<BuiltInThemeName, AxonThemeTokens> = {
	light: {
		paper: "#FFF9D9",
		ink: "#1E120D",
		inkMuted: "#59463D",
		grid: "#FE5226",
		surface: "#FFFDF2",
		border: "rgba(30, 18, 13, 0.22)",
		accent: "#FE5226",
		shadow: "rgba(30, 18, 13, 0.22)",
	},
	dark: {
		paper: "#12151C",
		ink: "#F1F5F9",
		inkMuted: "#9AA6B8",
		grid: "#60A5FA",
		surface: "#1A1F2B",
		border: "rgba(241, 245, 249, 0.18)",
		accent: "#FF6B4A",
		shadow: "rgba(2, 4, 10, 0.62)",
	},
	print: {
		paper: "#FFFFFF",
		ink: "#111111",
		inkMuted: "#4A4A4A",
		grid: "#111111",
		surface: "#F6F6F6",
		border: "rgba(17, 17, 17, 0.24)",
		accent: "#111111",
		shadow: "rgba(17, 17, 17, 0.14)",
	},
};

export const BUILT_IN_THEME_NAMES = Object.keys(
	AXON_THEMES,
) as BuiltInThemeName[];

export const THEME_TOKEN_KEYS = [
	"paper",
	"ink",
	"inkMuted",
	"grid",
	"surface",
	"border",
	"accent",
	"shadow",
] as const;

export function isBuiltInTheme(value: string): value is BuiltInThemeName {
	return Object.prototype.hasOwnProperty.call(AXON_THEMES, value);
}

export interface ResolvedAxonTheme {
	/** `"light" | "dark" | "print"` when using a built-in preset, or `"custom"` when overriding tokens */
	name: BuiltInThemeName | "custom";
	/** Complete resolved 8-token theme palette */
	tokens: AxonThemeTokens;
	/** Custom CSS property overrides (only populated when custom tokens are provided) */
	customVars: Record<string, string>;
}

/**
 * Resolves a theme preset name or custom `AxonThemeTokens` object into complete
 * theme tokens and scoped CSS custom properties.
 */
export function resolveTheme(
	propTheme?: AxonTheme,
	specTheme?: AxonTheme,
): ResolvedAxonTheme {
	const effective = propTheme ?? specTheme ?? "light";

	if (typeof effective === "string") {
		const presetName: BuiltInThemeName = isBuiltInTheme(effective)
			? effective
			: "light";
		return {
			name: presetName,
			tokens: AXON_THEMES[presetName],
			customVars: {},
		};
	}

	// Custom token object: merge onto light base (or spec preset if specTheme is a built-in name)
	const baseName: BuiltInThemeName =
		typeof specTheme === "string" && isBuiltInTheme(specTheme)
			? specTheme
			: "light";
	const base = AXON_THEMES[baseName];

	const tokens: AxonThemeTokens = {
		paper: effective.paper ?? base.paper,
		ink: effective.ink ?? base.ink,
		inkMuted: effective.inkMuted ?? base.inkMuted,
		grid: effective.grid ?? base.grid,
		surface: effective.surface ?? base.surface,
		border: effective.border ?? base.border,
		accent: effective.accent ?? base.accent,
		shadow: effective.shadow ?? base.shadow,
	};

	const customVars: Record<string, string> = {
		"--axon-paper": tokens.paper,
		"--axon-ink": tokens.ink,
		"--axon-ink-soft": tokens.inkMuted,
		"--axon-muted": tokens.inkMuted,
		"--axon-grid": tokens.grid,
		"--axon-surface": tokens.surface,
		"--axon-border": tokens.border,
		"--axon-border-strong": tokens.ink,
		"--axon-accent": tokens.accent,
		"--axon-shadow": tokens.shadow,
		"--axon-shadow-card": `0 8px 24px ${tokens.shadow}`,
	};

	return {
		name: "custom",
		tokens,
		customVars,
	};
}
