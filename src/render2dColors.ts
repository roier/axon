import { resolvePalette } from "./palettes.js";
import type { ResolvedAxonTheme } from "./themes.js";
import type {
	AxonNode,
	AxonNodeKind,
	AxonNodeStatus,
	AxonPipe,
	AxonZone,
	RisographPalette,
} from "./types.js";

export interface Node2DColors {
	fill: string;
	stroke: string;
	titleColor: string;
	subtitleColor: string;
	badgeBg: string;
	badgeText: string;
	accentDot: string;
}

export interface Zone2DColors {
	fill: string;
	stroke: string;
	labelColor: string;
	subtitleColor: string;
	bannerBg: string;
	bannerText: string;
	legendDot: string;
}

type P2DTuple = readonly [
	fill: string,
	stroke: string,
	title: string,
	sub: string,
	zoneFill: string,
	zoneStroke: string,
	bannerBg: string,
	dot: string,
];

const P2D_LIGHT: Record<string, P2DTuple> = {
	emerald: ["#E3F7EC", "#146C3E", "#0D4F2D", "#146C3E", "#ECF9F2", "rgba(20, 108, 62, 0.34)", "#D4F2E2", "#146C3E"],
	vermilion: ["#FFF0EB", "#C93610", "#8C2308", "#A82B0A", "#FFF4F0", "rgba(201, 54, 16, 0.32)", "#FDE2D8", "#D93B12"],
	cobalt: ["#EBF3FF", "#1B5FB3", "#103D78", "#1B5FB3", "#F2F7FF", "rgba(27, 95, 179, 0.32)", "#DCEBFE", "#1B5FB3"],
	plum: ["#F6ECFA", "#6F2C8C", "#4A1861", "#6F2C8C", "#FAF3FD", "rgba(111, 44, 140, 0.32)", "#EEDBF6", "#6F2C8C"],
	amber: ["#FEF6DA", "#9A6309", "#5C3B04", "#7D5006", "#FFF9E6", "rgba(154, 99, 9, 0.32)", "#FDECB6", "#B45309"],
	ink: ["#EFF2F6", "#273745", "#16212B", "#334759", "#F5F2E4", "rgba(30, 18, 13, 0.24)", "#EAE4CF", "#273745"],
	danger: ["#FDECEB", "#C8281D", "#8F1B13", "#B02218", "#FEF3F2", "rgba(200, 40, 29, 0.34)", "#FBD5D2", "#C8281D"],
};

const P2D_DARK: Record<string, P2DTuple> = {
	emerald: ["#10281E", "#34D399", "#ECFDF5", "#6EE7B7", "rgba(16, 185, 129, 0.075)", "rgba(52, 211, 153, 0.34)", "rgba(16, 185, 129, 0.16)", "#34D399"],
	vermilion: ["#2D1712", "#FF6B4A", "#FFF1EC", "#FCA58F", "rgba(255, 107, 74, 0.08)", "rgba(255, 107, 74, 0.36)", "rgba(255, 107, 74, 0.16)", "#FF6B4A"],
	cobalt: ["#132036", "#60A5FA", "#EFF6FF", "#93C5FD", "rgba(96, 165, 250, 0.08)", "rgba(96, 165, 250, 0.34)", "rgba(96, 165, 250, 0.16)", "#60A5FA"],
	plum: ["#241730", "#C084FC", "#FAF5FF", "#D8B4FE", "rgba(192, 132, 252, 0.08)", "rgba(192, 132, 252, 0.34)", "rgba(192, 132, 252, 0.16)", "#C084FC"],
	amber: ["#2B2110", "#FBBF24", "#FEFCE8", "#FDE047", "rgba(251, 191, 36, 0.08)", "rgba(251, 191, 36, 0.34)", "rgba(251, 191, 36, 0.16)", "#FBBF24"],
	ink: ["#232B3A", "#94A3B8", "#F8FAFC", "#CBD5E1", "rgba(148, 163, 184, 0.07)", "rgba(148, 163, 184, 0.3)", "rgba(148, 163, 184, 0.15)", "#CBD5E1"],
	danger: ["#2E1418", "#F87171", "#FEF2F2", "#FCA5A5", "rgba(248, 113, 113, 0.08)", "rgba(248, 113, 113, 0.36)", "rgba(248, 113, 113, 0.16)", "#F87171"],
};

function getP2D(key: string, isDark: boolean): P2DTuple | undefined {
	return (isDark ? P2D_DARK : P2D_LIGHT)[key];
}

