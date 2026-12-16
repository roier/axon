import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
	AxonMap as CoreAxonMap,
	createAxonLive as coreCreateAxonLive,
	useAxonLive as coreUseAxonLive,
} from "../src/core.js";
import {
	AxonMap,
	type EventSourceConstructorLike,
	type EventSourceLike,
	type EventSourceMessageLike,
	type WebSocketCloseLike,
	type WebSocketConstructorLike,
	type WebSocketLike,
	type WebSocketMessageLike,
	applyLiveEvent,
	connectPolling,
	connectSSE,
	connectWebSocket,
	createAxonBuilder,
	createAxonLive,
	formatLiveClock,
	formatLiveUptime,
	useAxonLive,
} from "../src/index.js";
import {
	createAxonLive as standaloneCreateAxonLive,
	connectPolling as standaloneConnectPolling,
} from "../src/live.js";

const distDir = resolve(import.meta.dirname, "../dist");

const webhookSpec = createAxonBuilder({
	title: "WhatsApp & Payments Live Topology",
	subtitle: "Real-time webhook ingestion",
})
	.node({
		id: "whatsapp",
		title: "WhatsApp API",
		badge: "WEBHOOK",
		palette: "emerald",
		x: 0,
		y: 0,
	})
	.node({
		id: "router",
		title: "Edge Router",
		badge: "IDLE",
		palette: "vermilion",
		x: 1.6,
		y: 0,
		metrics: { Latency: "12ms" },
	})
	.node({
		id: "stripe",
		title: "Payments Ledger",
		palette: "amber",
		shape: "cylinder",
		x: 3.2,
		y: 0,
	})
	.pipe({
		id: "wa-ingest",
		from: "whatsapp",
		to: "router",
		label: "Webhook",
		kind: "flow",
	})
	.pipe({
		id: "pay-settle",
		from: "router",
		to: "stripe",
		label: "Charge",
		kind: "sync",
	})
	.stage({
		id: "live",
		label: "01 Live",
		headline: "Streaming incoming webhooks",
		summary: "Real-time message & payment telemetry.",
		activeNodes: ["whatsapp", "router", "stripe"],
		activePipes: ["wa-ingest", "pay-settle"],
	})
	.build();

