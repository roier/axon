import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	AxonMap,
	BRAND_PALETTES,
	type PipeRouteGeometry,
	computeNodeObstacleRects,
	computePipeRoute,
	computePrismGeometry,
	fromDockerCompose,
	fromDockerComposeToYaml,
	parseAxonSpec,
	rectsIntersect,
	renderStaticSvg,
	resolvePalette,
	resolvePipeLabelPlacements,
	segmentIntersectsRect,
} from "../src/index.js";

const rootDir = resolve(import.meta.dirname, "..");
const cliPath = resolve(rootDir, "bin/axon.mjs");

const FULL_COMPOSE_YAML = `
name: commerce-platform
services:
  nginx:
    image: nginx:1.27-alpine
    ports:
      - "80:80"
      - "443:443"
    depends_on:
      - web
      - api
    networks:
      - edge
  web:
    image: ghcr.io/acme/storefront:2.4.0
    ports:
      - target: 3000
        published: 3000
    depends_on:
      - api
    networks:
      - edge
      - internal
  api:
    image: ghcr.io/acme/core-api:1.9.2
    deploy:
      replicas: 3
    ports:
      - "8080:8080"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_started
      rabbitmq:
        condition: service_healthy
      minio:
        condition: service_started
    networks:
      - internal
      - data
  postgres:
    image: postgres:16-alpine
    volumes:
      - pgdata:/var/lib/postgresql/data
    networks:
      - data
  redis:
    image: redis:7.4-alpine
    networks:
      - data
  rabbitmq:
    image: rabbitmq:3.13-management-alpine
    networks:
      - internal
  minio:
    image: minio/minio:latest
    volumes:
      - blobs:/data
    networks:
      - data
networks:
  edge:
    driver: bridge
  internal:
    driver: bridge
  data:
    driver: bridge
volumes:
  pgdata:
  blobs:
`;

