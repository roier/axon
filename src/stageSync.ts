import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveStageIndex } from "./renderPrimitives.js";
import type {
	AxonSpec,
	AxonStage,
	AxonStageUrlOptions,
} from "./types.js";

const ABSOLUTE_URL_RE = /^[a-zA-Z][a-zA-Z\d+\-.]*:/;
const DUMMY_ORIGIN = "https://axon.local";

export interface ReadStageFromUrlOptions extends AxonStageUrlOptions {
	/** Explicit URL string to inspect (defaults to window.location.href in browsers) */
	url?: string;
	/** Optional stage list to validate the extracted stage ID against */
	stages?: readonly Pick<AxonStage, "id">[];
}

export interface WriteStageToUrlOptions extends AxonStageUrlOptions {
	/** Explicit base URL string to transform (defaults to window.location.href in browsers) */
	url?: string;
	/** Whether to apply the update to window.history (default: true in browser) */
	apply?: boolean;
}

export interface UseAxonStageOptions extends AxonStageUrlOptions {
	/** Initial stage ID or 0-based index */
	initialStage?: string | number;
	/** Optional automatic walkthrough interval in milliseconds */
	autoPlayMs?: number;
	/** Loop walkthrough back to stage 0 when reaching the end (default: true) */
	loop?: boolean;
	/** Initial pause state for walkthrough mode (default: false) */
	defaultPaused?: boolean;
	/** Enable URL query/hash synchronization (`true` syncs `?stage=<id>`) */
	syncUrl?: boolean | AxonStageUrlOptions;
}

export interface UseAxonStageResult {
	/** Active stage ID */
	stageId: string;
	/** Active 0-based stage index */
	stageIndex: number;
	/** Active AxonStage object (if stages is non-empty) */
	stage: AxonStage | undefined;
	/** Set active stage by ID or 0-based index */
	setStage: (selector: string | number) => void;
	/** Advance to the next stage */
	next: () => void;
	/** Step back to the previous stage */
	prev: () => void;
	/** Effective paused state (includes prefers-reduced-motion protection) */
	paused: boolean;
	/** Explicitly pause or resume walkthrough */
	setPaused: (paused: boolean) => void;
	/** Toggle walkthrough play/pause state */
	togglePaused: () => void;
	/** Whether prefers-reduced-motion: reduce is currently active */
	reducedMotion: boolean;
}

/**
 * Normalize `syncUrl` boolean or partial options into concrete URL sync defaults.
 */
export function resolveStageUrlOptions(
	syncUrl?: boolean | AxonStageUrlOptions,
): Required<AxonStageUrlOptions> | null {
	if (!syncUrl) return null;
	if (syncUrl === true) {
		return {
			mode: "query",
			param: "stage",
			historyMode: "replace",
		};
	}
	return {
		mode: syncUrl.mode ?? "query",
		param: syncUrl.param ?? "stage",
		historyMode: syncUrl.historyMode ?? "replace",
	};
}

