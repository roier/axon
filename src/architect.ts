import {
	computeNodeObstacleRects,
	computePrismGeometry,
	rectsIntersect,
} from "./geometry.js";
import type {
	AxonNode,
	AxonNodeShape,
	AxonPaletteName,
	AxonPipe,
	AxonPipeKind,
	AxonPipeTransport,
	AxonSpec,
	AxonStage,
	AxonStageMetric,
	AxonTheme,
	AxonZone,
} from "./types.js";

export type AppArchetype =
	| "landing"
	| "content-site"
	| "ecommerce"
	| "saas"
	| "api-backend"
	| "realtime-platform"
	| "ai-app"
	| "marketplace";

export type TrafficTier = "hobby" | "startup" | "growth" | "scale";

export type ArchitectureStrategyId =
	| "edge-lean"
	| "modern-paas"
	| "self-hosted-vps"
	| "cloud-native";

export type ArchitectureSlot =
	| "cdn"
	| "frontend"
	| "compute"
	| "database"
	| "cache"
	| "queue"
	| "storage"
	| "auth"
	| "payments"
	| "email"
	| "cms"
	| "search"
	| "ai"
	| "analytics";

export type ProviderEcosystem =
	| "edge"
	| "paas"
	| "vps"
	| "gcp"
	| "aws"
	| "saas";

export type QuoteCurrency = "USD" | "MXN" | "EUR";

export type CostRange = readonly [min: number, max: number];

export interface ProviderOption {
	readonly id: string;
	readonly name: string;
	readonly vendor: string;
	readonly slot: ArchitectureSlot;
	readonly ecosystem: ProviderEcosystem;
	readonly badge: string;
	readonly subtitle: string;
	readonly palette: AxonPaletteName;
	readonly shape: AxonNodeShape;
	readonly frameworks: readonly string[];
	readonly monthlyUsd: Readonly<Record<TrafficTier, CostRange>>;
	readonly setupDays: CostRange;
	readonly summary: string;
	readonly pros: readonly string[];
	readonly tradeoffs: readonly string[];
}

export interface ArchitectureStrategyMeta {
	readonly id: ArchitectureStrategyId;
	readonly name: string;
	readonly shortLabel: string;
	readonly tagline: string;
	readonly bestFor: string;
	readonly tradeoff: string;
}

export interface DetectedSignal {
	readonly capability: ArchitectureSlot | AppArchetype | TrafficTier;
	readonly matchedTerm: string;
}

export interface AppRequirements {
	readonly description: string;
	readonly title: string;
	readonly archetype: AppArchetype;
	readonly trafficTier: TrafficTier;
	readonly slots: readonly ArchitectureSlot[];
	readonly recommendedFrameworks: readonly string[];
	readonly detectedSignals: readonly DetectedSignal[];
}

export interface ArchitectureSlotSelection {
	readonly slot: ArchitectureSlot;
	readonly slotLabel: string;
	readonly nodeId: string;
	readonly selected: ProviderOption;
	readonly framework: string;
	readonly monthlyCost: CostRange;
	readonly setupDays: CostRange;
	readonly alternatives: readonly ProviderOption[];
}

export interface ArchitectureQuoteSummary {
	readonly currency: QuoteCurrency;
	readonly monthlyInfra: CostRange;
	readonly yearlyInfra: CostRange;
	readonly estimatedDevDays: CostRange;
	readonly estimatedDevCost: CostRange;
	readonly dayRate: number;
}

export interface ArchitectureQuote {
	readonly requirements: AppRequirements;
	readonly strategy: ArchitectureStrategyMeta;
	readonly selections: readonly ArchitectureSlotSelection[];
	readonly summary: ArchitectureQuoteSummary;
	readonly spec: AxonSpec;
}

export interface ArchitecturePlan {
	readonly requirements: AppRequirements;
	readonly activeStrategy: ArchitectureStrategyId;
	readonly quotes: Readonly<Record<ArchitectureStrategyId, ArchitectureQuote>>;
	readonly comparisonSpec: AxonSpec;
}

export interface AnalyzeAppOptions {
	readonly title?: string;
	readonly archetype?: AppArchetype;
	readonly trafficTier?: TrafficTier;
	readonly includeSlots?: readonly ArchitectureSlot[];
	readonly excludeSlots?: readonly ArchitectureSlot[];
}

export interface QuoteArchitectureOptions extends AnalyzeAppOptions {
	readonly strategy?: ArchitectureStrategyId;
	readonly overrides?: Partial<Record<ArchitectureSlot, string>>;
	readonly frameworkOverrides?: Partial<Record<ArchitectureSlot, string>>;
	readonly currency?: QuoteCurrency;
	/** Custom engineering day rate in the selected currency (defaults to USD 480 equivalent). */
	readonly dayRate?: number;
	readonly theme?: AxonTheme;
	readonly includeZones?: boolean;
}

export interface CurrencyConfig {
	readonly code: QuoteCurrency;
	readonly symbol: string;
	readonly rateFromUsd: number;
	readonly defaultDayRate: number;
}

export const QUOTE_CURRENCIES: Readonly<Record<QuoteCurrency, CurrencyConfig>> = {
	USD: { code: "USD", symbol: "$", rateFromUsd: 1, defaultDayRate: 480 },
	MXN: { code: "MXN", symbol: "MX$", rateFromUsd: 19.5, defaultDayRate: 7500 },
	EUR: { code: "EUR", symbol: "€", rateFromUsd: 0.92, defaultDayRate: 440 },
};

export const TRAFFIC_TIER_LABELS: Readonly<
	Record<TrafficTier, { readonly label: string; readonly detail: string }>
> = {
	hobby: { label: "MVP / Hobby", detail: "< 5k visits/mo" },
	startup: { label: "Startup", detail: "10k – 100k visits/mo" },
	growth: { label: "Growth", detail: "100k – 1M visits/mo" },
	scale: { label: "Scale", detail: "1M+ visits/mo & HA" },
};

export const ARCHETYPE_LABELS: Readonly<
	Record<AppArchetype, { readonly label: string; readonly frameworks: readonly string[] }>
> = {
	landing: {
		label: "Landing Page",
		frameworks: ["Astro", "Next.js (Static)", "Vite + React", "Eleventy"],
	},
	"content-site": {
		label: "Editorial / Content Site",
		frameworks: ["Astro", "Next.js", "SvelteKit", "Remix"],
	},
	ecommerce: {
		label: "Headless E-commerce",
		frameworks: ["Shopify Hydrogen", "Next.js Commerce", "Medusa + Astro", "Remix"],
	},
	saas: {
		label: "SaaS / Complex Platform",
		frameworks: ["Next.js", "Remix / React Router", "SvelteKit", "Nuxt"],
	},
	"api-backend": {
		label: "API & Automation Backend",
		frameworks: ["Hono", "Fastify", "Go (Fiber/Chi)", "FastAPI"],
	},
	"realtime-platform": {
		label: "Real-Time Collaborative App",
		frameworks: ["Next.js + Hono", "Remix + PartyKit", "SvelteKit + Bun", "Elixir Phoenix"],
	},
	"ai-app": {
		label: "AI-Powered Application",
		frameworks: ["Next.js + AI SDK", "Remix + Hono", "FastAPI + React", "Astro + Workers"],
	},
	marketplace: {
		label: "Multi-Vendor Marketplace",
		frameworks: ["Next.js", "Remix / React Router", "Medusa + Next.js", "Rails + Hotwire"],
	},
};

export const SLOT_LABELS: Readonly<Record<ArchitectureSlot, string>> = {
	cdn: "Edge / DNS / CDN",
	frontend: "Frontend & Web Hosting",
	compute: "API & Compute Runtime",
	database: "Primary Database",
	cache: "Cache & Sessions",
	queue: "Queues & Background Jobs",
	storage: "Object Storage & Media",
	auth: "Authentication & Identity",
	payments: "Payments & Billing",
	email: "Transactional Email",
	cms: "Headless CMS",
	search: "Search & Indexing",
	ai: "AI / LLM Inference",
	analytics: "Analytics & Telemetry",
};

export const ARCHITECTURE_STRATEGIES: Readonly<
	Record<ArchitectureStrategyId, ArchitectureStrategyMeta>
> = {
	"edge-lean": {
		id: "edge-lean",
		name: "Edge-First & Lean",
		shortLabel: "Edge-Lean",
		tagline: "Global edge network, zero egress fees, minimal fixed monthly cost.",
		bestFor: "Landing pages, content sites, global APIs, and lean startups optimizing for 100/100 CWV.",
		tradeoff: "V8 isolate limits on heavy CPU/long-running jobs; SQLite/D1 differs from full Postgres extensions.",
	},
	"modern-paas": {
		id: "modern-paas",
		name: "Modern PaaS / Fast Ship",
		shortLabel: "Modern PaaS",
		tagline: "Zero-ops Git deploys, branching databases, and best-in-class developer velocity.",
		bestFor: "SaaS teams, MVPs, and product squads prioritizing shipping speed over infra management.",
		tradeoff: "Usage-based overages can grow steeply at high bandwidth or seat counts if unmonitored.",
	},
	"self-hosted-vps": {
		id: "self-hosted-vps",
		name: "VPS Sovereign / Flat-Rate",
		shortLabel: "VPS Sovereign",
		tagline: "Predictable flat monthly bill on Hetzner/DO with Coolify + Docker and zero cloud lock-in.",
		bestFor: "Bootstrapped platforms, high-egress apps, and teams wanting full control without hyperscaler bills.",
		tradeoff: "You own OS updates, backups, and multi-region failover configuration.",
	},
	"cloud-native": {
		id: "cloud-native",
		name: "Hyperscaler (GCP / AWS)",
		shortLabel: "Hyperscaler",
		tagline: "Enterprise IAM, private VPCs, regional compliance, and managed autoscaling.",
		bestFor: "Regulated industries, enterprise contracts, SOC2/HIPAA mandates, and existing cloud commitments.",
		tradeoff: "Higher baseline cost, steeper IAM/networking complexity, and outbound egress charges.",
	},
};

export const ARCHITECTURE_STRATEGY_IDS: readonly ArchitectureStrategyId[] = [
	"edge-lean",
	"modern-paas",
	"self-hosted-vps",
	"cloud-native",
];

/**
 * Vendor-neutral catalog of real-world hosting, database, and service options.
 * Every architectural slot includes alternatives across Edge, Modern PaaS, VPS/Self-Hosted, and Hyperscalers.
 */
