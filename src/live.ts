import type {
	AxonLiveClockOptions,
	AxonLiveConnectionStatus,
	AxonLiveNodeOverride,
	AxonLivePulseEvent,
	AxonLivePulsePayload,
	AxonLiveSnapshot,
	AxonLiveSource,
	AxonLiveWidget,
	AxonMetricTone,
	AxonNodeStatus,
	AxonSpec,
} from "./types.js";

const VALID_NODE_STATUSES: ReadonlySet<string> = new Set([
	"active",
	"standby",
	"legacy",
	"danger",
	"destroyed",
	"hidden",
]);

const VALID_METRIC_TONES: ReadonlySet<string> = new Set([
	"good",
	"warn",
	"neutral",
]);

export type AxonLiveEvent<
	NodeIds extends string = string,
	PipeIds extends string = string,
> =
	| {
			type: "pulse";
			pipeId: PipeIds;
			payload?: AxonLivePulsePayload;
	  }
	| {
			type: "metric";
			nodeId: NodeIds;
			key: string;
			value: string;
	  }
	| {
			type: "metric";
			nodeId: NodeIds;
			metrics: Record<string, string>;
	  }
	| {
			type: "badge";
			nodeId: NodeIds;
			badge: string | null;
	  }
	| {
			type: "state";
			nodeId: NodeIds;
			state: AxonNodeStatus;
			badge?: string | null;
			metrics?: Record<string, string>;
	  }
	| {
			type: "widget";
			id: string;
			label: string;
			value: string;
			tone?: AxonMetricTone;
	  }
	| {
			type: "widget-remove";
			id: string;
	  }
	| {
			type: "clear-node";
			nodeId: NodeIds;
	  }
	| {
			type: "batch";
			events: ReadonlyArray<AxonLiveEvent<NodeIds, PipeIds>>;
	  };

export interface CreateAxonLiveOptions {
	/** Optional Axon spec (used to resolve pipe destinations for targetBadge/targetState shorthands) */
	spec?: Pick<AxonSpec, "pipes">;
	/** Initial connection status (default: "idle") */
	initialStatus?: AxonLiveConnectionStatus;
	/** Initial custom telemetry widgets */
	widgets?: readonly AxonLiveWidget[];
	/** Initial per-node live overrides */
	initialNodes?: Readonly<
		Record<
			string,
			Partial<Pick<AxonLiveNodeOverride, "state" | "badge" | "metrics">>
		>
	>;
	/** Custom uptime start epoch timestamp in ms (default: Date.now()) */
	startedAt?: number;
	/** Maximum number of recent pulses retained in snapshot history (default: 12) */
	maxHistory?: number;
}

export interface AxonLiveController<
	NodeIds extends string = string,
	PipeIds extends string = string,
> extends AxonLiveSource {
	/** Emit a real-time pulse along `pipeId` */
	pulse(pipeId: PipeIds, payload?: AxonLivePulsePayload): AxonLivePulseEvent;
	/** Set or merge live telemetry metrics on a node */
	setNodeMetric(nodeId: NodeIds, key: string, value: string): void;
	setNodeMetric(
		nodeId: NodeIds,
		metrics: Readonly<Record<string, string>>,
	): void;
	/** Clear one metric override or all live metric overrides for a node */
	clearNodeMetric(nodeId: NodeIds, key?: string): void;
	/** Override a node's floating pill badge (`null` or `""` clears the override) */
	setNodeBadge(nodeId: NodeIds, badge: string | null): void;
	/** Override a node's active/standby/legacy/danger/destroyed/hidden state */
	setNodeState(nodeId: NodeIds, state: AxonNodeStatus): void;
	/** Clear all live overrides (state, badge, metrics) for a node */
	clearNode(nodeId: NodeIds): void;
	/** Create or update a custom telemetry widget in the live bar */
	setWidget(id: string, widget: Omit<AxonLiveWidget, "id">): void;
	/** Remove a custom telemetry widget */
	removeWidget(id: string): void;
	/** Update the connection status indicator */
	setConnectionStatus(
		status: AxonLiveConnectionStatus,
		detail?: string,
	): void;
	/** Apply a declarative `AxonLiveEvent` or batch of events */
	applyEvent(event: AxonLiveEvent<NodeIds, PipeIds>): void;
	/** Register an external connector teardown callback invoked by `destroy()` */
	registerCleanup(cleanup: () => void): () => void;
	/** Reset all live overrides, widgets, and pulse counters */
	reset(): void;
	/** Close all registered connectors and clear listeners */
	destroy(): void;
}

export interface AxonLiveConnection {
	/** Read current connection status */
	status(): AxonLiveConnectionStatus;
	/** Close the active transport and stop reconnect/poll timers */
	close(): void;
	/** Re-open the transport */
	reconnect(): void;
}

export interface EventSourceMessageLike {
	data: string;
	lastEventId?: string;
}

export interface EventSourceLike {
	readyState: number;
	onopen: ((ev: unknown) => void) | null;
	onerror: ((ev: unknown) => void) | null;
	onmessage: ((ev: EventSourceMessageLike) => void) | null;
	addEventListener(
		type: string,
		listener: (ev: EventSourceMessageLike) => void,
	): void;
	removeEventListener(
		type: string,
		listener: (ev: EventSourceMessageLike) => void,
	): void;
	close(): void;
}

export type EventSourceConstructorLike = new (
	url: string,
	eventSourceInitDict?: { withCredentials?: boolean },
) => EventSourceLike;

