import { parseAxonSpec } from "./parser.js";
import type { AxonSpec } from "./types.js";

export const HEADLESS_MIGRATION_YAML = `title: Headless Commerce Migration
subtitle: Strangler-fig transition from legacy monolith to 100/100 Edge SSR
nodes:
  - id: visitors
    title: Global Shoppers
    subtitle: Mobile + Desktop
    badge: ENTRY
    palette: cobalt
    x: 0
    y: 0
    details: Incoming storefront sessions from organic search, paid campaigns, and direct links across North America, Latin America, and Europe.
    metrics:
      Traffic: 420k req/day
      Mobile Share: 78%
  - id: dns
    title: Edge DNS
    subtitle: Anycast Routing
    badge: L7 DNS
    palette: amber
    x: 1.15
    y: 0
    details: Authoritative anycast DNS zone steering hostnames without client-side redirect flicker or downtime during cutover.
    metrics:
      Resolution: 9ms
      TTL: 60s
  - id: edge
    title: Edge Proxy
    subtitle: Smart Path Router
    badge: EDGE POP
    palette: vermilion
    shape: cluster
    count: 3
    x: 2.3
    y: -0.95
    width: 80
    height: 32
    details: Programmable edge worker splitting traffic by route and percentage, caching HTML fragments, and normalizing geo headers.
    metrics:
      PoPs: 310+ cities
      Overhead: < 3ms
  - id: monolith
    title: Legacy Monolith
    subtitle: Liquid Theme + Apps
    badge: LEGACY
    palette: ink
    x: 2.3
    y: 1.05
    width: 82
    height: 30
    details: Coupled storefront rendering 28 third-party scripts synchronously with 4.8s mobile LCP and blocking modal redirects.
    metrics:
      Mobile LCP: 4.8s
      Lighthouse: 41 / 100
  - id: headless
    title: Headless SSR
    subtitle: Streaming React Edge
    badge: 100/100 SSR
    palette: plum
    shape: stack
    count: 3
    x: 3.5
    y: -0.95
    width: 82
    height: 34
    details: Purged CSS, zero-bloat streaming SSR with inlined critical styles, local WOFF2 fonts, and instant optimistic cart hydration.
    metrics:
      Mobile LCP: 0.9s
      Lighthouse: 100 / 100
  - id: commerce-api
    title: Commerce Core
    subtitle: Storefront GraphQL
    badge: SOURCE OF TRUTH
    palette: emerald
    shape: cylinder
    x: 4.6
    y: 0.05
    width: 82
    height: 32
    details: Unified catalog, real-time inventory, tax calculation, and PCI checkout APIs shared across both legacy and headless frontends.
    metrics:
      Availability: 99.99%
      API p95: 84ms
zones:
  - id: edge-cloud
    label: Edge Cloud
    subtitle: 310+ PoPs
    nodes: [dns, edge, headless]
    palette: vermilion
    shape: cloud
    borderStyle: dashed
  - id: legacy-origin
    label: Legacy Origin
    nodes: [monolith]
    palette: ink
    shape: plate
    borderStyle: fade
pipes:
  - id: vis-dns
    from: visitors
    to: dns
    label: HTTPS
    kind: flow
  - id: dns-monolith
    from: dns
    to: monolith
    label: 100% Legacy
    kind: flow
    color: "#C8281D"
  - id: legacy-hop
    from: monolith
    to: dns
    label: 302 Geo Hop
    kind: redirect
    transport: udp
    packetIntervalMs: 2200
    packetDurationMs: 1050
    packetCount: 1
    packetJitter: 0.35
    color: "#C8281D"
  - id: dns-edge
    from: dns
    to: edge
    label: Anycast
    kind: flow
    color: "#FE5226"
  - id: edge-monolith
    from: edge
    to: monolith
    label: Fallback
    kind: flow
    color: "#B45309"
  - id: edge-headless
    from: edge
    to: headless
    label: SSR Stream
    kind: flow
    color: "#6F2C8C"
  - id: monolith-api
    from: monolith
    to: commerce-api
    label: Coupled Read
    kind: sync
  - id: headless-api
    from: headless
    to: commerce-api
    label: GraphQL
    kind: sync
    color: "#146C3E"
  - id: cutover-redirect
    from: monolith
    to: edge
    label: 301 Cutover
    kind: redirect
    color: "#B45309"
  - id: rum-pulse
    from: headless
    to: edge
    label: RUM Pulse
    kind: redirect
    transport: udp
    packetIntervalMs: 2000
    packetDurationMs: 950
    packetCount: 2
    packetJitter: 0.35
    color: "#FE5226"
stages:
  - id: legacy
    label: 01 Legacy
    headline: Coupled monolith suffers from script bloat and redirect loops
    summary: Every storefront request lands directly on the legacy monolith, triggering blocking third-party widgets and extra 302 geo hops before first paint.
    activeNodes:
      - visitors
      - dns
      - commerce-api
    dangerNodes:
      - monolith
    activePipes:
      - vis-dns
      - dns-monolith
      - legacy-hop
      - monolith-api
    callout: High bounce rate on mobile paid traffic caused by 4.8s LCP and uncached theme rendering.
    metrics:
      - label: Mobile LCP
        value: 4.8s
        tone: warn
      - label: Lighthouse
        value: 41 / 100
        tone: warn
      - label: Redirect Hops
        value: 2 hops
        tone: warn
  - id: edge-proxy
    label: 02 Edge Proxy
    headline: Introduce an edge proxy ahead of the monolith with zero downtime
    summary: DNS flips cleanly to the Edge Proxy while 100% of production checkout traffic still falls back safely to the legacy stack.
    activeNodes:
      - visitors
      - dns
      - edge
      - monolith
      - commerce-api
    standbyNodes:
      - headless
    activePipes:
      - vis-dns
      - dns-edge
      - edge-monolith
      - monolith-api
    callout: Headless SSR deploys in parallel on a dark route for live smoke testing against real catalog data.
    metrics:
      - label: Cutover Risk
        value: Zero downtime
        tone: good
      - label: Shadow Traffic
        value: 10% canary
        tone: neutral
      - label: Rollback Time
        value: < 5s
        tone: good
  - id: strangler-cutover
    label: 03 Cutover
    headline: Shift product and collection routes progressively to Headless SSR
    summary: High-intent landing pages stream from Headless SSR at the edge while legacy routes enter standby and old URLs 301-consolidate cleanly.
    activeNodes:
      - visitors
      - dns
      - edge
      - headless
      - commerce-api
    legacyNodes:
      - monolith
    activePipes:
      - vis-dns
      - dns-edge
      - edge-headless
      - headless-api
      - cutover-redirect
      - rum-pulse
    callout: Instant 301 consolidation preserves SEO equity while cutting mobile TBT to 0ms.
    metrics:
      - label: Edge Traffic
        value: 85% migrated
        tone: good
      - label: Mobile LCP
        value: 1.1s
        tone: good
      - label: Total Blocking Time
        value: 0ms
        tone: good
  - id: headless-ssr
    label: 04 Headless 100
    headline: Unified Headless SSR reaches 100/100 Lighthouse globally
    summary: Legacy theme infrastructure is retired and decommissioned completely. All shoppers hit sub-second streaming SSR backed by a single Storefront GraphQL core.
    activeNodes:
      - visitors
      - dns
      - edge
      - headless
      - commerce-api
    destroyedNodes:
      - monolith
    activePipes:
      - vis-dns
      - dns-edge
      - edge-headless
      - headless-api
      - rum-pulse
    callout: Full migration complete — zero legacy apps, 0 CLS, and 100/100 Performance on Desktop and Mobile.
    metrics:
      - label: Mobile LCP
        value: 0.9s
        tone: good
      - label: Lighthouse
        value: 100 / 100
        tone: good
      - label: Monthly Ops Savings
        value: -62%
        tone: good
`;

