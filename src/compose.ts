import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import {
	computeNodeObstacleRects,
	computePrismGeometry,
	rectsIntersect,
} from "./geometry.js";
import { inferBrandPalette } from "./palettes.js";
import type {
	AxonNode,
	AxonNodeShape,
	AxonPipe,
	AxonPipeKind,
	AxonPipeTransport,
	AxonShapeCount,
	AxonSpec,
	AxonStage,
	AxonTheme,
	AxonZone,
	BrandPaletteName,
	BuiltInPaletteName,
} from "./types.js";
import { validateAxonSpec } from "./validate.js";

export interface DockerComposePortObject {
	target?: number | string;
	published?: number | string;
	protocol?: string;
}

export interface DockerComposeVolumeObject {
	type?: string;
	source?: string;
	target?: string;
}

export interface DockerComposeDependsOnConfig {
	condition?: string;
	restart?: boolean;
}

export interface DockerComposeDeployConfig {
	replicas?: number;
	mode?: string;
}

export interface DockerComposeBuildConfig {
	context?: string;
	dockerfile?: string;
}

export interface DockerComposeService {
	image?: string;
	build?: string | DockerComposeBuildConfig;
	container_name?: string;
	ports?: ReadonlyArray<string | number | DockerComposePortObject>;
	expose?: ReadonlyArray<string | number>;
	depends_on?:
		| ReadonlyArray<string>
		| Record<string, DockerComposeDependsOnConfig | undefined>;
	links?: ReadonlyArray<string>;
	networks?: ReadonlyArray<string> | Record<string, unknown>;
	volumes?: ReadonlyArray<string | DockerComposeVolumeObject>;
	deploy?: DockerComposeDeployConfig;
	scale?: number;
	environment?: ReadonlyArray<string> | Record<string, unknown>;
	command?: string | ReadonlyArray<string>;
	labels?: ReadonlyArray<string> | Record<string, string>;
}

export interface DockerComposeNetworkConfig {
	driver?: string;
	external?: boolean | { name?: string };
	name?: string;
}

export interface DockerComposeSpec {
	name?: string;
	version?: string;
	services?: Record<string, DockerComposeService>;
	networks?: Record<string, DockerComposeNetworkConfig | null | undefined>;
	volumes?: Record<string, unknown>;
}

export interface FromDockerComposeOptions {
	/** Override the generated diagram title */
	title?: string;
	/** Override the generated diagram subtitle */
	subtitle?: string;
	/** Optional visual theme preset or custom token overrides */
	theme?: AxonTheme;
	/** Map Compose networks into isometric Axon zones (default: true) */
	includeZones?: boolean;
	/** Generate multi-stage breakdown when both compute and data/async tiers exist (default: true) */
	includeStages?: boolean;
}

type ServiceRole =
	| "ingress"
	| "web"
	| "api"
	| "database"
	| "cache"
	| "queue"
	| "storage"
	| "observability"
	| "worker";

interface NormalizedDependency {
	target: string;
	condition?: string;
}

interface NormalizedService {
	id: string;
	rawName: string;
	title: string;
	image?: string;
	ports: string[];
	volumes: string[];
	networks: string[];
	replicas: number;
	deployMode?: string;
	dependencies: NormalizedDependency[];
	role: ServiceRole;
	shape: AxonNodeShape;
	count?: AxonShapeCount;
	palette: BuiltInPaletteName | BrandPaletteName;
	badge: string;
}

const ZONE_PALETTE_ROTATION: readonly BuiltInPaletteName[] = [
	"cobalt",
	"emerald",
	"plum",
	"amber",
	"vermilion",
];

const DATABASE_KEYWORDS = [
	"postgres",
	"postgresql",
	"mysql",
	"mariadb",
	"mongo",
	"mongodb",
	"cockroach",
	"cassandra",
	"clickhouse",
	"timescale",
	"sqlite",
	"mssql",
	"oracle",
	"neo4j",
	"surrealdb",
	"influxdb",
	"supabase",
	"yugabyte",
	"vitess",
	"pgvector",
	"postgis",
] as const;

const CACHE_KEYWORDS = [
	"redis",
	"valkey",
	"memcached",
	"keydb",
	"dragonfly",
	"garnet",
] as const;

const QUEUE_KEYWORDS = [
	"kafka",
	"redpanda",
	"rabbitmq",
	"nats",
	"activemq",
	"mosquitto",
	"emqx",
	"pulsar",
	"celery",
	"bullmq",
	"sidekiq",
	"temporal",
	"localstack",
] as const;

const STORAGE_KEYWORDS = [
	"minio",
	"seaweedfs",
	"ceph",
	"garage",
	"rustfs",
	"elasticsearch",
	"opensearch",
	"meilisearch",
	"typesense",
	"solr",
	"qdrant",
	"weaviate",
	"milvus",
	"chroma",
	"etcd",
	"consul",
	"vault",
	"registry",
] as const;

