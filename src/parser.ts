import { parse as parseYaml } from "yaml";
import { isBuiltInPalette } from "./palettes.js";
import type {
	AxonMetricTone,
	AxonNode,
	AxonParseResult,
	AxonPipe,
	AxonPipeKind,
	AxonSpec,
	AxonStage,
	AxonStageMetric,
	AxonViewBox,
	RisographPalette,
} from "./types.js";

const VALID_PIPE_KINDS = new Set<AxonPipeKind>(["flow", "redirect", "sync"]);
const VALID_METRIC_TONES = new Set<AxonMetricTone>(["good", "warn", "neutral"]);

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

function validateViewBox(value: unknown): {
	viewBox?: AxonViewBox;
	error?: string;
} {
	if (value === undefined) return {};

	if (typeof value === "string") {
		const parts = value
			.trim()
			.split(/[\s,]+/)
			.map((part) => Number(part));
		if (
			parts.length !== 4 ||
			!parts.every((n) => Number.isFinite(n)) ||
			parts[2] <= 0 ||
			parts[3] <= 0
		) {
			return {
				error:
					'Invalid "viewBox": string must contain 4 numbers ("x y width height") with positive width and height.',
			};
		}
		return { viewBox: value.trim() };
	}

	if (isRecord(value)) {
		const { x, y, width, height } = value;
		if (
			typeof x !== "number" ||
			!Number.isFinite(x) ||
			typeof y !== "number" ||
			!Number.isFinite(y) ||
			typeof width !== "number" ||
			!Number.isFinite(width) ||
			width <= 0 ||
			typeof height !== "number" ||
			!Number.isFinite(height) ||
			height <= 0
		) {
			return {
				error:
					'Invalid "viewBox": object must define finite numeric x, y, and positive width and height.',
			};
		}
		return { viewBox: { x, y, width, height } };
	}

	return {
		error:
			'Invalid "viewBox": expected a "x y width height" string or { x, y, width, height } object.',
	};
}

function validatePalettes(value: unknown): {
	palettes?: Record<string, Partial<RisographPalette>>;
	error?: string;
} {
	if (value === undefined) return {};
	if (!isRecord(value)) {
		return { error: 'Invalid "palettes": expected an object map of palette names.' };
	}

	const result: Record<string, Partial<RisographPalette>> = {};
	const allowedKeys = [
		"top",
		"left",
		"right",
		"titleColor",
		"tagBg",
		"tagText",
	] as const;

	for (const [name, entry] of Object.entries(value)) {
		if (!isRecord(entry)) {
			return {
				error: `Invalid palette "${name}": expected an object with Risograph color fields.`,
			};
		}

		const palette: Partial<RisographPalette> = {};
		for (const key of allowedKeys) {
			if (entry[key] !== undefined) {
				if (!isNonEmptyString(entry[key])) {
					return {
						error: `Invalid palette "${name}.${key}": expected a non-empty color string.`,
					};
				}
				palette[key] = entry[key];
			}
		}

		if (!isBuiltInPalette(name)) {
			const missing = allowedKeys.filter((k) => !palette[k]);
			if (missing.length > 0) {
				return {
					error: `Custom palette "${name}" is missing required fields: ${missing.join(", ")}.`,
				};
			}
		}

		result[name] = palette;
	}

	return { palettes: result };
}