describe("Docker Compose architecture extractor (fromDockerCompose & CLI)", () => {
	it("infers isometric shapes, replica counts, pipes, network zones, and multi-stage storytelling", () => {
		const spec = fromDockerCompose(FULL_COMPOSE_YAML);

		expect(spec.title).toBe("Commerce Platform Stack");
		expect(spec.nodes).toHaveLength(7);

		const byId = new Map(spec.nodes.map((n) => [n.id, n]));

		expect(byId.get("nginx")?.shape).toBe("cube");
		expect(byId.get("nginx")?.palette).toBe("nginx");
		expect(byId.get("nginx")?.metrics?.Ports).toBe("80:80, 443:443");

		expect(byId.get("web")?.shape).toBe("cube");
		expect(byId.get("web")?.palette).toBe("cobalt");

		expect(byId.get("api")?.shape).toBe("cluster");
		expect(byId.get("api")?.count).toBe(3);
		expect(byId.get("api")?.metrics?.Replicas).toBe("3x");

		expect(byId.get("postgres")?.shape).toBe("cylinder");
		expect(byId.get("postgres")?.palette).toBe("postgres");

		expect(byId.get("redis")?.shape).toBe("cylinder");
		expect(byId.get("redis")?.palette).toBe("redis");

		expect(byId.get("rabbitmq")?.shape).toBe("stack");
		expect(byId.get("rabbitmq")?.palette).toBe("rabbitmq");

		// Redis (fiery red-orange) and RabbitMQ (warm tangerine orange) must be distinct brand oranges
		expect(resolvePalette("redis")).toEqual(BRAND_PALETTES.redis);
		expect(resolvePalette("rabbitmq")).toEqual(BRAND_PALETTES.rabbitmq);
		expect(BRAND_PALETTES.redis.top).not.toBe(BRAND_PALETTES.rabbitmq.top);

		expect(byId.get("minio")?.shape).toBe("shard");
		expect(byId.get("minio")?.palette).toBe("minio");

		// Pipes derived from depends_on (both list and object condition syntax)
		expect(spec.pipes.some((p) => p.from === "nginx" && p.to === "api")).toBe(
			true,
		);
		const apiToPg = spec.pipes.find(
			(p) => p.from === "api" && p.to === "postgres",
		);
		expect(apiToPg).toBeDefined();
		expect(apiToPg?.kind).toBe("sync");
		expect(apiToPg?.label).toBe("SQL (Healthy)");

		// Networks mapped to Axon zones
		expect(spec.zones).toHaveLength(3);
		const zoneIds = spec.zones?.map((z) => z.id) ?? [];
		expect(zoneIds).toContain("net-edge");
		expect(zoneIds).toContain("net-internal");
		expect(zoneIds).toContain("net-data");

		// Stage 0 renders full stack, plus compute-tier and data-tier stages
		expect(spec.stages.length).toBe(3);
		expect(spec.stages[0]?.id).toBe("topology");
		expect(spec.stages[0]?.activeNodes).toHaveLength(7);
		expect(spec.stages[0]?.activePipes).toHaveLength(spec.pipes.length);

		// Renders cleanly in React SSR and static SVG
		const html = renderToStaticMarkup(createElement(AxonMap, { spec }));
		expect(html).toContain("<svg");
		expect(html).toContain("Commerce Platform Stack");
		expect(html).toContain('class="axon-zones-layer"');

		const svg = renderStaticSvg(spec, { theme: "dark", width: 1200 });
		expect(svg).toContain('data-shape="cluster"');
		expect(svg).toContain('data-shape="cylinder"');
		expect(svg).toContain('data-shape="stack"');
		expect(svg).toContain('data-shape="shard"');
	}, 15_000);

	it("produces collision-free node coordinates and non-overlapping pipe labels", () => {
		const spec = fromDockerCompose(FULL_COMPOSE_YAML);
		const prisms = spec.nodes.map((n) => computePrismGeometry(n));

		for (let i = 0; i < prisms.length; i += 1) {
			for (let j = i + 1; j < prisms.length; j += 1) {
				const rectsA = computeNodeObstacleRects(prisms[i], 4);
				const rectsB = computeNodeObstacleRects(prisms[j], 4);
				for (const ra of rectsA) {
					for (const rb of rectsB) {
						expect(rectsIntersect(ra, rb)).toBe(false);
					}
				}
			}
		}

		const prismMap = new Map(prisms.map((p) => [p.node.id, p]));
		const routes = new Map<string, PipeRouteGeometry>();
		for (const pipe of spec.pipes) {
			const fromPrism = prismMap.get(pipe.from);
			const toPrism = prismMap.get(pipe.to);
			if (fromPrism && toPrism) {
				routes.set(pipe.id, computePipeRoute(pipe, fromPrism, toPrism, prisms));
			}
		}

		// Verify ZERO orthogonal pipes pass underneath unrelated prism bodies
		// (specifically guarantees api->rabbitmq avoids redis and nginx->api avoids web)
		for (const pipe of spec.pipes) {
			const route = routes.get(pipe.id);
			if (!route?.polyline) continue;
			const pts = route.polyline;
			for (const other of prisms) {
				if (other.node.id === pipe.from || other.node.id === pipe.to) continue;
				const bodyRect = computeNodeObstacleRects(other, 2)[0];
				for (let i = 0; i < pts.length - 1; i += 1) {
					expect(
						segmentIntersectsRect(pts[i], pts[i + 1], bodyRect),
						`Compose pipe "${pipe.id}" (${pipe.from}->${pipe.to}) must not pass under "${other.node.id}"`,
					).toBe(false);
				}
			}
		}

		const placements = resolvePipeLabelPlacements(spec.pipes, routes, prisms);
		const obstacleRects = prisms.flatMap((p) => computeNodeObstacleRects(p, 2));
		const rects = Array.from(placements.values()).map((p) => p.rect);
		for (const rect of rects) {
			for (const obs of obstacleRects) {
				expect(rectsIntersect(rect, obs)).toBe(false);
			}
		}
		for (let i = 0; i < rects.length; i += 1) {
			for (let j = i + 1; j < rects.length; j += 1) {
				expect(rectsIntersect(rects[i], rects[j])).toBe(false);
			}
		}
	});

	it("round-trips fromDockerComposeToYaml() cleanly through parseAxonSpec() with schema header", () => {
		const yaml = fromDockerComposeToYaml(FULL_COMPOSE_YAML, {
			title: "Custom Title",
			theme: "print",
			includeZones: false,
			includeStages: false,
		});

		expect(yaml.startsWith("# yaml-language-server: $schema=")).toBe(true);
		const parsed = parseAxonSpec(yaml);
		expect(parsed.error).toBeUndefined();
		expect(parsed.spec?.title).toBe("Custom Title");
		expect(parsed.spec?.theme).toBe("print");
		expect(parsed.spec?.zones).toBeUndefined();
		expect(parsed.spec?.stages).toHaveLength(1);
	});

	it("handles cyclic depends_on, unknown targets, implicit default network, and invalid inputs safely", () => {
		const cyclic = fromDockerCompose({
			services: {
				a: { image: "app:1", depends_on: ["b", "missing-svc"] },
				b: { image: "worker:1", depends_on: ["a"], networks: ["default"] },
			},
		});

		expect(cyclic.nodes).toHaveLength(2);
		expect(cyclic.pipes).toHaveLength(2);
		// Implicit single "default" network is omitted cleanly
		expect(cyclic.zones).toBeUndefined();

		expect(() => fromDockerCompose("")).toThrow(/empty/i);
		expect(() => fromDockerCompose("version: '3.9'\nservices: {}")).toThrow(
			/services/i,
		);
	});

	it("runs `axon from-compose` CLI end-to-end for YAML, JSON, and SVG output", () => {
		const tmp = mkdtempSync(join(tmpdir(), "axon-compose-cli-"));
		try {
			const composePath = join(tmp, "docker-compose.yml");
			const outYamlPath = join(tmp, "out", "stack.axon.yaml");
			const outSvgPath = join(tmp, "out", "stack.svg");
			writeFileSync(composePath, FULL_COMPOSE_YAML, "utf8");

			execFileSync(
				process.execPath,
				[
					cliPath,
					"from-compose",
					composePath,
					"--theme",
					"dark",
					"--out",
					outYamlPath,
				],
				{ cwd: rootDir, encoding: "utf8" },
			);

			const emittedYaml = readFileSync(outYamlPath, "utf8");
			const reparsed = parseAxonSpec(emittedYaml);
			expect(reparsed.error).toBeUndefined();
			expect(reparsed.spec?.nodes).toHaveLength(7);

			execFileSync(
				process.execPath,
				[
					cliPath,
					"from-compose",
					composePath,
					"--theme",
					"dark",
					"--width",
					"1280",
					"--out",
					outSvgPath,
				],
				{ cwd: rootDir, encoding: "utf8" },
			);

			const svg = readFileSync(outSvgPath, "utf8").trim();
			expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(
				true,
			);
			expect(svg).toContain('width="1280"');
			expect(svg).toContain('data-theme="dark"');
			expect(svg).toContain('class="axon-zones-layer"');

			// Also verify stdin + --format json
			const jsonStdout = execFileSync(
				process.execPath,
				[cliPath, "from-compose", "-", "--format", "json", "--no-zones"],
				{ cwd: rootDir, input: FULL_COMPOSE_YAML, encoding: "utf8" },
			);
			const parsedJson = JSON.parse(jsonStdout) as {
				title: string;
				nodes: unknown[];
				zones?: unknown[];
			};
			expect(parsedJson.title).toBe("Commerce Platform Stack");
			expect(parsedJson.nodes).toHaveLength(7);
			expect(parsedJson.zones).toBeUndefined();
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	}, 15_000);
});
