import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	type AxonBenchmarkProps,
	computeBenchmarkBarTiming,
	resolveBenchmarkSeriesColors,
	splitHeadlineHighlight,
} from "./benchmark.js";
import { usePrefersReducedMotion } from "./stageSync.js";
import { resolveTheme } from "./themes.js";

const DEFAULT_BENCHMARK_LOOP_MS = 4600;
const RESET_REPLAY_DELAY_MS = 180;

function PlayIcon() {
	return (
		<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<polygon points="5 3.2 13 8 5 12.8" fill="currentColor" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
		</svg>
	);
}

function PauseIcon() {
	return (
		<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<rect x="4" y="3.2" width="2.8" height="9.6" rx="0.9" fill="currentColor" />
			<rect x="9.2" y="3.2" width="2.8" height="9.6" rx="0.9" fill="currentColor" />
		</svg>
	);
}

function ReplayIcon() {
	return (
		<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="M3.2 7.8a4.8 4.8 0 1 1 1.3 3.3" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
			<polyline points="3 4.6 3.2 7.8 6.4 7.6" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
		</svg>
	);
}

/**
 * Interactive racing Before/After horizontal comparison bar card (`<AxonBenchmark />`).
 * Animates exclusively via GPU-composited `transform: scaleX(...)` (`transform-origin: left`)
 * with exponential ease-out timing (`cubic-bezier(0.16, 1, 0.3, 1)`), viewport-gated loop,
 * Pause/Play + Replay controls, tabular numerals, and accessible `prefers-reduced-motion` fallback.
 */