function validateNodes(
	value: unknown,
	customPalettes?: Record<string, Partial<RisographPalette>>,
): { nodes?: AxonNode[]; nodeIds?: Set<string>; error?: string } {
	if (!Array.isArray(value) || value.length === 0) {
		return { error: 'Spec requires a non-empty "nodes" array.' };
	}

	const nodes: AxonNode[] = [];
	const nodeIds = new Set<string>();

	for (let i = 0; i < value.length; i += 1) {
		const raw = value[i];
		if (!isRecord(raw)) {
			return { error: `Invalid node at index ${i}: expected an object.` };
		}
		if (!isNonEmptyString(raw.id)) {
			return {
				error: `Invalid node at index ${i}: "id" must be a non-empty string.`,
			};
		}
		const id = raw.id.trim();
		if (nodeIds.has(id)) {
			return { error: `Duplicate node id "${id}". Node IDs must be unique.` };
		}
		if (!isNonEmptyString(raw.title)) {
			return {
				error: `Invalid node "${id}": "title" must be a non-empty string.`,
			};
		}
		if (typeof raw.x !== "number" || !Number.isFinite(raw.x)) {
			return { error: `Invalid node "${id}": "x" must be a finite number.` };
		}
		if (typeof raw.y !== "number" || !Number.isFinite(raw.y)) {
			return { error: `Invalid node "${id}": "y" must be a finite number.` };
		}
		if (!isNonEmptyString(raw.palette)) {
			return {
				error: `Invalid node "${id}": "palette" must be a non-empty palette name.`,
			};
		}
		const paletteName = raw.palette.trim();
		if (
			!isBuiltInPalette(paletteName) &&
			!(customPalettes && Object.prototype.hasOwnProperty.call(customPalettes, paletteName))
		) {
			return {
				error: `Invalid node "${id}": unknown palette "${paletteName}". Use a built-in preset or define it in "palettes".`,
			};
		}

		const optionalPositiveNum = (
			field: "width" | "depth" | "height",
		): { val?: number; error?: string } => {
			const v = raw[field];
			if (v === undefined) return {};
			if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) {
				return {
					error: `Invalid node "${id}": "${field}" must be a positive number.`,
				};
			}
			return { val: v };
		};

		const wCheck = optionalPositiveNum("width");
		if (wCheck.error) return { error: wCheck.error };
		const dCheck = optionalPositiveNum("depth");
		if (dCheck.error) return { error: dCheck.error };
		const hCheck = optionalPositiveNum("height");
		if (hCheck.error) return { error: hCheck.error };

		let metrics: Record<string, string> | undefined;
		if (raw.metrics !== undefined) {
			if (!isRecord(raw.metrics)) {
				return {
					error: `Invalid node "${id}": "metrics" must be a key-value map of strings.`,
				};
			}
			metrics = {};
			for (const [k, v] of Object.entries(raw.metrics)) {
				if (typeof v !== "string" && typeof v !== "number") {
					return {
						error: `Invalid node "${id}": metric "${k}" must be a string or number.`,
					};
				}
				metrics[k] = String(v);
			}
		}

		nodeIds.add(id);
		nodes.push({
			id,
			title: raw.title.trim(),
			subtitle: isNonEmptyString(raw.subtitle) ? raw.subtitle.trim() : undefined,
			badge: isNonEmptyString(raw.badge) ? raw.badge.trim() : undefined,
			palette: paletteName,
			x: raw.x,
			y: raw.y,
			width: wCheck.val,
			depth: dCheck.val,
			height: hCheck.val,
			details: isNonEmptyString(raw.details) ? raw.details.trim() : undefined,
			metrics,
		});
	}

	return { nodes, nodeIds };
}

function validatePipes(
	value: unknown,
	nodeIds: Set<string>,
): { pipes?: AxonPipe[]; pipeIds?: Set<string>; error?: string } {
	if (value === undefined) {
		return { pipes: [], pipeIds: new Set() };
	}
	if (!Array.isArray(value)) {
		return { error: 'Invalid "pipes": expected an array.' };
	}

	const pipes: AxonPipe[] = [];
	const pipeIds = new Set<string>();

	for (let i = 0; i < value.length; i += 1) {
		const raw = value[i];
		if (!isRecord(raw)) {
			return { error: `Invalid pipe at index ${i}: expected an object.` };
		}
		if (!isNonEmptyString(raw.id)) {
			return {
				error: `Invalid pipe at index ${i}: "id" must be a non-empty string.`,
			};
		}
		const id = raw.id.trim();
		if (pipeIds.has(id)) {
			return { error: `Duplicate pipe id "${id}". Pipe IDs must be unique.` };
		}
		if (!isNonEmptyString(raw.from) || !nodeIds.has(raw.from.trim())) {
			return {
				error: `Invalid pipe "${id}": "from" references unknown node "${String(raw.from ?? "")}".`,
			};
		}
		if (!isNonEmptyString(raw.to) || !nodeIds.has(raw.to.trim())) {
			return {
				error: `Invalid pipe "${id}": "to" references unknown node "${String(raw.to ?? "")}".`,
			};
		}
		if (raw.kind !== undefined) {
			if (
				typeof raw.kind !== "string" ||
				!VALID_PIPE_KINDS.has(raw.kind as AxonPipeKind)
			) {
				return {
					error: `Invalid pipe "${id}": "kind" must be "flow", "redirect", or "sync".`,
				};
			}
		}
		if (raw.animated !== undefined && typeof raw.animated !== "boolean") {
			return {
				error: `Invalid pipe "${id}": "animated" must be a boolean.`,
			};
		}

		pipeIds.add(id);
		pipes.push({
			id,
			from: raw.from.trim(),
			to: raw.to.trim(),
			label: isNonEmptyString(raw.label) ? raw.label.trim() : undefined,
			kind: (raw.kind as AxonPipeKind | undefined) ?? "flow",
			animated: raw.animated ?? true,
			color: isNonEmptyString(raw.color) ? raw.color.trim() : undefined,
		});
	}

	return { pipes, pipeIds };
}

