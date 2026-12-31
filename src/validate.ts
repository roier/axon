import { isAnimationPreset, isDestroyEffect } from "./animations.js";
import { isKnownPalette } from "./palettes.js";
import { THEME_TOKEN_KEYS, isBuiltInTheme } from "./themes.js";
import type {
	AxonAnimationConfig,
	AxonAnimationPreset,
	AxonDestroyEffect,
	AxonLayoutMode,
	AxonMetricTone,
	AxonNode,
	AxonNodeKind,
	AxonNodeShape,
	AxonPacketShape,
	AxonParseResult,
	AxonPipe,
	AxonPipeCurve,
	AxonPipeKind,
	AxonPipeTransport,
	AxonProjection,
	AxonRing,
	AxonRingBorderStyle,
	AxonRingStageState,
	AxonRingStatus,
	AxonShapeCount,
	AxonSpec,
	AxonStage,
	AxonStageMetric,
	AxonTheme,
	AxonThemeTokens,
	AxonViewBox,
	AxonZone,
	AxonZoneBorderStyle,
	AxonZoneShape,
	RisographPalette,
} from "./types.js";

const VALID_PROJECTIONS = new Set<AxonProjection>(["iso", "2d"]);
const VALID_LAYOUTS = new Set<AxonLayoutMode>(["auto", "compact", "preserve"]);
const VALID_NODE_SHAPES = new Set<AxonNodeShape>([
	"cube",
	"cylinder",
	"stack",
	"shard",
	"cluster",
]);
const VALID_NODE_KINDS = new Set<AxonNodeKind>([
	"box",
	"pill",
	"milestone",
	"emphasis",
]);
const VALID_PIPE_KINDS = new Set<AxonPipeKind>(["flow", "redirect", "sync"]);
const VALID_PIPE_CURVES = new Set<AxonPipeCurve>([
	"orthogonal",
	"elbow",
	"arc",
	"rework",
]);
const VALID_PIPE_TRANSPORTS = new Set<AxonPipeTransport>([
	"tcp",
	"udp",
	"stream",
	"packet",
]);
const VALID_PACKET_SHAPES = new Set<AxonPacketShape>(["sphere", "cube"]);
const VALID_METRIC_TONES = new Set<AxonMetricTone>(["good", "warn", "neutral"]);
const VALID_ZONE_BORDER_STYLES = new Set<AxonZoneBorderStyle>([
	"dashed",
	"solid",
	"dotted",
	"fade",
]);
const VALID_ZONE_SHAPES = new Set<AxonZoneShape>([
	"plate",
	"cloud",
	"organic",
]);
const VALID_RING_STATUSES = new Set<AxonRingStatus>([
	"active",
	"canary",
	"promoting",
	"standby",
	"danger",
	"rollback",
	"gated",
]);
const VALID_RING_BORDER_STYLES = new Set<AxonRingBorderStyle>([
	"solid",
	"dashed",
	"dotted",
]);
const VALID_THEME_TOKEN_KEYS = new Set<string>(THEME_TOKEN_KEYS);

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

function validateTheme(value: unknown): {
	theme?: AxonTheme;
	error?: string;
} {
	if (value === undefined) return {};

	if (typeof value === "string") {
		const trimmed = value.trim();
		if (!isBuiltInTheme(trimmed)) {
			return {
				error: `Invalid "theme": expected "light", "dark", "print", or a custom theme tokens object (received "${trimmed}").`,
			};
		}
		return { theme: trimmed };
	}

	if (isRecord(value)) {
		const tokens: Partial<AxonThemeTokens> = {};
		for (const [key, rawVal] of Object.entries(value)) {
			if (!VALID_THEME_TOKEN_KEYS.has(key)) {
				return {
					error: `Invalid "theme": unknown token "${key}". Allowed keys: ${THEME_TOKEN_KEYS.join(", ")}.`,
				};
			}
			if (rawVal === undefined) continue;
			if (!isNonEmptyString(rawVal)) {
				return {
					error: `Invalid "theme.${key}": expected a non-empty CSS color string.`,
				};
			}
			tokens[key as keyof AxonThemeTokens] = rawVal.trim();
		}
		return { theme: tokens };
	}

	return {
		error:
			'Invalid "theme": expected "light", "dark", "print", or a custom theme tokens object.',
	};
}

