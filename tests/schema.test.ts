import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";

interface JsonSchemaNode {
	$schema?: string;
	$id?: string;
	title?: string;
	description?: string;
	type?: string | string[];
	required?: string[];
	properties?: Record<string, JsonSchemaNode>;
	additionalProperties?: boolean | JsonSchemaNode;
	items?: JsonSchemaNode;
	minItems?: number;
	minLength?: number;
	minimum?: number;
	maximum?: number;
	exclusiveMinimum?: number;
	enum?: unknown[];
	pattern?: string;
	oneOf?: JsonSchemaNode[];
	anyOf?: JsonSchemaNode[];
	$ref?: string;
	$defs?: Record<string, JsonSchemaNode>;
}

const schemaPath = resolve(import.meta.dirname, "../axon.schema.json");
const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as JsonSchemaNode;

function resolveRef(root: JsonSchemaNode, ref: string): JsonSchemaNode {
	if (!ref.startsWith("#/$defs/")) {
		throw new Error(`Unsupported $ref: ${ref}`);
	}
	const key = ref.slice("#/$defs/".length);
	const def = root.$defs?.[key];
	if (!def) {
		throw new Error(`Missing schema definition: ${ref}`);
	}
	return def;
}

function matchesType(value: unknown, expected: string): boolean {
	if (expected === "object") {
		return typeof value === "object" && value !== null && !Array.isArray(value);
	}
	if (expected === "array") return Array.isArray(value);
	if (expected === "string") return typeof value === "string";
	if (expected === "boolean") return typeof value === "boolean";
	if (expected === "number") return typeof value === "number" && Number.isFinite(value);
	if (expected === "integer") {
		return typeof value === "number" && Number.isInteger(value);
	}
	if (expected === "null") return value === null;
	return false;
}

function validateAgainstSchema(
	root: JsonSchemaNode,
	node: JsonSchemaNode,
	value: unknown,
	path = "$",
): string[] {
	const errors: string[] = [];

	if (node.$ref) {
		const target = resolveRef(root, node.$ref);
		return validateAgainstSchema(root, target, value, path);
	}

	if (node.oneOf) {
		const matches = node.oneOf.filter(
			(sub) => validateAgainstSchema(root, sub, value, path).length === 0,
		);
		if (matches.length !== 1) {
			errors.push(`${path}: expected value to match exactly one schema in oneOf (matched ${matches.length})`);
		}
		return errors;
	}

	if (node.anyOf) {
		const matched = node.anyOf.some(
			(sub) => validateAgainstSchema(root, sub, value, path).length === 0,
		);
		if (!matched) {
			errors.push(`${path}: value did not match any schema in anyOf`);
		}
		return errors;
	}

	if (node.type !== undefined) {
		const allowed = Array.isArray(node.type) ? node.type : [node.type];
		if (!allowed.some((t) => matchesType(value, t))) {
			errors.push(`${path}: expected type ${allowed.join(" | ")}`);
			return errors;
		}
	}

	if (node.enum && !node.enum.includes(value)) {
		errors.push(`${path}: value ${JSON.stringify(value)} is not in enum ${JSON.stringify(node.enum)}`);
	}

	if (typeof value === "string") {
		if (node.minLength !== undefined && value.length < node.minLength) {
			errors.push(`${path}: string length ${value.length} < minLength ${node.minLength}`);
		}
		if (node.pattern !== undefined) {
			const re = new RegExp(node.pattern);
			if (!re.test(value)) {
				errors.push(`${path}: string "${value}" does not match pattern ${node.pattern}`);
			}
		}
	}

	if (typeof value === "number") {
		if (node.minimum !== undefined && value < node.minimum) {
			errors.push(`${path}: number ${value} < minimum ${node.minimum}`);
		}
		if (node.maximum !== undefined && value > node.maximum) {
			errors.push(`${path}: number ${value} > maximum ${node.maximum}`);
		}
		if (node.exclusiveMinimum !== undefined && value <= node.exclusiveMinimum) {
			errors.push(`${path}: number ${value} <= exclusiveMinimum ${node.exclusiveMinimum}`);
		}
	}

	if (Array.isArray(value)) {
		if (node.minItems !== undefined && value.length < node.minItems) {
			errors.push(`${path}: array length ${value.length} < minItems ${node.minItems}`);
		}
		if (node.items) {
			for (let i = 0; i < value.length; i += 1) {
				errors.push(
					...validateAgainstSchema(root, node.items, value[i], `${path}[${i}]`),
				);
			}
		}
	}

	if (typeof value === "object" && value !== null && !Array.isArray(value)) {
		const obj = value as Record<string, unknown>;
		if (node.required) {
			for (const reqKey of node.required) {
				if (!Object.prototype.hasOwnProperty.call(obj, reqKey)) {
					errors.push(`${path}: missing required property "${reqKey}"`);
				}
			}
		}
		for (const [k, v] of Object.entries(obj)) {
			const propSchema = node.properties?.[k];
			if (propSchema) {
				errors.push(...validateAgainstSchema(root, propSchema, v, `${path}.${k}`));
			} else if (node.additionalProperties === false) {
				errors.push(`${path}: unexpected property "${k}"`);
			} else if (
				node.additionalProperties &&
				typeof node.additionalProperties === "object"
			) {
				errors.push(
					...validateAgainstSchema(
						root,
						node.additionalProperties,
						v,
						`${path}.${k}`,
					),
				);
			}
		}
	}

	return errors;
}