describe("createAxonLive() imperative controller, telemetry widgets & API connectors", () => {
	it("supports imperative pulses, metrics, badges, state overrides, and compile-time narrowing", () => {
		type Nodes = "whatsapp" | "router" | "stripe";
		type Pipes = "wa-ingest" | "pay-settle";

		const live = createAxonLive<Nodes, Pipes>({
			spec: webhookSpec,
			startedAt: 1_700_000_000_000,
			widgets: [{ id: "region", label: "POP", value: "DFW", tone: "neutral" }],
		});

		const pulses: string[] = [];
		const unsubPulse = live.onPulse((ev) => {
			pulses.push(`${ev.pipeId}:${ev.payload.label ?? ""}`);
		});

		const event = live.pulse("wa-ingest", {
			label: "WA +1 MSG",
			count: 6, // clamped to 4
			durationMs: 100, // clamped to 180
			targetBadge: "ACTIVE +1",
			targetMetrics: { Queue: "1" },
		});

		expect(event.id).toBe(1);
		expect(event.payload.count).toBe(4);
		expect(event.payload.durationMs).toBe(180);
		expect(pulses).toEqual(["wa-ingest:WA +1 MSG"]);

		live.setNodeMetric("router", "RPS", "420");
		live.setNodeMetric("router", { P99: "19ms" });
		live.setNodeState("stripe", "danger");
		live.setNodeBadge("stripe", "HIGH LOAD");
		live.setWidget("throughput", {
			label: "RATE",
			value: "142/s",
			tone: "good",
		});

		const snap = live.getSnapshot();
		expect(snap.pulseCount).toBe(1);
		expect(snap.lastPulse?.pipeId).toBe("wa-ingest");
		expect(snap.nodes.router?.badge).toBe("ACTIVE +1");
		expect(snap.nodes.router?.metrics).toEqual({
			Queue: "1",
			RPS: "420",
			P99: "19ms",
		});
		expect(snap.nodes.stripe?.state).toBe("danger");
		expect(snap.nodes.stripe?.badge).toBe("HIGH LOAD");
		expect(snap.widgets).toHaveLength(2);

		// Narrowed controller assigns directly to <AxonMap live={...} />
		const html = renderToStaticMarkup(
			createElement(AxonMap, {
				spec: webhookSpec,
				live,
			}),
		);
		expect(html).toContain('class="axon-live-bar"');
		expect(html).toContain("wa-ingest · WA +1 MSG");
		expect(html).toContain("ACTIVE +1");
		expect(html).toContain("HIGH LOAD");
		expect(html).toContain('data-status="danger"');
		expect(html).toContain('data-live-override="true"');
		expect(html).toContain("axon-node-badge--live");
		expect(html).toContain("RATE");
		expect(html).toContain("142/s");

		// @ts-expect-error — unknown pipeId must fail strict TypeScript check
		live.pulse("nonexistent-pipe");
		// @ts-expect-error — unknown nodeId must fail strict TypeScript check
		live.setNodeState("unknown-node", "active");

		live.clearNodeMetric("router", "RPS");
		expect(live.getSnapshot().nodes.router?.metrics).toEqual({
			Queue: "1",
			P99: "19ms",
		});

		live.clearNode("stripe");
		expect(live.getSnapshot().nodes.stripe).toBeUndefined();

		live.removeWidget("region");
		expect(live.getSnapshot().widgets.map((w) => w.id)).toEqual(["throughput"]);

		unsubPulse();
		live.reset();
		expect(live.getSnapshot().pulseCount).toBe(0);
		expect(live.getSnapshot().nodes).toEqual({});
		expect(live.getSnapshot().widgets).toEqual([]);
	});

	it("applies declarative batch and single AxonLiveEvents cleanly", () => {
		const live = createAxonLive();
		applyLiveEvent(live, {
			type: "batch",
			events: [
				{ type: "pulse", pipeId: "pay-settle", payload: { label: "$49.00" } },
				{ type: "badge", nodeId: "stripe", badge: "PAID" },
				{ type: "metric", nodeId: "stripe", key: "Volume", value: "$4,900" },
				{
					type: "state",
					nodeId: "router",
					state: "standby",
					metrics: { Mode: "Drain" },
				},
				{
					type: "widget",
					id: "err",
					label: "ERRORS",
					value: "0%",
					tone: "good",
				},
			],
		});

		const snap = live.getSnapshot();
		expect(snap.pulseCount).toBe(1);
		expect(snap.nodes.stripe?.badge).toBe("PAID");
		expect(snap.nodes.stripe?.metrics?.Volume).toBe("$4,900");
		expect(snap.nodes.router?.state).toBe("standby");
		expect(snap.nodes.router?.metrics?.Mode).toBe("Drain");
		expect(snap.widgets[0]).toEqual({
			id: "err",
			label: "ERRORS",
			value: "0%",
			tone: "good",
		});
	});

	it("connects EventSource streams via connectSSE() and handles SSR safely", () => {
		const live = createAxonLive();

		// SSR-safe when EventSource is not defined globally
		const ssrHandle = connectSSE(live, "https://api.example.com/events");
		expect(ssrHandle.status()).toBe("idle");
		ssrHandle.close();

		class FakeEventSource implements EventSourceLike {
			readyState = 0;
			onopen: ((ev: unknown) => void) | null = null;
			onerror: ((ev: unknown) => void) | null = null;
			onmessage: ((ev: EventSourceMessageLike) => void) | null = null;
			private listeners = new Map<
				string,
				Set<(ev: EventSourceMessageLike) => void>
			>();
			closed = false;

			constructor(public readonly url: string) {
				FakeEventSource.latest = this;
			}

			static latest: FakeEventSource | null = null;

			addEventListener(
				type: string,
				listener: (ev: EventSourceMessageLike) => void,
			) {
				const set = this.listeners.get(type) ?? new Set();
				set.add(listener);
				this.listeners.set(type, set);
			}

			removeEventListener(
				type: string,
				listener: (ev: EventSourceMessageLike) => void,
			) {
				this.listeners.get(type)?.delete(listener);
			}

			emitOpen() {
				this.readyState = 1;
				this.onopen?.({});
			}

			emitEvent(type: string, data: string) {
				const set = this.listeners.get(type);
				if (!set) return;
				for (const fn of set) fn({ data, lastEventId: "evt-1" });
			}

			emitError(closed = false) {
				this.readyState = closed ? 2 : 0;
				this.onerror?.(new Error("sse glitch"));
			}

			close() {
				this.closed = true;
				this.readyState = 2;
			}
		}

		const conn = connectSSE<{ amount?: string; sender?: string }>(
			live,
			"/api/sse",
			{
				EventSourceImpl: FakeEventSource as unknown as EventSourceConstructorLike,
				eventNames: ["whatsapp", "payment"],
				onMessage(data, ctrl, meta) {
					if (meta.eventName === "whatsapp") {
						ctrl.pulse("wa-ingest", { label: data.sender ?? "WA" });
						return { type: "badge", nodeId: "whatsapp", badge: "MSG IN" };
					}
					return {
						type: "pulse",
						pipeId: "pay-settle",
						payload: { label: data.amount ?? "$0" },
					};
				},
			},
		);

		expect(conn.status()).toBe("connecting");
		FakeEventSource.latest?.emitOpen();
		expect(conn.status()).toBe("connected");
		expect(live.getSnapshot().status).toBe("connected");

		FakeEventSource.latest?.emitEvent(
			"whatsapp",
			JSON.stringify({ sender: "+52 55..." }),
		);
		FakeEventSource.latest?.emitEvent(
			"payment",
			JSON.stringify({ amount: "$129.00" }),
		);

		expect(live.getSnapshot().pulseCount).toBe(2);
		expect(live.getSnapshot().lastPulse?.pipeId).toBe("pay-settle");
		expect(live.getSnapshot().nodes.whatsapp?.badge).toBe("MSG IN");

		FakeEventSource.latest?.emitError(false);
		expect(conn.status()).toBe("reconnecting");

		live.destroy();
		expect(FakeEventSource.latest?.closed).toBe(true);
		expect(live.getSnapshot().status).toBe("disconnected");
	});

	it("connects WebSockets via connectWebSocket() with auto-reconnect and send()", () => {
		vi.useFakeTimers();
		try {
			const live = createAxonLive();
			const instances: FakeWebSocket[] = [];

			class FakeWebSocket implements WebSocketLike {
				readyState = 0;
				onopen: ((ev: unknown) => void) | null = null;
				onclose: ((ev: WebSocketCloseLike) => void) | null = null;
				onerror: ((ev: unknown) => void) | null = null;
				onmessage: ((ev: WebSocketMessageLike) => void) | null = null;
				sent: string[] = [];

				constructor(public readonly url: string) {
					instances.push(this);
				}

				send(data: string) {
					this.sent.push(data);
				}

				close(code = 1000, reason = "") {
					this.readyState = 3;
					this.onclose?.({ code, reason, wasClean: code === 1000 });
				}

				triggerOpen() {
					this.readyState = 1;
					this.onopen?.({});
				}

				triggerMessage(data: unknown) {
					this.onmessage?.({ data });
				}

				triggerDrop() {
					this.readyState = 3;
					this.onclose?.({ code: 1006, reason: "lost", wasClean: false });
				}
			}

			const ws = connectWebSocket(live, "wss://stream.example.com/live", {
				WebSocketImpl: FakeWebSocket as unknown as WebSocketConstructorLike,
				heartbeatMs: 1000,
				reconnect: { initialDelayMs: 500, maxRetries: 2 },
			});

			expect(ws.status()).toBe("connecting");
			expect(ws.send({ hello: "world" })).toBe(false);

			instances[0].triggerOpen();
			expect(ws.status()).toBe("connected");
			expect(ws.send({ subscribe: "all" })).toBe(true);
			expect(instances[0].sent).toContain(JSON.stringify({ subscribe: "all" }));

			// Heartbeat fires after 1000ms
			vi.advanceTimersByTime(1000);
			expect(instances[0].sent).toContain(JSON.stringify({ type: "ping" }));

			// Structured JSON event applies directly without needing custom onMessage
			instances[0].triggerMessage(
				JSON.stringify({
					type: "pulse",
					pipeId: "wa-ingest",
					payload: { label: "WS EVT" },
				}),
			);
			expect(live.getSnapshot().pulseCount).toBe(1);
			expect(live.getSnapshot().lastPulse?.payload.label).toBe("WS EVT");

			// Unexpected close triggers backoff reconnect
			instances[0].triggerDrop();
			expect(ws.status()).toBe("reconnecting");
			vi.advanceTimersByTime(500);
			expect(instances).toHaveLength(2);

			ws.close();
			expect(ws.status()).toBe("disconnected");
		} finally {
			vi.useRealTimers();
		}
	});

	it("polls HTTP URLs or async fetchers via connectPolling() with pause/resume/trigger", async () => {
		const live = createAxonLive();
		let calls = 0;

		const fakeFetch: typeof fetch = async () => {
			calls += 1;
			return new Response(
				JSON.stringify({ ok: calls !== 2, latencyMs: 10 + calls }),
				{
					status: 200,
					headers: { "content-type": "application/json" },
				},
			);
		};

		const poller = connectPolling<{ ok: boolean; latencyMs: number }>(
			live,
			"https://api.example.com/health",
			{
				intervalMs: 60_000,
				immediate: false,
				fetchImpl: fakeFetch,
				onData(data, ctrl) {
					ctrl.setNodeMetric("router", "Latency", `${data.latencyMs}ms`);
					ctrl.setNodeState("router", data.ok ? "active" : "danger");
					return {
						type: "pulse",
						pipeId: "pay-settle",
						payload: { label: data.ok ? "200 OK" : "503 DEGRADED" },
					};
				},
			},
		);

		await poller.trigger();
		expect(calls).toBe(1);
		expect(live.getSnapshot().status).toBe("connected");
		expect(live.getSnapshot().nodes.router?.state).toBe("active");
		expect(live.getSnapshot().nodes.router?.metrics?.Latency).toBe("11ms");

		await poller.trigger();
		expect(calls).toBe(2);
		expect(live.getSnapshot().nodes.router?.state).toBe("danger");
		expect(live.getSnapshot().lastPulse?.payload.label).toBe("503 DEGRADED");

		poller.pause();
		expect(poller.status()).toBe("idle");
		poller.close();
		expect(poller.status()).toBe("disconnected");
	});

	it("renders zero extra live DOM when omitted, respects liveWidgets options, and exports consistently across entry points", () => {
		const staticHtml = renderToStaticMarkup(
			createElement(AxonMap, { spec: webhookSpec }),
		);
		expect(staticHtml).not.toContain("axon-live-bar");
		expect(staticHtml).not.toContain("axon-live-pulses-layer");

		const live = standaloneCreateAxonLive({
			initialStatus: "connected",
			widgets: [{ id: "q", label: "QUEUE", value: "0", tone: "good" }],
		});

		const hiddenBarHtml = renderToStaticMarkup(
			createElement(CoreAxonMap, {
				spec: webhookSpec,
				live,
				liveWidgets: false,
			}),
		);
		expect(hiddenBarHtml).not.toContain("axon-live-bar");

		const customBarHtml = renderToStaticMarkup(
			createElement(CoreAxonMap, {
				spec: webhookSpec,
				live,
				liveWidgets: { clock: false, uptime: true, ticker: false },
			}),
		);
		expect(customBarHtml).toContain("axon-live-bar");
		expect(customBarHtml).toContain("QUEUE");
		expect(customBarHtml).toContain('data-widget="uptime"');
		expect(customBarHtml).not.toContain('data-widget="clock"');
		expect(customBarHtml).not.toContain("axon-live-ticker");

		expect(coreCreateAxonLive).toBe(createAxonLive);
		expect(coreUseAxonLive).toBe(useAxonLive);
		expect(typeof standaloneConnectPolling).toBe("function");

		// Standalone @roier/axon/live bundle must exist with zero React or YAML code
		const liveBundlePath = resolve(distDir, "live.mjs");
		const liveDtsPath = resolve(distDir, "live.d.ts");
		expect(existsSync(liveBundlePath)).toBe(true);
		expect(existsSync(liveDtsPath)).toBe(true);
		const liveBundle = readFileSync(liveBundlePath, "utf8");
		expect(liveBundle).not.toContain("createElement");
		expect(liveBundle).not.toContain("YAMLParseError");
	});

	it("formats live clock and uptime readouts deterministically", () => {
		expect(
			formatLiveClock(Date.UTC(2026, 11, 16, 15, 4, 9), { timeZone: "UTC" }),
		).toBe("15:04:09");
		expect(formatLiveClock(Number.NaN)).toBe("--:--:--");

		expect(formatLiveUptime(0)).toBe("00m 00s");
		expect(formatLiveUptime(42_000)).toBe("00m 42s");
		expect(formatLiveUptime(2 * 3_600_000 + 14 * 60_000)).toBe("02h 14m");
		expect(formatLiveUptime(3 * 86_400_000 + 4 * 3_600_000)).toBe("3d 04h");
	});
});