function validateAnimation(value: unknown): {
	animation?: AxonAnimationConfig;
	error?: string;
} {
	if (value === undefined) return {};
	if (!isRecord(value)) {
		return { error: 'Invalid "animation": expected an object.' };
	}

	const animation: AxonAnimationConfig = {};

	if (value.enabled !== undefined) {
		if (typeof value.enabled !== "boolean") {
			return { error: 'Invalid "animation.enabled": expected a boolean.' };
		}
		animation.enabled = value.enabled;
	}

	if (value.preset !== undefined) {
		if (
			typeof value.preset !== "string" ||
			!isAnimationPreset(value.preset.trim())
		) {
			return {
				error:
					'Invalid "animation.preset": expected "crisp", "smooth", "dramatic", or "none".',
			};
		}
		animation.preset = value.preset.trim() as AxonAnimationPreset;
	}

	const nonNegNums = [
		"dropDurationMs",
		"dropStaggerMs",
		"dropDistancePx",
		"pipeFlowSpeedSec",
		"connectDurationMs",
		"destroyDurationMs",
	] as const;
	for (const key of nonNegNums) {
		const rawVal = value[key];
		if (rawVal === undefined) continue;
		if (typeof rawVal !== "number" || !Number.isFinite(rawVal) || rawVal < 0) {
			return {
				error: `Invalid "animation.${key}": expected a finite non-negative number.`,
			};
		}
		animation[key] = rawVal;
	}

	if (value.destroyEffect !== undefined) {
		if (
			typeof value.destroyEffect !== "string" ||
			!isDestroyEffect(value.destroyEffect.trim())
		) {
			return {
				error:
					'Invalid "animation.destroyEffect": expected "shatter", "collapse", or "dissolve".',
			};
		}
		animation.destroyEffect = value.destroyEffect.trim() as AxonDestroyEffect;
	}

	if (value.easing !== undefined) {
		if (!isNonEmptyString(value.easing)) {
			return {
				error:
					'Invalid "animation.easing": expected a non-empty CSS timing function string.',
			};
		}
		animation.easing = value.easing.trim();
	}

	if (value.spotlightDimOpacity !== undefined) {
		if (
			typeof value.spotlightDimOpacity !== "number" ||
			!Number.isFinite(value.spotlightDimOpacity) ||
			value.spotlightDimOpacity < 0 ||
			value.spotlightDimOpacity > 1
		) {
			return {
				error:
					'Invalid "animation.spotlightDimOpacity": expected a number between 0 and 1.',
			};
		}
		animation.spotlightDimOpacity = value.spotlightDimOpacity;
	}

	return { animation };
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
		return {
			error: 'Invalid "palettes": expected an object map of palette names.',
		};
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

		if (!isKnownPalette(name)) {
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
			!isKnownPalette(paletteName) &&
			!(
				customPalettes &&
				Object.prototype.hasOwnProperty.call(customPalettes, paletteName)
			)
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

		let shape: AxonNodeShape | undefined;
		if (raw.shape !== undefined) {
			if (
				typeof raw.shape !== "string" ||
				!VALID_NODE_SHAPES.has(raw.shape.trim() as AxonNodeShape)
			) {
				return {
					error: `Invalid node "${id}": "shape" must be "cube", "cylinder", "stack", "shard", or "cluster".`,
				};
			}
			shape = raw.shape.trim() as AxonNodeShape;
		}

		let kind: AxonNodeKind | undefined;
		if (raw.kind !== undefined) {
			if (
				typeof raw.kind !== "string" ||
				!VALID_NODE_KINDS.has(raw.kind.trim() as AxonNodeKind)
			) {
				return {
					error: `Invalid node "${id}": "kind" must be "box", "pill", "milestone", or "emphasis".`,
				};
			}
			kind = raw.kind.trim() as AxonNodeKind;
		}

		let lane: string | undefined;
		if (raw.lane !== undefined) {
			if (!isNonEmptyString(raw.lane)) {
				return {
					error: `Invalid node "${id}": "lane" must be a non-empty string.`,
				};
			}
			lane = raw.lane.trim();
		}

		let count: AxonShapeCount | undefined;
		if (raw.count !== undefined) {
			if (
				typeof raw.count !== "number" ||
				!Number.isInteger(raw.count) ||
				raw.count < 2 ||
				raw.count > 4
			) {
				return {
					error: `Invalid node "${id}": "count" must be an integer between 2 and 4.`,
				};
			}
			count = raw.count as AxonShapeCount;
		}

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
			subtitle: isNonEmptyString(raw.subtitle)
				? raw.subtitle.trim()
				: undefined,
			badge: isNonEmptyString(raw.badge) ? raw.badge.trim() : undefined,
			palette: paletteName,
			shape,
			kind,
			lane,
			count,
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
		let curve: AxonPipeCurve | undefined;
		if (raw.curve !== undefined) {
			if (
				typeof raw.curve !== "string" ||
				!VALID_PIPE_CURVES.has(raw.curve.trim() as AxonPipeCurve)
			) {
				return {
					error: `Invalid pipe "${id}": "curve" must be "orthogonal", "elbow", "arc", or "rework".`,
				};
			}
			curve = raw.curve.trim() as AxonPipeCurve;
		}
		let transport: AxonPipeTransport | undefined;
		if (raw.transport !== undefined) {
			if (
				typeof raw.transport !== "string" ||
				!VALID_PIPE_TRANSPORTS.has(raw.transport.trim() as AxonPipeTransport)
			) {
				return {
					error: `Invalid pipe "${id}": "transport" must be "tcp", "udp", "stream", or "packet".`,
				};
			}
			transport = raw.transport.trim() as AxonPipeTransport;
		}
		if (raw.packetIntervalMs !== undefined) {
			if (
				typeof raw.packetIntervalMs !== "number" ||
				!Number.isFinite(raw.packetIntervalMs) ||
				raw.packetIntervalMs <= 0
			) {
				return {
					error: `Invalid pipe "${id}": "packetIntervalMs" must be a positive finite number.`,
				};
			}
		}
		if (raw.packetDurationMs !== undefined) {
			if (
				typeof raw.packetDurationMs !== "number" ||
				!Number.isFinite(raw.packetDurationMs) ||
				raw.packetDurationMs <= 0
			) {
				return {
					error: `Invalid pipe "${id}": "packetDurationMs" must be a positive finite number.`,
				};
			}
		}
		if (raw.packetCount !== undefined) {
			if (
				typeof raw.packetCount !== "number" ||
				!Number.isInteger(raw.packetCount) ||
				raw.packetCount < 1 ||
				raw.packetCount > 4
			) {
				return {
					error: `Invalid pipe "${id}": "packetCount" must be an integer between 1 and 4.`,
				};
			}
		}
		if (raw.packetColor !== undefined && !isNonEmptyString(raw.packetColor)) {
			return {
				error: `Invalid pipe "${id}": "packetColor" must be a non-empty CSS color string.`,
			};
		}
		let packetShape: AxonPacketShape | undefined;
		if (raw.packetShape !== undefined) {
			if (
				typeof raw.packetShape !== "string" ||
				!VALID_PACKET_SHAPES.has(raw.packetShape.trim() as AxonPacketShape)
			) {
				return {
					error: `Invalid pipe "${id}": "packetShape" must be "sphere" or "cube".`,
				};
			}
			packetShape = raw.packetShape.trim() as AxonPacketShape;
		}
		if (raw.packetJitter !== undefined) {
			if (
				typeof raw.packetJitter !== "number" ||
				!Number.isFinite(raw.packetJitter) ||
				raw.packetJitter < 0 ||
				raw.packetJitter > 1
			) {
				return {
					error: `Invalid pipe "${id}": "packetJitter" must be a finite number between 0 and 1.`,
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
			curve,
			transport,
			packetIntervalMs: raw.packetIntervalMs,
			packetDurationMs: raw.packetDurationMs,
			packetCount: raw.packetCount,
			packetColor: isNonEmptyString(raw.packetColor)
				? raw.packetColor.trim()
				: undefined,
			packetShape,
			packetJitter: raw.packetJitter,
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
	ringIds: Set<string>,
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

		const legacyNodes = validateIdArray(
			raw.legacyNodes,
			"legacyNodes",
			id,
			nodeIds,
			"node",
			false,
		);
		if (legacyNodes.error) return { error: legacyNodes.error };

		const dangerNodes = validateIdArray(
			raw.dangerNodes,
			"dangerNodes",
			id,
			nodeIds,
			"node",
			false,
		);
		if (dangerNodes.error) return { error: dangerNodes.error };

		const destroyedNodes = validateIdArray(
			raw.destroyedNodes,
			"destroyedNodes",
			id,
			nodeIds,
			"node",
			false,
		);
		if (destroyedNodes.error) return { error: destroyedNodes.error };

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

		let stageRings: Record<string, AxonRingStageState> | undefined;
		if (raw.rings !== undefined) {
			if (!isRecord(raw.rings)) {
				return {
					error: `Invalid stage "${id}": "rings" must be an object map keyed by ring ID.`,
				};
			}
			stageRings = {};
			for (const [rawRingId, rawRingState] of Object.entries(raw.rings)) {
				const ringId = rawRingId.trim();
				if (!ringIds.has(ringId)) {
					return {
						error: `Invalid stage "${id}": "rings" references unknown ring "${ringId}".`,
					};
				}
				if (!isRecord(rawRingState)) {
					return {
						error: `Invalid stage "${id}": ring state for "${ringId}" must be an object.`,
					};
				}
				let status: AxonRingStatus | undefined;
				if (rawRingState.status !== undefined) {
					if (
						typeof rawRingState.status !== "string" ||
						!VALID_RING_STATUSES.has(
							rawRingState.status.trim() as AxonRingStatus,
						)
					) {
						return {
							error: `Invalid stage "${id}": ring "${ringId}" status must be "active", "canary", "promoting", "standby", "danger", "rollback", or "gated".`,
						};
					}
					status = rawRingState.status.trim() as AxonRingStatus;
				}
				if (rawRingState.trafficPercent !== undefined) {
					if (
						typeof rawRingState.trafficPercent !== "number" ||
						!Number.isFinite(rawRingState.trafficPercent) ||
						rawRingState.trafficPercent < 0 ||
						rawRingState.trafficPercent > 100
					) {
						return {
							error: `Invalid stage "${id}": ring "${ringId}" trafficPercent must be a finite number between 0 and 100.`,
						};
					}
				}
				if (
					rawRingState.badge !== undefined &&
					!isNonEmptyString(rawRingState.badge)
				) {
					return {
						error: `Invalid stage "${id}": ring "${ringId}" badge must be a non-empty string.`,
					};
				}
				if (
					rawRingState.color !== undefined &&
					!isNonEmptyString(rawRingState.color)
				) {
					return {
						error: `Invalid stage "${id}": ring "${ringId}" color must be a non-empty CSS color string.`,
					};
				}
				stageRings[ringId] = {
					status,
					trafficPercent: rawRingState.trafficPercent,
					badge: isNonEmptyString(rawRingState.badge)
						? rawRingState.badge.trim()
						: undefined,
					color: isNonEmptyString(rawRingState.color)
						? rawRingState.color.trim()
						: undefined,
				};
			}
		}

		if (raw.caption !== undefined && !isNonEmptyString(raw.caption)) {
			return {
				error: `Invalid stage "${id}": "caption" must be a non-empty string.`,
			};
		}

		stageIds.add(id);
		stages.push({
			id,
			label: raw.label.trim(),
			headline: raw.headline.trim(),
			summary: raw.summary.trim(),
			caption: isNonEmptyString(raw.caption) ? raw.caption.trim() : undefined,
			activeNodes: activeNodes.ids ?? [],
			standbyNodes: standbyNodes.ids,
			legacyNodes: legacyNodes.ids,
			dangerNodes: dangerNodes.ids,
			destroyedNodes: destroyedNodes.ids,
			activePipes: activePipes.ids ?? [],
			rings: stageRings,
			callout: isNonEmptyString(raw.callout) ? raw.callout.trim() : undefined,
			metrics,
		});
	}

	return { stages };
}

function validateZones(
	rawZones: unknown,
	nodeIds: Set<string>,
	customPalettes?: Record<string, Partial<RisographPalette>>,
): { zones?: AxonZone[]; error?: string } {
	if (rawZones === undefined) return {};
	if (!Array.isArray(rawZones)) {
		return { error: 'Invalid "zones": expected an array of zone objects.' };
	}

	const zones: AxonZone[] = [];
	const zoneIds = new Set<string>();

	for (let i = 0; i < rawZones.length; i += 1) {
		const raw = rawZones[i];
		if (!isRecord(raw)) {
			return { error: `Invalid zone at index ${i}: expected an object.` };
		}
		if (!isNonEmptyString(raw.id)) {
			return {
				error: `Invalid zone at index ${i}: "id" must be a non-empty string.`,
			};
		}
		const id = raw.id.trim();
		if (zoneIds.has(id)) {
			return { error: `Duplicate zone id "${id}". Zone IDs must be unique.` };
		}
		if (!isNonEmptyString(raw.label)) {
			return {
				error: `Invalid zone "${id}": "label" must be a non-empty string.`,
			};
		}
		if (!Array.isArray(raw.nodes) || raw.nodes.length === 0) {
			return {
				error: `Invalid zone "${id}": "nodes" must be a non-empty array of node IDs.`,
			};
		}
		const zoneNodeIds: string[] = [];
		const seenZoneNodes = new Set<string>();
		for (const item of raw.nodes) {
			if (!isNonEmptyString(item)) {
				return {
					error: `Invalid zone "${id}": "nodes" entries must be non-empty strings.`,
				};
			}
			const trimmed = item.trim();
			if (!nodeIds.has(trimmed)) {
				return {
					error: `Invalid zone "${id}": references unknown node "${trimmed}".`,
				};
			}
			if (!seenZoneNodes.has(trimmed)) {
				seenZoneNodes.add(trimmed);
				zoneNodeIds.push(trimmed);
			}
		}

		let palette: string | undefined;
		if (raw.palette !== undefined) {
			if (!isNonEmptyString(raw.palette)) {
				return {
					error: `Invalid zone "${id}": "palette" must be a non-empty string.`,
				};
			}
			const paletteName = raw.palette.trim();
			if (
				!isKnownPalette(paletteName) &&
				!(
					customPalettes &&
					Object.prototype.hasOwnProperty.call(customPalettes, paletteName)
				)
			) {
				return {
					error: `Invalid zone "${id}": unknown palette "${paletteName}". Use a built-in preset or define it in "palettes".`,
				};
			}
			palette = paletteName;
		}

		if (raw.color !== undefined && !isNonEmptyString(raw.color)) {
			return {
				error: `Invalid zone "${id}": "color" must be a non-empty CSS color string.`,
			};
		}

		let borderStyle: AxonZoneBorderStyle | undefined;
		if (raw.borderStyle !== undefined) {
			if (
				typeof raw.borderStyle !== "string" ||
				!VALID_ZONE_BORDER_STYLES.has(
					raw.borderStyle.trim() as AxonZoneBorderStyle,
				)
			) {
				return {
					error: `Invalid zone "${id}": "borderStyle" must be "dashed", "solid", "dotted", or "fade".`,
				};
			}
			borderStyle = raw.borderStyle.trim() as AxonZoneBorderStyle;
		}

		let shape: AxonZoneShape | undefined;
		if (raw.shape !== undefined) {
			if (
				typeof raw.shape !== "string" ||
				!VALID_ZONE_SHAPES.has(raw.shape.trim() as AxonZoneShape)
			) {
				return {
					error: `Invalid zone "${id}": "shape" must be "plate", "cloud", or "organic".`,
				};
			}
			shape = raw.shape.trim() as AxonZoneShape;
		}

		if (raw.cornerRadius !== undefined) {
			if (
				typeof raw.cornerRadius !== "number" ||
				!Number.isFinite(raw.cornerRadius) ||
				raw.cornerRadius < 0 ||
				raw.cornerRadius > 80
			) {
				return {
					error: `Invalid zone "${id}": "cornerRadius" must be a finite number between 0 and 80.`,
				};
			}
		}

		if (raw.padding !== undefined) {
			if (
				typeof raw.padding !== "number" ||
				!Number.isFinite(raw.padding) ||
				raw.padding < 0.15 ||
				raw.padding > 3
			) {
				return {
					error: `Invalid zone "${id}": "padding" must be a finite number between 0.15 and 3.`,
				};
			}
		}

		if (raw.banner !== undefined && !isNonEmptyString(raw.banner)) {
			return {
				error: `Invalid zone "${id}": "banner" must be a non-empty string.`,
			};
		}

		if (raw.legend !== undefined && typeof raw.legend !== "boolean") {
			return {
				error: `Invalid zone "${id}": "legend" must be a boolean.`,
			};
		}

		zoneIds.add(id);
		zones.push({
			id,
			label: raw.label.trim(),
			subtitle: isNonEmptyString(raw.subtitle) ? raw.subtitle.trim() : undefined,
			nodes: zoneNodeIds,
			palette,
			color: isNonEmptyString(raw.color) ? raw.color.trim() : undefined,
			borderStyle,
			shape,
			cornerRadius: raw.cornerRadius,
			padding: raw.padding,
			banner: isNonEmptyString(raw.banner) ? raw.banner.trim() : undefined,
			legend: raw.legend,
		});
	}

	return { zones };
}

function validateRings(
	rawRings: unknown,
	nodeIds: Set<string>,
	customPalettes?: Record<string, Partial<RisographPalette>>,
): { rings?: AxonRing[]; ringIds: Set<string>; error?: string } {
	const ringIds = new Set<string>();
	if (rawRings === undefined) return { ringIds };
	if (!Array.isArray(rawRings)) {
		return {
			ringIds,
			error: 'Invalid "rings": expected an array of ring objects.',
		};
	}

	const rings: AxonRing[] = [];

	for (let i = 0; i < rawRings.length; i += 1) {
		const raw = rawRings[i];
		if (!isRecord(raw)) {
			return {
				ringIds,
				error: `Invalid ring at index ${i}: expected an object.`,
			};
		}
		if (!isNonEmptyString(raw.id)) {
			return {
				ringIds,
				error: `Invalid ring at index ${i}: "id" must be a non-empty string.`,
			};
		}
		const id = raw.id.trim();
		if (ringIds.has(id)) {
			return {
				ringIds,
				error: `Duplicate ring id "${id}". Ring IDs must be unique.`,
			};
		}
		if (!isNonEmptyString(raw.label)) {
			return {
				ringIds,
				error: `Invalid ring "${id}": "label" must be a non-empty string.`,
			};
		}
		if (
			typeof raw.radius !== "number" ||
			!Number.isFinite(raw.radius) ||
			raw.radius <= 0
		) {
			return {
				ringIds,
				error: `Invalid ring "${id}": "radius" must be a positive finite number.`,
			};
		}

		let innerRadius: number | undefined;
		if (raw.innerRadius !== undefined) {
			if (
				typeof raw.innerRadius !== "number" ||
				!Number.isFinite(raw.innerRadius) ||
				raw.innerRadius < 0 ||
				raw.innerRadius >= raw.radius
			) {
				return {
					ringIds,
					error: `Invalid ring "${id}": "innerRadius" must be a finite number >= 0 and strictly less than "radius".`,
				};
			}
			innerRadius = raw.innerRadius;
		}

		let center: { x: number; y: number } | undefined;
		if (raw.center !== undefined) {
			if (
				!isRecord(raw.center) ||
				typeof raw.center.x !== "number" ||
				!Number.isFinite(raw.center.x) ||
				typeof raw.center.y !== "number" ||
				!Number.isFinite(raw.center.y)
			) {
				return {
					ringIds,
					error: `Invalid ring "${id}": "center" must be an object with finite numeric "x" and "y".`,
				};
			}
			center = { x: raw.center.x, y: raw.center.y };
		}

		let ringNodeIds: string[] | undefined;
		if (raw.nodes !== undefined) {
			if (!Array.isArray(raw.nodes)) {
				return {
					ringIds,
					error: `Invalid ring "${id}": "nodes" must be an array of node IDs.`,
				};
			}
			ringNodeIds = [];
			const seen = new Set<string>();
			for (const item of raw.nodes) {
				if (!isNonEmptyString(item)) {
					return {
						ringIds,
						error: `Invalid ring "${id}": "nodes" entries must be non-empty strings.`,
					};
				}
				const trimmed = item.trim();
				if (!nodeIds.has(trimmed)) {
					return {
						ringIds,
						error: `Invalid ring "${id}": references unknown node "${trimmed}".`,
					};
				}
				if (!seen.has(trimmed)) {
					seen.add(trimmed);
					ringNodeIds.push(trimmed);
				}
			}
		}

		let palette: string | undefined;
		if (raw.palette !== undefined) {
			if (!isNonEmptyString(raw.palette)) {
				return {
					ringIds,
					error: `Invalid ring "${id}": "palette" must be a non-empty string.`,
				};
			}
			const paletteName = raw.palette.trim();
			if (
				!isKnownPalette(paletteName) &&
				!(
					customPalettes &&
					Object.prototype.hasOwnProperty.call(customPalettes, paletteName)
				)
			) {
				return {
					ringIds,
					error: `Invalid ring "${id}": unknown palette "${paletteName}". Use a built-in preset or define it in "palettes".`,
				};
			}
			palette = paletteName;
		}

		if (raw.color !== undefined && !isNonEmptyString(raw.color)) {
			return {
				ringIds,
				error: `Invalid ring "${id}": "color" must be a non-empty CSS color string.`,
			};
		}

		let borderStyle: AxonRingBorderStyle | undefined;
		if (raw.borderStyle !== undefined) {
			if (
				typeof raw.borderStyle !== "string" ||
				!VALID_RING_BORDER_STYLES.has(
					raw.borderStyle.trim() as AxonRingBorderStyle,
				)
			) {
				return {
					ringIds,
					error: `Invalid ring "${id}": "borderStyle" must be "solid", "dashed", or "dotted".`,
				};
			}
			borderStyle = raw.borderStyle.trim() as AxonRingBorderStyle;
		}

		if (raw.labelAngleDeg !== undefined) {
			if (
				typeof raw.labelAngleDeg !== "number" ||
				!Number.isFinite(raw.labelAngleDeg)
			) {
				return {
					ringIds,
					error: `Invalid ring "${id}": "labelAngleDeg" must be a finite number.`,
				};
			}
		}

		if (raw.trafficPercent !== undefined) {
			if (
				typeof raw.trafficPercent !== "number" ||
				!Number.isFinite(raw.trafficPercent) ||
				raw.trafficPercent < 0 ||
				raw.trafficPercent > 100
			) {
				return {
					ringIds,
					error: `Invalid ring "${id}": "trafficPercent" must be a finite number between 0 and 100.`,
				};
			}
		}

		ringIds.add(id);
		rings.push({
			id,
			label: raw.label.trim(),
			subtitle: isNonEmptyString(raw.subtitle) ? raw.subtitle.trim() : undefined,
			radius: raw.radius,
			innerRadius,
			center,
			nodes: ringNodeIds,
			palette,
			color: isNonEmptyString(raw.color) ? raw.color.trim() : undefined,
			borderStyle,
			labelAngleDeg: raw.labelAngleDeg,
			trafficPercent: raw.trafficPercent,
			details: isNonEmptyString(raw.details) ? raw.details.trim() : undefined,
		});
	}

	return { rings, ringIds };
}

/**
 * Validates and normalizes a raw parsed object into a verified `AxonSpec`.
 * Contains zero YAML parser code so tree-shaken bundles stay minimal.
 */
export function validateAxonSpec(raw: unknown): AxonParseResult {
	if (!isRecord(raw)) {
		return {
			error:
				"Specification root must be an object with title, nodes, pipes, and stages.",
		};
	}

	if (!isNonEmptyString(raw.title)) {
		return { error: 'Spec requires a non-empty "title" string.' };
	}

	let projection: AxonProjection | undefined;
	if (raw.projection !== undefined) {
		if (
			typeof raw.projection !== "string" ||
			!VALID_PROJECTIONS.has(raw.projection.trim() as AxonProjection)
		) {
			return {
				error: `Invalid "projection": expected "iso" or "2d" (received "${String(raw.projection)}").`,
			};
		}
		projection = raw.projection.trim() as AxonProjection;
	}

	let layout: AxonLayoutMode | undefined;
	if (raw.layout !== undefined) {
		if (
			typeof raw.layout !== "string" ||
			!VALID_LAYOUTS.has(raw.layout.trim() as AxonLayoutMode)
		) {
			return {
				error: `Invalid "layout": expected "auto", "compact", or "preserve" (received "${String(raw.layout)}").`,
			};
		}
		layout = raw.layout.trim() as AxonLayoutMode;
	}

	const vbCheck = validateViewBox(raw.viewBox);
	if (vbCheck.error) return { error: vbCheck.error };

	const themeCheck = validateTheme(raw.theme);
	if (themeCheck.error) return { error: themeCheck.error };

	const animCheck = validateAnimation(raw.animation);
	if (animCheck.error) return { error: animCheck.error };

	const palCheck = validatePalettes(raw.palettes);
	if (palCheck.error) return { error: palCheck.error };

	const nodesCheck = validateNodes(raw.nodes, palCheck.palettes);
	if (nodesCheck.error || !nodesCheck.nodes || !nodesCheck.nodeIds) {
		return { error: nodesCheck.error ?? "Invalid nodes." };
	}

	const zonesCheck = validateZones(
		raw.zones,
		nodesCheck.nodeIds,
		palCheck.palettes,
	);
	if (zonesCheck.error) {
		return { error: zonesCheck.error };
	}

	const ringsCheck = validateRings(
		raw.rings,
		nodesCheck.nodeIds,
		palCheck.palettes,
	);
	if (ringsCheck.error) {
		return { error: ringsCheck.error };
	}

	const pipesCheck = validatePipes(raw.pipes, nodesCheck.nodeIds);
	if (pipesCheck.error || !pipesCheck.pipes || !pipesCheck.pipeIds) {
		return { error: pipesCheck.error ?? "Invalid pipes." };
	}

	const stagesCheck = validateStages(
		raw.stages,
		nodesCheck.nodeIds,
		pipesCheck.pipeIds,
		ringsCheck.ringIds,
	);
	if (stagesCheck.error || !stagesCheck.stages) {
		return { error: stagesCheck.error ?? "Invalid stages." };
	}

	return {
		spec: {
			title: raw.title.trim(),
			subtitle: isNonEmptyString(raw.subtitle)
				? raw.subtitle.trim()
				: undefined,
			projection,
			layout,
			viewBox: vbCheck.viewBox,
			theme: themeCheck.theme,
			animation: animCheck.animation,
			palettes: palCheck.palettes,
			nodes: nodesCheck.nodes,
			zones: zonesCheck.zones,
			rings: ringsCheck.rings,
			pipes: pipesCheck.pipes,
			stages: stagesCheck.stages,
		},
	};
}

/**
 * Zero-YAML parser accepting pre-parsed `AxonSpec` objects or JSON strings.
 * Used by `@roier/axon/core` to keep client bundles free of the YAML parser.
 */
export function parseAxonJsonSpec(input: string | AxonSpec): AxonParseResult {
	if (typeof input !== "string") {
		return validateAxonSpec(input);
	}

	const trimmed = input.trim();
	if (trimmed.length === 0) {
		return { error: "Specification input is empty. Provide JSON or an AxonSpec object." };
	}

	if (!trimmed.startsWith("{")) {
		return {
			error:
				'YAML parsing requires the full "@roier/axon" entry point. Pass a typed AxonSpec object or JSON string to "@roier/axon/core".',
		};
	}

	try {
		const raw: unknown = JSON.parse(trimmed);
		return validateAxonSpec(raw);
	} catch (err) {
		const message =
			err instanceof Error ? err.message : "Invalid JSON syntax";
		return { error: `JSON parse error: ${message}` };
	}
}