export interface ConnectSSEOptions<
	TData = unknown,
	NodeIds extends string = string,
	PipeIds extends string = string,
> {
	/** SSE event names to subscribe to (default: `["message"]`) */
	eventNames?: readonly string[];
	/** Send cookies/credentials with cross-origin SSE requests */
	withCredentials?: boolean;
	/** Custom payload parser (defaults to `JSON.parse` with string fallback) */
	parse?: (rawData: string, eventName: string) => TData;
	/** Transform incoming SSE payloads into controller actions or declarative `AxonLiveEvent`s */
	onMessage?: (
		data: TData,
		controller: AxonLiveController<NodeIds, PipeIds>,
		meta: { eventName: string; lastEventId: string },
	) =>
		| void
		| AxonLiveEvent<NodeIds, PipeIds>
		| ReadonlyArray<AxonLiveEvent<NodeIds, PipeIds>>;
	/** Called when the SSE stream opens */
	onOpen?: () => void;
	/** Called when an SSE error occurs */
	onError?: (error: unknown) => void;
	/** Optional custom `EventSource` implementation (useful in Node or tests) */
	EventSourceImpl?: EventSourceConstructorLike;
}

export interface WebSocketMessageLike {
	data: unknown;
}

export interface WebSocketCloseLike {
	code: number;
	reason: string;
	wasClean: boolean;
}

export interface WebSocketLike {
	readyState: number;
	onopen: ((ev: unknown) => void) | null;
	onclose: ((ev: WebSocketCloseLike) => void) | null;
	onerror: ((ev: unknown) => void) | null;
	onmessage: ((ev: WebSocketMessageLike) => void) | null;
	send(data: string): void;
	close(code?: number, reason?: string): void;
}

export type WebSocketConstructorLike = new (
	url: string,
	protocols?: string | string[],
) => WebSocketLike;

export interface WebSocketReconnectOptions {
	/** Enable automatic exponential-backoff reconnection (default: true) */
	enabled?: boolean;
	/** Maximum number of consecutive reconnect attempts (default: Infinity) */
	maxRetries?: number;
	/** Initial reconnect delay in ms (default: 800) */
	initialDelayMs?: number;
	/** Maximum reconnect delay cap in ms (default: 30000) */
	maxDelayMs?: number;
}

export interface ConnectWebSocketOptions<
	TData = unknown,
	NodeIds extends string = string,
	PipeIds extends string = string,
> {
	/** Optional WebSocket subprotocol(s) */
	protocols?: string | string[];
	/** Reconnection policy (`true` by default; pass `false` to disable) */
	reconnect?: boolean | WebSocketReconnectOptions;
	/** Optional keepalive heartbeat interval in ms */
	heartbeatMs?: number;
	/** Payload sent for heartbeat pings (default: `JSON.stringify({ type: "ping" })`) */
	heartbeatMessage?: string | (() => string);
	/** Custom parser for incoming WebSocket frames (defaults to `JSON.parse` on strings) */
	parse?: (rawData: unknown) => TData;
	/** Transform incoming WebSocket messages into controller calls or declarative `AxonLiveEvent`s */
	onMessage?: (
		data: TData,
		controller: AxonLiveController<NodeIds, PipeIds>,
	) =>
		| void
		| AxonLiveEvent<NodeIds, PipeIds>
		| ReadonlyArray<AxonLiveEvent<NodeIds, PipeIds>>;
	/** Called when the WebSocket connects */
	onOpen?: (socket: WebSocketLike) => void;
	/** Called when the WebSocket closes */
	onClose?: (event: WebSocketCloseLike) => void;
	/** Called when a WebSocket error occurs */
	onError?: (error: unknown) => void;
	/** Optional custom `WebSocket` implementation (useful in Node or tests) */
	WebSocketImpl?: WebSocketConstructorLike;
}

export interface ConnectWebSocketConnection extends AxonLiveConnection {
	/** Send a JSON-serializable object or raw string over the active WebSocket */
	send(data: string | Readonly<Record<string, unknown>>): boolean;
}

export interface ConnectPollingOptions<
	TData = unknown,
	NodeIds extends string = string,
	PipeIds extends string = string,
> {
	/** Polling cadence in milliseconds (default: 5000, minimum: 250) */
	intervalMs?: number;
	/** Execute an initial poll immediately upon connecting (default: true) */
	immediate?: boolean;
	/** Optional `fetch` RequestInit options when polling a URL */
	fetchInit?: RequestInit;
	/** Optional custom `fetch` implementation (useful for Node/tests) */
	fetchImpl?: typeof fetch;
	/** Skip poll ticks while `document.visibilityState === "hidden"` (default: true) */
	pauseWhenHidden?: boolean;
	/** Handle polled data (may mutate controller or return declarative `AxonLiveEvent`s) */
	onData?: (
		data: TData,
		controller: AxonLiveController<NodeIds, PipeIds>,
	) =>
		| void
		| AxonLiveEvent<NodeIds, PipeIds>
		| ReadonlyArray<AxonLiveEvent<NodeIds, PipeIds>>;
	/** Alias for `onData` for symmetry across all connectors */
	onMessage?: (
		data: TData,
		controller: AxonLiveController<NodeIds, PipeIds>,
	) =>
		| void
		| AxonLiveEvent<NodeIds, PipeIds>
		| ReadonlyArray<AxonLiveEvent<NodeIds, PipeIds>>;
	/** Called when a poll fetch or callback rejects */
	onError?: (error: unknown) => void;
	/** Stop polling automatically on first error (default: false) */
	stopOnError?: boolean;
}