export const PROVIDER_CATALOG: readonly ProviderOption[] = [
	// --- CDN / Edge ---
	{
		id: "cloudflare-cdn",
		name: "Cloudflare Edge",
		vendor: "Cloudflare",
		slot: "cdn",
		ecosystem: "edge",
		badge: "EDGE / WAF",
		subtitle: "Anycast DNS + WAF",
		palette: "cloudflare",
		shape: "cluster",
		frameworks: ["Cloudflare Rules", "Zero-Config DNS"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 20], growth: [20, 200], scale: [200, 500] },
		setupDays: [0.5, 1],
		summary: "Global Anycast DNS, TLS, DDoS protection, and caching across 300+ PoPs with generous free tier.",
		pros: ["Free unlimited bandwidth & DDoS", "Instant SSL + edge caching", "Works in front of any origin"],
		tradeoffs: ["Enterprise WAF rules require higher plans"],
	},
	{
		id: "bunny-cdn",
		name: "Bunny.net CDN",
		vendor: "Bunny.net",
		slot: "cdn",
		ecosystem: "vps",
		badge: "CDN / PULL",
		subtitle: "Pay-as-you-go Edge",
		palette: "amber",
		shape: "cluster",
		frameworks: ["Pull Zones", "Edge Storage"],
		monthlyUsd: { hobby: [1, 5], startup: [5, 18], growth: [15, 60], scale: [50, 180] },
		setupDays: [0.5, 1],
		summary: "Transparent per-GB CDN pricing with strong media/video delivery and zero surprise tiers.",
		pros: ["Predictable $0.01/GB pricing", "Fast media optimization", "Independent European provider"],
		tradeoffs: ["Smaller edge compute ecosystem than Cloudflare"],
	},
	{
		id: "aws-cloudfront",
		name: "AWS CloudFront",
		vendor: "AWS",
		slot: "cdn",
		ecosystem: "aws",
		badge: "AWS CDN",
		subtitle: "Edge + AWS WAF",
		palette: "amber",
		shape: "cluster",
		frameworks: ["CloudFront Functions", "Lambda@Edge"],
		monthlyUsd: { hobby: [0, 5], startup: [10, 45], growth: [45, 220], scale: [180, 750] },
		setupDays: [1, 2],
		summary: "Tightly integrated with S3, ALB, and AWS IAM for enterprise cloud estates.",
		pros: ["Native S3/ALB/WAF integration", "Granular IAM & compliance"],
		tradeoffs: ["Egress pricing adds up quickly at high traffic", "Slower config propagation"],
	},

	// --- Frontend & Web Hosting ---
	{
		id: "cloudflare-pages",
		name: "Cloudflare Pages",
		vendor: "Cloudflare",
		slot: "frontend",
		ecosystem: "edge",
		badge: "EDGE SSR",
		subtitle: "Static + Edge Functions",
		palette: "cloudflare",
		shape: "stack",
		frameworks: ["Astro", "Remix / React Router", "Next.js (OpenNext)", "SvelteKit"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 5], growth: [5, 25], scale: [25, 95] },
		setupDays: [1, 3],
		summary: "Unlimited static bandwidth plus V8 edge SSR directly on Cloudflare's global network.",
		pros: ["Zero bandwidth overages", "Sub-30ms global TTFB", "Preview deploys per PR"],
		tradeoffs: ["Node-specific native modules need Workers compatibility"],
	},
	{
		id: "vercel",
		name: "Vercel",
		vendor: "Vercel",
		slot: "frontend",
		ecosystem: "paas",
		badge: "PAAS SSR",
		subtitle: "Next.js / Astro Edge",
		palette: "ink",
		shape: "stack",
		frameworks: ["Next.js", "Astro", "SvelteKit", "Remix"],
		monthlyUsd: { hobby: [0, 0], startup: [20, 40], growth: [40, 180], scale: [180, 650] },
		setupDays: [1, 2.5],
		summary: "Zero-config preview deployments, ISR, image optimization, and first-party Next.js support.",
		pros: ["Fastest DX & PR preview workflow", "Native Next.js App Router + ISR"],
		tradeoffs: ["Per-seat Pro pricing and bandwidth/function overages at scale"],
	},
	{
		id: "netlify",
		name: "Netlify",
		vendor: "Netlify",
		slot: "frontend",
		ecosystem: "paas",
		badge: "JAMSTACK",
		subtitle: "Static + Edge + Forms",
		palette: "emerald",
		shape: "stack",
		frameworks: ["Astro", "Eleventy", "Next.js", "Nuxt"],
		monthlyUsd: { hobby: [0, 0], startup: [19, 38], growth: [38, 140], scale: [140, 480] },
		setupDays: [1, 2.5],
		summary: "Polished static and SSR hosting with built-in forms, redirects, and Deno Edge Functions.",
		pros: ["Built-in form handling & split testing", "Great Astro & static workflow"],
		tradeoffs: ["Seat + bandwidth billing similar to other PaaS platforms"],
	},
	{
		id: "hetzner-caddy",
		name: "Hetzner + Coolify",
		vendor: "Hetzner / Self-Hosted",
		slot: "frontend",
		ecosystem: "vps",
		badge: "VPS / DOCKER",
		subtitle: "Caddy + Docker SSR",
		palette: "caddy",
		shape: "stack",
		frameworks: ["Astro", "Next.js (Standalone)", "Remix / Node", "Shopify Hydrogen"],
		monthlyUsd: { hobby: [5, 8], startup: [8, 18], growth: [18, 45], scale: [45, 140] },
		setupDays: [1.5, 3.5],
		summary: "Self-hosted PaaS experience via Coolify/Dokploy on Hetzner NVMe VPS with automatic Caddy HTTPS.",
		pros: ["Flat predictable pricing & 20 TB traffic included", "Full container portability, zero lock-in"],
		tradeoffs: ["Single-region unless paired with a CDN or multi-VPS setup"],
	},
	{
		id: "gcp-cloud-run-web",
		name: "GCP Cloud Run",
		vendor: "Google Cloud",
		slot: "frontend",
		ecosystem: "gcp",
		badge: "CLOUD RUN",
		subtitle: "Autoscaling Containers",
		palette: "cobalt",
		shape: "stack",
		frameworks: ["Shopify Hydrogen", "Next.js", "Remix", "Astro SSR"],
		monthlyUsd: { hobby: [0, 10], startup: [15, 55], growth: [55, 220], scale: [220, 750] },
		setupDays: [1.5, 3.5],
		summary: "Serverless container SSR that scales from zero to thousands of instances with full Node/Bun freedom.",
		pros: ["Standard Dockerfile, zero runtime limits", "Pay-per-request CPU with enterprise IAM"],
		tradeoffs: ["Cold starts unless min-instances >= 1", "Requires Cloud CDN or Cloudflare in front"],
	},
	{
		id: "shopify-oxygen",
		name: "Shopify Oxygen",
		vendor: "Shopify",
		slot: "frontend",
		ecosystem: "edge",
		badge: "OXYGEN EDGE",
		subtitle: "Hydrogen Storefront",
		palette: "emerald",
		shape: "stack",
		frameworks: ["Shopify Hydrogen", "Remix"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 0], growth: [0, 0], scale: [0, 0] },
		setupDays: [2, 4],
		summary: "Global V8 worker hosting included with Shopify plans for Hydrogen headless storefronts.",
		pros: ["Included in Shopify plan with no extra infra bill", "Sub-50ms edge SSR near Storefront API"],
		tradeoffs: ["Tied to Shopify ecosystem & Worker runtime limits"],
	},

	// --- Compute / API ---
	{
		id: "cloudflare-workers",
		name: "Cloudflare Workers",
		vendor: "Cloudflare",
		slot: "compute",
		ecosystem: "edge",
		badge: "EDGE API",
		subtitle: "Hono / V8 Isolates",
		palette: "cloudflare",
		shape: "cluster",
		frameworks: ["Hono", "itty-router", "TypeScript Workers"],
		monthlyUsd: { hobby: [0, 5], startup: [5, 15], growth: [15, 65], scale: [65, 240] },
		setupDays: [2, 5],
		summary: "Zero-cold-start global API compute with native bindings for D1, KV, R2, and Queues.",
		pros: ["0ms cold starts worldwide", "Extremely cheap per million requests"],
		tradeoffs: ["CPU time caps & non-Node runtime constraints for heavy libraries"],
	},
	{
		id: "fly-io",
		name: "Fly.io Machines",
		vendor: "Fly.io",
		slot: "compute",
		ecosystem: "paas",
		badge: "GLOBAL VM",
		subtitle: "Docker MicroVMs",
		palette: "plum",
		shape: "cluster",
		frameworks: ["Hono", "Fastify", "Go", "Node / Bun", "Elixir Phoenix"],
		monthlyUsd: { hobby: [5, 12], startup: [15, 45], growth: [45, 180], scale: [180, 620] },
		setupDays: [2, 5],
		summary: "Run full Docker containers & stateful WebSockets close to users across 30+ global regions.",
		pros: ["Real persistent WebSockets & background processes", "Simple multi-region Docker deploy"],
		tradeoffs: ["Requires careful volume/region architecture for HA"],
	},
	{
		id: "railway-render",
		name: "Render / Railway",
		vendor: "Render / Railway",
		slot: "compute",
		ecosystem: "paas",
		badge: "PAAS API",
		subtitle: "Managed Services",
		palette: "plum",
		shape: "cube",
		frameworks: ["Fastify", "NestJS", "Hono", "FastAPI", "Rails"],
		monthlyUsd: { hobby: [5, 10], startup: [15, 40], growth: [40, 160], scale: [160, 520] },
		setupDays: [2, 4.5],
		summary: "Push-to-deploy web services, cron jobs, and private networking with minimal DevOps.",
		pros: ["Fast setup for Node, Python, Go, or Rails", "Built-in logs & private internal network"],
		tradeoffs: ["Higher $/vCPU than raw VPS at scale"],
	},
	{
		id: "hetzner-coolify",
		name: "Hetzner VPS + Docker",
		vendor: "Hetzner / DigitalOcean",
		slot: "compute",
		ecosystem: "vps",
		badge: "VPS RUNTIME",
		subtitle: "Coolify / Compose",
		palette: "nginx",
		shape: "cluster",
		frameworks: ["Hono / Bun", "Fastify", "Go", "FastAPI", "Docker Compose"],
		monthlyUsd: { hobby: [6, 12], startup: [12, 28], growth: [28, 75], scale: [75, 220] },
		setupDays: [2.5, 5.5],
		summary: "Dedicated vCPU/NVMe containers orchestrated with Coolify or Docker Compose at a fraction of cloud cost.",
		pros: ["Up to 5x cheaper per vCPU/RAM than hyperscalers", "Predictable flat billing & full root control"],
		tradeoffs: ["Manual horizontal scaling & OS maintenance responsibility"],
	},
	{
		id: "gcp-cloud-run",
		name: "GCP Cloud Run API",
		vendor: "Google Cloud",
		slot: "compute",
		ecosystem: "gcp",
		badge: "CLOUD RUN",
		subtitle: "Managed Containers",
		palette: "cobalt",
		shape: "cluster",
		frameworks: ["Hono", "Fastify", "Go", "FastAPI", "Node / Bun"],
		monthlyUsd: { hobby: [0, 10], startup: [15, 60], growth: [60, 260], scale: [260, 900] },
		setupDays: [2.5, 5],
		summary: "Managed autoscaling HTTP/gRPC containers with VPC connectors, IAM, and Cloud Logging.",
		pros: ["Zero server patching + automatic traffic splitting", "Enterprise GCP IAM & Secret Manager"],
		tradeoffs: ["Not ideal for long-lived stateful sockets; cold starts if scaled to 0"],
	},
	{
		id: "aws-ecs-fargate",
		name: "AWS ECS Fargate",
		vendor: "AWS",
		slot: "compute",
		ecosystem: "aws",
		badge: "AWS ECS",
		subtitle: "Serverless Containers",
		palette: "amber",
		shape: "cluster",
		frameworks: ["Fastify", "NestJS", "Go", "FastAPI"],
		monthlyUsd: { hobby: [15, 30], startup: [40, 110], growth: [110, 380], scale: [380, 1250] },
		setupDays: [3, 6.5],
		summary: "Production container orchestration inside AWS VPC with ALB, IAM task roles, and CloudWatch.",
		pros: ["Battle-tested enterprise compliance & AWS ecosystem", "Fine-grained VPC security"],
		tradeoffs: ["Higher baseline cost (ALB + NAT Gateway) & verbose IaC setup"],
	},

	// --- Database ---
	{
		id: "cloudflare-d1-turso",
		name: "Turso / Cloudflare D1",
		vendor: "Turso / Cloudflare",
		slot: "database",
		ecosystem: "edge",
		badge: "EDGE SQL",
		subtitle: "Distributed SQLite",
		palette: "cloudflare",
		shape: "cylinder",
		frameworks: ["Drizzle ORM", "libSQL", "Kysely"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 15], growth: [15, 60], scale: [60, 220] },
		setupDays: [1.5, 3],
		summary: "Edge-replicated SQLite/libSQL with sub-10ms reads and native Workers/HTTP access.",
		pros: ["Ultra-low read latency at the edge", "Zero connection-pool headaches"],
		tradeoffs: ["No full PostgreSQL extensions (pgvector/PostGIS); single-writer model"],
	},
	{
		id: "neon-postgres",
		name: "Neon Serverless Postgres",
		vendor: "Neon",
		slot: "database",
		ecosystem: "paas",
		badge: "POSTGRES",
		subtitle: "Serverless + Branching",
		palette: "postgres",
		shape: "cylinder",
		frameworks: ["Drizzle ORM", "Prisma", "PostgreSQL 17"],
		monthlyUsd: { hobby: [0, 0], startup: [19, 45], growth: [45, 180], scale: [180, 680] },
		setupDays: [1.5, 3],
		summary: "Serverless PostgreSQL with instant copy-on-write DB branches per PR and scale-to-zero compute.",
		pros: ["Real PostgreSQL + pgvector + branching per PR", "HTTP/WebSocket driver works on edge"],
		tradeoffs: ["Compute-hour billing can rise under continuous heavy write load"],
	},
	{
		id: "supabase-postgres",
		name: "Supabase Postgres",
		vendor: "Supabase",
		slot: "database",
		ecosystem: "paas",
		badge: "SUPABASE",
		subtitle: "Postgres + Realtime",
		palette: "supabase",
		shape: "cylinder",
		frameworks: ["PostgreSQL", "Drizzle / Prisma", "Row Level Security"],
		monthlyUsd: { hobby: [0, 0], startup: [25, 50], growth: [50, 200], scale: [200, 750] },
		setupDays: [1.5, 3],
		summary: "Managed PostgreSQL paired with Realtime subscriptions, Storage, and Row Level Security.",
		pros: ["All-in-one Postgres + Realtime + Dashboard", "Open-source & self-hostable escape hatch"],
		tradeoffs: ["Free tier pauses after inactivity; RLS needs careful policy design"],
	},
	{
		id: "vps-postgres",
		name: "Self-Hosted PostgreSQL",
		vendor: "Hetzner / Docker",
		slot: "database",
		ecosystem: "vps",
		badge: "VPS SQL",
		subtitle: "Postgres 17 + pgBackRest",
		palette: "postgres",
		shape: "cylinder",
		frameworks: ["PostgreSQL 17", "Drizzle ORM", "PgBouncer"],
		monthlyUsd: { hobby: [0, 6], startup: [8, 20], growth: [25, 65], scale: [80, 240] },
		setupDays: [2, 4],
		summary: "Dedicated NVMe PostgreSQL running on your VPS with automated encrypted backups to S3/R2.",
		pros: ["Raw NVMe IOPS at ~1/4 the cost of managed cloud SQL", "Full extension & tuning freedom"],
		tradeoffs: ["You manage backups, point-in-time recovery drills, and failover"],
	},
	{
		id: "gcp-cloud-sql",
		name: "GCP Cloud SQL",
		vendor: "Google Cloud",
		slot: "database",
		ecosystem: "gcp",
		badge: "CLOUD SQL",
		subtitle: "Managed PostgreSQL",
		palette: "postgres",
		shape: "cylinder",
		frameworks: ["PostgreSQL 16/17", "Drizzle / Prisma"],
		monthlyUsd: { hobby: [15, 35], startup: [45, 120], growth: [140, 420], scale: [450, 1400] },
		setupDays: [2, 4],
		summary: "Fully managed PostgreSQL with automated backups, HA standbys, and private VPC peering.",
		pros: ["Automated PITR, HA failover, and compliance", "Private IAM integration with Cloud Run"],
		tradeoffs: ["Noticeably more expensive than Neon or VPS Postgres at low traffic"],
	},
	{
		id: "aws-rds-postgres",
		name: "AWS RDS PostgreSQL",
		vendor: "AWS",
		slot: "database",
		ecosystem: "aws",
		badge: "AWS RDS",
		subtitle: "Multi-AZ Postgres",
		palette: "postgres",
		shape: "cylinder",
		frameworks: ["PostgreSQL 16/17", "Prisma / Drizzle"],
		monthlyUsd: { hobby: [18, 40], startup: [55, 140], growth: [160, 480], scale: [500, 1600] },
		setupDays: [2, 4.5],
		summary: "Industry-standard managed PostgreSQL with Multi-AZ failover and automated snapshots.",
		pros: ["Mature enterprise tooling & read replicas", "Broad compliance certifications"],
		tradeoffs: ["High Multi-AZ cost & RDS Proxy needed for serverless connections"],
	},

	// --- Cache & Sessions ---
	{
		id: "upstash-redis",
		name: "Upstash Redis",
		vendor: "Upstash",
		slot: "cache",
		ecosystem: "paas",
		badge: "SERVERLESS KV",
		subtitle: "HTTP / REST Redis",
		palette: "redis",
		shape: "shard",
		frameworks: ["@upstash/redis", "Rate Limiting"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 20], growth: [20, 90], scale: [90, 320] },
		setupDays: [0.5, 1.5],
		summary: "Serverless per-request Redis reachable over HTTP from Workers, Vercel, and containers.",
		pros: ["Works cleanly from edge isolates (no TCP sockets needed)", "Pay-per-command free tier"],
		tradeoffs: ["Higher per-op latency than co-located VPC Redis under very high QPS"],
	},
	{
		id: "cloudflare-kv",
		name: "Cloudflare KV",
		vendor: "Cloudflare",
		slot: "cache",
		ecosystem: "edge",
		badge: "EDGE KV",
		subtitle: "Global Read Cache",
		palette: "cloudflare",
		shape: "shard",
		frameworks: ["Workers KV", "Cache API"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 5], growth: [5, 25], scale: [25, 110] },
		setupDays: [0.5, 1],
		summary: "Globally replicated key-value store optimized for high-read caching and config flags.",
		pros: ["Ultra-fast global reads", "Zero connection management"],
		tradeoffs: ["Eventually consistent (~60s propagation); not suited for atomic locks"],
	},
	{
		id: "vps-valkey",
		name: "Self-Hosted Valkey",
		vendor: "Hetzner / Docker",
		slot: "cache",
		ecosystem: "vps",
		badge: "VALKEY / REDIS",
		subtitle: "In-Memory Cache",
		palette: "valkey",
		shape: "shard",
		frameworks: ["Valkey 8", "ioredis", "BullMQ"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 6], growth: [6, 20], scale: [20, 65] },
		setupDays: [0.5, 1.5],
		summary: "Open-source Redis-compatible Valkey running co-located with your API for <1ms latency.",
		pros: ["Sub-millisecond private network latency", "Zero per-command billing"],
		tradeoffs: ["Requires persistence/memory monitoring on your host"],
	},
	{
		id: "gcp-memorystore",
		name: "Cloud Memorystore",
		vendor: "Google Cloud / AWS",
		slot: "cache",
		ecosystem: "gcp",
		badge: "MANAGED REDIS",
		subtitle: "VPC Redis / Valkey",
		palette: "redis",
		shape: "shard",
		frameworks: ["ioredis", "node-redis"],
		monthlyUsd: { hobby: [30, 50], startup: [50, 110], growth: [110, 290], scale: [290, 850] },
		setupDays: [1, 2],
		summary: "Managed in-memory Redis/Valkey inside a private cloud VPC with automated failover.",
		pros: ["Zero patching & private VPC latency", "SLA-backed HA replicas"],
		tradeoffs: ["Steep minimum hourly floor even when nearly idle"],
	},

	// --- Queues & Background Jobs ---
	{
		id: "cloudflare-queues",
		name: "Cloudflare Queues",
		vendor: "Cloudflare",
		slot: "queue",
		ecosystem: "edge",
		badge: "EDGE QUEUE",
		subtitle: "Async Batch Workers",
		palette: "cloudflare",
		shape: "stack",
		frameworks: ["Workers Queues", "DLQ Retries"],
		monthlyUsd: { hobby: [0, 5], startup: [5, 15], growth: [15, 50], scale: [50, 180] },
		setupDays: [1, 2],
		summary: "Serverless message queues with automatic batching, retries, and dead-letter queues.",
		pros: ["Zero egress & native Workers consumer", "Simple at-least-once delivery"],
		tradeoffs: ["Bound to Cloudflare Workers runtime"],
	},
	{
		id: "upstash-qstash",
		name: "Upstash QStash / Inngest",
		vendor: "Upstash / Inngest",
		slot: "queue",
		ecosystem: "paas",
		badge: "JOBS / WORKFLOW",
		subtitle: "HTTP Retries + Cron",
		palette: "rabbitmq",
		shape: "stack",
		frameworks: ["Inngest", "Trigger.dev", "QStash"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 25], growth: [25, 110], scale: [110, 380] },
		setupDays: [1, 2.5],
		summary: "Durable HTTP-based background workflows, webhooks, and scheduled jobs with step replay.",
		pros: ["Works with serverless/edge endpoints", "Built-in step retries & visual trace UI"],
		tradeoffs: ["Per-step pricing at very high event volume"],
	},
	{
		id: "vps-bullmq",
		name: "BullMQ / RabbitMQ",
		vendor: "Self-Hosted",
		slot: "queue",
		ecosystem: "vps",
		badge: "WORKERS / MQ",
		subtitle: "Valkey + BullMQ",
		palette: "rabbitmq",
		shape: "stack",
		frameworks: ["BullMQ", "RabbitMQ", "NATS JetStream"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 10], growth: [10, 30], scale: [30, 95] },
		setupDays: [1.5, 3],
		summary: "High-throughput background job workers powered by Valkey/BullMQ or NATS on your VPS.",
		pros: ["Millions of jobs with zero per-message fees", "Long-running tasks without timeouts"],
		tradeoffs: ["You operate worker processes and dead-letter alerting"],
	},
	{
		id: "aws-sqs-cloudtasks",
		name: "Cloud Tasks / AWS SQS",
		vendor: "GCP / AWS",
		slot: "queue",
		ecosystem: "gcp",
		badge: "CLOUD QUEUE",
		subtitle: "Managed Pub/Sub + DLQ",
		palette: "kafka",
		shape: "stack",
		frameworks: ["Cloud Pub/Sub", "AWS SQS", "EventBridge"],
		monthlyUsd: { hobby: [0, 2], startup: [2, 15], growth: [15, 75], scale: [75, 280] },
		setupDays: [1.5, 3],
		summary: "Managed cloud queues and Pub/Sub topics with enterprise IAM and dead-letter routing.",
		pros: ["Virtually unlimited scale & durability", "Native cloud IAM delivery"],
		tradeoffs: ["Requires cloud SDKs & IAM role boilerplate"],
	},

	// --- Object Storage ---
	{
		id: "cloudflare-r2",
		name: "Cloudflare R2",
		vendor: "Cloudflare",
		slot: "storage",
		ecosystem: "edge",
		badge: "S3 / ZERO EGRESS",
		subtitle: "Object & Media Store",
		palette: "cloudflare",
		shape: "shard",
		frameworks: ["S3-Compatible SDK", "Presigned URLs"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 10], growth: [10, 45], scale: [45, 180] },
		setupDays: [0.5, 1.5],
		summary: "S3-compatible object storage with zero egress fees — ideal for uploads, images, and backups.",
		pros: ["$0 outbound bandwidth fees", "Drop-in S3 SDK compatibility"],
		tradeoffs: ["Class A/B op fees for millions of tiny writes"],
	},
	{
		id: "supabase-storage",
		name: "Supabase / UploadThing",
		vendor: "Supabase / PaaS",
		slot: "storage",
		ecosystem: "paas",
		badge: "MEDIA STORE",
		subtitle: "Signed Uploads + CDN",
		palette: "supabase",
		shape: "shard",
		frameworks: ["Supabase Storage", "UploadThing"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 15], growth: [15, 75], scale: [75, 260] },
		setupDays: [0.5, 1.5],
		summary: "Turnkey file uploads tied to auth policies with automatic CDN caching and transforms.",
		pros: ["Fastest DX for user avatars & documents", "Built-in access policies"],
		tradeoffs: ["Higher GB/egress cost than R2 for media-heavy apps"],
	},
	{
		id: "vps-minio",
		name: "MinIO / Backblaze B2",
		vendor: "Self-Hosted / Backblaze",
		slot: "storage",
		ecosystem: "vps",
		badge: "S3 / B2",
		subtitle: "Sovereign Object Store",
		palette: "minio",
		shape: "shard",
		frameworks: ["MinIO S3", "Backblaze B2 + CDN"],
		monthlyUsd: { hobby: [0, 3], startup: [3, 12], growth: [12, 40], scale: [40, 140] },
		setupDays: [1, 2],
		summary: "S3-compatible storage self-hosted with MinIO or paired with Backblaze B2 for low-cost media.",
		pros: ["Full data sovereignty & ultra-low $/TB", "Zero hyperscaler lock-in"],
		tradeoffs: ["Self-hosted MinIO needs disk replication & backup planning"],
	},
	{
		id: "cloud-s3-gcs",
		name: "AWS S3 / Google GCS",
		vendor: "AWS / Google Cloud",
		slot: "storage",
		ecosystem: "aws",
		badge: "S3 / GCS",
		subtitle: "Enterprise Buckets",
		palette: "amber",
		shape: "shard",
		frameworks: ["@aws-sdk/client-s3", "@google-cloud/storage"],
		monthlyUsd: { hobby: [0, 3], startup: [5, 25], growth: [25, 120], scale: [120, 480] },
		setupDays: [1, 2],
		summary: "Industry-standard object storage with lifecycle policies, KMS encryption, and audit logs.",
		pros: ["11 nines durability & rich lifecycle tiers", "Enterprise compliance & IAM"],
		tradeoffs: ["Direct egress fees require a CDN in front"],
	},

	// --- Authentication ---
	{
		id: "better-auth",
		name: "Better Auth (Self-Hosted)",
		vendor: "Open Source",
		slot: "auth",
		ecosystem: "vps",
		badge: "OSS AUTH",
		subtitle: "Sessions + OAuth + Org",
		palette: "emerald",
		shape: "cube",
		frameworks: ["Better Auth", "Lucia / Arctic", "Passkeys"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 0], growth: [0, 0], scale: [0, 0] },
		setupDays: [1.5, 3],
		summary: "TypeScript-native self-hosted authentication stored directly in your own database with $0 MAU fees.",
		pros: ["$0 per-MAU cost forever", "Full control over users, orgs, and sessions in your DB"],
		tradeoffs: ["You build/style your own login UI screens"],
	},
	{
		id: "clerk-auth",
		name: "Clerk",
		vendor: "Clerk",
		slot: "auth",
		ecosystem: "paas",
		badge: "MANAGED AUTH",
		subtitle: "Drop-In UI + Orgs",
		palette: "plum",
		shape: "cube",
		frameworks: ["@clerk/nextjs", "@clerk/remix", "Organizations"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 25], growth: [25, 180], scale: [180, 650] },
		setupDays: [0.5, 1.5],
		summary: "Drop-in sign-in components, passkeys, MFA, and B2B organization switcher out of the box.",
		pros: ["Ship polished auth + B2B orgs in hours", "Generous 10k MAU free tier"],
		tradeoffs: ["Per-MAU pricing & auth vendor dependency at high scale"],
	},
	{
		id: "auth0-cognito",
		name: "Auth0 / Cloud Identity",
		vendor: "Okta / Cloud IAM",
		slot: "auth",
		ecosystem: "aws",
		badge: "ENTERPRISE SSO",
		subtitle: "SAML / OIDC / SCIM",
		palette: "ink",
		shape: "cube",
		frameworks: ["OIDC / SAML 2.0", "Auth0", "GCP Identity Platform"],
		monthlyUsd: { hobby: [0, 0], startup: [25, 70], growth: [70, 280], scale: [280, 950] },
		setupDays: [1.5, 3.5],
		summary: "Enterprise identity federation with SAML SSO, SCIM directory sync, and strict audit trails.",
		pros: ["Enterprise SAML/SCIM readiness", "Dedicated compliance certifications"],
		tradeoffs: ["Higher cost & more complex tenant configuration"],
	},

	// --- Payments ---
	{
		id: "stripe-billing",
		name: "Stripe Billing",
		vendor: "Stripe",
		slot: "payments",
		ecosystem: "saas",
		badge: "PAYMENTS",
		subtitle: "Checkout + Subscriptions",
		palette: "amber",
		shape: "cube",
		frameworks: ["Stripe Checkout", "Webhooks", "Customer Portal"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 0], growth: [0, 0], scale: [0, 0] },
		setupDays: [2, 4],
		summary: "Cards, subscriptions, usage billing, and webhooks (transaction fee: ~2.9% + $0.30, $0 fixed).",
		pros: ["Best-in-class API & webhook tooling", "Global cards, OXXO/SPEI, Apple Pay"],
		tradeoffs: ["You handle VAT/tax compliance unless enabling Stripe Tax"],
	},
	{
		id: "polar-lemonsqueezy",
		name: "Polar / Paddle (MoR)",
		vendor: "Polar / Paddle",
		slot: "payments",
		ecosystem: "paas",
		badge: "MOR BILLING",
		subtitle: "Global Tax Handled",
		palette: "amber",
		shape: "cube",
		frameworks: ["Polar.sh", "Paddle Billing", "Webhooks"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 0], growth: [0, 0], scale: [0, 0] },
		setupDays: [1.5, 3],
		summary: "Merchant-of-Record SaaS billing that collects and remits global VAT/sales tax automatically.",
		pros: ["Zero international sales tax headaches", "Simple subscription checkout"],
		tradeoffs: ["Slightly higher per-transaction fee (~4–5%) than direct Stripe"],
	},
	{
		id: "shopify-checkout",
		name: "Shopify Storefront & Checkout",
		vendor: "Shopify",
		slot: "payments",
		ecosystem: "saas",
		badge: "COMMERCE CORE",
		subtitle: "Catalog + Checkout",
		palette: "emerald",
		shape: "cylinder",
		frameworks: ["Storefront GraphQL API", "Shopify Markets"],
		monthlyUsd: { hobby: [39, 39], startup: [39, 105], growth: [105, 399], scale: [399, 2300] },
		setupDays: [2, 5],
		summary: "PCI-compliant global checkout, catalog, inventory, and fulfillment APIs for headless stores.",
		pros: ["Highest-converting checkout & Shop Pay", "Offloads PCI, tax, and order ops"],
		tradeoffs: ["Monthly platform subscription & Shopify API rate limits"],
	},

	// --- Email ---
	{
		id: "resend-email",
		name: "Resend",
		vendor: "Resend",
		slot: "email",
		ecosystem: "paas",
		badge: "EMAIL API",
		subtitle: "React Email + DKIM",
		palette: "vermilion",
		shape: "cube",
		frameworks: ["Resend SDK", "React Email"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 20], growth: [20, 90], scale: [90, 280] },
		setupDays: [0.5, 1],
		summary: "Modern developer transactional email API with clean React Email templates and DKIM/DMARC.",
		pros: ["3,000 emails/mo free & clean TypeScript SDK", "Fast deliverability diagnostics"],
		tradeoffs: ["Higher cost per 100k emails than raw AWS SES"],
	},
	{
		id: "postmark-ses",
		name: "AWS SES / Postmark",
		vendor: "AWS / Postmark",
		slot: "email",
		ecosystem: "aws",
		badge: "SMTP / API",
		subtitle: "High-Volume Transactional",
		palette: "vermilion",
		shape: "cube",
		frameworks: ["AWS SES v2", "Postmark API"],
		monthlyUsd: { hobby: [0, 1], startup: [1, 15], growth: [15, 55], scale: [55, 160] },
		setupDays: [1, 1.5],
		summary: "Battle-tested transactional delivery ($0.10 per 1,000 emails on SES; top inbox placement on Postmark).",
		pros: ["Ultra-low cost at massive email volume (SES)", "Proven deliverability"],
		tradeoffs: ["More manual DNS/bounce/complaint wiring in SES"],
	},

	// --- CMS ---
	{
		id: "git-mdx-cms",
		name: "Git MDX / Content Collections",
		vendor: "Open Source",
		slot: "cms",
		ecosystem: "edge",
		badge: "GIT / MDX",
		subtitle: "Zero-Cost Content",
		palette: "cobalt",
		shape: "cube",
		frameworks: ["Astro Content Collections", "Keystatic", "MDX"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 0], growth: [0, 0], scale: [0, 0] },
		setupDays: [1, 2],
		summary: "Type-safe Markdown/MDX stored in Git with optional Keystatic UI — $0/mo forever.",
		pros: ["$0 hosting cost & Git version history", "Zero runtime API calls during rendering"],
		tradeoffs: ["Non-technical editors need Keystatic or a headless CMS"],
	},
	{
		id: "sanity-cms",
		name: "Sanity CMS",
		vendor: "Sanity",
		slot: "cms",
		ecosystem: "paas",
		badge: "HEADLESS CMS",
		subtitle: "Real-Time Studio + GROQ",
		palette: "vermilion",
		shape: "cube",
		frameworks: ["Sanity Studio", "GROQ / Live Preview"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 15], growth: [15, 99], scale: [99, 350] },
		setupDays: [1.5, 3],
		summary: "Customizable structured content studio with visual live preview for editorial and marketing teams.",
		pros: ["Best editor workflow & visual editing", "Generous free tier for small teams"],
		tradeoffs: ["Per-seat & API quota tiers as editorial teams grow"],
	},
	{
		id: "payload-cms",
		name: "Payload / Directus (Self-Hosted)",
		vendor: "Open Source",
		slot: "cms",
		ecosystem: "vps",
		badge: "OSS CMS",
		subtitle: "Code-First Postgres CMS",
		palette: "ink",
		shape: "cube",
		frameworks: ["Payload CMS 3", "Directus", "PostgreSQL"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 10], growth: [10, 30], scale: [30, 80] },
		setupDays: [2, 4],
		summary: "Open-source TypeScript CMS running directly inside your app or VPS backed by your own Postgres.",
		pros: ["Zero seat limits & owns data in your Postgres", "Full TypeScript schema control"],
		tradeoffs: ["Runs as part of your app/VPS footprint"],
	},

	// --- Search ---
	{
		id: "meilisearch-selfhosted",
		name: "Meilisearch / Typesense",
		vendor: "Open Source",
		slot: "search",
		ecosystem: "vps",
		badge: "INSTANT SEARCH",
		subtitle: "Typo-Tolerant Index",
		palette: "elastic",
		shape: "shard",
		frameworks: ["Meilisearch", "Typesense", "Postgres FTS"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 15], growth: [15, 65], scale: [65, 220] },
		setupDays: [1.5, 3],
		summary: "Sub-50ms typo-tolerant faceted search — self-hostable on VPS or via Meilisearch/Typesense Cloud.",
		pros: ["Instant autocomplete & faceting at low RAM cost", "No Algolia per-search surprise bills"],
		tradeoffs: ["Index sync pipeline needed from primary DB"],
	},
	{
		id: "algolia-search",
		name: "Algolia / Elastic Cloud",
		vendor: "Algolia / Elastic",
		slot: "search",
		ecosystem: "paas",
		badge: "MANAGED SEARCH",
		subtitle: "Global Search API",
		palette: "cobalt",
		shape: "shard",
		frameworks: ["InstantSearch", "Algolia API"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 35], growth: [50, 240], scale: [240, 850] },
		setupDays: [1, 2.5],
		summary: "Managed multi-region search with merchandising rules, synonyms, and analytics.",
		pros: ["Zero ops & rich e-commerce merchandising", "Global edge search replicas"],
		tradeoffs: ["Usage pricing climbs fast on large catalogs"],
	},

	// --- AI / LLM ---
	{
		id: "multi-llm-gateway",
		name: "LLM Gateway (Gemini / Claude / OpenAI)",
		vendor: "AI APIs + CF AI Gateway",
		slot: "ai",
		ecosystem: "paas",
		badge: "AI GATEWAY",
		subtitle: "Multi-Model Streaming",
		palette: "plum",
		shape: "cluster",
		frameworks: ["Vercel AI SDK", "Gemini API", "Cloudflare AI Gateway"],
		monthlyUsd: { hobby: [5, 25], startup: [25, 120], growth: [120, 550], scale: [550, 2200] },
		setupDays: [2, 5],
		summary: "Provider-agnostic LLM gateway with response caching, rate limits, and fallback routing across models.",
		pros: ["Zero model lock-in (swap Gemini, Claude, OpenAI)", "Caching cuts repeat token bills"],
		tradeoffs: ["Variable token spend requires per-tenant quotas"],
	},
	{
		id: "selfhosted-gpu-ai",
		name: "Self-Hosted vLLM / Ollama GPU",
		vendor: "RunPod / Hetzner GPU",
		slot: "ai",
		ecosystem: "vps",
		badge: "PRIVATE AI",
		subtitle: "Open-Weight Models",
		palette: "plum",
		shape: "cluster",
		frameworks: ["vLLM", "Ollama", "OpenAI-Compatible API"],
		monthlyUsd: { hobby: [20, 60], startup: [80, 240], growth: [240, 650], scale: [650, 1900] },
		setupDays: [2.5, 5],
		summary: "Dedicated GPU inference running open-weight models with full data privacy and flat hourly rates.",
		pros: ["Data never leaves your infrastructure", "Predictable cost under sustained high token volume"],
		tradeoffs: ["GPU capacity planning & lower ceiling than frontier hosted models"],
	},

	// --- Analytics & Observability ---
	{
		id: "faro-cf-analytics",
		name: "Cloudflare Web Analytics + Faro",
		vendor: "Cloudflare / Roier Faro",
		slot: "analytics",
		ecosystem: "edge",
		badge: "1P RUM / CWV",
		subtitle: "Zero-Cookie 100/100",
		palette: "cloudflare",
		shape: "cube",
		frameworks: ["@roier/faro", "First-Party /metrics.js"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 0], growth: [0, 0], scale: [0, 0] },
		setupDays: [0.25, 0.5],
		summary: "Privacy-first Core Web Vitals & traffic analytics via stripped first-party /metrics.js (Lighthouse 100).",
		pros: ["$0 forever & zero cookies/banners", "Zero Lighthouse Legacy JS penalty with Faro"],
		tradeoffs: ["Focused on web vitals & pageviews rather than product funnels"],
	},
	{
		id: "posthog-analytics",
		name: "PostHog",
		vendor: "PostHog",
		slot: "analytics",
		ecosystem: "paas",
		badge: "PRODUCT OPS",
		subtitle: "Events + Flags + Replay",
		palette: "amber",
		shape: "cube",
		frameworks: ["posthog-js", "Feature Flags", "Session Replay"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 25], growth: [25, 140], scale: [140, 480] },
		setupDays: [0.5, 1.5],
		summary: "Product analytics, funnels, feature flags, and session replay with a 1M events/mo free tier.",
		pros: ["Replaces 3–4 SaaS tools in one", "Open-source core with EU/US cloud hosting"],
		tradeoffs: ["Client bundle needs lazy-loading to protect LCP/INP"],
	},
	{
		id: "grafana-plausible",
		name: "Plausible + Grafana Stack",
		vendor: "Self-Hosted",
		slot: "analytics",
		ecosystem: "vps",
		badge: "OSS METRICS",
		subtitle: "Prometheus + Loki",
		palette: "grafana",
		shape: "cube",
		frameworks: ["Plausible / Umami", "Grafana", "OpenTelemetry"],
		monthlyUsd: { hobby: [0, 0], startup: [0, 9], growth: [9, 30], scale: [30, 95] },
		setupDays: [1, 2],
		summary: "Self-hosted web analytics (Umami/Plausible) + OpenTelemetry metrics/logs on Grafana.",
		pros: ["Full ownership of telemetry & zero per-event fees", "Lightweight script (<2 KiB)"],
		tradeoffs: ["Requires maintaining metrics retention & alerting"],
	},
];