export const EDGE_CACHING_YAML = `title: Multi-Region Edge Caching
subtitle: Absorbing global read spikes with regional PoPs and origin shield
nodes:
  - id: users-na
    title: Americas
    subtitle: NYC · CDMX · GRU
    badge: CLIENT
    palette: cobalt
    x: 0
    y: -0.95
    details: Shoppers across North and Latin America connecting over HTTP/3 QUIC.
    metrics:
      RTT to Edge: 14ms
      Share: 48%
  - id: users-eu
    title: Europe
    subtitle: LHR · FRA · MAD
    badge: CLIENT
    palette: cobalt
    x: 0
    y: 0.15
    details: European sessions subject to strict regional latency budgets and GDPR edge headers.
    metrics:
      RTT to Edge: 12ms
      Share: 34%
  - id: users-ap
    title: Asia-Pacific
    subtitle: NRT · SIN · SYD
    badge: CLIENT
    palette: cobalt
    x: 0
    y: 1.25
    details: APAC traffic previously experiencing 260ms+ trans-Pacific round trips to a single US origin.
    metrics:
      RTT to Edge: 18ms
      Share: 18%
  - id: edge-pop
    title: Regional Edge
    subtitle: 300+ Edge Caches
    badge: L1 CACHE
    palette: vermilion
    shape: cluster
    count: 3
    x: 1.5
    y: 0.15
    width: 82
    height: 32
    details: Edge cache nodes serving immutable assets and stale-while-revalidate HTML directly from the nearest metro PoP.
    metrics:
      Hit Ratio: 96.4%
      TTFB p50: 21ms
  - id: shield
    title: Origin Shield
    subtitle: Tiered Coalescing
    badge: L2 SHIELD
    palette: plum
    x: 2.85
    y: 0.15
    width: 80
    height: 30
    details: Regional mid-tier cache collapsing concurrent cache misses into a single upstream request per cache key.
    metrics:
      Collapse Rate: 94%
      Fill p95: 62ms
  - id: origin
    title: Origin DB
    subtitle: Sharded Postgres
    badge: ORIGIN
    palette: emerald
    shape: shard
    count: 3
    x: 4.15
    y: 0.15
    width: 82
    height: 34
    details: Stateful origin cluster handling writes, personalization tokens, and cache-miss fills.
    metrics:
      CPU Load: 18%
      Origin QPS: 140/s
zones:
  - id: client-regions
    label: Global Regions
    nodes: [users-na, users-eu, users-ap]
    palette: cobalt
    shape: organic
    borderStyle: fade
  - id: global-edge
    label: Global Edge Mesh
    nodes: [edge-pop, shield]
    palette: vermilion
    shape: organic
    borderStyle: dashed
pipes:
  - id: na-origin
    from: users-na
    to: origin
    kind: redirect
    label: Direct 140ms
    color: "#C8281D"
  - id: eu-origin
    from: users-eu
    to: origin
    kind: redirect
    label: Direct 190ms
    color: "#C8281D"
  - id: ap-origin
    from: users-ap
    to: origin
    kind: redirect
    label: Direct 290ms
    color: "#C8281D"
  - id: na-edge
    from: users-na
    to: edge-pop
    kind: flow
    label: 14ms
  - id: eu-edge
    from: users-eu
    to: edge-pop
    kind: flow
    label: 12ms
  - id: ap-edge
    from: users-ap
    to: edge-pop
    kind: flow
    label: 18ms
  - id: edge-origin
    from: edge-pop
    to: origin
    kind: flow
    label: Miss Fill
    color: "#B45309"
  - id: edge-shield
    from: edge-pop
    to: shield
    kind: flow
    label: L2 Lookup
    color: "#6F2C8C"
  - id: shield-origin
    from: shield
    to: origin
    kind: sync
    transport: udp
    packetIntervalMs: 2400
    packetDurationMs: 1000
    packetCount: 1
    packetJitter: 0.3
    label: Coalesced
    color: "#146C3E"
  - id: cache-purge
    from: origin
    to: edge-pop
    kind: redirect
    transport: udp
    packetIntervalMs: 2600
    packetDurationMs: 1200
    packetCount: 2
    packetJitter: 0.4
    label: Purge Pulse
    color: "#146C3E"
stages:
  - id: cold-origin
    label: 01 Direct Origin
    headline: Uncached global traffic saturates a single origin cluster
    summary: Requests from Americas, Europe, and Asia-Pacific travel all the way across oceans to the primary origin, spiking database CPU during launches.
    activeNodes:
      - users-na
      - users-eu
      - users-ap
    dangerNodes:
      - origin
    activePipes:
      - na-origin
      - eu-origin
      - ap-origin
    callout: Trans-Pacific round trips push APAC TTFB past 290ms while origin read replicas throttle.
    metrics:
      - label: Global TTFB p95
        value: 310ms
        tone: warn
      - label: Cache Hit Rate
        value: 0%
        tone: warn
      - label: Origin QPS
        value: 4,200/s
        tone: warn
  - id: edge-cache
    label: 02 Edge Cache
    headline: Regional PoPs serve hot catalog pages within 20ms
    summary: Adding L1 Edge caching absorbs 88% of repeat reads close to users, dramatically reducing latency across all three regions.
    activeNodes:
      - users-na
      - users-eu
      - users-ap
      - edge-pop
      - origin
    standbyNodes:
      - shield
    activePipes:
      - na-edge
      - eu-edge
      - ap-edge
      - edge-origin
      - cache-purge
    callout: Cold cache invalidations can still trigger thundering-herd misses from 300 PoPs simultaneously.
    metrics:
      - label: Global TTFB p95
        value: 48ms
        tone: good
      - label: Cache Hit Rate
        value: 88%
        tone: good
      - label: Origin QPS
        value: 510/s
        tone: neutral
  - id: tiered-shield
    label: 03 Origin Shield
    headline: Tiered Origin Shield + SWR eliminates thundering herds
    summary: Introducing an L2 Origin Shield coalesces concurrent edge misses into a single upstream read while stale-while-revalidate refreshes in the background.
    activeNodes:
      - users-na
      - users-eu
      - users-ap
      - edge-pop
      - shield
      - origin
    activePipes:
      - na-edge
      - eu-edge
      - ap-edge
      - edge-shield
      - shield-origin
      - cache-purge
    callout: Origin load drops 96.6% even during flash drops, keeping p95 TTFB locked under 28ms worldwide.
    metrics:
      - label: Global TTFB p95
        value: 26ms
        tone: good
      - label: Cache Hit Rate
        value: 96.4%
        tone: good
      - label: Origin QPS
        value: 140/s
        tone: good
`;