export function resolve2DNodeColors(
	node: AxonNode,
	kind: AxonNodeKind,
	status: AxonNodeStatus,
	customPalettes: Record<string, Partial<RisographPalette>> | undefined,
	themeName: ResolvedAxonTheme["name"],
): Node2DColors {
	if (themeName === "print") {
		if (kind === "milestone" && status === "active") {
			return { fill: "#111111", stroke: "#111111", titleColor: "#FFFFFF", subtitleColor: "#E5E5E5", badgeBg: "#FFFFFF", badgeText: "#111111", accentDot: "#111111" };
		}
		if (status === "standby" || status === "legacy" || status === "destroyed") {
			return { fill: "#FAFAFA", stroke: "#777777", titleColor: "#444444", subtitleColor: "#555555", badgeBg: "#EAEAEA", badgeText: "#222222", accentDot: "#555555" };
		}
		return { fill: kind === "emphasis" ? "#F4F4F4" : "#FFFFFF", stroke: "#111111", titleColor: "#111111", subtitleColor: "#3A3A3A", badgeBg: "#111111", badgeText: "#FFFFFF", accentDot: "#111111" };
	}

	const isDark = themeName === "dark";
	if (status === "standby" || status === "legacy" || status === "destroyed") {
		return isDark
			? { fill: "#191E2A", stroke: "rgba(241, 245, 249, 0.2)", titleColor: "#CBD5E1", subtitleColor: "#9AA6B8", badgeBg: "#252C3D", badgeText: "#CBD5E1", accentDot: "#94A3B8" }
			: { fill: "#FFFDF4", stroke: "rgba(30, 18, 13, 0.22)", titleColor: "#59463D", subtitleColor: "#6B574C", badgeBg: "#EFE7CC", badgeText: "#4A3A32", accentDot: "#7B6558" };
	}

	const paletteKey = status === "danger" ? "danger" : node.palette;
	const p = getP2D(paletteKey, isDark);
	const riso = resolvePalette(paletteKey, customPalettes);

	if (kind === "milestone") {
		const solidBg = isDark
			? paletteKey === "ink" ? "#F1F5F9" : (p?.[1] ?? riso.left)
			: paletteKey === "ink" ? "#1E120D" : (p?.[1] ?? riso.tagBg);
		return isDark
			? { fill: solidBg, stroke: solidBg, titleColor: "#12151C", subtitleColor: "#1E293B", badgeBg: "#12151C", badgeText: "#F1F5F9", accentDot: solidBg }
			: { fill: solidBg, stroke: solidBg, titleColor: "#FFF9D9", subtitleColor: "#F5EAD2", badgeBg: "#FFF9D9", badgeText: solidBg, accentDot: solidBg };
	}

	if (p) {
		return { fill: p[0], stroke: p[1], titleColor: p[2], subtitleColor: p[3], badgeBg: p[1], badgeText: isDark ? "#12151C" : "#FFFDF4", accentDot: p[7] };
	}

	return isDark
		? { fill: "#1E2534", stroke: riso.left, titleColor: "#F8FAFC", subtitleColor: "#CBD5E1", badgeBg: riso.tagBg, badgeText: riso.tagText, accentDot: riso.left }
		: { fill: "#FFFDF4", stroke: riso.right, titleColor: "#1E120D", subtitleColor: "#59463D", badgeBg: riso.tagBg, badgeText: riso.tagText, accentDot: riso.right };
}

export function resolve2DZoneColors(
	zone: AxonZone,
	customPalettes: Record<string, Partial<RisographPalette>> | undefined,
	themeName: ResolvedAxonTheme["name"],
): Zone2DColors {
	if (themeName === "print") {
		return {
			fill: "#FAFAFA",
			stroke: "rgba(17, 17, 17, 0.34)",
			labelColor: "#111111",
			subtitleColor: "#4A4A4A",
			bannerBg: "#EFEFEF",
			bannerText: "#111111",
			legendDot: "#111111",
		};
	}

	const isDark = themeName === "dark";
	const key = zone.palette ?? "ink";
	const p = getP2D(key, isDark);

	if (p) {
		return {
			fill: p[4],
			stroke: zone.color ?? p[5],
			labelColor: zone.color ?? p[2],
			subtitleColor: isDark ? "#9AA6B8" : "#59463D",
			bannerBg: p[6],
			bannerText: p[2],
			legendDot: zone.color ?? p[7],
		};
	}

	const riso = resolvePalette(key, customPalettes);
	return isDark
		? {
				fill: "rgba(148, 163, 184, 0.07)",
				stroke: zone.color ?? riso.left,
				labelColor: zone.color ?? "#E2E8F0",
				subtitleColor: "#9AA6B8",
				bannerBg: "rgba(148, 163, 184, 0.14)",
				bannerText: "#F1F5F9",
				legendDot: zone.color ?? riso.left,
			}
		: {
				fill: "#F7F3E3",
				stroke: zone.color ?? riso.right,
				labelColor: zone.color ?? "#1E120D",
				subtitleColor: "#59463D",
				bannerBg: "#EDE6CE",
				bannerText: "#1E120D",
				legendDot: zone.color ?? riso.right,
			};
}

export function resolve2DPipeColor(
	pipe: AxonPipe,
	fromNode: AxonNode,
	active: boolean,
	customPalettes: Record<string, Partial<RisographPalette>> | undefined,
	themeName: ResolvedAxonTheme["name"],
): string {
	if (!active) {
		if (themeName === "print") return "rgba(17, 17, 17, 0.28)";
		if (themeName === "dark") return "rgba(148, 163, 184, 0.34)";
		return "rgba(30, 18, 13, 0.26)";
	}
	if (pipe.color) return pipe.color;
	if (themeName === "print") return "#111111";

	const isDark = themeName === "dark";
	const p = getP2D(fromNode.palette, isDark);
	if (p) return p[1];
	const riso = resolvePalette(fromNode.palette, customPalettes);
	return isDark ? riso.left : riso.right;
}
