import type { BuiltInPaletteName, RisographPalette } from "./types.js";

/**
 * Curated Risograph 3-face shading presets inspired by tactile ink printmaking.
 * Each preset defines top, left (mid), and right (shadow) prism faces alongside
 * high-contrast ink title and pill badge colors.
 */
export const RISOGRAPH_PALETTES: Record<BuiltInPaletteName, RisographPalette> =
	{
		vermilion: {
			top: "#FE5226",
			left: "#D93B12",
			right: "#9A280B",
			titleColor: "#FFF9D9",
			tagBg: "#1E120D",
			tagText: "#FFF9D9",
		},
		cobalt: {
			top: "#EDF5FF",
			left: "#A8CCF7",
			right: "#1B5FB3",
			titleColor: "#103D78",
			tagBg: "#103D78",
			tagText: "#FFF9D9",
		},
		emerald: {
			top: "#E2F7EC",
			left: "#7FD3A7",
			right: "#146C3E",
			titleColor: "#146C3E",
			tagBg: "#146C3E",
			tagText: "#FFF9D9",
		},
		plum: {
			top: "#F7EEFA",
			left: "#D8B3E6",
			right: "#6F2C8C",
			titleColor: "#4A1861",
			tagBg: "#4A1861",
			tagText: "#FFF9D9",
		},
		amber: {
			top: "#FFFDF2",
			left: "#F6DF9A",
			right: "#C49123",
			titleColor: "#1E120D",
			tagBg: "#1E120D",
			tagText: "#FFF9D9",
		},
		ink: {
			top: "#3D5163",
			left: "#273745",
			right: "#16212B",
			titleColor: "#FFF9D9",
			tagBg: "#FE5226",
			tagText: "#FFF9D9",
		},
		danger: {
			top: "#FDECEB",
			left: "#F5B4B0",
			right: "#C8281D",
			titleColor: "#C8281D",
			tagBg: "#C8281D",
			tagText: "#FFF9D9",
		},
		standby: {
			top: "#F4EFE6",
			left: "#DFD5C5",
			right: "#9D8E7A",
			titleColor: "#5C5144",
			tagBg: "#7B6D5D",
			tagText: "#FFF9D9",
		},
	};

export const BUILT_IN_PALETTE_NAMES = Object.keys(
	RISOGRAPH_PALETTES,
) as BuiltInPaletteName[];

export function isBuiltInPalette(name: string): name is BuiltInPaletteName {
	return Object.prototype.hasOwnProperty.call(RISOGRAPH_PALETTES, name);
}

/**
 * Resolves a node's palette by merging user overrides with built-in Risograph presets.
 */
export function resolvePalette(
	name: string,
	customPalettes?: Record<string, Partial<RisographPalette>>,
): RisographPalette {
	const base = isBuiltInPalette(name)
		? RISOGRAPH_PALETTES[name]
		: RISOGRAPH_PALETTES.ink;
	const override = customPalettes?.[name];
	if (!override) return base;

	return {
		top: override.top ?? base.top,
		left: override.left ?? base.left,
		right: override.right ?? base.right,
		titleColor: override.titleColor ?? base.titleColor,
		tagBg: override.tagBg ?? base.tagBg,
		tagText: override.tagText ?? base.tagText,
	};
}