function validateIdArray(
	raw: unknown,
	fieldName: string,
	stageId: string,
	validIds: Set<string>,
	entityLabel: string,
	required: boolean,
): { ids?: string[]; error?: string } {
	if (raw === undefined) {
		if (required) {
			return {
				error: `Invalid stage "${stageId}": "${fieldName}" is required and must be an array of ${entityLabel} IDs.`,
			};
		}
		return { ids: undefined };
	}

	if (!Array.isArray(raw)) {
		return {
			error: `Invalid stage "${stageId}": "${fieldName}" must be an array.`,
		};
	}

	const ids: string[] = [];
	for (const item of raw) {
		if (!isNonEmptyString(item)) {
			return {
				error: `Invalid stage "${stageId}": "${fieldName}" contains a non-string entry.`,
			};
		}
		const trimmed = item.trim();
		if (!validIds.has(trimmed)) {
			return {
				error: `Invalid stage "${stageId}": "${fieldName}" references unknown ${entityLabel} "${trimmed}".`,
			};
		}
		ids.push(trimmed);
	}

	return { ids };
}

function validateStages(
	value: unknown,
	nodeIds: Set<string>,
	pipeIds: Set<string>,
): { stages?: AxonStage[]; error?: string } {
	if (!Array.isArray(value) || value.length === 0) {
		return { error: 'Spec requires a non-empty "stages" array.' };
	}

	const stages: AxonStage[] = [];
	const stageIds = new Set<string>();

	for (let i = 0; i < value.length; i += 1) {
		const raw = value[i];
		if (!isRecord(raw)) {
			return { error: `Invalid stage at index ${i}: expected an object.` };
		}
		if (!isNonEmptyString(raw.id)) {
			return {
				error: `Invalid stage at index ${i}: "id" must be a non-empty string.`,
			};
		}
		const id = raw.id.trim();
		if (stageIds.has(id)) {
			return { error: `Duplicate stage id "${id}". Stage IDs must be unique.` };
		}
		if (!isNonEmptyString(raw.label)) {
			return {
				error: `Invalid stage "${id}": "label" must be a non-empty string.`,
			};
		}
		if (!isNonEmptyString(raw.headline)) {
			return {
				error: `Invalid stage "${id}": "headline" must be a non-empty string.`,
			};
		}
		if (!isNonEmptyString(raw.summary)) {
			return {
				error: `Invalid stage "${id}": "summary" must be a non-empty string.`,
			};
		}

		const activeNodes = validateIdArray(
			raw.activeNodes,
			"activeNodes",
			id,
			nodeIds,
			"node",
			true,
		);
		if (activeNodes.error) return { error: activeNodes.error };

		const standbyNodes = validateIdArray(
			raw.standbyNodes,
			"standbyNodes",
			id,
			nodeIds,
			"node",
			false,
		);
		if (standbyNodes.error) return { error: standbyNodes.error };

		const dangerNodes = validateIdArray(
			raw.dangerNodes,
			"dangerNodes",
			id,
			nodeIds,
			"node",
			false,
		);
		if (dangerNodes.error) return { error: dangerNodes.error };

		const activePipes = validateIdArray(
			raw.activePipes,
			"activePipes",
			id,
			pipeIds,
			"pipe",
			true,
		);
		if (activePipes.error) return { error: activePipes.error };

		let metrics: AxonStageMetric[] | undefined;
		if (raw.metrics !== undefined) {
			if (!Array.isArray(raw.metrics)) {
				return {
					error: `Invalid stage "${id}": "metrics" must be an array.`,
				};
			}
			metrics = [];
			for (let m = 0; m < raw.metrics.length; m += 1) {
				const metric = raw.metrics[m];
				if (
					!isRecord(metric) ||
					!isNonEmptyString(metric.label) ||
					!isNonEmptyString(metric.value)
				) {
					return {
						error: `Invalid stage "${id}": metric at index ${m} must have non-empty "label" and "value".`,
					};
				}
				if (
					metric.tone !== undefined &&
					(typeof metric.tone !== "string" ||
						!VALID_METRIC_TONES.has(metric.tone as AxonMetricTone))
				) {
					return {
						error: `Invalid stage "${id}": metric "${metric.label}" tone must be "good", "warn", or "neutral".`,
					};
				}
				metrics.push({
					label: metric.label.trim(),
					value: metric.value.trim(),
					tone: (metric.tone as AxonMetricTone | undefined) ?? "neutral",
				});
			}
		}

		stageIds.add(id);
		stages.push({
			id,
			label: raw.label.trim(),
			headline: raw.headline.trim(),
			summary: raw.summary.trim(),
			activeNodes: activeNodes.ids ?? [],
			standbyNodes: standbyNodes.ids,
			dangerNodes: dangerNodes.ids,
			activePipes: activePipes.ids ?? [],
			callout: isNonEmptyString(raw.callout) ? raw.callout.trim() : undefined,
			metrics,
		});
	}

	return { stages };
}