const PROVIDER_BY_ID: ReadonlyMap<string, ProviderOption> = new Map(
	PROVIDER_CATALOG.map((option) => [option.id, option]),
);

const STRATEGY_DEFAULTS: Readonly<
	Record<ArchitectureStrategyId, Readonly<Record<ArchitectureSlot, string>>>
> = {
	"edge-lean": {
		cdn: "cloudflare-cdn",
		frontend: "cloudflare-pages",
		compute: "cloudflare-workers",
		database: "cloudflare-d1-turso",
		cache: "cloudflare-kv",
		queue: "cloudflare-queues",
		storage: "cloudflare-r2",
		auth: "better-auth",
		payments: "stripe-billing",
		email: "resend-email",
		cms: "git-mdx-cms",
		search: "meilisearch-selfhosted",
		ai: "multi-llm-gateway",
		analytics: "faro-cf-analytics",
	},
	"modern-paas": {
		cdn: "cloudflare-cdn",
		frontend: "vercel",
		compute: "fly-io",
		database: "neon-postgres",
		cache: "upstash-redis",
		queue: "upstash-qstash",
		storage: "supabase-storage",
		auth: "clerk-auth",
		payments: "stripe-billing",
		email: "resend-email",
		cms: "sanity-cms",
		search: "algolia-search",
		ai: "multi-llm-gateway",
		analytics: "posthog-analytics",
	},
	"self-hosted-vps": {
		cdn: "bunny-cdn",
		frontend: "hetzner-caddy",
		compute: "hetzner-coolify",
		database: "vps-postgres",
		cache: "vps-valkey",
		queue: "vps-bullmq",
		storage: "vps-minio",
		auth: "better-auth",
		payments: "stripe-billing",
		email: "resend-email",
		cms: "payload-cms",
		search: "meilisearch-selfhosted",
		ai: "selfhosted-gpu-ai",
		analytics: "grafana-plausible",
	},
	"cloud-native": {
		cdn: "aws-cloudfront",
		frontend: "gcp-cloud-run-web",
		compute: "gcp-cloud-run",
		database: "gcp-cloud-sql",
		cache: "gcp-memorystore",
		queue: "aws-sqs-cloudtasks",
		storage: "cloud-s3-gcs",
		auth: "auth0-cognito",
		payments: "stripe-billing",
		email: "postmark-ses",
		cms: "sanity-cms",
		search: "algolia-search",
		ai: "multi-llm-gateway",
		analytics: "posthog-analytics",
	},
};