export const EVENT_CHECKOUT_JSON = `{
  "title": "Event-Driven Checkout Pipeline",
  "subtitle": "Decoupling payment capture and fulfillment with durable queues",
  "nodes": [
    {
      "id": "storefront",
      "title": "Storefront UI",
      "subtitle": "Checkout Session",
      "badge": "WEB APP",
      "palette": "cobalt",
      "x": 0,
      "y": 0,
      "details": "Browser checkout submitting idempotency-keyed order payloads with instant optimistic confirmation.",
      "metrics": {
        "Submit p95": "140ms",
        "Idempotency": "UUIDv7"
      }
    },
    {
      "id": "checkout-api",
      "title": "Checkout API",
      "subtitle": "Order Ingress",
      "badge": "INGRESS",
      "palette": "ink",
      "x": 1.25,
      "y": 0,
      "width": 78,
      "height": 30,
      "details": "Validates cart signatures, reserves stock atomically, and enqueues durable order events without blocking on downstream gateways.",
      "metrics": {
        "Availability": "99.99%",
        "Throughput": "1,800 ord/m"
      }
    },
    {
      "id": "queue",
      "title": "Event Queue",
      "subtitle": "Durable Topic + DLQ",
      "badge": "BROKER",
      "palette": "vermilion",
      "x": 2.5,
      "y": 0,
      "width": 82,
      "height": 32,
      "details": "Partitioned durable queue absorbing flash-sale traffic bursts with at-least-once delivery and exponential backoff retries.",
      "metrics": {
        "Lag": "< 40ms",
        "Retention": "7 days"
      }
    },
    {
      "id": "payment",
      "title": "Payment Core",
      "subtitle": "Stripe / Adyen PSP",
      "badge": "SETTLEMENT",
      "palette": "amber",
      "shape": "cylinder",
      "x": 3.75,
      "y": -0.9,
      "width": 80,
      "height": 30,
      "details": "Authorizes and captures card charges asynchronously with strict idempotency keys and automatic gateway failover.",
      "metrics": {
        "Auth Rate": "98.7%",
        "Retry Policy": "5x exp"
      }
    },
    {
      "id": "fulfillment",
      "title": "Worker Pool",
      "subtitle": "WMS + Carrier Labels",
      "badge": "WORKERS",
      "palette": "emerald",
      "shape": "stack",
      "count": 3,
      "x": 3.75,
      "y": 0.95,
      "width": 80,
      "height": 30,
      "details": "Auto-scaled fulfillment workers dispatching pick-pack instructions, shipping labels, and transactional tracking emails.",
      "metrics": {
        "SLA": "< 90s dispatch",
        "Carriers": "DHL · UPS"
      }
    },
    {
      "id": "dlq",
      "title": "Ledger DB",
      "subtitle": "Sharded DLQ + Audit",
      "badge": "SHARDED",
      "palette": "plum",
      "shape": "shard",
      "count": 3,
      "x": 2.5,
      "y": 1.3,
      "width": 80,
      "height": 26,
      "details": "Partitioned audit ledger capturing poisoned messages or PSP outages for one-click idempotent replay once health recovers.",
      "metrics": {
        "Lost Orders": "0",
        "Alerting": "PagerDuty"
      }
    }
  ],
  "zones": [
    {
      "id": "ingress-tier",
      "label": "Checkout Ingress",
      "nodes": ["storefront", "checkout-api"],
      "palette": "cobalt",
      "shape": "plate",
      "borderStyle": "dashed"
    },
    {
      "id": "async-mesh",
      "label": "Async Fulfillment",
      "nodes": ["queue", "fulfillment", "dlq"],
      "palette": "plum",
      "shape": "organic",
      "borderStyle": "dashed"
    }
  ],
  "pipes": [
    {
      "id": "sf-api",
      "from": "storefront",
      "to": "checkout-api",
      "label": "POST /orders",
      "kind": "flow"
    },
    {
      "id": "api-payment-sync",
      "from": "checkout-api",
      "to": "payment",
      "label": "Blocking RPC",
      "kind": "redirect",
      "color": "#C8281D"
    },
    {
      "id": "payment-fulfillment-sync",
      "from": "payment",
      "to": "fulfillment",
      "label": "Coupled Call",
      "kind": "sync",
      "color": "#C8281D"
    },
    {
      "id": "api-queue",
      "from": "checkout-api",
      "to": "queue",
      "label": "OrderCreated",
      "kind": "flow",
      "color": "#FE5226"
    },
    {
      "id": "queue-payment",
      "from": "queue",
      "to": "payment",
      "label": "Charge Cmd",
      "kind": "flow",
      "color": "#C49123"
    },
    {
      "id": "queue-fulfillment",
      "from": "queue",
      "to": "fulfillment",
      "label": "Dispatch Evt",
      "kind": "flow",
      "color": "#146C3E"
    },
    {
      "id": "payment-fulfillment-evt",
      "from": "payment",
      "to": "fulfillment",
      "label": "Paid Event",
      "kind": "sync",
      "transport": "udp",
      "packetShape": "cube",
      "packetIntervalMs": 2000,
      "packetDurationMs": 950,
      "packetCount": 2,
      "packetJitter": 0.35,
      "color": "#146C3E"
    },
    {
      "id": "queue-dlq",
      "from": "queue",
      "to": "dlq",
      "label": "Retry / DLQ",
      "kind": "redirect",
      "transport": "udp",
      "packetShape": "cube",
      "packetIntervalMs": 2600,
      "packetDurationMs": 1150,
      "packetCount": 1,
      "packetJitter": 0.4,
      "color": "#6F2C8C"
    }
  ],
  "stages": [
    {
      "id": "synchronous",
      "label": "01 Sync Lockstep",
      "headline": "Synchronous checkout chains fail when any downstream API slows down",
      "summary": "The storefront holds an open HTTP connection while Checkout API waits sequentially on Payment PSP and Warehouse APIs, timing out under load.",
      "activeNodes": ["storefront", "checkout-api", "fulfillment"],
      "dangerNodes": ["payment"],
      "activePipes": ["sf-api", "api-payment-sync", "payment-fulfillment-sync"],
      "callout": "A 4-second payment gateway hiccup cascades directly into HTTP 504 timeouts and duplicate customer charges.",
      "metrics": [
        { "label": "Checkout p95", "value": "3.4s", "tone": "warn" },
        { "label": "Drop Error Rate", "value": "4.2%", "tone": "warn" },
        { "label": "Retry Safety", "value": "Manual", "tone": "warn" }
      ]
    },
    {
      "id": "queued",
      "label": "02 Queue Buffer",
      "headline": "Durable event queue decouples order acceptance from settlement",
      "summary": "Checkout API persists an idempotent OrderCreated event into the queue and returns HTTP 202 in under 150ms while workers drain bursts smoothly.",
      "activeNodes": ["storefront", "checkout-api", "queue", "payment", "fulfillment"],
      "standbyNodes": ["dlq"],
      "activePipes": ["sf-api", "api-queue", "queue-payment", "payment-fulfillment-evt"],
      "callout": "Traffic spikes 10x during product drops are buffered cleanly without shedding a single checkout request.",
      "metrics": [
        { "label": "Checkout p95", "value": "140ms", "tone": "good" },
        { "label": "Burst Absorption", "value": "10x peak", "tone": "good" },
        { "label": "Drop Error Rate", "value": "0.1%", "tone": "good" }
      ]
    },
    {
      "id": "resilient",
      "label": "03 Resilient Async",
      "headline": "Dead-letter replay guarantees zero lost orders during PSP outages",
      "summary": "Independent payment and fulfillment consumers subscribe to the broker while failed events route to the Dead-Letter Replay worker for safe automated recovery.",
      "activeNodes": ["storefront", "checkout-api", "queue", "payment", "fulfillment", "dlq"],
      "activePipes": ["sf-api", "api-queue", "queue-payment", "queue-fulfillment", "payment-fulfillment-evt", "queue-dlq"],
      "callout": "Zero lost orders and audited one-click replay even during full third-party payment gateway brownouts.",
      "metrics": [
        { "label": "Checkout p95", "value": "132ms", "tone": "good" },
        { "label": "Lost Orders", "value": "0", "tone": "good" },
        { "label": "Recovery SLA", "value": "Automated", "tone": "good" }
      ]
    }
  ]
}
`;