/**
 * Parses and validates an Axon specification from a YAML string, JSON string,
 * or pre-constructed `AxonSpec` object. Returns human-readable validation errors
 * tailored for interactive editors and live playgrounds.
 */
export function parseAxonSpec(input: string | AxonSpec): AxonParseResult {
	let raw: unknown;

	if (typeof input === "string") {
		const trimmed = input.trim();
		if (trimmed.length === 0) {
			return { error: "Specification input is empty. Provide YAML or JSON." };
		}

		if (trimmed.startsWith("{")) {
			try {
				raw = JSON.parse(trimmed);
			} catch (err) {
				const message =
					err instanceof Error ? err.message : "Invalid JSON syntax";
				return { error: `JSON parse error: ${message}` };
			}
		} else {
			try {
				raw = parseYaml(trimmed);
			} catch (err) {
				const message =
					err instanceof Error ? err.message : "Invalid YAML syntax";
				return { error: `YAML parse error: ${message}` };
			}
		}
	} else {
		raw = input;
	}

	if (!isRecord(raw)) {
		return {
			error:
				"Specification root must be an object with title, nodes, pipes, and stages.",
		};
	}

	if (!isNonEmptyString(raw.title)) {
		return { error: 'Spec requires a non-empty "title" string.' };
	}

	const vbCheck = validateViewBox(raw.viewBox);
	if (vbCheck.error) return { error: vbCheck.error };

	const palCheck = validatePalettes(raw.palettes);
	if (palCheck.error) return { error: palCheck.error };

	const nodesCheck = validateNodes(raw.nodes, palCheck.palettes);
	if (nodesCheck.error || !nodesCheck.nodes || !nodesCheck.nodeIds) {
		return { error: nodesCheck.error ?? "Invalid nodes." };
	}

	const pipesCheck = validatePipes(raw.pipes, nodesCheck.nodeIds);
	if (pipesCheck.error || !pipesCheck.pipes || !pipesCheck.pipeIds) {
		return { error: pipesCheck.error ?? "Invalid pipes." };
	}

	const stagesCheck = validateStages(
		raw.stages,
		nodesCheck.nodeIds,
		pipesCheck.pipeIds,
	);
	if (stagesCheck.error || !stagesCheck.stages) {
		return { error: stagesCheck.error ?? "Invalid stages." };
	}

	return {
		spec: {
			title: raw.title.trim(),
			subtitle: isNonEmptyString(raw.subtitle) ? raw.subtitle.trim() : undefined,
			viewBox: vbCheck.viewBox,
			palettes: palCheck.palettes,
			nodes: nodesCheck.nodes,
			pipes: pipesCheck.pipes,
			stages: stagesCheck.stages,
		},
	};
}