interface SignalRule<T extends string> {
	readonly value: T;
	readonly patterns: readonly RegExp[];
}

const ARCHETYPE_RULES: readonly SignalRule<AppArchetype>[] = [
	{
		value: "ecommerce",
		patterns: [
			/\be-?commerce\b/i,
			/\btienda\b/i,
			/\bshop(?:ify|ping)?\b/i,
			/\bstorefront\b/i,
			/\bcarrito\b/i,
			/\bcheckout\b/i,
			/\bcat[aá]logo\b/i,
			/\binventario\b/i,
			/\bhydrogen\b/i,
		],
	},
	{
		value: "marketplace",
		patterns: [
			/\bmarketplace\b/i,
			/\bmulti-?vendor\b/i,
			/\bvendedores\b/i,
			/\bcomisiones\b/i,
			/\bdouble[- ]sided\b/i,
		],
	},
	{
		value: "saas",
		patterns: [
			/\bsaas\b/i,
			/\bplataforma\b/i,
			/\bplatform\b/i,
			/\bmulti-?tenant\b/i,
			/\bdashboard\b/i,
			/\bcrm\b/i,
			/\berp\b/i,
			/\bcomplej[oa]\b/i,
			/\bcomplex\b/i,
			/\bsuscripci[oó]n/i,
			/\bsubscription/i,
			/\bportal\b/i,
		],
	},
	{
		value: "ai-app",
		patterns: [
			/\b(?:ia|ai|llm|gpt|gemini|claude|chatbot|rag|agente|agent|copilot|embeddings)\b/i,
			/\binteligencia artificial\b/i,
		],
	},
	{
		value: "realtime-platform",
		patterns: [
			/\btiempo real\b/i,
			/\breal[- ]?time\b/i,
			/\bwebsocket/i,
			/\bchat\b/i,
			/\bcolaborativ[oa]/i,
			/\bmultiplayer\b/i,
			/\bstreaming\b/i,
		],
	},
	{
		value: "api-backend",
		patterns: [
			/\bapi\s*(?:rest|graphql|backend)?\b/i,
			/\bmicroservic/i,
			/\bwebhook/i,
			/\bbackend\b/i,
			/\bwhatsapp\b/i,
			/\bworker/i,
		],
	},
	{
		value: "landing",
		patterns: [
			/\blanding\s*page\b/i,
			/\blanding\b/i,
			/\bsitio\s+(?:web|corporativo|informativo|marketing)\b/i,
			/\bmarketing\s+site\b/i,
			/\bwaitlist\b/i,
			/\buna\s+p[aá]gina\b/i,
		],
	},
	{
		value: "content-site",
		patterns: [
			/\bblog\b/i,
			/\bdocs?\b/i,
			/\bdocumentaci[oó]n\b/i,
			/\beditorial\b/i,
			/\brevista\b/i,
			/\bnoticias\b/i,
			/\bportfolio\b/i,
			/\bportafolio\b/i,
			/\bcms\b/i,
		],
	},
];