export const KUBERNETES_MESH_YAML = `title: Kubernetes Service Mesh Rollout
subtitle: Progressive traffic shifting, outlier failover, and rolling promotion
nodes:
  - id: clients
    title: API Clients
    subtitle: gRPC + HTTP/3
    badge: EXTERNAL
    palette: cobalt
    x: 0
    y: 0
    details: External mobile and B2B API consumers routed over TLS 1.3 into the Kubernetes ingress tier.
    metrics:
      Throughput: 18k rps
      Protocol: gRPC / HTTP3
  - id: mesh-gw
    title: Envoy Ingress
    subtitle: mTLS Gateway
    badge: L7 MESH
    palette: ink
    shape: cluster
    count: 3
    x: 1.3
    y: 0
    width: 80
    height: 32
    details: Weighted virtual-service router enforcing mutual TLS, rate limits, and automated outlier ejection across pod subsets.
    metrics:
      mTLS Rotation: 24h SPIFFE
      Routing Overhead: 1.8ms
  - id: pods-v1
    title: Stable v1.4
    subtitle: 6x Ready Pods
    badge: PRODUCTION
    palette: emerald
    shape: stack
    count: 3
    x: 2.65
    y: -1.0
    width: 82
    height: 32
    details: Battle-tested production Deployment serving baseline requests behind horizontal pod autoscaling.
    metrics:
      Replicas: 6 / 6 ready
      Error Rate: 0.02%
  - id: pods-canary
    title: Canary v1.5
    subtitle: Weighted Slice
    badge: CANARY
    palette: vermilion
    shape: stack
    count: 3
    x: 2.65
    y: 1.05
    width: 82
    height: 32
    details: Progressive canary ReplicaSet evaluated continuously against error-budget and tail-latency gates before full promotion.
    metrics:
      Traffic Slice: 15% -> 100%
      Rollout Policy: Argo Rollouts
  - id: otel-mesh
    title: Prometheus
    subtitle: SLO + Error Rate
    badge: TELEMETRY
    palette: prometheus
    shape: cube
    x: 4.0
    y: -1.0
    width: 80
    height: 30
    details: Scrapes Envoy sidecar golden signals every 5s to trigger automated canary promotion or instant circuit-breaker rollback.
    metrics:
      Scrape Interval: 5s
      SLO Gate: 99.9% ok
  - id: state-db
    title: Primary DB
    subtitle: Connection Pool
    badge: STATEFUL
    palette: postgres
    shape: cylinder
    x: 4.0
    y: 0.95
    width: 82
    height: 32
    details: Managed PostgreSQL cluster with PgBouncer transaction pooling shared safely across both v1.4 and v1.5 schema-compatible pods.
    metrics:
      Pool Saturation: 34%
      Query p95: 11ms
zones:
  - id: k8s-cluster
    label: Kubernetes Cluster
    subtitle: us-east-prod · v1.31
    nodes: [mesh-gw, pods-v1, pods-canary, otel-mesh, state-db]
    palette: ink
    shape: plate
    borderStyle: dashed
    padding: 0.6
  - id: istio-mesh
    label: Service Mesh
    subtitle: Istio Ambient mTLS
    nodes: [mesh-gw, pods-v1, pods-canary]
    palette: plum
    shape: organic
    borderStyle: solid
    padding: 0.35
pipes:
  - id: clients-gw
    from: clients
    to: mesh-gw
    label: HTTPS / gRPC
    kind: flow
  - id: gw-v1
    from: mesh-gw
    to: pods-v1
    label: Stable Route
    kind: flow
    color: "#146C3E"
  - id: gw-canary
    from: mesh-gw
    to: pods-canary
    label: Canary Slice
    kind: flow
    color: "#FE5226"
  - id: canary-failover
    from: pods-canary
    to: mesh-gw
    label: Circuit Trip
    kind: redirect
    transport: udp
    packetIntervalMs: 2000
    packetDurationMs: 900
    packetCount: 2
    packetJitter: 0.35
    color: "#C8281D"
  - id: v1-db
    from: pods-v1
    to: state-db
    label: SQL Pool
    kind: sync
    color: "#4B7FA8"
  - id: canary-db
    from: pods-canary
    to: state-db
    label: Canary SQL
    kind: sync
    color: "#4B7FA8"
  - id: v1-otel
    from: pods-v1
    to: otel-mesh
    label: SLO Probe
    kind: sync
    transport: udp
    packetIntervalMs: 2300
    packetDurationMs: 950
    packetCount: 1
    packetJitter: 0.3
    color: "#E6522C"
  - id: canary-otel
    from: pods-canary
    to: otel-mesh
    label: Error Budget
    kind: redirect
    transport: udp
    packetIntervalMs: 1900
    packetDurationMs: 900
    packetCount: 2
    packetJitter: 0.35
    color: "#FE5226"
stages:
  - id: steady-v1
    label: 01 Baseline v1.4
    headline: Stable v1.4 ReplicaSet serves 100% of production mesh traffic
    summary: Envoy Ingress terminates external TLS and routes all requests via mTLS to healthy v1.4 pods while Canary v1.5 waits warm on standby.
    activeNodes:
      - clients
      - mesh-gw
      - pods-v1
      - otel-mesh
      - state-db
    standbyNodes:
      - pods-canary
    activePipes:
      - clients-gw
      - gw-v1
      - v1-db
      - v1-otel
    callout: Warm standby pods keep container images pre-pulled for sub-second canary activation.
    metrics:
      - label: Error Rate
        value: 0.02%
        tone: good
      - label: Latency p99
        value: 38ms
        tone: good
      - label: Canary Share
        value: 0%
        tone: neutral
  - id: canary-rollout
    label: 02 Canary 15%
    headline: Envoy shifts 15% weighted traffic to Canary v1.5 with live SLO probing
    summary: Service Mesh splits 15% of live requests to Canary v1.5 while Prometheus monitors error budgets and tail latency across both subsets.
    activeNodes:
      - clients
      - mesh-gw
      - pods-v1
      - pods-canary
      - otel-mesh
      - state-db
    activePipes:
      - clients-gw
      - gw-v1
      - gw-canary
      - v1-db
      - canary-db
      - v1-otel
      - canary-otel
    callout: Shadow metrics compare v1.5 against v1.4 in real time without duplicating database infrastructure.
    metrics:
      - label: Error Rate
        value: 0.04%
        tone: good
      - label: Latency p99
        value: 41ms
        tone: good
      - label: Canary Share
        value: 15%
        tone: neutral
  - id: canary-failover
    label: 03 Auto Failover
    headline: Elevated 5xx error budget triggers automatic circuit-breaker failover
    summary: Prometheus flags a regression on Canary v1.5; Envoy outlier detection trips the circuit breaker and drains traffic back to Stable v1.4 automatically.
    activeNodes:
      - clients
      - mesh-gw
      - pods-v1
      - otel-mesh
      - state-db
    dangerNodes:
      - pods-canary
    activePipes:
      - clients-gw
      - gw-v1
      - v1-db
      - v1-otel
      - canary-failover
      - canary-otel
    callout: Automated outlier ejection isolates faulty v1.5 pods in 1.4s with zero dropped customer requests.
    metrics:
      - label: Canary 5xx
        value: 3.8%
        tone: warn
      - label: Failover Time
        value: 1.4s
        tone: good
      - label: User Impact
        value: 0%
        tone: good
  - id: promoted-v15
    label: 04 Rolling v1.5
    headline: Patched v1.5 completes rolling promotion and drains legacy v1.4
    summary: Once patched, v1.5 passes every SLO gate from 15% to 100% and legacy v1.4 pods gracefully terminate and decommission from the cluster.
    activeNodes:
      - clients
      - mesh-gw
      - pods-canary
      - otel-mesh
      - state-db
    destroyedNodes:
      - pods-v1
    activePipes:
      - clients-gw
      - gw-canary
      - canary-db
      - canary-otel
    callout: Zero-downtime rolling promotion completed with full mTLS continuity and steady 36ms p99 latency.
    metrics:
      - label: Error Rate
        value: 0.01%
        tone: good
      - label: Latency p99
        value: 36ms
        tone: good
      - label: Canary Share
        value: 100%
        tone: good
`;

