import type {
	BrandPaletteName,
	BuiltInPaletteName,
	RisographPalette,
} from "./types.js";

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

/**
 * Default Risograph 3-face brand palettes for iconic infrastructure technologies
 * (Redis fiery orange-red vs. RabbitMQ warm tangerine orange, Postgres blue,
 * NGINX green, MinIO ruby, Kafka charcoal, etc.).
 */
export const BRAND_PALETTES: Record<BrandPaletteName, RisographPalette> = {
	redis: {
		top: "#E6372C",
		left: "#C42318",
		right: "#87140D",
		titleColor: "#FFF9D9",
		tagBg: "#87140D",
		tagText: "#FFF9D9",
	},
	valkey: {
		top: "#ECECFF",
		left: "#9DA3F7",
		right: "#3E46B8",
		titleColor: "#242A82",
		tagBg: "#242A82",
		tagText: "#FFF9D9",
	},
	rabbitmq: {
		top: "#FF7A1A",
		left: "#E05B00",
		right: "#A33E00",
		titleColor: "#1E120D",
		tagBg: "#1E120D",
		tagText: "#FFF9D9",
	},
	kafka: {
		top: "#2D333B",
		left: "#1E2329",
		right: "#111418",
		titleColor: "#FFF9D9",
		tagBg: "#111418",
		tagText: "#FFF9D9",
	},
	redpanda: {
		top: "#F25C3B",
		left: "#CC3B1D",
		right: "#8F240E",
		titleColor: "#FFF9D9",
		tagBg: "#8F240E",
		tagText: "#FFF9D9",
	},
	nats: {
		top: "#E0F4FC",
		left: "#6CC6EC",
		right: "#1A7FA8",
		titleColor: "#0F4D6B",
		tagBg: "#0F4D6B",
		tagText: "#FFF9D9",
	},
	postgres: {
		top: "#4B7FA8",
		left: "#336791",
		right: "#1F4363",
		titleColor: "#FFF9D9",
		tagBg: "#1F4363",
		tagText: "#FFF9D9",
	},
	mysql: {
		top: "#E0F2F7",
		left: "#58B2CA",
		right: "#00617A",
		titleColor: "#004659",
		tagBg: "#00556B",
		tagText: "#FFF9D9",
	},
	mongodb: {
		top: "#13AA52",
		left: "#0D823D",
		right: "#085728",
		titleColor: "#FFF9D9",
		tagBg: "#085728",
		tagText: "#FFF9D9",
	},
	clickhouse: {
		top: "#FFEA3D",
		left: "#E5C800",
		right: "#A68E00",
		titleColor: "#1E120D",
		tagBg: "#1E120D",
		tagText: "#FFEA3D",
	},
	nginx: {
		top: "#009639",
		left: "#00752C",
		right: "#004D1C",
		titleColor: "#FFF9D9",
		tagBg: "#004D1C",
		tagText: "#FFF9D9",
	},
	traefik: {
		top: "#37B4D4",
		left: "#1E8FAD",
		right: "#126178",
		titleColor: "#1E120D",
		tagBg: "#126178",
		tagText: "#FFF9D9",
	},
	caddy: {
		top: "#E5F4FF",
		left: "#7AC2F5",
		right: "#1F88C0",
		titleColor: "#104E73",
		tagBg: "#104E73",
		tagText: "#FFF9D9",
	},
	minio: {
		top: "#D63653",
		left: "#B0233E",
		right: "#7A1428",
		titleColor: "#FFF9D9",
		tagBg: "#7A1428",
		tagText: "#FFF9D9",
	},
	elastic: {
		top: "#00BFB3",
		left: "#00968C",
		right: "#00665F",
		titleColor: "#1E120D",
		tagBg: "#00524C",
		tagText: "#FFF9D9",
	},
	grafana: {
		top: "#F48A1E",
		left: "#D46908",
		right: "#964600",
		titleColor: "#1E120D",
		tagBg: "#1E120D",
		tagText: "#FFF9D9",
	},
	prometheus: {
		top: "#E6522C",
		left: "#C23A18",
		right: "#8A240B",
		titleColor: "#FFF9D9",
		tagBg: "#8A240B",
		tagText: "#FFF9D9",
	},
	memcached: {
		top: "#E6F5EA",
		left: "#8FD1A2",
		right: "#2E7D4A",
		titleColor: "#1D5430",
		tagBg: "#1D5430",
		tagText: "#FFF9D9",
	},
	supabase: {
		top: "#3ECF8E",
		left: "#24A86D",
		right: "#157348",
		titleColor: "#1E120D",
		tagBg: "#157348",
		tagText: "#FFF9D9",
	},
	cloudflare: {
		top: "#F6821F",
		left: "#D66406",
		right: "#994400",
		titleColor: "#1E120D",
		tagBg: "#1E120D",
		tagText: "#FFF9D9",
	},
};