const CAPABILITY_RULES: readonly SignalRule<ArchitectureSlot>[] = [
	{
		value: "auth",
		patterns: [
			/\bauth(?:entication)?\b/i,
			/\bautenticaci[oó]n\b/i,
			/\blogin\b/i,
			/\busuarios?\b/i,
			/\busers?\b/i,
			/\broles?\b/i,
			/\bsso\b/i,
			/\bmulti-?tenant\b/i,
			/\bcuentas?\b/i,
		],
	},
	{
		value: "database",
		patterns: [
			/\bdatabase\b/i,
			/\bbase de datos\b/i,
			/\bpostgres/i,
			/\bsql\b/i,
			/\bcrud\b/i,
			/\bdatos\b/i,
			/\bregistros?\b/i,
			/\binventario\b/i,
			/\bpedidos?\b/i,
		],
	},
	{
		value: "cache",
		patterns: [
			/\bcach[eé]\b/i,
			/\bredis\b/i,
			/\bvalkey\b/i,
			/\brate[- ]limit/i,
			/\bsesiones?\b/i,
			/\bhigh[- ]traffic\b/i,
			/\balto tr[aá]fico\b/i,
		],
	},
	{
		value: "queue",
		patterns: [
			/\bcolas?\b/i,
			/\bqueues?\b/i,
			/\bjobs?\b/i,
			/\bwebhooks?\b/i,
			/\bworkers?\b/i,
			/\bas[ií]ncron/i,
			/\basync\b/i,
			/\bcron\b/i,
			/\bnotificaciones?\b/i,
			/\beventos?\b/i,
		],
	},
	{
		value: "storage",
		patterns: [
			/\barchivos?\b/i,
			/\bfiles?\b/i,
			/\buploads?\b/i,
			/\bim[aá]genes?\b/i,
			/\bvideos?\b/i,
			/\bmedia\b/i,
			/\bs3\b/i,
			/\bpdf\b/i,
			/\bdocumentos?\b/i,
		],
	},
	{
		value: "payments",
		patterns: [
			/\bpagos?\b/i,
			/\bpayments?\b/i,
			/\bstripe\b/i,
			/\bcheckout\b/i,
			/\bcobros?\b/i,
			/\bsuscripci[oó]n/i,
			/\bsubscriptions?\b/i,
			/\bbilling\b/i,
			/\bfacturaci[oó]n\b/i,
		],
	},
	{
		value: "email",
		patterns: [
			/\bemail\b/i,
			/\bcorreo/i,
			/\bformulario\b/i,
			/\bcontact(?:o)?\b/i,
			/\bnewsletter\b/i,
			/\bwaitlist\b/i,
			/\btransaccional/i,
		],
	},
	{
		value: "cms",
		patterns: [
			/\bcms\b/i,
			/\bblog\b/i,
			/\beditorial\b/i,
			/\bart[ií]culos?\b/i,
			/\bcontenido\b/i,
			/\bsanity\b/i,
			/\bmdx\b/i,
		],
	},
	{
		value: "search",
		patterns: [
			/\bb[uú]squeda\b/i,
			/\bbuscador\b/i,
			/\bsearch\b/i,
			/\bfiltros?\b/i,
			/\bcat[aá]logo\b/i,
			/\bindexaci[oó]n\b/i,
		],
	},
	{
		value: "ai",
		patterns: [
			/\b(?:ia|ai|llm|gpt|gemini|claude|chatbot|rag|agente|embeddings|copilot)\b/i,
			/\binteligencia artificial\b/i,
		],
	},
	{
		value: "analytics",
		patterns: [
			/\banalytics\b/i,
			/\banal[ií]tica\b/i,
			/\bm[eé]tricas\b/i,
			/\btelemetr[ií]a\b/i,
			/\bseo\b/i,
			/\bobservabilidad\b/i,
		],
	},
];

const TRAFFIC_RULES: readonly SignalRule<TrafficTier>[] = [
	{
		value: "scale",
		patterns: [
			/\benterprise\b/i,
			/\bmillones?\b/i,
			/\bmillions?\b/i,
			/\b1m\+?\b/i,
			/\bglobal\b/i,
			/\bmulti-?regi[oó]n\b/i,
			/\balta disponibilidad\b/i,
			/\bhigh availability\b/i,
		],
	},
	{
		value: "growth",
		patterns: [
			/\b100k\b/i,
			/\b500k\b/i,
			/\balto tr[aá]fico\b/i,
			/\bhigh[- ]traffic\b/i,
			/\bgrowth\b/i,
			/\bcrecimiento\b/i,
			/\bescala\b/i,
		],
	},
	{
		value: "startup",
		patterns: [
			/\bstartup\b/i,
			/\b10k\b/i,
			/\b50k\b/i,
			/\bproducci[oó]n\b/i,
			/\bproduction\b/i,
			/\bclientes?\b/i,
			/\bnegocio\b/i,
		],
	},
	{
		value: "hobby",
		patterns: [/\bmvp\b/i, /\bhobby\b/i, /\bprototipo\b/i, /\bpersonal\b/i, /\bside project\b/i],
	},
];