export interface ConnectPollingConnection extends AxonLiveConnection {
	/** Trigger an immediate out-of-band poll */
	trigger(): Promise<void>;
	/** Pause scheduled polling ticks without tearing down */
	pause(): void;
	/** Resume scheduled polling ticks */
	resume(): void;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeParseJsonText(raw: string): unknown {
	const trimmed = raw.trim();
	if (!trimmed) return raw;
	try {
		return JSON.parse(trimmed) as unknown;
	} catch {
		return raw;
	}
}

function normalizePulsePayload(
	payload?: AxonLivePulsePayload,
): AxonLivePulsePayload {
	if (!payload) return {};
	const normalized: AxonLivePulsePayload = {};
	if (typeof payload.label === "string" && payload.label.trim().length > 0) {
		normalized.label = payload.label.trim();
	}
	if (typeof payload.color === "string" && payload.color.trim().length > 0) {
		normalized.color = payload.color.trim();
	}
	if (payload.shape === "sphere" || payload.shape === "cube") {
		normalized.shape = payload.shape;
	}
	if (
		typeof payload.durationMs === "number" &&
		Number.isFinite(payload.durationMs)
	) {
		normalized.durationMs = Math.max(180, Math.round(payload.durationMs));
	}
	if (typeof payload.count === "number" && Number.isFinite(payload.count)) {
		normalized.count = Math.max(1, Math.min(4, Math.round(payload.count)));
	}
	if (typeof payload.targetBadge === "string") {
		normalized.targetBadge = payload.targetBadge;
	}
	if (payload.targetState && VALID_NODE_STATUSES.has(payload.targetState)) {
		normalized.targetState = payload.targetState;
	}
	if (isPlainRecord(payload.targetMetrics)) {
		const metrics: Record<string, string> = {};
		for (const [k, v] of Object.entries(payload.targetMetrics)) {
			if (typeof v === "string") metrics[k] = v;
		}
		if (Object.keys(metrics).length > 0) {
			normalized.targetMetrics = metrics;
		}
	}
	if (typeof payload.pitch === "number" && Number.isFinite(payload.pitch)) {
		normalized.pitch = Math.max(0.25, Math.min(3, payload.pitch));
	}
	if (isPlainRecord(payload.meta)) {
		normalized.meta = { ...payload.meta };
	}
	return normalized;
}

function parseSingleLiveEvent<
	NodeIds extends string,
	PipeIds extends string,
>(raw: unknown): AxonLiveEvent<NodeIds, PipeIds> | null {
	if (!isPlainRecord(raw) || typeof raw.type !== "string") {
		return null;
	}
	switch (raw.type) {
		case "pulse": {
			if (typeof raw.pipeId !== "string" || raw.pipeId.length === 0) return null;
			return {
				type: "pulse",
				pipeId: raw.pipeId as PipeIds,
				payload: isPlainRecord(raw.payload)
					? (raw.payload as AxonLivePulsePayload)
					: undefined,
			};
		}
		case "metric": {
			if (typeof raw.nodeId !== "string" || raw.nodeId.length === 0) return null;
			if (typeof raw.key === "string" && raw.value !== undefined) {
				return {
					type: "metric",
					nodeId: raw.nodeId as NodeIds,
					key: raw.key,
					value: String(raw.value),
				};
			}
			if (isPlainRecord(raw.metrics)) {
				const metrics: Record<string, string> = {};
				for (const [k, v] of Object.entries(raw.metrics)) {
					if (
						typeof v === "string" ||
						typeof v === "number" ||
						typeof v === "boolean"
					) {
						metrics[k] = String(v);
					}
				}
				return {
					type: "metric",
					nodeId: raw.nodeId as NodeIds,
					metrics,
				};
			}
			return null;
		}
		case "badge": {
			if (typeof raw.nodeId !== "string" || raw.nodeId.length === 0) return null;
			if (raw.badge === null || typeof raw.badge === "string") {
				return {
					type: "badge",
					nodeId: raw.nodeId as NodeIds,
					badge: raw.badge,
				};
			}
			return null;
		}
		case "state": {
			if (
				typeof raw.nodeId !== "string" ||
				raw.nodeId.length === 0 ||
				typeof raw.state !== "string" ||
				!VALID_NODE_STATUSES.has(raw.state)
			) {
				return null;
			}
			const metrics = isPlainRecord(raw.metrics)
				? Object.fromEntries(
						Object.entries(raw.metrics).map(([k, v]) => [k, String(v)]),
					)
				: undefined;
			return {
				type: "state",
				nodeId: raw.nodeId as NodeIds,
				state: raw.state as AxonNodeStatus,
				badge:
					raw.badge === null || typeof raw.badge === "string"
						? raw.badge
						: undefined,
				metrics,
			};
		}
		case "widget": {
			if (
				typeof raw.id !== "string" ||
				raw.id.length === 0 ||
				typeof raw.label !== "string" ||
				raw.value === undefined
			) {
				return null;
			}
			const tone =
				typeof raw.tone === "string" && VALID_METRIC_TONES.has(raw.tone)
					? (raw.tone as AxonMetricTone)
					: undefined;
			return {
				type: "widget",
				id: raw.id,
				label: raw.label,
				value: String(raw.value),
				tone,
			};
		}
		case "widget-remove": {
			if (typeof raw.id !== "string" || raw.id.length === 0) return null;
			return { type: "widget-remove", id: raw.id };
		}
		case "clear-node": {
			if (typeof raw.nodeId !== "string" || raw.nodeId.length === 0) return null;
			return { type: "clear-node", nodeId: raw.nodeId as NodeIds };
		}
		case "batch": {
			if (!Array.isArray(raw.events)) return null;
			const events: Array<AxonLiveEvent<NodeIds, PipeIds>> = [];
			for (const entry of raw.events) {
				const parsed = parseSingleLiveEvent<NodeIds, PipeIds>(entry);
				if (parsed) events.push(parsed);
			}
			return { type: "batch", events };
		}
		default:
			return null;
	}
}

/**
 * Apply a structured `AxonLiveEvent` (or array of events) onto an `AxonLiveController`.
 */
export function applyLiveEvent<
	NodeIds extends string = string,
	PipeIds extends string = string,
>(
	controller: AxonLiveController<NodeIds, PipeIds>,
	event:
		| AxonLiveEvent<NodeIds, PipeIds>
		| ReadonlyArray<AxonLiveEvent<NodeIds, PipeIds>>,
): void {
	if (Array.isArray(event)) {
		for (const item of event) {
			applyLiveEvent(controller, item);
		}
		return;
	}
	const single = event as AxonLiveEvent<NodeIds, PipeIds>;
	switch (single.type) {
		case "pulse":
			controller.pulse(single.pipeId, single.payload);
			break;
		case "metric":
			if ("metrics" in single) {
				controller.setNodeMetric(single.nodeId, single.metrics);
			} else {
				controller.setNodeMetric(single.nodeId, single.key, single.value);
			}
			break;
		case "badge":
			controller.setNodeBadge(single.nodeId, single.badge);
			break;
		case "state":
			controller.setNodeState(single.nodeId, single.state);
			if (single.badge !== undefined) {
				controller.setNodeBadge(single.nodeId, single.badge);
			}
			if (single.metrics) {
				controller.setNodeMetric(single.nodeId, single.metrics);
			}
			break;
		case "widget":
			controller.setWidget(single.id, {
				label: single.label,
				value: single.value,
				tone: single.tone,
			});
			break;
		case "widget-remove":
			controller.removeWidget(single.id);
			break;
		case "clear-node":
			controller.clearNode(single.nodeId);
			break;
		case "batch":
			for (const nested of single.events) {
				applyLiveEvent(controller, nested);
			}
			break;
	}
}

function dispatchConnectorPayload<
	TData,
	NodeIds extends string,
	PipeIds extends string,
>(
	controller: AxonLiveController<NodeIds, PipeIds>,
	data: TData,
	handler?: (
		data: TData,
		controller: AxonLiveController<NodeIds, PipeIds>,
	) =>
		| void
		| AxonLiveEvent<NodeIds, PipeIds>
		| ReadonlyArray<AxonLiveEvent<NodeIds, PipeIds>>,
): void {
	if (handler) {
		const returned = handler(data, controller);
		if (returned) {
			applyLiveEvent(controller, returned);
		}
		return;
	}
	if (Array.isArray(data)) {
		for (const item of data) {
			const parsed = parseSingleLiveEvent<NodeIds, PipeIds>(item);
			if (parsed) applyLiveEvent(controller, parsed);
		}
		return;
	}
	const parsed = parseSingleLiveEvent<NodeIds, PipeIds>(data);
	if (parsed) {
		applyLiveEvent(controller, parsed);
	}
}

/**
 * Format a Unix epoch timestamp into a crisp monospace clock readout (`HH:MM:SS`).
 */
export function formatLiveClock(
	timestampMs: number,
	options?: Omit<AxonLiveClockOptions, "enabled" | "label">,
): string {
	const date = new Date(timestampMs);
	if (Number.isNaN(date.getTime())) return "--:--:--";
	try {
		return new Intl.DateTimeFormat("en-GB", {
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
			hour12: options?.hour12 ?? false,
			timeZone: options?.timeZone,
		}).format(date);
	} catch {
		const hh = String(date.getHours()).padStart(2, "0");
		const mm = String(date.getMinutes()).padStart(2, "0");
		const ss = String(date.getSeconds()).padStart(2, "0");
		return `${hh}:${mm}:${ss}`;
	}
}

/**
 * Format an elapsed millisecond duration into a compact telemetry uptime readout (`00m 42s`, `02h 14m`, `3d 04h`).
 */
export function formatLiveUptime(elapsedMs: number): string {
	const safeSec = Math.max(0, Math.floor(elapsedMs / 1000));
	const days = Math.floor(safeSec / 86400);
	const hours = Math.floor((safeSec % 86400) / 3600);
	const minutes = Math.floor((safeSec % 3600) / 60);
	const seconds = safeSec % 60;

	if (days > 0) {
		return `${days}d ${String(hours).padStart(2, "0")}h`;
	}
	if (hours > 0) {
		return `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m`;
	}
	return `${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

/**
 * Create an imperative live telemetry controller (`pulse()`, `setNodeMetric()`,
 * `setNodeBadge()`, `setNodeState()`, custom widgets) for `<AxonMap live={...} />`.
 *
 * Works in Node/Edge runtimes and browsers with zero React dependency.
 */
export function createAxonLive<
	NodeIds extends string = string,
	PipeIds extends string = string,
>(options?: CreateAxonLiveOptions): AxonLiveController<NodeIds, PipeIds> {
	const maxHistory = Math.max(1, Math.min(100, options?.maxHistory ?? 12));
	const pipeToTarget = new Map<string, string>();
	if (options?.spec?.pipes) {
		for (const pipe of options.spec.pipes) {
			pipeToTarget.set(pipe.id, pipe.to);
		}
	}

	const initialNodes: Record<string, AxonLiveNodeOverride> = {};
	if (options?.initialNodes) {
		const now = Date.now();
		for (const [nodeId, entry] of Object.entries(options.initialNodes)) {
			initialNodes[nodeId] = {
				...(entry.state !== undefined ? { state: entry.state } : {}),
				...(entry.badge !== undefined ? { badge: entry.badge } : {}),
				...(entry.metrics ? { metrics: { ...entry.metrics } } : {}),
				updatedAt: now,
			};
		}
	}

	let snapshot: AxonLiveSnapshot = {
		status: options?.initialStatus ?? "idle",
		startedAt: options?.startedAt ?? Date.now(),
		pulseCount: 0,
		lastPulse: null,
		recentPulses: [],
		nodes: initialNodes,
		widgets: options?.widgets ? options.widgets.map((w) => ({ ...w })) : [],
	};

	let nextPulseSeq = 1;
	const snapshotListeners = new Set<() => void>();
	const pulseListeners = new Set<(event: AxonLivePulseEvent) => void>();
	const cleanups = new Set<() => void>();

	const notifySnapshot = () => {
		for (const listener of snapshotListeners) {
			listener();
		}
	};

	const updateNodeOverride = (
		nodeId: string,
		updater: (prev: AxonLiveNodeOverride | undefined) => AxonLiveNodeOverride | null,
	) => {
		const prevEntry = snapshot.nodes[nodeId];
		const nextEntry = updater(prevEntry);
		const nextNodes: Record<string, AxonLiveNodeOverride> = { ...snapshot.nodes };
		if (nextEntry === null) {
			if (!(nodeId in nextNodes)) return;
			delete nextNodes[nodeId];
		} else {
			nextNodes[nodeId] = nextEntry;
		}
		snapshot = {
			...snapshot,
			nodes: nextNodes,
		};
		notifySnapshot();
	};

	const controller: AxonLiveController<NodeIds, PipeIds> = {
		getSnapshot() {
			return snapshot;
		},

		subscribe(listener) {
			snapshotListeners.add(listener);
			return () => {
				snapshotListeners.delete(listener);
			};
		},

		onPulse(listener) {
			pulseListeners.add(listener);
			return () => {
				pulseListeners.delete(listener);
			};
		},

		pulse(pipeId, payload) {
			const normalizedPayload = normalizePulsePayload(payload);
			const now = Date.now();
			const event: AxonLivePulseEvent = {
				id: nextPulseSeq++,
				pipeId,
				timestamp: now,
				payload: normalizedPayload,
			};

			const nextRecent = [...snapshot.recentPulses, event].slice(-maxHistory);
			let nextNodes = snapshot.nodes;

			const targetNodeId = pipeToTarget.get(pipeId);
			if (
				targetNodeId &&
				(normalizedPayload.targetBadge !== undefined ||
					normalizedPayload.targetState !== undefined ||
					normalizedPayload.targetMetrics !== undefined)
			) {
				const prevEntry = snapshot.nodes[targetNodeId];
				nextNodes = {
					...snapshot.nodes,
					[targetNodeId]: {
						...prevEntry,
						...(normalizedPayload.targetState !== undefined
							? { state: normalizedPayload.targetState }
							: {}),
						...(normalizedPayload.targetBadge !== undefined
							? { badge: normalizedPayload.targetBadge }
							: {}),
						...(normalizedPayload.targetMetrics
							? {
									metrics: {
										...(prevEntry?.metrics ?? {}),
										...normalizedPayload.targetMetrics,
									},
								}
							: {}),
						updatedAt: now,
					},
				};
			}

			snapshot = {
				...snapshot,
				pulseCount: snapshot.pulseCount + 1,
				lastPulse: event,
				recentPulses: nextRecent,
				nodes: nextNodes,
			};

			notifySnapshot();
			for (const listener of pulseListeners) {
				listener(event);
			}
			return event;
		},

		setNodeMetric(
			nodeId: NodeIds,
			keyOrMetrics: string | Readonly<Record<string, string>>,
			value?: string,
		) {
			const now = Date.now();
			const additions: Record<string, string> =
				typeof keyOrMetrics === "string"
					? { [keyOrMetrics]: value ?? "" }
					: { ...keyOrMetrics };

			updateNodeOverride(nodeId, (prev) => ({
				...prev,
				metrics: {
					...(prev?.metrics ?? {}),
					...additions,
				},
				updatedAt: now,
			}));
		},

		clearNodeMetric(nodeId: NodeIds, key?: string) {
			updateNodeOverride(nodeId, (prev) => {
				if (!prev?.metrics) return prev ?? null;
				const nextMetrics = { ...prev.metrics };
				if (key !== undefined) {
					if (!(key in nextMetrics)) return prev;
					delete nextMetrics[key];
				} else {
					for (const k of Object.keys(nextMetrics)) delete nextMetrics[k];
				}
				const hasMetrics = Object.keys(nextMetrics).length > 0;
				if (!hasMetrics && prev.state === undefined && prev.badge === undefined) {
					return null;
				}
				const next: AxonLiveNodeOverride = {
					...(prev.state !== undefined ? { state: prev.state } : {}),
					...(prev.badge !== undefined ? { badge: prev.badge } : {}),
					...(hasMetrics ? { metrics: nextMetrics } : {}),
					updatedAt: Date.now(),
				};
				return next;
			});
		},

		setNodeBadge(nodeId: NodeIds, badge: string | null) {
			const normalized =
				badge === null || badge.trim() === "" ? null : badge.trim();
			updateNodeOverride(nodeId, (prev) => ({
				...prev,
				badge: normalized,
				updatedAt: Date.now(),
			}));
		},

		setNodeState(nodeId: NodeIds, state: AxonNodeStatus) {
			if (!VALID_NODE_STATUSES.has(state)) return;
			updateNodeOverride(nodeId, (prev) => ({
				...prev,
				state,
				updatedAt: Date.now(),
			}));
		},

		clearNode(nodeId: NodeIds) {
			updateNodeOverride(nodeId, () => null);
		},

		setWidget(id: string, widget: Omit<AxonLiveWidget, "id">) {
			const nextWidget: AxonLiveWidget = {
				id,
				label: widget.label,
				value: widget.value,
				tone: widget.tone,
			};
			const idx = snapshot.widgets.findIndex((w) => w.id === id);
			const nextWidgets =
				idx >= 0
					? snapshot.widgets.map((w, i) => (i === idx ? nextWidget : w))
					: [...snapshot.widgets, nextWidget];
			snapshot = {
				...snapshot,
				widgets: nextWidgets,
			};
			notifySnapshot();
		},

		removeWidget(id: string) {
			const nextWidgets = snapshot.widgets.filter((w) => w.id !== id);
			if (nextWidgets.length === snapshot.widgets.length) return;
			snapshot = {
				...snapshot,
				widgets: nextWidgets,
			};
			notifySnapshot();
		},

		setConnectionStatus(status: AxonLiveConnectionStatus, detail?: string) {
			if (snapshot.status === status && snapshot.statusDetail === detail) {
				return;
			}
			snapshot = {
				...snapshot,
				status,
				statusDetail: detail,
			};
			notifySnapshot();
		},

		applyEvent(event) {
			applyLiveEvent(controller, event);
		},

		registerCleanup(cleanup: () => void) {
			cleanups.add(cleanup);
			return () => {
				cleanups.delete(cleanup);
			};
		},

		reset() {
			snapshot = {
				status: snapshot.status,
				statusDetail: snapshot.statusDetail,
				startedAt: Date.now(),
				pulseCount: 0,
				lastPulse: null,
				recentPulses: [],
				nodes: {},
				widgets: [],
			};
			notifySnapshot();
		},

		destroy() {
			for (const cleanup of [...cleanups]) {
				try {
					cleanup();
				} catch {
					// Ignore teardown errors
				}
			}
			cleanups.clear();
			snapshotListeners.clear();
			pulseListeners.clear();
		},
	};

	return controller;
}

/**
 * Connect a Server-Sent Events (`EventSource`) stream to an `AxonLiveController`.
 * SSR-safe: gracefully returns an idle handle when `EventSource` is unavailable.
 */
export function connectSSE<
	TData = unknown,
	NodeIds extends string = string,
	PipeIds extends string = string,
>(
	controller: AxonLiveController<NodeIds, PipeIds>,
	url: string,
	options?: ConnectSSEOptions<TData, NodeIds, PipeIds>,
): AxonLiveConnection {
	const EventSourceCtor =
		options?.EventSourceImpl ??
		(typeof globalThis !== "undefined"
			? (
					globalThis as unknown as {
						EventSource?: EventSourceConstructorLike;
					}
				).EventSource
			: undefined);

	let currentStatus: AxonLiveConnectionStatus = "idle";
	let source: EventSourceLike | null = null;
	let closed = false;
	const eventNames =
		options?.eventNames && options.eventNames.length > 0
			? [...options.eventNames]
			: ["message"];

	const namedListeners: Array<{
		eventName: string;
		listener: (ev: EventSourceMessageLike) => void;
	}> = [];

	const teardownSource = () => {
		if (!source) return;
		for (const item of namedListeners) {
			source.removeEventListener(item.eventName, item.listener);
		}
		namedListeners.length = 0;
		source.onopen = null;
		source.onerror = null;
		source.onmessage = null;
		source.close();
		source = null;
	};

	const openSource = () => {
		if (!EventSourceCtor) {
			currentStatus = "idle";
			controller.setConnectionStatus("idle");
			return;
		}

		teardownSource();
		closed = false;
		currentStatus = "connecting";
		controller.setConnectionStatus("connecting");

		const instance = new EventSourceCtor(url, {
			withCredentials: options?.withCredentials,
		});
		source = instance;

		instance.onopen = () => {
			if (closed) return;
			currentStatus = "connected";
			controller.setConnectionStatus("connected");
			options?.onOpen?.();
		};

		instance.onerror = (err) => {
			if (closed) return;
			const isClosed = instance.readyState === 2;
			currentStatus = isClosed ? "error" : "reconnecting";
			controller.setConnectionStatus(currentStatus);
			options?.onError?.(err);
		};

		for (const eventName of eventNames) {
			const listener = (ev: EventSourceMessageLike) => {
				if (closed) return;
				const parsed = options?.parse
					? options.parse(ev.data, eventName)
					: (safeParseJsonText(ev.data) as TData);

				if (options?.onMessage) {
					const returned = options.onMessage(parsed, controller, {
						eventName,
						lastEventId: ev.lastEventId ?? "",
					});
					if (returned) {
						applyLiveEvent(controller, returned);
					}
				} else {
					dispatchConnectorPayload(controller, parsed);
				}
			};
			instance.addEventListener(eventName, listener);
			namedListeners.push({ eventName, listener });
		}
	};

	const close = () => {
		closed = true;
		teardownSource();
		currentStatus = "disconnected";
		controller.setConnectionStatus("disconnected");
	};

	const unregister = controller.registerCleanup(close);
	openSource();

	return {
		status: () => currentStatus,
		close: () => {
			unregister();
			close();
		},
		reconnect: () => {
			openSource();
		},
	};
}

/**
 * Connect a WebSocket stream with automatic exponential-backoff reconnection and
 * optional keepalive heartbeats to an `AxonLiveController`.
 * SSR-safe: gracefully returns an idle handle when `WebSocket` is unavailable.
 */
export function connectWebSocket<
	TData = unknown,
	NodeIds extends string = string,
	PipeIds extends string = string,
>(
	controller: AxonLiveController<NodeIds, PipeIds>,
	url: string,
	options?: ConnectWebSocketOptions<TData, NodeIds, PipeIds>,
): ConnectWebSocketConnection {
	const WebSocketCtor =
		options?.WebSocketImpl ??
		(typeof globalThis !== "undefined"
			? (
					globalThis as unknown as {
						WebSocket?: WebSocketConstructorLike;
					}
				).WebSocket
			: undefined);

	const reconnectOpt = options?.reconnect;
	const reconnectEnabled =
		reconnectOpt === undefined ? true : reconnectOpt !== false;
	const reconnectCfg: Required<WebSocketReconnectOptions> = {
		enabled:
			typeof reconnectOpt === "object"
				? (reconnectOpt.enabled ?? true)
				: reconnectEnabled,
		maxRetries:
			typeof reconnectOpt === "object"
				? (reconnectOpt.maxRetries ?? Number.POSITIVE_INFINITY)
				: Number.POSITIVE_INFINITY,
		initialDelayMs:
			typeof reconnectOpt === "object"
				? Math.max(100, reconnectOpt.initialDelayMs ?? 800)
				: 800,
		maxDelayMs:
			typeof reconnectOpt === "object"
				? Math.max(500, reconnectOpt.maxDelayMs ?? 30000)
				: 30000,
	};

	let currentStatus: AxonLiveConnectionStatus = "idle";
	let socket: WebSocketLike | null = null;
	let closed = false;
	let retryCount = 0;
	let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

	const clearTimers = () => {
		if (reconnectTimer !== null) {
			clearTimeout(reconnectTimer);
			reconnectTimer = null;
		}
		if (heartbeatTimer !== null) {
			clearInterval(heartbeatTimer);
			heartbeatTimer = null;
		}
	};

	const teardownSocket = () => {
		clearTimers();
		if (!socket) return;
		socket.onopen = null;
		socket.onclose = null;
		socket.onerror = null;
		socket.onmessage = null;
		try {
			socket.close(1000, "closed");
		} catch {
			// Ignore close errors on already-closed sockets
		}
		socket = null;
	};

	const scheduleReconnect = () => {
		if (
			closed ||
			!reconnectCfg.enabled ||
			retryCount >= reconnectCfg.maxRetries
		) {
			currentStatus = "disconnected";
			controller.setConnectionStatus("disconnected");
			return;
		}
		const delay = Math.min(
			reconnectCfg.maxDelayMs,
			reconnectCfg.initialDelayMs * 2 ** retryCount,
		);
		retryCount += 1;
		currentStatus = "reconnecting";
		controller.setConnectionStatus("reconnecting");
		reconnectTimer = setTimeout(() => {
			reconnectTimer = null;
			if (!closed) openSocket();
		}, delay);
	};

	const openSocket = () => {
		if (!WebSocketCtor) {
			currentStatus = "idle";
			controller.setConnectionStatus("idle");
			return;
		}

		teardownSocket();
		closed = false;
		currentStatus = retryCount > 0 ? "reconnecting" : "connecting";
		controller.setConnectionStatus(currentStatus);

		const instance = new WebSocketCtor(url, options?.protocols);
		socket = instance;

		instance.onopen = () => {
			if (closed) return;
			retryCount = 0;
			currentStatus = "connected";
			controller.setConnectionStatus("connected");
			options?.onOpen?.(instance);

			if (options?.heartbeatMs && options.heartbeatMs > 0) {
				heartbeatTimer = setInterval(() => {
					if (closed || instance.readyState !== 1) return;
					const msg =
						typeof options.heartbeatMessage === "function"
							? options.heartbeatMessage()
							: (options.heartbeatMessage ?? JSON.stringify({ type: "ping" }));
					try {
						instance.send(msg);
					} catch {
						// Socket close/error handler will trigger reconnect
					}
				}, options.heartbeatMs);
			}
		};

		instance.onmessage = (ev) => {
			if (closed) return;
			const parsed = options?.parse
				? options.parse(ev.data)
				: typeof ev.data === "string"
					? (safeParseJsonText(ev.data) as TData)
					: (ev.data as TData);

			dispatchConnectorPayload(controller, parsed, options?.onMessage);
		};

		instance.onerror = (err) => {
			if (closed) return;
			currentStatus = "error";
			controller.setConnectionStatus("error");
			options?.onError?.(err);
		};

		instance.onclose = (ev) => {
			clearTimers();
			socket = null;
			options?.onClose?.(ev);
			if (closed) {
				currentStatus = "disconnected";
				controller.setConnectionStatus("disconnected");
				return;
			}
			scheduleReconnect();
		};
	};

	const close = () => {
		closed = true;
		teardownSocket();
		currentStatus = "disconnected";
		controller.setConnectionStatus("disconnected");
	};

	const unregister = controller.registerCleanup(close);
	openSocket();

	return {
		status: () => currentStatus,
		send(data) {
			if (!socket || socket.readyState !== 1) return false;
			const payload = typeof data === "string" ? data : JSON.stringify(data);
			socket.send(payload);
			return true;
		},
		close: () => {
			unregister();
			close();
		},
		reconnect: () => {
			retryCount = 0;
			openSocket();
		},
	};
}

/**
 * Poll an HTTP endpoint (URL) or custom async fetcher on a fixed interval and
 * stream updates into an `AxonLiveController`.
 */
export function connectPolling<
	TData = unknown,
	NodeIds extends string = string,
	PipeIds extends string = string,
>(
	controller: AxonLiveController<NodeIds, PipeIds>,
	urlOrFetcher: string | (() => Promise<TData>),
	options?: ConnectPollingOptions<TData, NodeIds, PipeIds>,
): ConnectPollingConnection {
	const intervalMs = Math.max(250, Math.round(options?.intervalMs ?? 5000));
	const immediate = options?.immediate ?? true;
	const pauseWhenHidden = options?.pauseWhenHidden ?? true;
	const stopOnError = options?.stopOnError ?? false;
	const dataHandler = options?.onData ?? options?.onMessage;

	const fetchFn =
		options?.fetchImpl ??
		(typeof globalThis !== "undefined" && typeof globalThis.fetch === "function"
			? globalThis.fetch.bind(globalThis)
			: undefined);

	let currentStatus: AxonLiveConnectionStatus = "connecting";
	let closed = false;
	let paused = false;
	let inFlight = false;
	let timer: ReturnType<typeof setTimeout> | null = null;

	const clearTimer = () => {
		if (timer !== null) {
			clearTimeout(timer);
			timer = null;
		}
	};

	const scheduleNext = () => {
		clearTimer();
		if (closed || paused) return;
		timer = setTimeout(() => {
			timer = null;
			void runPoll();
		}, intervalMs);
	};

	const runPoll = async () => {
		if (closed || paused || inFlight) return;
		if (
			pauseWhenHidden &&
			typeof document !== "undefined" &&
			document.visibilityState === "hidden"
		) {
			scheduleNext();
			return;
		}

		inFlight = true;
		try {
			let data: TData;
			if (typeof urlOrFetcher === "function") {
				data = await urlOrFetcher();
			} else {
				if (!fetchFn) {
					throw new Error(
						"Global fetch is unavailable; pass options.fetchImpl or a custom fetcher function.",
					);
				}
				const response = await fetchFn(urlOrFetcher, options?.fetchInit);
				if (!response.ok) {
					throw new Error(
						`Polling request failed with HTTP ${response.status} ${response.statusText}`,
					);
				}
				const contentType = response.headers.get("content-type") ?? "";
				if (contentType.includes("application/json")) {
					data = (await response.json()) as TData;
				} else {
					const text = await response.text();
					data = safeParseJsonText(text) as TData;
				}
			}

			if (closed) return;
			currentStatus = "connected";
			controller.setConnectionStatus("connected");
			dispatchConnectorPayload(controller, data, dataHandler);
		} catch (error) {
			if (closed) return;
			currentStatus = "error";
			controller.setConnectionStatus(
				"error",
				error instanceof Error ? error.message : String(error),
			);
			options?.onError?.(error);
			if (stopOnError) {
				paused = true;
				clearTimer();
				inFlight = false;
				return;
			}
		} finally {
			inFlight = false;
		}

		if (!closed && !paused) {
			scheduleNext();
		}
	};

	const close = () => {
		closed = true;
		paused = true;
		clearTimer();
		currentStatus = "disconnected";
		controller.setConnectionStatus("disconnected");
	};

	const unregister = controller.registerCleanup(close);
	controller.setConnectionStatus("connecting");

	if (immediate) {
		void runPoll();
	} else {
		scheduleNext();
	}

	return {
		status: () => currentStatus,
		trigger: async () => {
			if (closed) return;
			clearTimer();
			const wasPaused = paused;
			paused = false;
			await runPoll();
			paused = wasPaused;
			if (paused) clearTimer();
		},
		pause: () => {
			if (closed) return;
			paused = true;
			clearTimer();
			currentStatus = "idle";
			controller.setConnectionStatus("idle", "paused");
		},
		resume: () => {
			if (closed) return;
			paused = false;
			currentStatus = "connecting";
			controller.setConnectionStatus("connecting");
			void runPoll();
		},
		close: () => {
			unregister();
			close();
		},
		reconnect: () => {
			closed = false;
			paused = false;
			currentStatus = "connecting";
			controller.setConnectionStatus("connecting");
			void runPoll();
		},
	};
}