export const RING_DEPLOYMENT_YAML = `title: Blue/Green Ring Deployment
subtitle: Progressive concentric traffic shifting from Ring 0 Canary to Global GA with sub-2s rollback
nodes:
  - id: canary-core
    title: Canary v2.4
    subtitle: Green Cell · 2 Pods
    badge: RING 0
    palette: emerald
    shape: stack
    count: 2
    x: 0
    y: 0
    width: 78
    height: 30
    details: Isolated Ring 0 canary cell serving synthetic probes and the first 10% of live Green traffic behind strict error-budget gates.
    metrics:
      Version: v2.4.0-green
      Error Budget: 99.98%
  - id: edge-router
    title: Edge Router
    subtitle: Weighted L7 Split
    badge: INGRESS
    palette: cobalt
    shape: cluster
    count: 3
    x: -0.9
    y: -1.15
    width: 80
    height: 30
    details: Anycast edge traffic director splitting requests deterministically across Ring 0, Ring 1, and Ring 2 cohorts without connection drops.
    metrics:
      Switch Time: < 1.8s
      Routing: Header + Hash
  - id: early-ring
    title: Early Cohort
    subtitle: Opt-In Orgs · US
    badge: RING 1
    palette: amber
    shape: stack
    count: 3
    x: 0.95
    y: -1.05
    width: 80
    height: 30
    details: Early-adopter customer cohort validating real write workloads and cache hit ratios before broad GA ring promotion.
    metrics:
      Orgs Enrolled: 140
      Latency p99: 39ms
  - id: slo-guard
    title: SLO Gate
    subtitle: 5xx & p99 Verifier
    badge: AUTO GATE
    palette: prometheus
    shape: cube
    x: -0.95
    y: 1.05
    width: 78
    height: 28
    details: Automated progressive-delivery controller comparing Green vs Blue golden signals every 5s and tripping instant cutback on anomalies.
    metrics:
      Eval Window: 5s rolling
      Rollback Trip: 5xx > 0.5%
  - id: ga-us-eu
    title: GA Fleet Green
    subtitle: US + EU · 24 Pods
    badge: RING 2
    palette: plum
    shape: cluster
    count: 4
    x: 1.95
    y: 0.1
    width: 82
    height: 32
    details: Multi-region general-availability Green fleet warmed ahead of cutover for zero cold-start amplification during wave promotion.
    metrics:
      Regions: US · EU
      Replicas: 24 ready
  - id: blue-stable
    title: Blue Stable v2.3
    subtitle: Warm Rollback Pool
    badge: BLUE POOL
    palette: cobalt
    shape: stack
    count: 3
    x: -0.1
    y: 2.5
    width: 82
    height: 30
    details: Battle-tested Blue production fleet held hot in memory throughout promotion so emergency traffic drains restore baseline in under 2 seconds.
    metrics:
      Version: v2.3.8-blue
      Drain Time: 1.4s
rings:
  - id: ring-0
    label: Ring 0 · Canary
    subtitle: Internal & 10% Shadow Wave
    radius: 1.35
    center:
      x: 0
      y: 0
    nodes:
      - canary-core
    palette: emerald
    labelAngleDeg: 72
    trafficPercent: 0
    details: Innermost blast-radius ring isolating v2.4 Canary pods so regressions affect at most 10% of synthetic and canary traffic.
  - id: ring-1
    label: Ring 1 · Early Adopters
    subtitle: Opt-In Enterprise Cohort
    radius: 2.55
    innerRadius: 1.35
    center:
      x: 0
      y: 0
    nodes:
      - edge-router
      - early-ring
      - slo-guard
    palette: amber
    labelAngleDeg: 326
    trafficPercent: 0
    details: Mid-tier progressive ring gating early-adopter organizations behind continuous Prometheus SLO verification before GA rollout.
  - id: ring-2
    label: Ring 2 · GA Fleet
    subtitle: Global Production Wave
    radius: 3.85
    innerRadius: 2.55
    center:
      x: 0
      y: 0
    nodes:
      - ga-us-eu
      - blue-stable
    palette: cobalt
    labelAngleDeg: 90
    trafficPercent: 100
    details: Outer production ring spanning global GA regions while keeping the warm Blue Stable v2.3 pool ready for sub-2s rollback.
pipes:
  - id: router-canary
    from: edge-router
    to: canary-core
    label: 10% Green
    kind: flow
    color: "#0F6B3E"
  - id: router-early
    from: edge-router
    to: early-ring
    label: Early Wave
    kind: flow
    color: "#B45309"
  - id: router-blue
    from: edge-router
    to: blue-stable
    label: Blue Baseline
    kind: flow
    color: "#1D4ED8"
  - id: early-ga
    from: early-ring
    to: ga-us-eu
    label: Promote GA
    kind: flow
    color: "#6F2C8C"
  - id: canary-slo
    from: canary-core
    to: slo-guard
    label: Canary SLO
    kind: redirect
    transport: udp
    packetIntervalMs: 1900
    packetDurationMs: 850
    packetCount: 2
    packetJitter: 0.3
    color: "#0F6B3E"
  - id: early-slo
    from: early-ring
    to: slo-guard
    label: Breach Alert
    kind: redirect
    transport: udp
    packetIntervalMs: 1800
    packetDurationMs: 900
    packetCount: 2
    packetJitter: 0.35
    color: "#B91C1C"
  - id: slo-router
    from: slo-guard
    to: edge-router
    label: Instant Cutback
    kind: redirect
    color: "#B91C1C"
stages:
  - id: stage-gate
    label: 01 Stage & Gate
    headline: Blue Stable v2.3 serves 100% of GA while Green rings pre-warm behind gates
    summary: All production requests stay safely on Blue Stable v2.3 in Ring 2 while Canary v2.4 and Early Cohort pods warm caches and pass readiness probes.
    activeNodes:
      - edge-router
      - slo-guard
      - blue-stable
    standbyNodes:
      - canary-core
      - early-ring
      - ga-us-eu
    activePipes:
      - router-blue
    rings:
      ring-0:
        status: standby
        trafficPercent: 0
        badge: 0% WARM
      ring-1:
        status: gated
        trafficPercent: 0
        badge: GATED
      ring-2:
        status: active
        trafficPercent: 100
        badge: 100% BLUE
    callout: Zero customer exposure until automated readiness checks and schema compatibility gates turn green.
    metrics:
      - label: Green Traffic
        value: 0%
        tone: neutral
      - label: Blast Radius
        value: Isolated
        tone: good
      - label: Rollback SLA
        value: < 2s
        tone: good
  - id: ring-0-canary
    label: 02 Ring 0 (10%)
    headline: Edge Router shifts 10% canary slice into Ring 0 with live SLO telemetry
    summary: Ring 0 opens to 10% of deterministic canary sessions while SLO Gate compares v2.4 error budgets and p99 latency against the 90% Blue baseline.
    activeNodes:
      - edge-router
      - canary-core
      - slo-guard
      - blue-stable
    standbyNodes:
      - early-ring
      - ga-us-eu
    activePipes:
      - router-canary
      - router-blue
      - canary-slo
    rings:
      ring-0:
        status: canary
        trafficPercent: 10
        badge: 10% GREEN
      ring-1:
        status: gated
        trafficPercent: 0
        badge: SLO GATE
      ring-2:
        status: active
        trafficPercent: 100
        badge: 90% BLUE
    callout: Ring 0 caps blast radius to 2 isolated pods while collecting statistically significant golden signals.
    metrics:
      - label: Ring 0 Share
        value: 10% Green
        tone: good
      - label: Canary 5xx
        value: 0.01%
        tone: good
      - label: Latency p99
        value: 37ms
        tone: good
  - id: ring-1-ga
    label: 03 Ring 1 -> GA
    headline: Automated SLO gate promotes v2.4 across Ring 1 Early Adopters and Ring 2 GA
    summary: Ring 0 locks at 100% Green as traffic expands through Ring 1 Early Adopters (65%) and begins progressive GA fleet waves (35%) while Blue remains warm.
    activeNodes:
      - edge-router
      - canary-core
      - early-ring
      - slo-guard
      - ga-us-eu
      - blue-stable
    activePipes:
      - router-canary
      - router-early
      - router-blue
      - early-ga
      - canary-slo
    rings:
      ring-0:
        status: active
        trafficPercent: 100
        badge: 100% GREEN
      ring-1:
        status: promoting
        trafficPercent: 65
        badge: 65% GREEN
      ring-2:
        status: promoting
        trafficPercent: 35
        badge: 35% GA WAVE
    callout: Concentric wave expansion validates write saturation across Ring 1 before completing full Ring 2 cutover.
    metrics:
      - label: Ring 1 Share
        value: 65% Green
        tone: good
      - label: GA Wave
        value: 35% Green
        tone: good
      - label: Blue Warm Pool
        value: Hot Standby
        tone: neutral
  - id: instant-rollback
    label: 04 <2s Rollback
    headline: SLO breach trips automated cutback draining 100% of traffic back to Blue in 1.4s
    summary: An elevated 5xx spike in Ring 1 triggers SLO Gate to halt promotion, drain Ring 0 and Ring 1 immediately, and restore 100% Blue Stable v2.3 with zero downtime.
    activeNodes:
      - edge-router
      - slo-guard
      - blue-stable
    dangerNodes:
      - early-ring
    standbyNodes:
      - canary-core
      - ga-us-eu
    activePipes:
      - router-blue
      - early-slo
      - slo-router
    rings:
      ring-0:
        status: rollback
        trafficPercent: 0
        badge: ROLLED BACK
      ring-1:
        status: danger
        trafficPercent: 0
        badge: SLO BREACH
      ring-2:
        status: active
        trafficPercent: 100
        badge: 100% BLUE
    callout: Keeping Blue Stable v2.3 warm in Ring 2 turns a failed multi-region rollout into a 1.4-second pointer flip.
    metrics:
      - label: Rollback Time
        value: 1.4s
        tone: good
      - label: Ring 1 5xx
        value: 2.9%
        tone: warn
      - label: GA Impact
        value: 0%
        tone: good
`;