const ARCHETYPE_BASE_SLOTS: Readonly<Record<AppArchetype, readonly ArchitectureSlot[]>> = {
	landing: ["cdn", "frontend", "email", "analytics"],
	"content-site": ["cdn", "frontend", "cms", "analytics"],
	ecommerce: ["cdn", "frontend", "database", "cache", "payments", "storage", "email", "analytics"],
	saas: ["cdn", "frontend", "compute", "database", "cache", "auth", "payments", "email", "analytics"],
	"api-backend": ["cdn", "compute", "database", "cache", "queue", "analytics"],
	"realtime-platform": ["cdn", "frontend", "compute", "database", "cache", "auth", "analytics"],
	"ai-app": ["cdn", "frontend", "compute", "database", "ai", "auth", "storage", "analytics"],
	marketplace: [
		"cdn",
		"frontend",
		"compute",
		"database",
		"cache",
		"queue",
		"storage",
		"auth",
		"payments",
		"search",
		"email",
		"analytics",
	],
};

const SLOT_ORDER: readonly ArchitectureSlot[] = [
	"cdn",
	"frontend",
	"compute",
	"auth",
	"cms",
	"database",
	"cache",
	"queue",
	"storage",
	"search",
	"ai",
	"payments",
	"email",
	"analytics",
];

function matchFirstRule<T extends string>(
	text: string,
	rules: readonly SignalRule<T>[],
): { readonly value: T; readonly term: string } | null {
	for (const rule of rules) {
		for (const pattern of rule.patterns) {
			const match = text.match(pattern);
			if (match) {
				return { value: rule.value, term: match[0] };
			}
		}
	}
	return null;
}

function buildGeneratedTitle(description: string, archetype: AppArchetype): string {
	const cleaned = description.replace(/\s+/g, " ").trim();
	if (cleaned.length > 0 && cleaned.length <= 44) {
		return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
	}
	return `${ARCHETYPE_LABELS[archetype].label} Architecture`;
}

/**
 * Parses a natural-language application description (Spanish or English) into
 * structured architectural requirements without external API calls or vendor lock-in.
 */
export function analyzeAppDescription(
	description: string,
	options: AnalyzeAppOptions = {},
): AppRequirements {
	const text = description.trim();
	const detectedSignals: DetectedSignal[] = [];

	// Determine archetype
	let archetype: AppArchetype;
	if (options.archetype) {
		archetype = options.archetype;
	} else {
		const matchedArchetype = matchFirstRule(text, ARCHETYPE_RULES);
		if (matchedArchetype) {
			archetype = matchedArchetype.value;
			detectedSignals.push({
				capability: matchedArchetype.value,
				matchedTerm: matchedArchetype.term,
			});
		} else {
			archetype = text.length > 90 ? "saas" : "landing";
		}
	}

	// Determine traffic tier
	let trafficTier: TrafficTier;
	if (options.trafficTier) {
		trafficTier = options.trafficTier;
	} else {
		const matchedTier = matchFirstRule(text, TRAFFIC_RULES);
		if (matchedTier) {
			trafficTier = matchedTier.value;
			detectedSignals.push({
				capability: matchedTier.value,
				matchedTerm: matchedTier.term,
			});
		} else {
			trafficTier =
				archetype === "landing" || archetype === "content-site"
					? "hobby"
					: "startup";
		}
	}

	const slotSet = new Set<ArchitectureSlot>(ARCHETYPE_BASE_SLOTS[archetype]);

	// Layer detected capabilities on top of archetype baseline
	for (const rule of CAPABILITY_RULES) {
		for (const pattern of rule.patterns) {
			const match = text.match(pattern);
			if (match) {
				slotSet.add(rule.value);
				detectedSignals.push({
					capability: rule.value,
					matchedTerm: match[0],
				});
				break;
			}
		}
	}

	// If a landing or content site explicitly requests DB/auth/payments/AI, add compute layer too
	if (
		(archetype === "landing" || archetype === "content-site") &&
		(slotSet.has("database") || slotSet.has("payments") || slotSet.has("ai"))
	) {
		slotSet.add("compute");
	}

	if (options.includeSlots) {
		for (const s of options.includeSlots) slotSet.add(s);
	}
	if (options.excludeSlots) {
		for (const s of options.excludeSlots) slotSet.delete(s);
	}

	// Always preserve at least one runtime/hosting entry slot
	if (!slotSet.has("frontend") && !slotSet.has("compute")) {
		slotSet.add("frontend");
	}

	const orderedSlots = SLOT_ORDER.filter((slot) => slotSet.has(slot));

	return {
		description: text || ARCHETYPE_LABELS[archetype].label,
		title: options.title?.trim() || buildGeneratedTitle(text, archetype),
		archetype,
		trafficTier,
		slots: orderedSlots,
		recommendedFrameworks: ARCHETYPE_LABELS[archetype].frameworks,
		detectedSignals,
	};
}

/**
 * Returns every provider option available for a given architectural slot.
 */
export function getSlotOptions(slot: ArchitectureSlot): readonly ProviderOption[] {
	return PROVIDER_CATALOG.filter((item) => item.slot === slot);
}

/**
 * Looks up a provider option by ID.
 */
export function getProviderOption(id: string): ProviderOption | undefined {
	return PROVIDER_BY_ID.get(id);
}

function resolveProviderForSlot(
	slot: ArchitectureSlot,
	strategyId: ArchitectureStrategyId,
	archetype: AppArchetype,
	overrides?: Partial<Record<ArchitectureSlot, string>>,
): ProviderOption {
	const overrideId = overrides?.[slot];
	if (overrideId) {
		const candidate = PROVIDER_BY_ID.get(overrideId);
		if (candidate && candidate.slot === slot) {
			return candidate;
		}
	}

	// Smart archetype-aware default before falling back to strategy default
	if (archetype === "ecommerce" && slot === "payments") {
		const shopify = PROVIDER_BY_ID.get("shopify-checkout");
		if (shopify && strategyId !== "self-hosted-vps") return shopify;
	}
	if (archetype === "ecommerce" && slot === "frontend" && strategyId === "edge-lean") {
		const oxygen = PROVIDER_BY_ID.get("shopify-oxygen");
		if (oxygen) return oxygen;
	}
	if (archetype === "realtime-platform" && slot === "database" && strategyId === "modern-paas") {
		const supa = PROVIDER_BY_ID.get("supabase-postgres");
		if (supa) return supa;
	}

	const defaultId = STRATEGY_DEFAULTS[strategyId][slot];
	const resolved = PROVIDER_BY_ID.get(defaultId);
	if (resolved) return resolved;

	const fallback = getSlotOptions(slot)[0];
	if (!fallback) {
		throw new Error(`No provider options registered for slot "${slot}".`);
	}
	return fallback;
}

function convertRange(range: CostRange, rate: number): CostRange {
	const roundVal = (v: number) => {
		const scaled = v * rate;
		if (scaled === 0) return 0;
		if (scaled < 10) return Math.round(scaled);
		if (scaled < 100) return Math.round(scaled);
		return Math.round(scaled / 5) * 5;
	};
	return [roundVal(range[0]), roundVal(range[1])];
}

export function formatCostRange(
	range: CostRange,
	currency: QuoteCurrency = "USD",
	suffix = "",
): string {
	const cfg = QUOTE_CURRENCIES[currency];
	const fmt = (n: number) => n.toLocaleString("en-US");
	if (range[0] === 0 && range[1] === 0) {
		return `${cfg.symbol}0${suffix}`;
	}
	if (range[0] === range[1]) {
		return `${cfg.symbol}${fmt(range[0])}${suffix}`;
	}
	return `${cfg.symbol}${fmt(range[0])}–${cfg.symbol}${fmt(range[1])}${suffix}`;
}

function pickFrameworkForSelection(
	selection: ProviderOption,
	archetype: AppArchetype,
	override?: string,
): string {
	if (override && override.trim().length > 0) return override.trim();
	if (selection.slot === "frontend") {
		const preferred = ARCHETYPE_LABELS[archetype].frameworks;
		for (const fw of preferred) {
			if (
				selection.frameworks.some(
					(candidate) => candidate.toLowerCase().includes(fw.toLowerCase().split(" ")[0] ?? ""),
				)
			) {
				return fw;
			}
		}
	}
	return selection.frameworks[0] ?? selection.subtitle;
}

type LayerKey = "entry" | "edge" | "app" | "data" | "services";

function getSlotLayer(slot: ArchitectureSlot): LayerKey {
	switch (slot) {
		case "cdn":
			return "edge";
		case "frontend":
		case "compute":
			return "app";
		case "database":
		case "cache":
		case "queue":
		case "storage":
		case "search":
			return "data";
		case "auth":
		case "payments":
		case "email":
		case "cms":
		case "ai":
		case "analytics":
			return "services";
	}
}

function getPipeDescriptor(
	fromSlot: ArchitectureSlot | "users",
	toSlot: ArchitectureSlot,
): { readonly label: string; readonly kind: AxonPipeKind; readonly transport?: AxonPipeTransport } {
	if (fromSlot === "users") {
		return { label: "HTTPS", kind: "flow" };
	}
	if (fromSlot === "cdn") {
		return { label: "Edge Route", kind: "flow" };
	}
	switch (toSlot) {
		case "compute":
			return { label: "API / RPC", kind: "flow" };
		case "database":
			return { label: "SQL / ORM", kind: "sync" };
		case "cache":
			return { label: "KV / Cache", kind: "sync" };
		case "queue":
			return { label: "Async Jobs", kind: "flow" };
		case "storage":
			return { label: "Media S3", kind: "sync" };
		case "search":
			return { label: "Search", kind: "sync" };
		case "auth":
			return { label: "OAuth / JWT", kind: "sync" };
		case "payments":
			return { label: "Webhooks", kind: "redirect" };
		case "email":
			return { label: "SMTP / API", kind: "flow" };
		case "cms":
			return { label: "Content", kind: "sync" };
		case "ai":
			return { label: "LLM Stream", kind: "flow" };
		case "analytics":
			return { label: "RUM / Events", kind: "flow", transport: "udp" };
		default:
			return { label: "HTTP", kind: "flow" };
	}
}