function safeDecodeURIComponent(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

/**
 * Read the active Axon stage ID from a URL's query string (`?stage=...`) or hash (`#stage=...` / `#...`).
 * SSR-safe: returns `null` when running outside a browser without an explicit `url` option.
 */
export function readStageFromUrl(
	options?: ReadStageFromUrlOptions,
): string | null {
	const rawUrl =
		options?.url ??
		(typeof window !== "undefined" ? window.location.href : undefined);
	if (!rawUrl) return null;

	let parsed: URL;
	try {
		parsed = new URL(rawUrl, DUMMY_ORIGIN);
	} catch {
		return null;
	}

	const mode = options?.mode ?? "query";
	const param = options?.param ?? "stage";
	let extracted: string | null = null;

	if (mode === "query") {
		if (!param) return null;
		extracted = parsed.searchParams.get(param);
	} else {
		const rawHash = parsed.hash.startsWith("#")
			? parsed.hash.slice(1)
			: parsed.hash;
		if (!rawHash) return null;
		if (param === "") {
			extracted = safeDecodeURIComponent(rawHash);
		} else {
			const hashParams = new URLSearchParams(rawHash);
			extracted = hashParams.get(param);
		}
	}

	const normalized = extracted?.trim() ?? "";
	if (!normalized) return null;

	if (options?.stages && !options.stages.some((s) => s.id === normalized)) {
		return null;
	}

	return normalized;
}

/**
 * Write an Axon stage ID into a URL's query string or hash while preserving existing query/hash params.
 * Applies via `window.history.replaceState` / `pushState` in browsers unless `apply: false` is passed.
 */
export function writeStageToUrl(
	stageId: string,
	options?: WriteStageToUrlOptions,
): string | null {
	const hasExplicitUrl = typeof options?.url === "string";
	const rawUrl =
		options?.url ??
		(typeof window !== "undefined" ? window.location.href : undefined);
	if (!rawUrl) return null;

	let parsed: URL;
	try {
		parsed = new URL(rawUrl, DUMMY_ORIGIN);
	} catch {
		return null;
	}

	const mode = options?.mode ?? "query";
	const param = options?.param ?? "stage";

	if (mode === "query") {
		if (param) {
			parsed.searchParams.set(param, stageId);
		}
	} else if (param === "") {
		parsed.hash = encodeURIComponent(stageId);
	} else {
		const rawHash = parsed.hash.startsWith("#")
			? parsed.hash.slice(1)
			: parsed.hash;
		const hashParams = new URLSearchParams(rawHash);
		hashParams.set(param, stageId);
		parsed.hash = hashParams.toString();
	}

	const relativeUrl = `${parsed.pathname}${parsed.search}${parsed.hash}`;

	if (
		options?.apply !== false &&
		typeof window !== "undefined" &&
		typeof window.history !== "undefined"
	) {
		const currentUrl = new URL(window.location.href, DUMMY_ORIGIN);
		const currentRelative = `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`;
		if (relativeUrl !== currentRelative) {
			const historyMode = options?.historyMode ?? "replace";
			if (historyMode === "push") {
				window.history.pushState(null, "", relativeUrl);
			} else {
				window.history.replaceState(null, "", relativeUrl);
			}
		}
	}

	if (hasExplicitUrl && options?.url && ABSOLUTE_URL_RE.test(options.url)) {
		return parsed.toString();
	}
	return relativeUrl;
}

/**
 * Detect `prefers-reduced-motion: reduce` reactively on the client while staying SSR-safe.
 */
export function usePrefersReducedMotion(): boolean {
	const [reducedMotion, setReducedMotion] = useState<boolean>(false);

	useEffect(() => {
		if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
			return undefined;
		}
		const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
		setReducedMotion(mql.matches);
		const handleChange = (event: MediaQueryListEvent) => {
			setReducedMotion(event.matches);
		};
		if (typeof mql.addEventListener === "function") {
			mql.addEventListener("change", handleChange);
			return () => mql.removeEventListener("change", handleChange);
		}
		return undefined;
	}, []);

	return reducedMotion;
}

/**
 * Controlled stage & pausable walkthrough hook for `<AxonMap stage={...} />`.
 * Supports external navigation, `autoPlayMs` presentation loops respecting `prefers-reduced-motion`,
 * and optional URL query/hash synchronization.
 */