function mustParse(raw: string, name: string): AxonSpec {
	const result = parseAxonSpec(raw);
	if (!result.spec) {
		throw new Error(`Built-in example "${name}" failed validation: ${result.error}`);
	}
	return result.spec;
}

export const headlessMigrationSpec: AxonSpec = mustParse(
	HEADLESS_MIGRATION_YAML,
	"headless-migration.yaml",
);

export const edgeCachingSpec: AxonSpec = mustParse(
	EDGE_CACHING_YAML,
	"edge-caching.yaml",
);

export const eventCheckoutSpec: AxonSpec = mustParse(
	EVENT_CHECKOUT_JSON,
	"event-checkout.json",
);

export const kubernetesMeshSpec: AxonSpec = mustParse(
	KUBERNETES_MESH_YAML,
	"kubernetes-mesh.yaml",
);

export const CLOSED_LOOP_FACTORY_2D_YAML = `title: Closed-Loop Software Factory (2D)
subtitle: Executable specs drive parallel agent lanes and shadow traffic verification
projection: 2d
nodes:
  - id: specs
    title: Specs
    subtitle: Executable contracts
    palette: cobalt
    kind: emphasis
    x: 0
    y: 1
    width: 118
    height: 152
    details: Versioned behavioral specifications defining invariants, edge cases, and regression assertions claimed by autonomous agents.
    metrics:
      Contract Suite: 1,420 specs
      Pass Rate: 99.8%
  - id: a1-claim
    title: Claim
    palette: emerald
    kind: box
    lane: agent 1
    x: 1.5
    y: 0
    details: Agent 1 leases an open failing spec from the shared message board with optimistic lock ownership.
  - id: a1-code
    title: Code
    palette: emerald
    kind: box
    lane: agent 1
    x: 2.25
    y: 0
    details: Writes a minimal, idiomatic patch scoped exclusively to the claimed spec contract.
  - id: a1-check
    title: Check
    palette: emerald
    kind: box
    lane: agent 1
    x: 3.0
    y: 0
    details: Runs deterministic compiler, unit, and property test suites against the candidate patch.
  - id: a1-review
    title: Review
    palette: emerald
    kind: box
    lane: agent 1
    x: 3.75
    y: 0
    details: Automated diff audit validates invariants, benchmarks, and zero unintended API surface drift.
  - id: a2-claim
    title: Claim
    palette: emerald
    kind: box
    lane: agent 2
    x: 1.5
    y: 1
    details: Agent 2 claims an independent failing spec concurrently in an isolated workspace.
  - id: a2-code
    title: Code
    palette: emerald
    kind: box
    lane: agent 2
    x: 2.25
    y: 1
    details: Implements fix for the claimed defect while keeping memory and latency budgets intact.
  - id: a2-check
    title: Check
    palette: emerald
    kind: box
    lane: agent 2
    x: 3.0
    y: 1
    details: Executes full contract suite; any assertion mismatch triggers an immediate in-lane rework loop.
  - id: a2-review
    title: Review
    palette: emerald
    kind: box
    lane: agent 2
    x: 3.75
    y: 1
    details: Verifies clean patch convergence before promoting to main.
  - id: an-claim
    title: Claim
    palette: emerald
    kind: box
    lane: agent N
    x: 1.5
    y: 2
    details: Additional horizontal worker lanes scale out automatically whenever backlog depth rises.
  - id: an-code
    title: Code
    palette: emerald
    kind: box
    lane: agent N
    x: 2.25
    y: 2
    details: Authors parallel patch in a dedicated worktree with zero shared mutable state.
  - id: an-check
    title: Check
    palette: emerald
    kind: box
    lane: agent N
    x: 3.0
    y: 2
    details: Runs isolated fast verification suite prior to peer review.
  - id: an-review
    title: Review
    palette: emerald
    kind: box
    lane: agent N
    x: 3.75
    y: 2
    details: Signs off passing diff for fast-forward merge into main.
  - id: main
    title: main
    palette: ink
    kind: milestone
    x: 4.7
    y: 1
    width: 82
    height: 40
    details: Continuously green trunk branch triggering instant shadow-traffic verification builds.
    metrics:
      Merge Queue: Green
      Build Time: 18s
  - id: run-build
    title: Run latest build
    palette: vermilion
    kind: box
    x: 5.95
    y: 0
    details: Compiles and boots the newest trunk artifact inside an isolated shadow sandbox.
  - id: replay-traffic
    title: Replay traffic
    palette: vermilion
    kind: box
    x: 5.95
    y: 1
    details: Replays sampled production requests and diffs every byte of output against the baseline.
    metrics:
      Sample Rate: 100k req/hr
      Diff Precision: Exact
  - id: save-spec
    title: Save failing spec
    palette: vermilion
    kind: box
    x: 5.95
    y: 2
    details: Minimizes any behavioral divergence into a deterministic reproducer and commits it back to Specs.
zones:
  - id: fix-zone
    label: Fix
    subtitle: Parallel lanes
    banner: Agents claim tasks on a shared message board
    legend: true
    nodes:
      - a1-claim
      - a1-code
      - a1-check
      - a1-review
      - a2-claim
      - a2-code
      - a2-check
      - a2-review
      - an-claim
      - an-code
      - an-check
      - an-review
    palette: emerald
    borderStyle: solid
  - id: find-zone
    label: Find
    subtitle: Shadow verifier
    legend: true
    nodes:
      - run-build
      - replay-traffic
      - save-spec
    palette: vermilion
    borderStyle: solid
pipes:
  - id: specs-a1
    from: specs
    to: a1-claim
    curve: orthogonal
  - id: specs-a2
    from: specs
    to: a2-claim
    curve: orthogonal
  - id: specs-an
    from: specs
    to: an-claim
    curve: orthogonal
  - id: a1-1
    from: a1-claim
    to: a1-code
    curve: orthogonal
  - id: a1-2
    from: a1-code
    to: a1-check
    curve: orthogonal
  - id: a1-3
    from: a1-check
    to: a1-review
    curve: orthogonal
  - id: a1-rework
    from: a1-check
    to: a1-code
    curve: rework
  - id: a2-1
    from: a2-claim
    to: a2-code
    curve: orthogonal
  - id: a2-2
    from: a2-code
    to: a2-check
    curve: orthogonal
  - id: a2-3
    from: a2-check
    to: a2-review
    curve: orthogonal
  - id: a2-rework
    from: a2-check
    to: a2-code
    curve: rework
  - id: an-1
    from: an-claim
    to: an-code
    curve: orthogonal
  - id: an-2
    from: an-code
    to: an-check
    curve: orthogonal
  - id: an-3
    from: an-check
    to: an-review
    curve: orthogonal
  - id: a1-main
    from: a1-review
    to: main
    curve: orthogonal
  - id: a2-main
    from: a2-review
    to: main
    curve: orthogonal
  - id: an-main
    from: an-review
    to: main
    curve: orthogonal
  - id: main-find
    from: main
    to: run-build
    curve: orthogonal
  - id: find-1
    from: run-build
    to: replay-traffic
    curve: orthogonal
  - id: find-2
    from: replay-traffic
    to: save-spec
    curve: orthogonal
  - id: spec-feedback
    from: save-spec
    to: specs
    label: New failing spec
    curve: arc
stages:
  - id: claim-and-code
    label: 01 Claim & Code
    headline: Parallel agents claim open specs and write isolated fixes
    summary: Multiple autonomous lanes pull independent contracts from the shared Specs board and author patches concurrently without merge contention.
    caption: Parallel agent lanes claim open specs from the shared board and write isolated patches.
    activeNodes:
      - specs
      - a1-claim
      - a1-code
      - a2-claim
      - a2-code
      - an-claim
      - an-code
    standbyNodes:
      - a1-check
      - a1-review
      - a2-check
      - a2-review
      - an-check
      - an-review
      - main
      - run-build
      - replay-traffic
      - save-spec
    activePipes:
      - specs-a1
      - specs-a2
      - specs-an
      - a1-1
      - a2-1
      - an-1
  - id: check-and-rework
    label: 02 Check & Rework
    headline: Failing checks loop back inside the lane until tests and review pass
    summary: Every patch executes deterministic verification; failures bounce back along the dotted rework arc inside the same lane while passing work proceeds to review.
    caption: Failing checks trigger an immediate dotted rework loop until every invariant passes review.
    activeNodes:
      - a1-code
      - a1-check
      - a1-review
      - a2-code
      - a2-check
      - a2-review
      - an-code
      - an-check
      - an-review
    standbyNodes:
      - specs
      - a1-claim
      - a2-claim
      - an-claim
      - main
      - run-build
      - replay-traffic
      - save-spec
    activePipes:
      - a1-2
      - a1-rework
      - a1-3
      - a2-2
      - a2-rework
      - a2-3
      - an-2
      - an-3
  - id: merge-and-replay
    label: 03 Merge & Replay
    headline: Verified fixes land on main and shadow traffic replays against the latest build
    summary: Reviewed patches merge cleanly to main, triggering the Find harness to compile the newest artifact and replay real production traffic.
    caption: Reviewed patches merge to main, kicking off a fresh shadow build and live traffic replay.
    activeNodes:
      - a1-review
      - a2-review
      - an-review
      - main
      - run-build
      - replay-traffic
    standbyNodes:
      - specs
      - a1-claim
      - a1-code
      - a1-check
      - a2-claim
      - a2-code
      - a2-check
      - an-claim
      - an-code
      - an-check
      - save-spec
    activePipes:
      - a1-main
      - a2-main
      - an-main
      - main-find
      - find-1
  - id: close-the-loop
    label: 04 Close Loop
    headline: Any shadow divergence becomes a new failing spec feeding the next cycle
    summary: Whenever traffic replay uncovers a subtle edge case, the verifier minimizes it into a deterministic failing spec and feeds it straight back to Specs.
    caption: Every edge case caught during shadow replay is saved as a new failing spec, closing the loop.
    activeNodes:
      - replay-traffic
      - save-spec
      - specs
    standbyNodes:
      - a1-claim
      - a1-code
      - a1-check
      - a1-review
      - a2-claim
      - a2-code
      - a2-check
      - a2-review
      - an-claim
      - an-code
      - an-check
      - an-review
      - main
      - run-build
    activePipes:
      - find-2
      - spec-feedback
`;