const INGRESS_KEYWORDS = [
	"nginx",
	"traefik",
	"caddy",
	"envoy",
	"haproxy",
	"kong",
	"apisix",
	"krakend",
	"varnish",
	"gateway",
	"proxy",
	"ingress",
	"reverse-proxy",
	"loadbalancer",
	"lb",
] as const;

const OBSERVABILITY_KEYWORDS = [
	"prometheus",
	"grafana",
	"jaeger",
	"tempo",
	"loki",
	"otel",
	"opentelemetry",
	"alertmanager",
	"zipkin",
	"datadog",
	"vector",
	"fluentbit",
] as const;

const WEB_KEYWORDS = [
	"frontend",
	"web",
	"ui",
	"client",
	"storefront",
	"dashboard",
	"admin",
	"portal",
	"nextjs",
	"nuxt",
	"astro",
	"vite",
	"docs",
] as const;

const WORKER_KEYWORDS = [
	"worker",
	"consumer",
	"scheduler",
	"cron",
	"beat",
	"processor",
	"relay",
	"indexer",
	"migrator",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}

function clampShapeCount(replicas: number): AxonShapeCount {
	if (replicas <= 2) return 2;
	if (replicas === 3) return 3;
	return 4;
}

function sanitizeId(raw: string): string {
	const cleaned = raw
		.trim()
		.replace(/[^a-zA-Z0-9_-]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return cleaned.length > 0 ? cleaned : "service";
}

function humanizeIdentifier(raw: string): string {
	const words = raw
		.trim()
		.split(/[-_./:\s]+/)
		.filter((w) => w.length > 0);
	if (words.length === 0) return raw.trim() || "Service";

	const acronyms = new Set([
		"api",
		"db",
		"sql",
		"ui",
		"ux",
		"ssr",
		"cdn",
		"lb",
		"kv",
		"mq",
		"s3",
		"rpc",
		"grpc",
		"http",
		"otel",
		"dns",
		"vpc",
		"auth",
	]);

	return words
		.map((word) => {
			const lower = word.toLowerCase();
			if (acronyms.has(lower)) return lower.toUpperCase();
			return lower.charAt(0).toUpperCase() + lower.slice(1);
		})
		.join(" ");
}

function normalizeImageLabel(image: string | undefined): string | undefined {
	if (!image) return undefined;
	const trimmed = image.trim();
	if (trimmed.length === 0) return undefined;
	// Strip digest if present (e.g. repo/name:tag@sha256:...)
	const noDigest = trimmed.split("@")[0] ?? trimmed;
	const segments = noDigest.split("/");
	const last = segments[segments.length - 1] ?? noDigest;
	return last.length > 26 ? `${last.slice(0, 24)}…` : last;
}

function matchesKeyword(haystack: string, keywords: readonly string[]): boolean {
	const tokens = haystack
		.toLowerCase()
		.split(/[^a-z0-9]+/)
		.filter((t) => t.length > 0);
	for (const kw of keywords) {
		if (tokens.includes(kw)) return true;
	}
	const lower = haystack.toLowerCase();
	for (const kw of keywords) {
		if (kw.length >= 5 && lower.includes(kw)) return true;
	}
	return false;
}

function extractPorts(service: DockerComposeService): string[] {
	const result: string[] = [];
	const pushUnique = (entry: string) => {
		if (entry.length > 0 && !result.includes(entry)) {
			result.push(entry);
		}
	};

	if (Array.isArray(service.ports)) {
		for (const p of service.ports) {
			if (typeof p === "number" && Number.isFinite(p)) {
				pushUnique(String(p));
			} else if (typeof p === "string") {
				const cleaned = p.trim().replace(/\/(tcp|udp)$/i, "");
				if (cleaned.length > 0) pushUnique(cleaned);
			} else if (isRecord(p)) {
				const published =
					p.published !== undefined ? String(p.published).trim() : "";
				const target = p.target !== undefined ? String(p.target).trim() : "";
				if (published && target) {
					pushUnique(`${published}:${target}`);
				} else if (target || published) {
					pushUnique(target || published);
				}
			}
		}
	}

	if (Array.isArray(service.expose)) {
		for (const e of service.expose) {
			if (typeof e === "number" && Number.isFinite(e)) {
				pushUnique(`${e} (internal)`);
			} else if (typeof e === "string" && e.trim().length > 0) {
				pushUnique(`${e.trim()} (internal)`);
			}
		}
	}

	return result;
}

function extractVolumes(service: DockerComposeService): string[] {
	if (!Array.isArray(service.volumes)) return [];
	const result: string[] = [];
	for (const v of service.volumes) {
		if (typeof v === "string") {
			const trimmed = v.trim();
			if (trimmed.length > 0) result.push(trimmed);
		} else if (isRecord(v)) {
			const src = asNonEmptyString(v.source);
			const target = asNonEmptyString(v.target);
			if (src && target) result.push(`${src}:${target}`);
			else if (target) result.push(target);
			else if (src) result.push(src);
		}
	}
	return result;
}

function extractNetworks(service: DockerComposeService): string[] {
	if (!service.networks) return [];
	if (Array.isArray(service.networks)) {
		return service.networks
			.map((n) => (typeof n === "string" ? n.trim() : ""))
			.filter((n) => n.length > 0);
	}
	if (isRecord(service.networks)) {
		return Object.keys(service.networks)
			.map((k) => k.trim())
			.filter((k) => k.length > 0);
	}
	return [];
}

function extractDependencies(
	service: DockerComposeService,
): NormalizedDependency[] {
	const deps: NormalizedDependency[] = [];
	const seen = new Set<string>();

	const addDep = (rawTarget: string, condition?: string) => {
		const target = rawTarget.trim();
		if (!target || seen.has(target)) return;
		seen.add(target);
		deps.push({ target, condition });
	};

	if (Array.isArray(service.depends_on)) {
		for (const entry of service.depends_on) {
			if (typeof entry === "string") {
				addDep(entry);
			}
		}
	} else if (isRecord(service.depends_on)) {
		for (const [key, cfg] of Object.entries(service.depends_on)) {
			const condition =
				isRecord(cfg) && typeof cfg.condition === "string"
					? cfg.condition.trim()
					: undefined;
			addDep(key, condition);
		}
	}

	if (Array.isArray(service.links)) {
		for (const entry of service.links) {
			if (typeof entry === "string") {
				const target = entry.split(":")[0] ?? entry;
				addDep(target);
			}
		}
	}

	return deps;
}

function extractReplicas(service: DockerComposeService): {
	replicas: number;
	deployMode?: string;
} {
	let replicas = 1;
	let deployMode: string | undefined;

	if (isRecord(service.deploy)) {
		if (
			typeof service.deploy.replicas === "number" &&
			Number.isFinite(service.deploy.replicas) &&
			service.deploy.replicas >= 1
		) {
			replicas = Math.round(service.deploy.replicas);
		}
		if (typeof service.deploy.mode === "string") {
			deployMode = service.deploy.mode.trim();
		}
	}

	if (
		replicas === 1 &&
		typeof service.scale === "number" &&
		Number.isFinite(service.scale) &&
		service.scale >= 1
	) {
		replicas = Math.round(service.scale);
	}

	return { replicas, deployMode };
}

function inferServiceClassification(
	name: string,
	image: string | undefined,
	replicas: number,
	deployMode: string | undefined,
	volumes: readonly string[],
	ports: readonly string[],
): {
	role: ServiceRole;
	shape: AxonNodeShape;
	count?: AxonShapeCount;
	palette: BuiltInPaletteName | BrandPaletteName;
	badge: string;
} {
	const signal = `${name} ${image ?? ""}`.toLowerCase();
	const brandPalette = inferBrandPalette(signal);
	const isReplicated = replicas >= 2 || deployMode === "global";

	if (matchesKeyword(signal, DATABASE_KEYWORDS) || /\bdb\b/.test(signal)) {
		return {
			role: "database",
			shape: "cylinder",
			palette: brandPalette ?? "emerald",
			badge: "DATABASE",
		};
	}

	if (matchesKeyword(signal, CACHE_KEYWORDS) || /\bcache\b/.test(signal)) {
		return {
			role: "cache",
			shape: "cylinder",
			palette: brandPalette ?? "amber",
			badge: "CACHE",
		};
	}

	if (
		matchesKeyword(signal, QUEUE_KEYWORDS) ||
		/\b(queue|broker|mq|events?)\b/.test(signal)
	) {
		return {
			role: "queue",
			shape: "stack",
			count: isReplicated ? clampShapeCount(replicas) : 3,
			palette: brandPalette ?? "plum",
			badge: "BROKER",
		};
	}

	if (
		matchesKeyword(signal, STORAGE_KEYWORDS) ||
		/\b(storage|bucket|blob|search|index)\b/.test(signal)
	) {
		return {
			role: "storage",
			shape: "shard",
			count: isReplicated ? clampShapeCount(replicas) : 3,
			palette: brandPalette ?? "amber",
			badge: "STORAGE",
		};
	}

	if (matchesKeyword(signal, WORKER_KEYWORDS)) {
		if (isReplicated) {
			return {
				role: "worker",
				shape: "cluster",
				count: clampShapeCount(replicas),
				palette: brandPalette ?? "plum",
				badge: `${replicas}X WORKER`,
			};
		}
		return {
			role: "worker",
			shape: "stack",
			count: 3,
			palette: brandPalette ?? "plum",
			badge: "WORKER",
		};
	}

	if (isReplicated) {
		const isIngress = matchesKeyword(signal, INGRESS_KEYWORDS);
		return {
			role: isIngress ? "ingress" : "api",
			shape: "cluster",
			count: clampShapeCount(replicas),
			palette: brandPalette ?? (isIngress ? "vermilion" : "cobalt"),
			badge: `${deployMode === "global" ? "GLOBAL" : `${replicas}X`} CLUSTER`,
		};
	}

	if (matchesKeyword(signal, INGRESS_KEYWORDS)) {
		return {
			role: "ingress",
			shape: "cube",
			palette: brandPalette ?? "vermilion",
			badge: "GATEWAY",
		};
	}

	if (matchesKeyword(signal, OBSERVABILITY_KEYWORDS)) {
		return {
			role: "observability",
			shape: "cube",
			palette: brandPalette ?? "ink",
			badge: "TELEMETRY",
		};
	}

	if (matchesKeyword(signal, WEB_KEYWORDS)) {
		return {
			role: "web",
			shape: "cube",
			palette: brandPalette ?? "cobalt",
			badge: "FRONTEND",
		};
	}

	// Persistent volume-backed unknown service (no published HTTP port) -> storage shard
	if (volumes.length >= 2 && ports.length === 0) {
		return {
			role: "storage",
			shape: "shard",
			count: 3,
			palette: brandPalette ?? "amber",
			badge: "STORAGE",
		};
	}

	return {
		role: "api",
		shape: "cube",
		palette: brandPalette ?? "cobalt",
		badge: "SERVICE",
	};
}

function inferPipeMetadata(
	fromSvc: NormalizedService,
	toSvc: NormalizedService,
	condition?: string,
): {
	label?: string;
	kind: AxonPipeKind;
	transport?: AxonPipeTransport;
} {
	if (toSvc.role === "database") {
		return {
			label:
				condition === "service_healthy"
					? "SQL (Healthy)"
					: "SQL",
			kind: "sync",
		};
	}
	if (toSvc.role === "cache") {
		return { label: "Cache", kind: "sync" };
	}
	if (toSvc.role === "queue") {
		return { label: "Events", kind: "flow" };
	}
	if (toSvc.role === "storage") {
		return { label: "S3 / I/O", kind: "sync" };
	}
	if (toSvc.role === "observability") {
		return { label: "Metrics", kind: "flow", transport: "udp" };
	}
	if (fromSvc.role === "ingress") {
		return { label: "Proxy", kind: "flow" };
	}
	if (condition === "service_healthy") {
		return { label: "Healthy", kind: "flow" };
	}
	return { label: "RPC", kind: "flow" };
}

function buildServiceMetrics(svc: NormalizedService): Record<string, string> | undefined {
	const metrics: Record<string, string> = {};
	if (svc.image) {
		metrics.Image = svc.image;
	}
	if (svc.ports.length > 0) {
		metrics.Ports =
			svc.ports.length <= 2
				? svc.ports.join(", ")
				: `${svc.ports[0]} (+${svc.ports.length - 1})`;
	}
	if (svc.replicas > 1) {
		metrics.Replicas = `${svc.replicas}x`;
	} else if (svc.deployMode === "global") {
		metrics.Deploy = "global";
	}
	if (svc.volumes.length > 0) {
		metrics.Volumes =
			svc.volumes.length === 1
				? svc.volumes[0]
				: `${svc.volumes.length} mounts`;
	}
	if (svc.networks.length > 0) {
		metrics.Networks = svc.networks.join(", ");
	}
	return Object.keys(metrics).length > 0 ? metrics : undefined;
}

function buildServiceDetails(svc: NormalizedService): string {
	const parts: string[] = [];
	if (svc.image) {
		parts.push(`Container image ${svc.image}.`);
	} else {
		parts.push(`Compose service "${svc.rawName}".`);
	}
	if (svc.replicas > 1) {
		parts.push(`Scaled to ${svc.replicas} replicas.`);
	}
	if (svc.ports.length > 0) {
		parts.push(`Exposes ports ${svc.ports.join(", ")}.`);
	}
	if (svc.volumes.length > 0) {
		parts.push(
			`Mounts ${svc.volumes.length} volume${svc.volumes.length === 1 ? "" : "s"}.`,
		);
	}
	if (svc.networks.length > 0) {
		parts.push(`Attached to network ${svc.networks.join(", ")}.`);
	}
	return parts.join(" ");
}

function layoutServicesIsometric(
	services: readonly NormalizedService[],
	edges: ReadonlyArray<{ from: string; to: string }>,
): Map<string, { x: number; y: number }> {
	const serviceMap = new Map<string, NormalizedService>();
	const outgoing = new Map<string, string[]>();
	const incoming = new Map<string, string[]>();

	for (const svc of services) {
		serviceMap.set(svc.id, svc);
		outgoing.set(svc.id, []);
		incoming.set(svc.id, []);
	}

	for (const edge of edges) {
		if (edge.from === edge.to) continue;
		if (!serviceMap.has(edge.from) || !serviceMap.has(edge.to)) continue;
		outgoing.get(edge.from)?.push(edge.to);
		incoming.get(edge.to)?.push(edge.from);
	}

	// Assign longest-path topological layer safely (cycle-guarded)
	const layer = new Map<string, number>();
	for (const svc of services) {
		layer.set(svc.id, 0);
	}

	const maxRelaxations = Math.max(1, services.length);
	for (let iter = 0; iter < maxRelaxations; iter += 1) {
		let changed = false;
		for (const edge of edges) {
			if (edge.from === edge.to) continue;
			const fromLayer = layer.get(edge.from);
			const toLayer = layer.get(edge.to);
			if (fromLayer === undefined || toLayer === undefined) continue;
			if (toLayer < fromLayer + 1) {
				layer.set(edge.to, Math.min(maxRelaxations - 1, fromLayer + 1));
				changed = true;
			}
		}
		if (!changed) break;
	}

	// Keep stateful data/storage/observability sinks cleanly toward the right edge
	// when they have no outgoing dependencies and sit behind callers.
	let maxLayer = 0;
	for (const val of layer.values()) {
		if (val > maxLayer) maxLayer = val;
	}

	for (const svc of services) {
		const outCount = outgoing.get(svc.id)?.length ?? 0;
		const inCount = incoming.get(svc.id)?.length ?? 0;
		if (inCount === 0 && outCount === 0) {
			if (svc.role === "ingress" || svc.role === "web") {
				layer.set(svc.id, 0);
			} else if (
				svc.role === "database" ||
				svc.role === "cache" ||
				svc.role === "storage" ||
				svc.role === "observability"
			) {
				layer.set(svc.id, Math.max(1, maxLayer));
			} else if (maxLayer >= 1) {
				layer.set(svc.id, 1);
			}
		}
	}

	// Group services into layer buckets
	const buckets = new Map<number, NormalizedService[]>();
	for (const svc of services) {
		const l = layer.get(svc.id) ?? 0;
		const bucket = buckets.get(l) ?? [];
		bucket.push(svc);
		buckets.set(l, bucket);
	}

	const sortedLayers = Array.from(buckets.keys()).sort((a, b) => a - b);
	// Compact empty layer gaps
	const compactLayerIndex = new Map<number, number>();
	sortedLayers.forEach((rawL, idx) => {
		compactLayerIndex.set(rawL, idx);
	});

	// Order nodes inside each layer by primary network (keeps zone plates contiguous)
	// and neighbor barycenter to minimize crossing edges.
	const rowPosition = new Map<string, number>();
	for (const rawL of sortedLayers) {
		const bucket = buckets.get(rawL) ?? [];
		bucket.sort((a, b) => {
			const netA = a.networks[0] ?? "~";
			const netB = b.networks[0] ?? "~";
			if (netA !== netB) return netA.localeCompare(netB);

			const neighborsA = incoming.get(a.id) ?? [];
			const neighborsB = incoming.get(b.id) ?? [];
			const avgA =
				neighborsA.length > 0
					? neighborsA.reduce((acc, id) => acc + (rowPosition.get(id) ?? 0), 0) /
						neighborsA.length
					: 0;
			const avgB =
				neighborsB.length > 0
					? neighborsB.reduce((acc, id) => acc + (rowPosition.get(id) ?? 0), 0) /
						neighborsB.length
					: 0;
			if (avgA !== avgB) return avgA - avgB;
			return a.id.localeCompare(b.id);
		});

		bucket.forEach((svc, idx) => {
			rowPosition.set(svc.id, idx - (bucket.length - 1) / 2);
		});
	}

	const X_STEP = 1.48;
	const Y_STEP = 1.25;
	const coords = new Map<string, { x: number; y: number }>();

	for (const rawL of sortedLayers) {
		const xIdx = compactLayerIndex.get(rawL) ?? 0;
		const bucket = buckets.get(rawL) ?? [];
		const x = Number((xIdx * X_STEP).toFixed(2));
		bucket.forEach((svc, idx) => {
			const centeredIdx = idx - (bucket.length - 1) / 2;
			const y = Number((centeredIdx * Y_STEP).toFixed(2));
			coords.set(svc.id, { x, y });
		});
	}

	// Deterministic collision-free verification using Axon's actual prism obstacle boxes
	const buildTempNode = (svc: NormalizedService, pt: { x: number; y: number }): AxonNode => ({
		id: svc.id,
		title: svc.title,
		subtitle: svc.image,
		badge: svc.badge,
		palette: svc.palette,
		shape: svc.shape,
		count: svc.count,
		x: pt.x,
		y: pt.y,
	});

	for (let pass = 0; pass < 16; pass += 1) {
		let adjusted = false;
		for (let i = 0; i < services.length; i += 1) {
			for (let j = i + 1; j < services.length; j += 1) {
				const a = services[i];
				const b = services[j];
				const posA = coords.get(a.id);
				const posB = coords.get(b.id);
				if (!posA || !posB) continue;

				const rectsA = computeNodeObstacleRects(
					computePrismGeometry(buildTempNode(a, posA)),
					10,
				);
				const rectsB = computeNodeObstacleRects(
					computePrismGeometry(buildTempNode(b, posB)),
					10,
				);

				const collides = rectsA.some((ra) =>
					rectsB.some((rb) => rectsIntersect(ra, rb)),
				);
				if (collides) {
					if (posB.y >= posA.y) {
						coords.set(b.id, { x: posB.x, y: Number((posB.y + 0.45).toFixed(2)) });
					} else {
						coords.set(a.id, { x: posA.x, y: Number((posA.y + 0.45).toFixed(2)) });
					}
					adjusted = true;
				}
			}
		}
		if (!adjusted) break;
	}

	return coords;
}

function buildZonesFromNetworks(
	services: readonly NormalizedService[],
	rawCompose: DockerComposeSpec,
): AxonZone[] | undefined {
	const topNetworks = isRecord(rawCompose.networks)
		? Object.keys(rawCompose.networks)
		: [];
	const serviceNetworks = new Set<string>();
	for (const svc of services) {
		for (const net of svc.networks) {
			serviceNetworks.add(net);
		}
	}

	const allNetworks = new Set<string>([...topNetworks, ...serviceNetworks]);
	if (allNetworks.size === 0) return undefined;

	// If the file only references Compose's implicit "default" network and no other networks, skip redundant wrapper
	if (
		allNetworks.size === 1 &&
		allNetworks.has("default") &&
		!topNetworks.includes("default")
	) {
		return undefined;
	}

	const zones: AxonZone[] = [];
	const sortedNames = Array.from(allNetworks).sort((a, b) => a.localeCompare(b));
	let paletteIdx = 0;

	for (const netName of sortedNames) {
		const memberIds = services
			.filter((s) => s.networks.includes(netName))
			.map((s) => s.id);
		if (memberIds.length === 0) continue;

		const netConfig = isRecord(rawCompose.networks)
			? rawCompose.networks[netName]
			: undefined;
		const driver =
			isRecord(netConfig) && typeof netConfig.driver === "string"
				? netConfig.driver.trim()
				: undefined;
		const isExternal =
			isRecord(netConfig) &&
			(netConfig.external === true || isRecord(netConfig.external));

		const subtitleParts: string[] = [];
		if (driver) subtitleParts.push(driver);
		if (isExternal) subtitleParts.push("external");

		const lowerNet = netName.toLowerCase();
		const inferredShape: AxonZone["shape"] =
			/\b(edge|public|ingress|dmz|front|frontend|external|cdn)\b/.test(lowerNet)
				? "cloud"
				: /\b(internal|app|mesh|service|backend|core)\b/.test(lowerNet)
					? "organic"
					: "plate";

		zones.push({
			id: `net-${sanitizeId(netName)}`,
			label: humanizeIdentifier(netName),
			subtitle: subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined,
			nodes: memberIds,
			palette: ZONE_PALETTE_ROTATION[paletteIdx % ZONE_PALETTE_ROTATION.length],
			shape: inferredShape,
			borderStyle: "dashed",
		});
		paletteIdx += 1;
	}

	return zones.length > 0 ? zones : undefined;
}

function buildStagesFromServices(
	services: readonly NormalizedService[],
	pipes: readonly AxonPipe[],
	zones: readonly AxonZone[] | undefined,
	includeStages: boolean,
): AxonStage[] {
	const allNodeIds = services.map((s) => s.id);
	const allPipeIds = pipes.map((p) => p.id);
	const totalReplicas = services.reduce((acc, s) => acc + s.replicas, 0);
	const exposedPorts = services.reduce((acc, s) => acc + s.ports.length, 0);

	const fullMetrics = [
		{ label: "Services", value: String(services.length), tone: "neutral" as const },
		{ label: "Links", value: String(pipes.length), tone: "neutral" as const },
		...(totalReplicas > services.length
			? [
					{
						label: "Replicas",
						value: `${totalReplicas} instances`,
						tone: "good" as const,
					},
				]
			: []),
		...(zones && zones.length > 0
			? [
					{
						label: "Networks",
						value: String(zones.length),
						tone: "neutral" as const,
					},
				]
			: exposedPorts > 0
				? [
						{
							label: "Ports",
							value: String(exposedPorts),
							tone: "neutral" as const,
						},
					]
				: []),
	];

	const fullStage: AxonStage = {
		id: "topology",
		label: "01 Full Stack",
		headline: `${services.length} Compose service${services.length === 1 ? "" : "s"} mapped into isometric topology`,
		summary:
			pipes.length > 0
				? `Visualizes ${services.length} services, ${pipes.length} dependency link${pipes.length === 1 ? "" : "s"}${zones && zones.length > 0 ? `, and ${zones.length} network zone${zones.length === 1 ? "" : "s"}` : ""}.`
				: `Visualizes ${services.length} standalone Compose service${services.length === 1 ? "" : "s"}.`,
		activeNodes: allNodeIds,
		activePipes: allPipeIds,
		metrics: fullMetrics,
	};

	if (!includeStages || services.length < 2 || pipes.length === 0) {
		return [fullStage];
	}

	const dataRoles = new Set<ServiceRole>(["database", "cache", "storage"]);
	const asyncRoles = new Set<ServiceRole>(["queue", "worker", "observability"]);

	const computeNodes = services
		.filter((s) => !dataRoles.has(s.role) && !asyncRoles.has(s.role))
		.map((s) => s.id);
	const dataAndAsyncNodes = services
		.filter((s) => dataRoles.has(s.role) || asyncRoles.has(s.role))
		.map((s) => s.id);

	if (computeNodes.length === 0 || dataAndAsyncNodes.length === 0) {
		return [fullStage];
	}

	const computeSet = new Set(computeNodes);
	const dataSet = new Set(dataAndAsyncNodes);

	const computePipes = pipes
		.filter((p) => computeSet.has(p.from) && computeSet.has(p.to))
		.map((p) => p.id);
	const dataPipes = pipes
		.filter((p) => dataSet.has(p.to))
		.map((p) => p.id);

	const stages: AxonStage[] = [fullStage];

	if (computeNodes.length > 0) {
		stages.push({
			id: "compute-tier",
			label: "02 Compute & Edge",
			headline: "Ingress and application services handle request routing",
			summary: `Focuses on ${computeNodes.length} stateless entry and application service${computeNodes.length === 1 ? "" : "s"} while placing stateful dependencies on standby.`,
			activeNodes: computeNodes,
			standbyNodes: dataAndAsyncNodes,
			activePipes: computePipes,
		});
	}

	if (dataAndAsyncNodes.length > 0) {
		stages.push({
			id: "data-tier",
			label: "03 Data & State",
			headline: "Stateful storage, caches, and async brokers persist system state",
			summary: `Highlights ${dataAndAsyncNodes.length} stateful database, cache, storage, or broker service${dataAndAsyncNodes.length === 1 ? "" : "s"} and their upstream connections.`,
			activeNodes: dataAndAsyncNodes,
			standbyNodes: computeNodes,
			activePipes: dataPipes,
		});
	}

	return stages;
}

function parseRawComposeInput(
	input: string | DockerComposeSpec,
): DockerComposeSpec {
	let raw: unknown;

	if (typeof input === "string") {
		const trimmed = input.trim();
		if (trimmed.length === 0) {
			throw new Error(
				"Docker Compose input is empty. Provide a compose.yaml / docker-compose.yml string or object.",
			);
		}
		if (trimmed.startsWith("{")) {
			try {
				raw = JSON.parse(trimmed);
			} catch (err) {
				const msg = err instanceof Error ? err.message : "Invalid JSON syntax";
				throw new Error(`Docker Compose JSON parse error: ${msg}`);
			}
		} else {
			try {
				raw = parseYaml(trimmed);
			} catch (err) {
				const msg = err instanceof Error ? err.message : "Invalid YAML syntax";
				throw new Error(`Docker Compose YAML parse error: ${msg}`);
			}
		}
	} else {
		raw = input;
	}

	if (!isRecord(raw)) {
		throw new Error("Docker Compose root must be a YAML/JSON object.");
	}

	if (!isRecord(raw.services) || Object.keys(raw.services).length === 0) {
		throw new Error(
			'Docker Compose specification must contain a non-empty "services" map.',
		);
	}

	return raw as DockerComposeSpec;
}

/**
 * Extracts a validated, collision-free isometric `AxonSpec` directly from a
 * `docker-compose.yml` / `compose.yaml` YAML string, JSON string, or object.
 */
export function fromDockerCompose(
	input: string | DockerComposeSpec,
	options: FromDockerComposeOptions = {},
): AxonSpec {
	const compose = parseRawComposeInput(input);
	const servicesObj = compose.services ?? {};
	const includeZones = options.includeZones ?? true;
	const includeStages = options.includeStages ?? true;

	const rawEntries = Object.entries(servicesObj);
	const usedIds = new Set<string>();
	const rawNameToNodeId = new Map<string, string>();
	const normalizedServices: NormalizedService[] = [];

	for (const [rawName, rawSvc] of rawEntries) {
		if (!isRecord(rawSvc)) {
			throw new Error(
				`Invalid Docker Compose service "${rawName}": expected a service object.`,
			);
		}
		const svc = rawSvc as DockerComposeService;
		let id = sanitizeId(rawName);
		if (usedIds.has(id)) {
			let suffix = 2;
			while (usedIds.has(`${id}-${suffix}`)) {
				suffix += 1;
			}
			id = `${id}-${suffix}`;
		}
		usedIds.add(id);
		rawNameToNodeId.set(rawName, id);

		const image = normalizeImageLabel(asNonEmptyString(svc.image));
		const ports = extractPorts(svc);
		const volumes = extractVolumes(svc);
		const networks = extractNetworks(svc);
		const { replicas, deployMode } = extractReplicas(svc);
		const dependencies = extractDependencies(svc);
		const classification = inferServiceClassification(
			rawName,
			asNonEmptyString(svc.image),
			replicas,
			deployMode,
			volumes,
			ports,
		);

		normalizedServices.push({
			id,
			rawName,
			title: humanizeIdentifier(rawName),
			image,
			ports,
			volumes,
			networks,
			replicas,
			deployMode,
			dependencies,
			...classification,
		});
	}

	const serviceById = new Map<string, NormalizedService>();
	for (const svc of normalizedServices) {
		serviceById.set(svc.id, svc);
	}

	const rawEdges: Array<{
		from: string;
		to: string;
		condition?: string;
	}> = [];
	const seenEdgeKeys = new Set<string>();

	for (const svc of normalizedServices) {
		for (const dep of svc.dependencies) {
			const targetId = rawNameToNodeId.get(dep.target);
			if (!targetId || targetId === svc.id) continue;
			const edgeKey = `${svc.id}->${targetId}`;
			if (seenEdgeKeys.has(edgeKey)) continue;
			seenEdgeKeys.add(edgeKey);
			rawEdges.push({
				from: svc.id,
				to: targetId,
				condition: dep.condition,
			});
		}
	}

	const coords = layoutServicesIsometric(normalizedServices, rawEdges);

	const nodes: AxonNode[] = normalizedServices.map((svc) => {
		const pos = coords.get(svc.id) ?? { x: 0, y: 0 };
		return {
			id: svc.id,
			title: svc.title,
			subtitle: svc.image,
			badge: svc.badge,
			palette: svc.palette,
			shape: svc.shape,
			count: svc.count,
			x: pos.x,
			y: pos.y,
			details: buildServiceDetails(svc),
			metrics: buildServiceMetrics(svc),
		};
	});

	const usedPipeIds = new Set<string>();
	const pipes: AxonPipe[] = rawEdges.map((edge) => {
		const fromSvc = serviceById.get(edge.from);
		const toSvc = serviceById.get(edge.to);
		let pipeId = `${edge.from}-to-${edge.to}`;
		if (usedPipeIds.has(pipeId)) {
			let n = 2;
			while (usedPipeIds.has(`${pipeId}-${n}`)) n += 1;
			pipeId = `${pipeId}-${n}`;
		}
		usedPipeIds.add(pipeId);

		const meta =
			fromSvc && toSvc
				? inferPipeMetadata(fromSvc, toSvc, edge.condition)
				: { kind: "flow" as const };

		return {
			id: pipeId,
			from: edge.from,
			to: edge.to,
			label: meta.label,
			kind: meta.kind,
			transport: meta.transport,
		};
	});

	const zones = includeZones
		? buildZonesFromNetworks(normalizedServices, compose)
		: undefined;
	const stages = buildStagesFromServices(
		normalizedServices,
		pipes,
		zones,
		includeStages,
	);

	const projectName = asNonEmptyString(compose.name);
	const title =
		asNonEmptyString(options.title) ??
		(projectName ? `${humanizeIdentifier(projectName)} Stack` : "Docker Compose Architecture");
	const subtitle =
		asNonEmptyString(options.subtitle) ??
		`${normalizedServices.length} service${normalizedServices.length === 1 ? "" : "s"} · Extracted from Docker Compose`;

	const candidate: AxonSpec = {
		title,
		subtitle,
		theme: options.theme,
		nodes,
		zones,
		pipes,
		stages,
	};

	const validated = validateAxonSpec(candidate);
	if (validated.error || !validated.spec) {
		throw new Error(
			validated.error ?? "Failed to produce a valid AxonSpec from Docker Compose.",
		);
	}

	return validated.spec;
}

/**
 * Extracts a ready-to-edit Axon YAML specification (with VS Code JSON Schema
 * header comment) from a `docker-compose.yml` / `compose.yaml` input.
 */
export function fromDockerComposeToYaml(
	input: string | DockerComposeSpec,
	options: FromDockerComposeOptions = {},
): string {
	const spec = fromDockerCompose(input, options);
	const yamlBody = stringifyYaml(spec, {
		lineWidth: 100,
	});
	return `# yaml-language-server: $schema=https://unpkg.com/@roier/axon/axon.schema.json\n${yamlBody}`;
}