function buildCollisionFreeSpec(
	requirements: AppRequirements,
	strategy: ArchitectureStrategyMeta,
	selections: readonly ArchitectureSlotSelection[],
	summary: ArchitectureQuoteSummary,
	options: { readonly theme?: AxonTheme; readonly includeZones?: boolean },
): AxonSpec {
	const includeZones = options.includeZones ?? true;
	const nodes: AxonNode[] = [];
	const nodeBySlot = new Map<ArchitectureSlot, AxonNode>();

	// Group nodes into clean isometric layers
	const layerBuckets: Record<LayerKey, Array<{ readonly id: string; readonly slot?: ArchitectureSlot; readonly sel?: ArchitectureSlotSelection }>> = {
		entry: [{ id: "users" }],
		edge: [],
		app: [],
		data: [],
		services: [],
	};

	for (const sel of selections) {
		layerBuckets[getSlotLayer(sel.slot)].push({
			id: sel.nodeId,
			slot: sel.slot,
			sel,
		});
	}

	const activeLayers = (["entry", "edge", "app", "data", "services"] as const).filter(
		(k) => layerBuckets[k].length > 0,
	);

	const X_STEP = 1.62;
	const Y_STEP = 1.32;

	activeLayers.forEach((layerKey, colIdx) => {
		const bucket = layerBuckets[layerKey];
		const x = Number((colIdx * X_STEP).toFixed(2));
		bucket.forEach((item, rowIdx) => {
			const centered = rowIdx - (bucket.length - 1) / 2;
			const y = Number((centered * Y_STEP).toFixed(2));

			if (item.id === "users") {
				nodes.push({
					id: "users",
					title: "End Users",
					subtitle: TRAFFIC_TIER_LABELS[requirements.trafficTier].detail,
					badge: "CLIENT",
					palette: "cobalt",
					shape: "cube",
					x,
					y,
					details: `Target audience for ${requirements.title} (${TRAFFIC_TIER_LABELS[requirements.trafficTier].label}).`,
					metrics: {
						Archetype: ARCHETYPE_LABELS[requirements.archetype].label,
						Traffic: TRAFFIC_TIER_LABELS[requirements.trafficTier].detail,
					},
				});
				return;
			}

			const sel = item.sel;
			if (!sel) return;
			const opt = sel.selected;
			const costStr = formatCostRange(sel.monthlyCost, summary.currency, "/mo");
			const effortStr =
				sel.setupDays[0] === sel.setupDays[1]
					? `${sel.setupDays[0]}d`
					: `${sel.setupDays[0]}–${sel.setupDays[1]}d`;

			const node: AxonNode = {
				id: sel.nodeId,
				title: opt.name,
				subtitle: sel.framework,
				badge: opt.badge,
				palette: opt.palette,
				shape: opt.shape,
				count:
					opt.shape === "stack" || opt.shape === "cluster" || opt.shape === "shard"
						? requirements.trafficTier === "scale"
							? 4
							: requirements.trafficTier === "growth"
								? 3
								: 2
						: undefined,
				x,
				y,
				details: `${opt.summary} Pros: ${opt.pros.join("; ")}. Trade-off: ${opt.tradeoffs[0] ?? "Standard operational care."}`,
				metrics: {
					Provider: opt.vendor,
					Stack: sel.framework,
					"Est. Infra": costStr,
					"Setup Effort": effortStr,
				},
			};
			nodes.push(node);
			nodeBySlot.set(sel.slot, node);
		});
	});

	// Deterministic collision-free pass using Axon's real obstacle boxes
	for (let pass = 0; pass < 16; pass += 1) {
		let adjusted = false;
		for (let i = 0; i < nodes.length; i += 1) {
			for (let j = i + 1; j < nodes.length; j += 1) {
				const a = nodes[i];
				const b = nodes[j];
				if (!a || !b) continue;
				const rectsA = computeNodeObstacleRects(computePrismGeometry(a), 14);
				const rectsB = computeNodeObstacleRects(computePrismGeometry(b), 14);
				let overlaps = false;
				for (const ra of rectsA) {
					for (const rb of rectsB) {
						if (rectsIntersect(ra, rb)) {
							overlaps = true;
							break;
						}
					}
					if (overlaps) break;
				}
				if (overlaps) {
					if (Math.abs(a.x - b.x) < 0.25) {
						if (a.y <= b.y) {
							a.y = Number((a.y - 0.25).toFixed(2));
							b.y = Number((b.y + 0.25).toFixed(2));
						} else {
							a.y = Number((a.y + 0.25).toFixed(2));
							b.y = Number((b.y - 0.25).toFixed(2));
						}
					} else if (a.x < b.x) {
						b.x = Number((b.x + 0.28).toFixed(2));
					} else {
						a.x = Number((a.x + 0.28).toFixed(2));
					}
					adjusted = true;
				}
			}
		}
		if (!adjusted) break;
	}

	// Build directional pipes
	const pipes: AxonPipe[] = [];
	const pushPipe = (
		fromId: string,
		toId: string,
		fromSlot: ArchitectureSlot | "users",
		toSlot: ArchitectureSlot,
	) => {
		const desc = getPipeDescriptor(fromSlot, toSlot);
		const pipeId = `${fromId}-to-${toId}`;
		if (pipes.some((p) => p.id === pipeId)) return;
		pipes.push({
			id: pipeId,
			from: fromId,
			to: toId,
			label: desc.label,
			kind: desc.kind,
			...(desc.transport ? { transport: desc.transport } : {}),
		});
	};

	const cdnNode = nodeBySlot.get("cdn");
	const frontendNode = nodeBySlot.get("frontend");
	const computeNode = nodeBySlot.get("compute");
	const primaryRuntime = computeNode ?? frontendNode;
	const primarySlot: ArchitectureSlot = computeNode ? "compute" : "frontend";

	if (cdnNode) {
		pushPipe("users", cdnNode.id, "users", "cdn");
		if (frontendNode) {
			pushPipe(cdnNode.id, frontendNode.id, "cdn", "frontend");
		} else if (computeNode) {
			pushPipe(cdnNode.id, computeNode.id, "cdn", "compute");
		}
	} else if (frontendNode) {
		pushPipe("users", frontendNode.id, "users", "frontend");
	} else if (computeNode) {
		pushPipe("users", computeNode.id, "users", "compute");
	}

	if (frontendNode && computeNode) {
		pushPipe(frontendNode.id, computeNode.id, "frontend", "compute");
	}

	for (const sel of selections) {
		if (sel.slot === "cdn" || sel.slot === "frontend" || sel.slot === "compute") continue;
		if (sel.slot === "analytics" && frontendNode) {
			pushPipe(frontendNode.id, sel.nodeId, "frontend", "analytics");
			continue;
		}
		if (sel.slot === "cms" && frontendNode) {
			pushPipe(frontendNode.id, sel.nodeId, "frontend", "cms");
			continue;
		}
		if (primaryRuntime) {
			pushPipe(primaryRuntime.id, sel.nodeId, primarySlot, sel.slot);
		}
	}

	// Build architectural zones
	const zones: AxonZone[] = [];
	if (includeZones) {
		const appNodes = layerBuckets.app.map((i) => i.id);
		const dataNodes = layerBuckets.data.map((i) => i.id);
		const svcNodes = layerBuckets.services.map((i) => i.id);

		if (cdnNode) {
			zones.push({
				id: "edge-zone",
				label: "Edge & Entry",
				subtitle: strategy.shortLabel,
				nodes: [cdnNode.id],
				palette: "cloudflare",
				shape: "cloud",
				borderStyle: "dashed",
				padding: 0.45,
			});
		}
		if (appNodes.length > 0) {
			zones.push({
				id: "runtime-zone",
				label: "Application Runtime",
				subtitle: requirements.recommendedFrameworks[0],
				nodes: appNodes,
				palette: strategy.id === "self-hosted-vps" ? "emerald" : "plum",
				shape: "plate",
				borderStyle: "solid",
				padding: 0.48,
			});
		}
		if (dataNodes.length > 0) {
			zones.push({
				id: "data-zone",
				label: "Data & State",
				nodes: dataNodes,
				palette: "postgres",
				shape: "plate",
				borderStyle: "dashed",
				padding: 0.48,
			});
		}
		if (svcNodes.length >= 2) {
			zones.push({
				id: "services-zone",
				label: "Managed & Support Services",
				nodes: svcNodes,
				palette: "amber",
				shape: "organic",
				borderStyle: "dotted",
				padding: 0.45,
			});
		}
	}

	// Build 2-3 narrative stages: 01 Core Launch -> 02 Full Production Stack
	const allNodeIds = nodes.map((n) => n.id);
	const allPipeIds = pipes.map((p) => p.id);

	const coreNodeIds = nodes
		.filter((n) => {
			if (n.id === "users") return true;
			const sel = selections.find((s) => s.nodeId === n.id);
			if (!sel) return false;
			return (
				sel.slot === "cdn" ||
				sel.slot === "frontend" ||
				sel.slot === "compute" ||
				sel.slot === "database" ||
				sel.slot === "cms"
			);
		})
		.map((n) => n.id);

	const coreNodeSet = new Set(coreNodeIds);
	const standbyForCore = allNodeIds.filter((id) => !coreNodeSet.has(id));
	const corePipeIds = pipes
		.filter((p) => coreNodeSet.has(p.from) && coreNodeSet.has(p.to))
		.map((p) => p.id);

	const infraFormatted = formatCostRange(summary.monthlyInfra, summary.currency, "/mo");
	const devCostFormatted = formatCostRange(summary.estimatedDevCost, summary.currency);
	const devDaysFormatted = `${summary.estimatedDevDays[0]}–${summary.estimatedDevDays[1]}d`;

	const fullMetrics: AxonStageMetric[] = [
		{ label: "Infra / mo", value: infraFormatted, tone: "good" },
		{ label: "Build Estimate", value: `${devDaysFormatted} (${devCostFormatted})`, tone: "neutral" },
		{ label: "Strategy", value: strategy.shortLabel, tone: "neutral" },
		{ label: "Components", value: `${selections.length} layers`, tone: "neutral" },
	];

	const stages: AxonStage[] = [];
	if (standbyForCore.length > 0 && coreNodeIds.length >= 2) {
		stages.push({
			id: "mvp-core",
			label: "01 Core Launch",
			headline: `${strategy.name} — lean launch footprint`,
			summary: `Start with core hosting and data layers (${coreNodeIds.length - 1} components) before activating peripheral services.`,
			activeNodes: coreNodeIds,
			standbyNodes: standbyForCore,
			activePipes: corePipeIds,
			metrics: [
				{ label: "Strategy", value: strategy.shortLabel, tone: "good" },
				{ label: "Core Nodes", value: `${coreNodeIds.length - 1} active`, tone: "neutral" },
				{ label: "Deferred", value: `${standbyForCore.length} standby`, tone: "warn" },
			],
		});
	}

	stages.push({
		id: "full-stack",
		label: stages.length > 0 ? "02 Full Stack" : "01 Architecture",
		headline: `${requirements.title} on ${strategy.name}`,
		summary: `${strategy.tagline} Recommended stack: ${requirements.recommendedFrameworks.slice(0, 2).join(" / ")}.`,
		activeNodes: allNodeIds,
		activePipes: allPipeIds,
		callout: strategy.bestFor,
		metrics: fullMetrics,
	});

	return {
		title: `${requirements.title} — ${strategy.shortLabel}`,
		subtitle: `${ARCHETYPE_LABELS[requirements.archetype].label} · ${TRAFFIC_TIER_LABELS[requirements.trafficTier].label} · ${infraFormatted}`,
		...(options.theme ? { theme: options.theme } : {}),
		nodes,
		...(zones.length > 0 ? { zones } : {}),
		pipes,
		stages,
	};
}

/**
 * Generates an itemized infrastructure & development quote plus a valid collision-free
 * AxonSpec for a single chosen hosting strategy (with optional per-slot overrides).
 */
export function quoteArchitecture(
	input: string | AppRequirements,
	options: QuoteArchitectureOptions = {},
): ArchitectureQuote {
	const requirements =
		typeof input === "string" ? analyzeAppDescription(input, options) : input;

	const strategyId: ArchitectureStrategyId = options.strategy ?? "edge-lean";
	const strategy = ARCHITECTURE_STRATEGIES[strategyId];
	const currency: QuoteCurrency = options.currency ?? "USD";
	const currencyCfg = QUOTE_CURRENCIES[currency];
	const dayRate = options.dayRate ?? currencyCfg.defaultDayRate;

	const selections: ArchitectureSlotSelection[] = requirements.slots.map((slot) => {
		const selected = resolveProviderForSlot(
			slot,
			strategyId,
			requirements.archetype,
			options.overrides,
		);
		const framework = pickFrameworkForSelection(
			selected,
			requirements.archetype,
			options.frameworkOverrides?.[slot],
		);
		const monthlyCost = convertRange(
			selected.monthlyUsd[requirements.trafficTier],
			currencyCfg.rateFromUsd,
		);
		return {
			slot,
			slotLabel: SLOT_LABELS[slot],
			nodeId: `slot-${slot}`,
			selected,
			framework,
			monthlyCost,
			setupDays: selected.setupDays,
			alternatives: getSlotOptions(slot),
		};
	});

	// Sum monthly infra and implementation days
	let minMonthly = 0;
	let maxMonthly = 0;
	let minDays = 0;
	let maxDays = 0;

	for (const sel of selections) {
		minMonthly += sel.monthlyCost[0];
		maxMonthly += sel.monthlyCost[1];
		minDays += sel.setupDays[0];
		maxDays += sel.setupDays[1];
	}

	// Add baseline product UI/domain glue days according to archetype complexity
	const baseGlueDays: Record<AppArchetype, CostRange> = {
		landing: [2, 4],
		"content-site": [3, 6],
		ecommerce: [6, 12],
		saas: [8, 16],
		"api-backend": [3, 7],
		"realtime-platform": [7, 14],
		"ai-app": [5, 10],
		marketplace: [12, 22],
	};

	const glue = baseGlueDays[requirements.archetype];
	const totalDays: CostRange = [
		Math.ceil(minDays + glue[0]),
		Math.ceil(maxDays + glue[1]),
	];
	const monthlyInfra: CostRange = [minMonthly, maxMonthly];
	const yearlyInfra: CostRange = [minMonthly * 12, maxMonthly * 12];
	const estimatedDevCost: CostRange = [
		Math.round((totalDays[0] * dayRate) / 50) * 50,
		Math.round((totalDays[1] * dayRate) / 50) * 50,
	];

	const summary: ArchitectureQuoteSummary = {
		currency,
		monthlyInfra,
		yearlyInfra,
		estimatedDevDays: totalDays,
		estimatedDevCost,
		dayRate,
	};

	const spec = buildCollisionFreeSpec(requirements, strategy, selections, summary, {
		theme: options.theme,
		includeZones: options.includeZones,
	});

	return {
		requirements,
		strategy,
		selections,
		summary,
		spec,
	};
}

