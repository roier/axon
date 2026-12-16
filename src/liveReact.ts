import { useSyncExternalStore } from "react";
import type { AxonLiveSnapshot, AxonLiveSource } from "./types.js";

const EMPTY_SNAPSHOT: AxonLiveSnapshot = {
	status: "idle",
	startedAt: 0,
	pulseCount: 0,
	lastPulse: null,
	recentPulses: [],
	nodes: {},
	widgets: [],
};

const NOOP_SUBSCRIBE = () => () => {};
const GET_EMPTY_SNAPSHOT = () => EMPTY_SNAPSHOT;

/**
 * React hook subscribing to an `AxonLiveController` snapshot with full SSR safety.
 * Can also be passed `undefined` safely to return an idle snapshot.
 */
export function useAxonLive(live?: AxonLiveSource | null): AxonLiveSnapshot {
	return useSyncExternalStore(
		live ? (listener) => live.subscribe(listener) : NOOP_SUBSCRIBE,
		live ? () => live.getSnapshot() : GET_EMPTY_SNAPSHOT,
		live ? () => live.getSnapshot() : GET_EMPTY_SNAPSHOT,
	);
}