describe("axon.schema.json (JSON Schema Draft 2020-12)", () => {
	it("publishes valid Draft 2020-12 metadata and all core $defs", () => {
		expect(schema.$schema).toBe("https://json-schema.org/draft/2020-12/schema");
		expect(schema.$id).toContain("axon.schema.json");
		expect(schema.required).toEqual(["title", "nodes", "stages"]);
		expect(schema.$defs).toBeDefined();
		expect(Object.keys(schema.$defs ?? {})).toEqual(
			expect.arrayContaining([
				"AxonNode",
				"AxonPipe",
				"AxonRing",
				"AxonRingStageState",
				"AxonRingStatus",
				"AxonStage",
				"AxonStageMetric",
				"AxonPalettes",
				"AxonTheme",
				"AxonThemeTokens",
				"AxonAnimationConfig",
				"AxonViewBox",
			]),
		);
	});

	it("validates all 6 built-in example files cleanly with zero schema errors", () => {
		const headlessYaml = readFileSync(
			resolve(import.meta.dirname, "../examples/headless-migration.yaml"),
			"utf8",
		);
		const cachingYaml = readFileSync(
			resolve(import.meta.dirname, "../examples/edge-caching.yaml"),
			"utf8",
		);
		const checkoutJson = readFileSync(
			resolve(import.meta.dirname, "../examples/event-checkout.json"),
			"utf8",
		);
		const k8sYaml = readFileSync(
			resolve(import.meta.dirname, "../examples/kubernetes-mesh.yaml"),
			"utf8",
		);
		const ringYaml = readFileSync(
			resolve(import.meta.dirname, "../examples/ring-deployment.yaml"),
			"utf8",
		);
		const factory2dYaml = readFileSync(
			resolve(import.meta.dirname, "../examples/closed-loop-factory-2d.yaml"),
			"utf8",
		);

		expect(validateAgainstSchema(schema, schema, parseYaml(headlessYaml))).toEqual([]);
		expect(validateAgainstSchema(schema, schema, parseYaml(cachingYaml))).toEqual([]);
		expect(validateAgainstSchema(schema, schema, JSON.parse(checkoutJson))).toEqual([]);
		expect(validateAgainstSchema(schema, schema, parseYaml(k8sYaml))).toEqual([]);
		expect(validateAgainstSchema(schema, schema, parseYaml(ringYaml))).toEqual([]);
		expect(validateAgainstSchema(schema, schema, parseYaml(factory2dYaml))).toEqual([]);
	});

	it("accepts specs with $schema, custom palettes, partial built-in palette overrides, custom themes, and animations", () => {
		const fullSpec = {
			$schema: "https://raw.githubusercontent.com/roier/axon/main/axon.schema.json",
			title: "Full Feature Spec",
			subtitle: "Exercises every optional schema branch",
			viewBox: { x: -100, y: -80, width: 900, height: 500 },
			theme: {
				paper: "#0D1117",
				ink: "#E6EDF3",
				accent: "#38BDF8",
			},
			animation: {
				enabled: true,
				preset: "smooth",
				dropDurationMs: 480,
				dropStaggerMs: 50,
				dropDistancePx: 26,
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
				pipeFlowSpeedSec: 1.6,
				connectDurationMs: 520,
				destroyEffect: "collapse",
				destroyDurationMs: 540,
				spotlightDimOpacity: 0.25,
			},
			palettes: {
				cobalt: { top: "#EBF4FF" },
				ocean: {
					top: "#E0F7FA",
					left: "#80DEEA",
					right: "#006064",
					titleColor: "#004D40",
					tagBg: "#004D40",
					tagText: "#FFF9D9",
				},
			},
			nodes: [
				{
					id: "edge",
					title: "Edge PoP",
					palette: "ocean",
					shape: "cluster",
					count: 4,
					x: 0,
					y: 0,
					metrics: { Latency: "8ms", PoPs: 310 },
				},
				{
					id: "db",
					title: "Primary DB",
					palette: "cobalt",
					shape: "cylinder",
					x: 2,
					y: 0,
				},
			],
			zones: [
				{
					id: "vpc",
					label: "Private VPC",
					subtitle: "10.0.0.0/16",
					nodes: ["edge", "db"],
					palette: "ocean",
					borderStyle: "dashed",
					padding: 0.5,
				},
			],
			pipes: [
				{
					id: "edge-db",
					from: "edge",
					to: "db",
					label: "UDP Pulse",
					kind: "redirect",
					transport: "udp",
					packetIntervalMs: 1800,
					packetDurationMs: 900,
					packetCount: 3,
					packetColor: "#38BDF8",
					animated: true,
				},
			],
			stages: [
				{
					id: "s1",
					label: "01 Live",
					headline: "Edge active",
					summary: "Traffic streams smoothly.",
					activeNodes: ["edge", "db"],
					standbyNodes: [],
					legacyNodes: [],
					dangerNodes: [],
					destroyedNodes: [],
					activePipes: ["edge-db"],
					metrics: [{ label: "p95", value: "12ms", tone: "good" }],
				},
			],
		};

		expect(validateAgainstSchema(schema, schema, fullSpec)).toEqual([]);
	});

	it("rejects invalid shapes, counts, transports, themes, custom palettes, and unknown properties", () => {
		const validBase = {
			title: "Base",
			nodes: [{ id: "a", title: "A", palette: "cobalt", x: 0, y: 0 }],
			pipes: [],
			stages: [
				{
					id: "s1",
					label: "01",
					headline: "H",
					summary: "S",
					activeNodes: ["a"],
					activePipes: [],
				},
			],
		};

		expect(
			validateAgainstSchema(schema, schema, { ...validBase, extraField: true })
				.length,
		).toBeGreaterThan(0);

		expect(
			validateAgainstSchema(schema, schema, {
				...validBase,
				nodes: [{ id: "a", title: "A", palette: "cobalt", shape: "pyramid", x: 0, y: 0 }],
			}).length,
		).toBeGreaterThan(0);

		expect(
			validateAgainstSchema(schema, schema, {
				...validBase,
				nodes: [{ id: "a", title: "A", palette: "cobalt", shape: "stack", count: 5, x: 0, y: 0 }],
			}).length,
		).toBeGreaterThan(0);

		expect(
			validateAgainstSchema(schema, schema, {
				...validBase,
				pipes: [{ id: "p1", from: "a", to: "a", transport: "quic" }],
			}).length,
		).toBeGreaterThan(0);

		expect(
			validateAgainstSchema(schema, schema, {
				...validBase,
				pipes: [{ id: "p1", from: "a", to: "a", packetCount: 6 }],
			}).length,
		).toBeGreaterThan(0);

		expect(
			validateAgainstSchema(schema, schema, { ...validBase, theme: "neon" })
				.length,
		).toBeGreaterThan(0);

		expect(
			validateAgainstSchema(schema, schema, {
				...validBase,
				animation: { destroyEffect: "vaporize" },
			}).length,
		).toBeGreaterThan(0);

		expect(
			validateAgainstSchema(schema, schema, {
				...validBase,
				palettes: { ocean: { top: "#E0F7FA" } },
			}).length,
		).toBeGreaterThan(0);

		expect(
			validateAgainstSchema(schema, schema, {
				...validBase,
				zones: [{ id: "z1", label: "Zone", nodes: [] }],
			}).length,
		).toBeGreaterThan(0);

		expect(
			validateAgainstSchema(schema, schema, {
				...validBase,
				zones: [
					{
						id: "z1",
						label: "Zone",
						nodes: ["a"],
						borderStyle: "double",
					},
				],
			}).length,
		).toBeGreaterThan(0);
	});
});