/**
 * Generates ALL 4 unbiased infrastructure strategies side-by-side (Edge-Lean, Modern PaaS,
 * VPS Sovereign, and Hyperscaler) for a given app description, plus a 4-stage comparison AxonSpec.
 */
export function planArchitecture(
	input: string | AppRequirements,
	options: QuoteArchitectureOptions = {},
): ArchitecturePlan {
	const requirements =
		typeof input === "string" ? analyzeAppDescription(input, options) : input;

	const activeStrategy: ArchitectureStrategyId = options.strategy ?? "edge-lean";

	const quotes = {
		"edge-lean": quoteArchitecture(requirements, {
			...options,
			strategy: "edge-lean",
			overrides: activeStrategy === "edge-lean" ? options.overrides : undefined,
		}),
		"modern-paas": quoteArchitecture(requirements, {
			...options,
			strategy: "modern-paas",
			overrides: activeStrategy === "modern-paas" ? options.overrides : undefined,
		}),
		"self-hosted-vps": quoteArchitecture(requirements, {
			...options,
			strategy: "self-hosted-vps",
			overrides: activeStrategy === "self-hosted-vps" ? options.overrides : undefined,
		}),
		"cloud-native": quoteArchitecture(requirements, {
			...options,
			strategy: "cloud-native",
			overrides: activeStrategy === "cloud-native" ? options.overrides : undefined,
		}),
	} as const;

	// Build a single 4-stage AxonSpec comparing all 4 vendor-neutral options visually
	const activeQuote = quotes[activeStrategy];
	const comparisonNodes: AxonNode[] = [
		{
			id: "users",
			title: "End Users",
			subtitle: TRAFFIC_TIER_LABELS[requirements.trafficTier].detail,
			badge: "TRAFFIC",
			palette: "cobalt",
			shape: "cube",
			x: 0,
			y: 0,
		},
		...ARCHITECTURE_STRATEGY_IDS.map((stratId, idx) => {
			const q = quotes[stratId];
			const infraStr = formatCostRange(q.summary.monthlyInfra, q.summary.currency, "/mo");
			const primaryHost = q.selections.find(
				(s) => s.slot === "frontend" || s.slot === "compute",
			);
			const primaryDb = q.selections.find((s) => s.slot === "database");
			const paletteMap: Record<ArchitectureStrategyId, AxonPaletteName> = {
				"edge-lean": "cloudflare",
				"modern-paas": "plum",
				"self-hosted-vps": "emerald",
				"cloud-native": "amber",
			};
			return {
				id: `strategy-${stratId}`,
				title: q.strategy.shortLabel,
				subtitle: infraStr,
				badge: primaryHost?.selected.vendor.toUpperCase() ?? "STACK",
				palette: paletteMap[stratId],
				shape: "cluster" as const,
				count: 3 as const,
				x: 1.85,
				y: Number(((idx - 1.5) * 1.45).toFixed(2)),
				details: `${q.strategy.tagline} Trade-off: ${q.strategy.tradeoff}`,
				metrics: {
					"Est. Infra": infraStr,
					"Build Time": `${q.summary.estimatedDevDays[0]}–${q.summary.estimatedDevDays[1]}d`,
					Hosting: primaryHost?.selected.name ?? "Static",
					...(primaryDb ? { Database: primaryDb.selected.name } : {}),
				},
			};
		}),
	];

	const comparisonPipes: AxonPipe[] = ARCHITECTURE_STRATEGY_IDS.map((stratId) => {
		const q = quotes[stratId];
		return {
			id: `route-${stratId}`,
			from: "users",
			to: `strategy-${stratId}`,
			label: formatCostRange(q.summary.monthlyInfra, q.summary.currency, "/mo"),
			kind: "flow",
		};
	});

	const comparisonStages: AxonStage[] = ARCHITECTURE_STRATEGY_IDS.map((stratId, idx) => {
		const q = quotes[stratId];
		const targetId = `strategy-${stratId}`;
		const others = ARCHITECTURE_STRATEGY_IDS.filter((id) => id !== stratId).map(
			(id) => `strategy-${id}`,
		);
		return {
			id: stratId,
			label: `0${idx + 1} ${q.strategy.shortLabel}`,
			headline: `${q.strategy.name} — ${formatCostRange(q.summary.monthlyInfra, q.summary.currency, "/mo")}`,
			summary: `${q.strategy.tagline} ${q.strategy.bestFor}`,
			activeNodes: ["users", targetId],
			standbyNodes: others,
			activePipes: [`route-${stratId}`],
			callout: `Trade-off: ${q.strategy.tradeoff}`,
			metrics: [
				{
					label: "Infra / mo",
					value: formatCostRange(q.summary.monthlyInfra, q.summary.currency, "/mo"),
					tone: stratId === "edge-lean" || stratId === "self-hosted-vps" ? "good" : "neutral",
				},
				{
					label: "Dev Effort",
					value: `${q.summary.estimatedDevDays[0]}–${q.summary.estimatedDevDays[1]}d`,
					tone: "neutral",
				},
				{
					label: "Build Cost",
					value: formatCostRange(q.summary.estimatedDevCost, q.summary.currency),
					tone: "neutral",
				},
			],
		};
	});

	const comparisonSpec: AxonSpec = {
		title: `${requirements.title} — Provider Comparison`,
		subtitle: `4 vendor-neutral hosting strategies · ${TRAFFIC_TIER_LABELS[requirements.trafficTier].label}`,
		...(options.theme ? { theme: options.theme } : {}),
		nodes: comparisonNodes,
		pipes: comparisonPipes,
		stages: comparisonStages,
	};

	// Ensure activeQuote is well-typed and returned consistently
	void activeQuote;

	return {
		requirements,
		activeStrategy,
		quotes,
		comparisonSpec,
	};
}

function formatYamlScalar(value: string | number | boolean): string {
	if (typeof value === "number" || typeof value === "boolean") {
		return String(value);
	}
	if (
		value.length === 0 ||
		/^[\s-?:,[\]{}#&*!|>'"%@`]/.test(value) ||
		/[:#]\s|\n|\r|\t|^\s|\s$/.test(value) ||
		/^(?:true|false|null|yes|no|on|off|~|\d+(?:\.\d+)?)$/i.test(value)
	) {
		return JSON.stringify(value);
	}
	return value;
}

function serializeYamlObject(value: unknown, indent = 0): string {
	const pad = " ".repeat(indent);
	if (value === null || value === undefined) return "null";
	if (
		typeof value === "string" ||
		typeof value === "number" ||
		typeof value === "boolean"
	) {
		return formatYamlScalar(value);
	}
	if (Array.isArray(value)) {
		if (value.length === 0) return "[]";
		const allScalars = value.every(
			(v) =>
				typeof v === "string" || typeof v === "number" || typeof v === "boolean",
		);
		if (allScalars && value.length <= 6) {
			return `[${value.map((v) => formatYamlScalar(v as string | number | boolean)).join(", ")}]`;
		}
		return value
			.map((item) => {
				if (item && typeof item === "object" && !Array.isArray(item)) {
					const entries = Object.entries(item as Record<string, unknown>).filter(
						([, v]) => v !== undefined,
					);
					if (entries.length === 0) return `${pad}- {}`;
					return entries
						.map(([k, v], idx) => {
							const prefix = idx === 0 ? `${pad}- ` : `${pad}  `;
							const isNested =
								v !== null &&
								typeof v === "object" &&
								(!Array.isArray(v) ||
									(v.length > 0 &&
										!(
											v.length <= 6 &&
											v.every(
												(el) =>
													typeof el === "string" ||
													typeof el === "number" ||
													typeof el === "boolean",
											)
										)));
							if (isNested) {
								return `${prefix}${formatYamlScalar(k)}:\n${serializeYamlObject(v, indent + 4)}`;
							}
							return `${prefix}${formatYamlScalar(k)}: ${serializeYamlObject(v, indent + 4)}`;
						})
						.join("\n");
				}
				return `${pad}- ${serializeYamlObject(item, indent + 2)}`;
			})
			.join("\n");
	}
	if (typeof value === "object") {
		const entries = Object.entries(value as Record<string, unknown>).filter(
			([, v]) => v !== undefined,
		);
		if (entries.length === 0) return "{}";
		return entries
			.map(([k, v]) => {
				const isNested =
					v !== null &&
					typeof v === "object" &&
					(!Array.isArray(v) ||
						(v.length > 0 &&
							!(
								v.length <= 6 &&
								v.every(
									(el) =>
										typeof el === "string" ||
										typeof el === "number" ||
										typeof el === "boolean",
								)
							)));
				if (isNested) {
					return `${pad}${formatYamlScalar(k)}:\n${serializeYamlObject(v, indent + 2)}`;
				}
				return `${pad}${formatYamlScalar(k)}: ${serializeYamlObject(v, indent + 2)}`;
			})
			.join("\n");
	}
	return String(value);
}

/**
 * Exports a generated ArchitectureQuote's AxonSpec as formatted YAML with schema modeline.
 */
export function architectureToYaml(quote: ArchitectureQuote): string {
	const header =
		"# yaml-language-server: $schema=https://raw.githubusercontent.com/roier/axon/main/axon.schema.json\n";
	return `${header}${serializeYamlObject(quote.spec, 0)}\n`;
}

/**
 * Formats an ArchitectureQuote (or full 4-strategy ArchitecturePlan) into a clean
 * client-ready Markdown proposal with itemized monthly infra, frameworks, and trade-offs.
 */
export function formatQuoteMarkdown(quote: ArchitectureQuote): string {
	const { requirements, strategy, selections, summary } = quote;
	const infraStr = formatCostRange(summary.monthlyInfra, summary.currency, "/mo");
	const yearlyStr = formatCostRange(summary.yearlyInfra, summary.currency, "/yr");
	const devStr = formatCostRange(summary.estimatedDevCost, summary.currency);

	const rows = selections.map((sel) => {
		const altNames = sel.alternatives
			.filter((a) => a.id !== sel.selected.id)
			.slice(0, 3)
			.map((a) => a.name)
			.join(", ");
		return `| **${sel.slotLabel}** | ${sel.selected.name} (${sel.selected.vendor}) | ${sel.framework} | ${formatCostRange(sel.monthlyCost, summary.currency, "/mo")} | ${altNames || "—"} |`;
	});

	return [
		`# ${requirements.title}`,
		"",
		`> **Strategy**: ${strategy.name} · **Archetype**: ${ARCHETYPE_LABELS[requirements.archetype].label} · **Scale**: ${TRAFFIC_TIER_LABELS[requirements.trafficTier].label} (${TRAFFIC_TIER_LABELS[requirements.trafficTier].detail})`,
		"",
		`## Cost Summary (${summary.currency})`,
		"",
		`- **Estimated Monthly Infrastructure**: **${infraStr}** (${yearlyStr})`,
		`- **Estimated Implementation Effort**: **${summary.estimatedDevDays[0]}–${summary.estimatedDevDays[1]} engineering days** (${devStr} @ ${QUOTE_CURRENCIES[summary.currency].symbol}${summary.dayRate}/day)`,
		`- **Recommended Frameworks**: ${requirements.recommendedFrameworks.join(", ")}`,
		`- **Best For**: ${strategy.bestFor}`,
		`- **Key Trade-off**: ${strategy.tradeoff}`,
		"",
		`## Stack & Hosting Breakdown`,
		"",
		`| Layer | Selected Provider | Framework / Tool | Est. Monthly | Alternatives |`,
		`| :--- | :--- | :--- | ---: | :--- |`,
		...rows,
		"",
	].join("\n");
}