export function useAxonStage(
	specOrStages: AxonSpec | readonly AxonStage[],
	options?: UseAxonStageOptions,
): UseAxonStageResult {
	const stages = useMemo<AxonStage[]>(
		() =>
			Array.isArray(specOrStages)
				? [...specOrStages]
				: [...(specOrStages as AxonSpec).stages],
		[specOrStages],
	);

	const initialIndex = useMemo(
		() => resolveStageIndex(stages, options?.initialStage),
		[stages, options?.initialStage],
	);

	const [stageIndex, setStageIndex] = useState<number>(initialIndex);
	const clampedIndex = Math.min(stageIndex, Math.max(0, stages.length - 1));
	const currentStage = stages[clampedIndex] ?? stages[0];
	const stageId = currentStage?.id ?? "";

	const reducedMotion = usePrefersReducedMotion();
	const [manualPaused, setManualPaused] = useState<boolean>(
		options?.defaultPaused ?? false,
	);
	const [motionOverride, setMotionOverride] = useState<boolean>(false);

	// Reset manual override whenever reduced-motion setting flips back on
	useEffect(() => {
		if (reducedMotion) {
			setMotionOverride(false);
		}
	}, [reducedMotion]);

	const paused = manualPaused || (reducedMotion && !motionOverride);

	const setPaused = useCallback(
		(nextPaused: boolean) => {
			setManualPaused(nextPaused);
			if (!nextPaused && reducedMotion) {
				setMotionOverride(true);
			}
		},
		[reducedMotion],
	);

	const togglePaused = useCallback(() => {
		setPaused(!paused);
	}, [paused, setPaused]);

	const hasNestedSync = options?.syncUrl !== undefined;
	const syncNestedEnabled = Boolean(options?.syncUrl);
	const syncNestedObj =
		typeof options?.syncUrl === "object" ? options.syncUrl : undefined;
	const syncMode = syncNestedObj?.mode ?? options?.mode;
	const syncParam = syncNestedObj?.param ?? options?.param;
	const syncHistoryMode = syncNestedObj?.historyMode ?? options?.historyMode;

	const urlSyncOptions = useMemo(() => {
		if (hasNestedSync) {
			return syncNestedEnabled
				? resolveStageUrlOptions({
						mode: syncMode,
						param: syncParam,
						historyMode: syncHistoryMode,
					})
				: null;
		}
		if (
			syncMode !== undefined ||
			syncParam !== undefined ||
			syncHistoryMode !== undefined
		) {
			return resolveStageUrlOptions({
				mode: syncMode,
				param: syncParam,
				historyMode: syncHistoryMode,
			});
		}
		return null;
	}, [
		hasNestedSync,
		syncHistoryMode,
		syncMode,
		syncNestedEnabled,
		syncParam,
	]);

	const skipNextUrlWriteRef = useRef<boolean>(false);
	const hasMountedRef = useRef<boolean>(false);

	// Hydrate stage from URL on mount and react to browser Back/Forward navigation
	useEffect(() => {
		if (!urlSyncOptions || stages.length === 0) return undefined;

		const syncFromLocation = () => {
			const fromUrl = readStageFromUrl({
				...urlSyncOptions,
				stages,
			});
			const nextIdx =
				fromUrl !== null
					? resolveStageIndex(stages, fromUrl)
					: resolveStageIndex(stages, options?.initialStage);
			skipNextUrlWriteRef.current = true;
			setStageIndex(nextIdx);
		};

		const initialFromUrl = readStageFromUrl({
			...urlSyncOptions,
			stages,
		});
		if (initialFromUrl !== null) {
			const nextIdx = resolveStageIndex(stages, initialFromUrl);
			setStageIndex((prev) => {
				if (prev === nextIdx) return prev;
				skipNextUrlWriteRef.current = true;
				return nextIdx;
			});
		}

		window.addEventListener("popstate", syncFromLocation);
		window.addEventListener("hashchange", syncFromLocation);
		return () => {
			window.removeEventListener("popstate", syncFromLocation);
			window.removeEventListener("hashchange", syncFromLocation);
		};
	}, [stages, urlSyncOptions, options?.initialStage]);

	// Persist active stage changes to URL after initial mount
	useEffect(() => {
		if (!urlSyncOptions || !stageId) return;
		if (!hasMountedRef.current) {
			hasMountedRef.current = true;
			return;
		}
		if (skipNextUrlWriteRef.current) {
			skipNextUrlWriteRef.current = false;
			return;
		}
		writeStageToUrl(stageId, urlSyncOptions);
	}, [stageId, urlSyncOptions]);

	const setStage = useCallback(
		(selector: string | number) => {
			setStageIndex(resolveStageIndex(stages, selector));
		},
		[stages],
	);

	const loop = options?.loop ?? true;

	const next = useCallback(() => {
		if (stages.length <= 1) return;
		setStageIndex((prevIdx) => {
			if (prevIdx + 1 < stages.length) return prevIdx + 1;
			return loop ? 0 : prevIdx;
		});
	}, [loop, stages.length]);

	const prev = useCallback(() => {
		if (stages.length <= 1) return;
		setStageIndex((prevIdx) => {
			if (prevIdx - 1 >= 0) return prevIdx - 1;
			return loop ? stages.length - 1 : prevIdx;
		});
	}, [loop, stages.length]);

	const autoPlayMs = options?.autoPlayMs;

	useEffect(() => {
		if (!autoPlayMs || autoPlayMs <= 0 || stages.length <= 1 || paused) {
			return undefined;
		}
		const timer = window.setTimeout(() => {
			if (clampedIndex + 1 < stages.length) {
				setStageIndex(clampedIndex + 1);
			} else if (loop) {
				setStageIndex(0);
			} else {
				setManualPaused(true);
			}
		}, autoPlayMs);
		return () => window.clearTimeout(timer);
	}, [autoPlayMs, clampedIndex, loop, paused, stages.length]);

	return {
		stageId,
		stageIndex: clampedIndex,
		stage: currentStage,
		setStage,
		next,
		prev,
		paused,
		setPaused,
		togglePaused,
		reducedMotion,
	};
}