export const ringDeploymentSpec: AxonSpec = mustParse(
	RING_DEPLOYMENT_YAML,
	"ring-deployment.yaml",
);

export const closedLoopFactory2dSpec: AxonSpec = mustParse(
	CLOSED_LOOP_FACTORY_2D_YAML,
	"closed-loop-factory-2d.yaml",
);

export interface AxonExampleEntry {
	id: string;
	title: string;
	format: "yaml" | "json";
	source: string;
	spec: AxonSpec;
}

export const AXON_EXAMPLES: AxonExampleEntry[] = [
	{
		id: "headless-migration",
		title: headlessMigrationSpec.title,
		format: "yaml",
		source: HEADLESS_MIGRATION_YAML,
		spec: headlessMigrationSpec,
	},
	{
		id: "edge-caching",
		title: edgeCachingSpec.title,
		format: "yaml",
		source: EDGE_CACHING_YAML,
		spec: edgeCachingSpec,
	},
	{
		id: "event-checkout",
		title: eventCheckoutSpec.title,
		format: "json",
		source: EVENT_CHECKOUT_JSON,
		spec: eventCheckoutSpec,
	},
	{
		id: "kubernetes-mesh",
		title: kubernetesMeshSpec.title,
		format: "yaml",
		source: KUBERNETES_MESH_YAML,
		spec: kubernetesMeshSpec,
	},
	{
		id: "ring-deployment",
		title: ringDeploymentSpec.title,
		format: "yaml",
		source: RING_DEPLOYMENT_YAML,
		spec: ringDeploymentSpec,
	},
	{
		id: "closed-loop-factory",
		title: closedLoopFactory2dSpec.title,
		format: "yaml",
		source: CLOSED_LOOP_FACTORY_2D_YAML,
		spec: closedLoopFactory2dSpec,
	},
];