export const BUILT_IN_PALETTE_NAMES = Object.keys(
	RISOGRAPH_PALETTES,
) as BuiltInPaletteName[];

export const BRAND_PALETTE_NAMES = Object.keys(
	BRAND_PALETTES,
) as BrandPaletteName[];

export function isBuiltInPalette(name: string): name is BuiltInPaletteName {
	return Object.prototype.hasOwnProperty.call(RISOGRAPH_PALETTES, name);
}

export function isBrandPalette(name: string): name is BrandPaletteName {
	return Object.prototype.hasOwnProperty.call(BRAND_PALETTES, name);
}

export function isKnownPalette(
	name: string,
): name is BuiltInPaletteName | BrandPaletteName {
	return isBuiltInPalette(name) || isBrandPalette(name);
}

const BRAND_MATCHERS: ReadonlyArray<{
	brand: BrandPaletteName;
	keywords: readonly string[];
}> = [
	{ brand: "redis", keywords: ["redis", "keydb", "dragonfly"] },
	{ brand: "valkey", keywords: ["valkey"] },
	{ brand: "rabbitmq", keywords: ["rabbitmq", "amqp"] },
	{ brand: "kafka", keywords: ["kafka"] },
	{ brand: "redpanda", keywords: ["redpanda"] },
	{ brand: "nats", keywords: ["nats"] },
	{
		brand: "postgres",
		keywords: ["postgres", "postgresql", "postgis", "pgvector", "timescale"],
	},
	{ brand: "mysql", keywords: ["mysql", "mariadb"] },
	{ brand: "mongodb", keywords: ["mongodb", "mongo"] },
	{ brand: "clickhouse", keywords: ["clickhouse"] },
	{ brand: "nginx", keywords: ["nginx"] },
	{ brand: "traefik", keywords: ["traefik"] },
	{ brand: "caddy", keywords: ["caddy"] },
	{ brand: "minio", keywords: ["minio"] },
	{
		brand: "elastic",
		keywords: ["elasticsearch", "opensearch", "kibana"],
	},
	{ brand: "grafana", keywords: ["grafana"] },
	{ brand: "prometheus", keywords: ["prometheus", "alertmanager"] },
	{ brand: "memcached", keywords: ["memcached"] },
	{ brand: "supabase", keywords: ["supabase"] },
	{ brand: "cloudflare", keywords: ["cloudflare", "cloudflared", "wrangler"] },
];

/**
 * Infers a default technology brand palette from a service name or container image
 * (e.g. `"redis:7.4-alpine"` -> `"redis"`, `"rabbitmq:3.13"` -> `"rabbitmq"`).
 */
export function inferBrandPalette(
	signal: string,
): BrandPaletteName | undefined {
	const lower = signal.toLowerCase();
	const tokens = lower.split(/[^a-z0-9]+/).filter((t) => t.length > 0);
	for (const entry of BRAND_MATCHERS) {
		for (const kw of entry.keywords) {
			if (tokens.includes(kw)) return entry.brand;
			if (kw.length >= 5 && lower.includes(kw)) return entry.brand;
		}
	}
	return undefined;
}

/**
 * Resolves a node's palette by merging user overrides with built-in Risograph
 * or technology brand presets.
 */
export function resolvePalette(
	name: string,
	customPalettes?: Record<string, Partial<RisographPalette>>,
): RisographPalette {
	const base = isBuiltInPalette(name)
		? RISOGRAPH_PALETTES[name]
		: isBrandPalette(name)
			? BRAND_PALETTES[name]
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