export function AxonBenchmark({
	spec,
	theme,
	onSoundEvent,
	className,
	autoPlay = true,
	loopMs,
}: AxonBenchmarkProps) {
	const rootRef = useRef<HTMLElement | null>(null);
	const resolvedTheme = useMemo(() => resolveTheme(theme), [theme]);
	const colors = useMemo(
		() => resolveBenchmarkSeriesColors(spec.series, resolvedTheme.name),
		[resolvedTheme.name, spec.series],
	);
	const headlineParts = useMemo(
		() => splitHeadlineHighlight(spec.headline, spec.highlightText),
		[spec.headline, spec.highlightText],
	);

	const prefersReducedMotion = usePrefersReducedMotion();
	const effectiveLoopMs = loopMs ?? spec.loopMs ?? DEFAULT_BENCHMARK_LOOP_MS;

	// Viewport + tab visibility gating
	const [inViewport, setInViewport] = useState<boolean>(true);
	const [pageVisible, setPageVisible] = useState<boolean>(true);

	useEffect(() => {
		const el = rootRef.current;
		if (
			!el ||
			typeof window === "undefined" ||
			typeof IntersectionObserver === "undefined"
		) {
			return undefined;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				const entry = entries[0];
				if (entry) {
					setInViewport(entry.isIntersecting);
				}
			},
			{ threshold: 0.2 },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		if (typeof document === "undefined") return undefined;
		const handleVisibility = () => {
			setPageVisible(!document.hidden);
		};
		handleVisibility();
		document.addEventListener("visibilitychange", handleVisibility);
		return () =>
			document.removeEventListener("visibilitychange", handleVisibility);
	}, []);

	// Pause state: defaults to paused under prefers-reduced-motion or when autoPlay is false
	const [manualPaused, setManualPaused] = useState<boolean>(!autoPlay);
	const [motionOverride, setMotionOverride] = useState<boolean>(false);

	useEffect(() => {
		if (prefersReducedMotion) {
			setMotionOverride(false);
		}
	}, [prefersReducedMotion]);

	const paused = manualPaused || (prefersReducedMotion && !motionOverride);

	// Race phase: "settled" (visible bars at full target scaleX; SSR-safe default!)
	// or "resetting" (briefly collapsed to scaleX(0) before launching a fresh race)
	const [phase, setPhase] = useState<"settled" | "resetting">("settled");
	const [raceCycle, setRaceCycle] = useState<number>(0);

	const triggerReplay = useCallback(() => {
		if (prefersReducedMotion) {
			setPhase("settled");
			setRaceCycle((c) => c + 1);
			return;
		}
		setPhase("resetting");
		setRaceCycle((c) => c + 1);
	}, [prefersReducedMotion]);

	// Launch race cleanly one frame/tick after resetting
	useEffect(() => {
		if (phase !== "resetting") return undefined;
		const timer = window.setTimeout(() => {
			setPhase("settled");
			onSoundEvent?.("packet-arrive");
		}, RESET_REPLAY_DELAY_MS);
		return () => window.clearTimeout(timer);
	}, [onSoundEvent, phase]);

	// Trigger initial race on client mount when visible & playing
	const hasLaunchedInitialRef = useRef<boolean>(false);
	useEffect(() => {
		if (
			hasLaunchedInitialRef.current ||
			prefersReducedMotion ||
			!inViewport ||
			!pageVisible
		) {
			return;
		}
		hasLaunchedInitialRef.current = true;
		if (!paused) {
			triggerReplay();
		}
	}, [inViewport, pageVisible, paused, prefersReducedMotion, triggerReplay]);

	// Gentle viewport-gated replay loop
	useEffect(() => {
		if (
			paused ||
			prefersReducedMotion ||
			!inViewport ||
			!pageVisible ||
			effectiveLoopMs <= 0
		) {
			return undefined;
		}
		const timer = window.setInterval(() => {
			triggerReplay();
		}, effectiveLoopMs);
		return () => window.clearInterval(timer);
	}, [
		effectiveLoopMs,
		inViewport,
		pageVisible,
		paused,
		prefersReducedMotion,
		triggerReplay,
	]);

	const handleTogglePause = useCallback(() => {
		const nextPaused = !paused;
		setManualPaused(nextPaused);
		if (!nextPaused && prefersReducedMotion) {
			setMotionOverride(true);
		}
		onSoundEvent?.("switch");
		if (!nextPaused) {
			triggerReplay();
		}
	}, [onSoundEvent, paused, prefersReducedMotion, triggerReplay]);

	const handleManualReplay = useCallback(() => {
		onSoundEvent?.("switch");
		triggerReplay();
	}, [onSoundEvent, triggerReplay]);

	const [baselineSeries, candidateSeries] = spec.series;
	const rootClasses = ["axon-root", "axon-bench", className ?? ""]
		.filter(Boolean)
		.join(" ");
	const rootStyle = useMemo<CSSProperties>(
		() =>
			({
				...resolvedTheme.customVars,
				"--axon-bench-baseline": colors.baselineBar,
				"--axon-bench-candidate": colors.candidateBar,
				"--axon-bench-range": colors.candidateRangeBg,
				"--axon-bench-accent-text": colors.candidateAccentText,
			}) as CSSProperties,
		[
			colors.baselineBar,
			colors.candidateAccentText,
			colors.candidateBar,
			colors.candidateRangeBg,
			resolvedTheme.customVars,
		],
	);

	const isResetting = phase === "resetting";

	return (
		<section
			ref={rootRef}
			className={rootClasses}
			data-theme={resolvedTheme.name}
			data-paused={paused ? "true" : "false"}
			data-phase={phase}
			data-cycle={raceCycle}
			style={rootStyle}
			aria-label={spec.headline}
		>
			<div className="axon-bench-card">
				<header className="axon-bench-header">
					<div className="axon-bench-title-block">
						<h3 className="axon-bench-headline">
							{headlineParts.before}
							{headlineParts.match ? (
								<span className="axon-bench-highlight">
									{headlineParts.match}
								</span>
							) : null}
							{headlineParts.after}
						</h3>

						<ul className="axon-bench-legend" aria-label="Comparison series">
							<li className="axon-bench-legend-item">
								<span
									className="axon-bench-swatch"
									style={{ backgroundColor: colors.baselineSwatch }}
									aria-hidden="true"
								/>
								<span>{baselineSeries.label}</span>
							</li>
							<li className="axon-bench-legend-item">
								<span
									className="axon-bench-swatch"
									style={{ backgroundColor: colors.candidateSwatch }}
									aria-hidden="true"
								/>
								<span>{candidateSeries.label}</span>
							</li>
						</ul>
					</div>

					<div className="axon-bench-controls">
						{paused ? (
							<button
								type="button"
								className="axon-bench-icon-btn"
								aria-label="Replay comparison race"
								title="Replay comparison"
								onClick={handleManualReplay}
							>
								<ReplayIcon />
							</button>
						) : null}
						<button
							type="button"
							className="axon-bench-icon-btn axon-bench-play-btn"
							data-playing={paused ? "false" : "true"}
							aria-label={
								paused
									? "Play benchmark animation"
									: "Pause benchmark animation"
							}
							aria-pressed={!paused}
							onClick={handleTogglePause}
						>
							{paused ? <PlayIcon /> : <PauseIcon />}
						</button>
					</div>
				</header>

				<div className="axon-bench-groups">
					{spec.groups.map((group) => (
						<div key={group.title} className="axon-bench-group">
							<div className="axon-bench-group-head">
								<h4 className="axon-bench-group-title">{group.title}</h4>
								{group.subtitle ? (
									<span className="axon-bench-group-subtitle">
										{group.subtitle}
									</span>
								) : null}
							</div>

							<dl className="axon-bench-rows">
								{group.rows.map((row) => {
									const timing = computeBenchmarkBarTiming(
										row.baselinePct,
										row.candidatePct,
										row.candidateRangeEndPct,
									);
									const srParts = [
										`${baselineSeries.label}: ${row.baselineValue ?? `${Math.round(timing.baselineScale * 100)}%`}`,
										`${candidateSeries.label}: ${row.candidateValue ?? `${Math.round(timing.candidateScale * 100)}%`}`,
										row.deltaLabel,
										row.deltaDetail ?? "",
									]
										.filter(Boolean)
										.join(". ");

									const baselineBarStyle: CSSProperties = {
										transform: `scaleX(${isResetting ? 0 : timing.baselineScale})`,
										transitionDuration: isResetting
											? "0ms"
											: prefersReducedMotion
												? "180ms"
												: `${timing.baselineDurationMs}ms`,
									};

									const candidateBarStyle: CSSProperties = {
										transform: `scaleX(${isResetting ? 0 : timing.candidateScale})`,
										transitionDuration: isResetting
											? "0ms"
											: prefersReducedMotion
												? "180ms"
												: `${timing.candidateDurationMs}ms`,
									};

									const rangeBarStyle: CSSProperties | undefined =
										timing.rangeEndScale !== null
											? {
													transform: `scaleX(${isResetting ? 0 : timing.rangeEndScale})`,
													transitionDuration: isResetting
														? "0ms"
														: prefersReducedMotion
															? "180ms"
															: `${Math.min(1100, timing.candidateDurationMs + 140)}ms`,
												}
											: undefined;

									const deltaStyle: CSSProperties = {
										opacity: isResetting ? 0.12 : 1,
										transitionDelay: isResetting
											? "0ms"
											: prefersReducedMotion
												? "0ms"
												: `${timing.deltaRevealDelayMs}ms`,
									};

									return (
										<div key={row.label} className="axon-bench-row">
											<dt className="axon-bench-row-label">
												<span>{row.label}</span>
												<span className="axon-sr-only"> — {srParts}</span>
											</dt>

											<dd className="axon-bench-row-body">
												<div className="axon-bench-bars" aria-hidden="true">
													{/* Baseline bar track */}
													<div className="axon-bench-track">
														<div
															className="axon-bench-bar axon-bench-bar--baseline"
															style={baselineBarStyle}
															data-scale={timing.baselineScale}
														/>
													</div>

													{/* Candidate bar track (+ optional translucent range tail) */}
													<div className="axon-bench-track">
														{rangeBarStyle ? (
															<div
																className="axon-bench-bar axon-bench-bar--range"
																style={rangeBarStyle}
																data-range-scale={timing.rangeEndScale}
															/>
														) : null}
														<div
															className="axon-bench-bar axon-bench-bar--candidate"
															style={candidateBarStyle}
															data-scale={timing.candidateScale}
														/>
													</div>
												</div>

												<div
													className="axon-bench-delta"
													style={deltaStyle}
												>
													<strong className="axon-bench-delta-value">
														{row.deltaLabel}
													</strong>
													{row.deltaDetail ? (
														<span className="axon-bench-delta-detail">
															{row.deltaDetail}
														</span>
													) : null}
												</div>
											</dd>
										</div>
									);
								})}
							</dl>
						</div>
					))}
				</div>

				<footer className="axon-bench-footer">
					<p className="axon-bench-caption">{spec.caption}</p>
				</footer>
			</div>
		</section>
	);
}
