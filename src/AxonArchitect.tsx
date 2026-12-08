import { type CSSProperties, useCallback, useId, useMemo, useState } from "react";
import { AxonMap } from "./AxonMapCore.js";
import {
	ARCHITECTURE_STRATEGIES,
	ARCHITECTURE_STRATEGY_IDS,
	ARCHETYPE_LABELS,
	QUOTE_CURRENCIES,
	TRAFFIC_TIER_LABELS,
	architectureToYaml,
	formatCostRange,
	formatQuoteMarkdown,
	planArchitecture,
	quoteArchitecture,
	type ArchitectureQuote,
	type ArchitectureSlot,
	type ArchitectureStrategyId,
	type QuoteCurrency,
	type TrafficTier,
} from "./architect.js";
import { resolveTheme } from "./themes.js";
import type {
	AxonAnimationConfig,
	AxonSoundEvent,
	AxonSoundEventDetail,
	AxonTheme,
} from "./types.js";

export interface AxonArchitectPromptPreset {
	readonly label: string;
	readonly description: string;
}

export interface AxonArchitectProps {
	/** Initial plain-text application description. */
	readonly initialDescription?: string;
	/** Initial hosting strategy preset (default: `"edge-lean"`). */
	readonly initialStrategy?: ArchitectureStrategyId;
	/** Initial traffic scale (default: auto-detected from description, or `"startup"`). */
	readonly initialTrafficTier?: TrafficTier;
	/** Initial quote currency (default: `"USD"`). */
	readonly initialCurrency?: QuoteCurrency;
	/** Custom engineering day rate in the active currency. */
	readonly dayRate?: number;
	/** Show development effort & cost estimate alongside monthly infrastructure (default: `true`). */
	readonly showDevEstimate?: boolean;
	/** UI copy language (`"en"` or `"es"`, default: `"en"`). */
	readonly locale?: "en" | "es";
	/** Built-in theme preset (`"light" | "dark" | "print"`) or custom theme tokens. */
	readonly theme?: AxonTheme;
	/** Optional motion configuration forwarded to `<AxonMap />`. */
	readonly animation?: AxonAnimationConfig;
	/** Custom starter prompt chips shown below the description input. */
	readonly presets?: readonly AxonArchitectPromptPreset[];
	/** Optional callback invoked whenever the generated quote changes. */
	readonly onQuoteChange?: (quote: ArchitectureQuote) => void;
	/** Optional sound callback forwarded to `<AxonMap />`. */
	readonly onSoundEvent?: (
		event: AxonSoundEvent,
		detail?: AxonSoundEventDetail,
	) => void;
	/** Optional CSS class applied to the outer container. */
	readonly className?: string;
}

const DEFAULT_PRESETS_EN: readonly AxonArchitectPromptPreset[] = [
	{
		label: "Landing Page + Blog",
		description:
			"Editorial landing page with contact form, blog CMS, and privacy-first analytics",
	},
	{
		label: "Complex SaaS Platform",
		description:
			"Multi-tenant SaaS platform with authentication, Stripe subscriptions, Postgres database, Redis cache, background queues, and analytics",
	},
	{
		label: "Headless E-commerce",
		description:
			"High-speed headless e-commerce storefront with catalog search, checkout, inventory, image storage, and transactional email",
	},
	{
		label: "AI App + Webhooks",
		description:
			"AI copilot application with LLM streaming, user auth, document uploads, database, and async webhook queues",
	},
];

const DEFAULT_PRESETS_ES: readonly AxonArchitectPromptPreset[] = [
	{
		label: "Landing Page + Blog",
		description:
			"Sitio landing page editorial con formulario de contacto, blog y analytics sin cookies",
	},
	{
		label: "Plataforma SaaS Compleja",
		description:
			"Plataforma SaaS multi-tenant con autenticación, suscripciones de Stripe, base de datos Postgres, caché Redis, colas de trabajo y analítica",
	},
	{
		label: "E-commerce Headless",
		description:
			"Tienda e-commerce headless rápida con buscador de catálogo, checkout, inventario, almacenamiento de imágenes y correo transaccional",
	},
	{
		label: "App con IA y Webhooks",
		description:
			"Aplicación con inteligencia artificial, streaming LLM, autenticación, carga de archivos PDF, base de datos y webhooks asíncronos",
	},
];

const UI_COPY = {
	en: {
		heading: "Infrastructure Architect & Cost Estimator",
		promptLabel: "Describe the application you want to build",
		promptPlaceholder:
			"e.g. A multi-tenant SaaS platform with auth, Stripe billing, Postgres, background queues, and AI search...",
		scaleLabel: "Traffic scale",
		currencyLabel: "Currency",
		viewModeArchitecture: "Selected Stack",
		viewModeCompare: "Compare 4 Strategies",
		infraMonthly: "Est. Infra / Month",
		infraYearly: "Annualized",
		devEffort: "Build Estimate",
		devDaysUnit: "eng. days",
		recommendedFrameworks: "Frameworks",
		customizeHeading: "Hosting & Stack Options",
		customizeHint:
			"Swap any provider or framework below — zero cloud lock-in. The isometric architecture and quote update live.",
		colLayer: "Layer",
		colProvider: "Provider / Hosting",
		colFramework: "Framework / Tool",
		colCost: "Est. / mo",
		colTradeoff: "Key Trade-off",
		resetOverrides: "Reset to strategy defaults",
		copyYaml: "Copy Axon YAML",
		copyMarkdown: "Copy Markdown Quote",
		copiedYaml: "Axon YAML copied to clipboard.",
		copiedMarkdown: "Markdown quote copied to clipboard.",
		detectedPrefix: "Detected",
		customTag: "Custom",
	},
	es: {
		heading: "Arquitecto de Infraestructura y Cotizador",
		promptLabel: "Describe la aplicación que quieres construir",
		promptPlaceholder:
			"Ej. Una plataforma SaaS multi-tenant con autenticación, pagos con Stripe, Postgres, colas de trabajo e IA...",
		scaleLabel: "Escala de tráfico",
		currencyLabel: "Moneda",
		viewModeArchitecture: "Stack seleccionado",
		viewModeCompare: "Comparar 4 estrategias",
		infraMonthly: "Infra estimada / mes",
		infraYearly: "Anualizado",
		devEffort: "Estimado de implementación",
		devDaysUnit: "días ing.",
		recommendedFrameworks: "Frameworks",
		customizeHeading: "Opciones de Hosting y Stack",
		customizeHint:
			"Cambia cualquier proveedor o framework sin atarte a una sola nube. El diagrama isométrico y la cotización se actualizan al instante.",
		colLayer: "Capa",
		colProvider: "Proveedor / Hosting",
		colFramework: "Framework / Herramienta",
		colCost: "Est. / mes",
		colTradeoff: "Trade-off clave",
		resetOverrides: "Restablecer estrategia",
		copyYaml: "Copiar YAML de Axon",
		copyMarkdown: "Copiar Cotización MD",
		copiedYaml: "YAML de Axon copiado al portapapeles.",
		copiedMarkdown: "Cotización en Markdown copiada al portapapeles.",
		detectedPrefix: "Detectado",
		customTag: "Personalizado",
	},
} as const;

const TRAFFIC_TIERS: readonly TrafficTier[] = [
	"hobby",
	"startup",
	"growth",
	"scale",
];

const CURRENCY_LIST: readonly QuoteCurrency[] = ["USD", "MXN", "EUR"];

function CopyIcon() {
	return (
		<svg
			width="14"
			height="14"
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
		>
			<rect
				x="5.5"
				y="5.5"
				width="8"
				height="8"
				rx="1.5"
				stroke="currentColor"
				strokeWidth="1.4"
			/>
			<path
				d="M3.5 10.5H3a1.5 1.5 0 0 1-1.5-1.5V3A1.5 1.5 0 0 1 3 1.5h6A1.5 1.5 0 0 1 10.5 3v.5"
				stroke="currentColor"
				strokeWidth="1.4"
				strokeLinecap="round"
			/>
		</svg>
	);
}

function LayersIcon() {
	return (
		<svg
			width="14"
			height="14"
			viewBox="0 0 16 16"
			fill="none"
			aria-hidden="true"
		>
			<path
				d="M8 2L14 5.2L8 8.4L2 5.2L8 2Z"
				stroke="currentColor"
				strokeWidth="1.4"
				strokeLinejoin="round"
			/>
			<path
				d="M2 8.2L8 11.4L14 8.2"
				stroke="currentColor"
				strokeWidth="1.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
			<path
				d="M2 11.1L8 14.2L14 11.1"
				stroke="currentColor"
				strokeWidth="1.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

/**
 * Interactive, vendor-neutral infrastructure architect & cost estimator built on `<AxonMap />`.
 * Describe any app in plain text (EN or ES), compare Edge-Lean, Modern PaaS, VPS Sovereign,
 * and Hyperscaler options side-by-side, and swap providers/frameworks per architectural layer live.
 */
export function AxonArchitect({
	initialDescription,
	initialStrategy = "edge-lean",
	initialTrafficTier,
	initialCurrency = "USD",
	dayRate,
	showDevEstimate = true,
	locale = "en",
	theme = "light",
	animation,
	presets,
	onQuoteChange,
	onSoundEvent,
	className,
}: AxonArchitectProps) {
	const copy = UI_COPY[locale];
	const promptPresets =
		presets ?? (locale === "es" ? DEFAULT_PRESETS_ES : DEFAULT_PRESETS_EN);
	const defaultDescription =
		initialDescription ??
		promptPresets[1]?.description ??
		"Multi-tenant SaaS platform with authentication, payments, database, and analytics";

	const [description, setDescription] = useState<string>(defaultDescription);
	const [strategy, setStrategy] =
		useState<ArchitectureStrategyId>(initialStrategy);
	const [trafficTierOverride, setTrafficTierOverride] = useState<
		TrafficTier | undefined
	>(initialTrafficTier);
	const [currency, setCurrency] = useState<QuoteCurrency>(initialCurrency);
	const [overrides, setOverrides] = useState<
		Partial<Record<ArchitectureSlot, string>>
	>({});
	const [frameworkOverrides, setFrameworkOverrides] = useState<
		Partial<Record<ArchitectureSlot, string>>
	>({});
	const [mapMode, setMapMode] = useState<"architecture" | "compare">(
		"architecture",
	);
	const [copyFeedback, setCopyFeedback] = useState<string>("");

	const inputId = useId();
	const resolvedTheme = useMemo(() => resolveTheme(theme), [theme]);

	const plan = useMemo(
		() =>
			planArchitecture(description, {
				strategy,
				trafficTier: trafficTierOverride,
				currency,
				dayRate,
				overrides,
				frameworkOverrides,
				theme,
			}),
		[
			description,
			strategy,
			trafficTierOverride,
			currency,
			dayRate,
			overrides,
			frameworkOverrides,
			theme,
		],
	);

	const activeQuote = useMemo(() => {
		const quote = quoteArchitecture(plan.requirements, {
			strategy,
			currency,
			dayRate,
			overrides,
			frameworkOverrides,
			theme,
		});
		return quote;
	}, [
		plan.requirements,
		strategy,
		currency,
		dayRate,
		overrides,
		frameworkOverrides,
		theme,
	]);

	const handleStrategySelect = useCallback(
		(nextStrategy: ArchitectureStrategyId) => {
			setStrategy(nextStrategy);
			setOverrides({});
			setFrameworkOverrides({});
			const nextQuote = quoteArchitecture(plan.requirements, {
				strategy: nextStrategy,
				currency,
				dayRate,
				theme,
			});
			onQuoteChange?.(nextQuote);
		},
		[plan.requirements, currency, dayRate, theme, onQuoteChange],
	);

	const handleProviderChange = useCallback(
		(slot: ArchitectureSlot, providerId: string) => {
			const nextOverrides = { ...overrides, [slot]: providerId };
			const nextFwOverrides = { ...frameworkOverrides };
			delete nextFwOverrides[slot];
			setOverrides(nextOverrides);
			setFrameworkOverrides(nextFwOverrides);
			const nextQuote = quoteArchitecture(plan.requirements, {
				strategy,
				currency,
				dayRate,
				overrides: nextOverrides,
				frameworkOverrides: nextFwOverrides,
				theme,
			});
			onQuoteChange?.(nextQuote);
		},
		[
			overrides,
			frameworkOverrides,
			plan.requirements,
			strategy,
			currency,
			dayRate,
			theme,
			onQuoteChange,
		],
	);

	const handleFrameworkChange = useCallback(
		(slot: ArchitectureSlot, framework: string) => {
			const nextFwOverrides = { ...frameworkOverrides, [slot]: framework };
			setFrameworkOverrides(nextFwOverrides);
			const nextQuote = quoteArchitecture(plan.requirements, {
				strategy,
				currency,
				dayRate,
				overrides,
				frameworkOverrides: nextFwOverrides,
				theme,
			});
			onQuoteChange?.(nextQuote);
		},
		[
			frameworkOverrides,
			overrides,
			plan.requirements,
			strategy,
			currency,
			dayRate,
			theme,
			onQuoteChange,
		],
	);

	const handleCopy = useCallback(
		async (kind: "yaml" | "markdown") => {
			const payload =
				kind === "yaml"
					? architectureToYaml(activeQuote)
					: formatQuoteMarkdown(activeQuote);
			try {
				if (typeof navigator !== "undefined" && navigator.clipboard) {
					await navigator.clipboard.writeText(payload);
				}
				setCopyFeedback(kind === "yaml" ? copy.copiedYaml : copy.copiedMarkdown);
			} catch {
				setCopyFeedback(kind === "yaml" ? copy.copiedYaml : copy.copiedMarkdown);
			}
		},
		[activeQuote, copy.copiedMarkdown, copy.copiedYaml],
	);

	const hasOverrides =
		Object.keys(overrides).length > 0 ||
		Object.keys(frameworkOverrides).length > 0;
	const effectiveTier = plan.requirements.trafficTier;

	const displayedSpec =
		mapMode === "compare" ? plan.comparisonSpec : activeQuote.spec;

	return (
		<section
			className={
				className ? `axon-root axon-architect ${className}` : "axon-root axon-architect"
			}
			data-theme={resolvedTheme.name}
			style={resolvedTheme.customVars as CSSProperties}
			aria-label={copy.heading}
		>
			<div className="axon-architect-shell">
				<header className="axon-architect-header">
					<div className="axon-architect-title-group">
						<h2 className="axon-architect-heading">{copy.heading}</h2>
						<p className="axon-architect-detected">
							{copy.detectedPrefix}:{" "}
							<strong>
								{ARCHETYPE_LABELS[plan.requirements.archetype].label}
							</strong>{" "}
							· {TRAFFIC_TIER_LABELS[effectiveTier].label} (
							{TRAFFIC_TIER_LABELS[effectiveTier].detail})
						</p>
					</div>

					<div className="axon-architect-controls-inline">
						<div className="axon-architect-field-compact">
							<label htmlFor={`${inputId}-scale`}>{copy.scaleLabel}</label>
							<select
								id={`${inputId}-scale`}
								className="axon-architect-select"
								value={effectiveTier}
								onChange={(e) =>
									setTrafficTierOverride(e.target.value as TrafficTier)
								}
							>
								{TRAFFIC_TIERS.map((tier) => (
									<option key={tier} value={tier}>
										{TRAFFIC_TIER_LABELS[tier].label} (
										{TRAFFIC_TIER_LABELS[tier].detail})
									</option>
								))}
							</select>
						</div>

						<div className="axon-architect-field-compact">
							<label htmlFor={`${inputId}-currency`}>{copy.currencyLabel}</label>
							<select
								id={`${inputId}-currency`}
								className="axon-architect-select"
								value={currency}
								onChange={(e) =>
									setCurrency(e.target.value as QuoteCurrency)
								}
							>
								{CURRENCY_LIST.map((code) => (
									<option key={code} value={code}>
										{code} ({QUOTE_CURRENCIES[code].symbol})
									</option>
								))}
							</select>
						</div>
					</div>
				</header>

				<div className="axon-architect-prompt-area">
					<label htmlFor={inputId} className="axon-architect-prompt-label">
						{copy.promptLabel}
					</label>
					<textarea
						id={inputId}
						className="axon-architect-textarea"
						rows={2}
						value={description}
						placeholder={copy.promptPlaceholder}
						onChange={(e) => setDescription(e.target.value)}
					/>
					<div className="axon-architect-presets" role="group" aria-label="Prompt presets">
						{promptPresets.map((preset) => (
							<button
								key={preset.label}
								type="button"
								className="axon-architect-preset-btn"
								onClick={() => {
									setDescription(preset.description);
									setTrafficTierOverride(undefined);
									setOverrides({});
									setFrameworkOverrides({});
								}}
							>
								{preset.label}
							</button>
						))}
					</div>
				</div>

				<div
					className="axon-architect-strategies"
					role="tablist"
					aria-label="Hosting strategies"
				>
					{ARCHITECTURE_STRATEGY_IDS.map((stratId) => {
						const meta = ARCHITECTURE_STRATEGIES[stratId];
						const stratQuote = plan.quotes[stratId];
						const isActive = strategy === stratId;
						const costText = formatCostRange(
							stratQuote.summary.monthlyInfra,
							currency,
							"/mo",
						);
						return (
							<button
								key={stratId}
								type="button"
								role="tab"
								aria-selected={isActive}
								className={`axon-architect-strategy-tab${isActive ? " is-active" : ""}`}
								onClick={() => handleStrategySelect(stratId)}
							>
								<span className="axon-architect-strategy-top">
									<span className="axon-architect-strategy-name">
										{meta.shortLabel}
									</span>
									<span className="axon-architect-strategy-cost">
										{costText}
									</span>
								</span>
								<span className="axon-architect-strategy-desc">
									{meta.tagline}
								</span>
							</button>
						);
					})}
				</div>

				<div className="axon-architect-summary-strip">
					<div className="axon-architect-metric">
						<span className="axon-architect-metric-label">
							{copy.infraMonthly}
						</span>
						<span className="axon-architect-metric-value is-accent">
							{formatCostRange(
								activeQuote.summary.monthlyInfra,
								currency,
								"/mo",
							)}
						</span>
						<span className="axon-architect-metric-sub">
							{copy.infraYearly}:{" "}
							{formatCostRange(activeQuote.summary.yearlyInfra, currency, "/yr")}
						</span>
					</div>

					{showDevEstimate ? (
						<div className="axon-architect-metric">
							<span className="axon-architect-metric-label">
								{copy.devEffort}
							</span>
							<span className="axon-architect-metric-value">
								{formatCostRange(activeQuote.summary.estimatedDevCost, currency)}
							</span>
							<span className="axon-architect-metric-sub">
								{activeQuote.summary.estimatedDevDays[0]}–
								{activeQuote.summary.estimatedDevDays[1]} {copy.devDaysUnit}
							</span>
						</div>
					) : null}

					<div className="axon-architect-metric">
						<span className="axon-architect-metric-label">
							{copy.recommendedFrameworks}
						</span>
						<span className="axon-architect-metric-value is-stack">
							{plan.requirements.recommendedFrameworks.slice(0, 3).join(" · ")}
						</span>
						<span className="axon-architect-metric-sub">
							{activeQuote.strategy.bestFor}
						</span>
					</div>

					<div className="axon-architect-mode-toggle">
						<button
							type="button"
							className={`axon-architect-mode-btn${mapMode === "architecture" ? " is-active" : ""}`}
							onClick={() => setMapMode("architecture")}
						>
							<LayersIcon />
							{copy.viewModeArchitecture}
						</button>
						<button
							type="button"
							className={`axon-architect-mode-btn${mapMode === "compare" ? " is-active" : ""}`}
							onClick={() => setMapMode("compare")}
						>
							{copy.viewModeCompare}
						</button>
					</div>
				</div>

				<div className="axon-architect-map-wrap">
					<AxonMap
						key={`${mapMode}-${strategy}-${plan.requirements.archetype}-${effectiveTier}-${JSON.stringify(overrides)}`}
						spec={displayedSpec}
						initialStage={
							mapMode === "compare"
								? strategy
								: (displayedSpec.stages[displayedSpec.stages.length - 1]?.id ?? 0)
						}
						theme={theme}
						animation={animation}
						onSoundEvent={onSoundEvent}
					/>
				</div>

				<div className="axon-architect-table-section">
					<div className="axon-architect-table-header">
						<div>
							<h3 className="axon-architect-subheading">
								{copy.customizeHeading}
								{hasOverrides ? (
									<span className="axon-architect-custom-badge">
										{copy.customTag}
									</span>
								) : null}
							</h3>
							<p className="axon-architect-table-hint">{copy.customizeHint}</p>
						</div>

						<div className="axon-architect-actions">
							{hasOverrides ? (
								<button
									type="button"
									className="axon-architect-action-btn"
									onClick={() => {
										setOverrides({});
										setFrameworkOverrides({});
									}}
								>
									{copy.resetOverrides}
								</button>
							) : null}
							<button
								type="button"
								className="axon-architect-action-btn"
								onClick={() => void handleCopy("yaml")}
							>
								<CopyIcon />
								{copy.copyYaml}
							</button>
							<button
								type="button"
								className="axon-architect-action-btn is-primary"
								onClick={() => void handleCopy("markdown")}
							>
								<CopyIcon />
								{copy.copyMarkdown}
							</button>
						</div>
					</div>

					<div className="axon-architect-table-scroll">
						<table className="axon-architect-table">
							<thead>
								<tr>
									<th scope="col">{copy.colLayer}</th>
									<th scope="col">{copy.colProvider}</th>
									<th scope="col">{copy.colFramework}</th>
									<th scope="col" className="is-num">
										{copy.colCost}
									</th>
									<th scope="col">{copy.colTradeoff}</th>
								</tr>
							</thead>
							<tbody>
								{activeQuote.selections.map((sel) => (
									<tr key={sel.slot}>
										<td className="axon-architect-cell-layer">
											<strong>{sel.slotLabel}</strong>
											<span className="axon-architect-vendor-note">
												{sel.selected.vendor}
											</span>
										</td>
										<td>
											<select
												aria-label={`${copy.colProvider} — ${sel.slotLabel}`}
												className="axon-architect-select is-table"
												value={sel.selected.id}
												onChange={(e) =>
													handleProviderChange(sel.slot, e.target.value)
												}
											>
												{sel.alternatives.map((alt) => (
													<option key={alt.id} value={alt.id}>
														{alt.name} ({alt.vendor})
													</option>
												))}
											</select>
										</td>
										<td>
											<select
												aria-label={`${copy.colFramework} — ${sel.slotLabel}`}
												className="axon-architect-select is-table"
												value={sel.framework}
												onChange={(e) =>
													handleFrameworkChange(sel.slot, e.target.value)
												}
											>
												{Array.from(
													new Set([sel.framework, ...sel.selected.frameworks]),
												).map((fw) => (
													<option key={fw} value={fw}>
														{fw}
													</option>
												))}
											</select>
										</td>
										<td className="axon-architect-cell-cost is-num">
											{formatCostRange(sel.monthlyCost, currency, "/mo")}
										</td>
										<td className="axon-architect-cell-tradeoff">
											{sel.selected.tradeoffs[0] ?? sel.selected.summary}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>

					<div className="axon-sr-only" role="status" aria-live="polite">
						{copyFeedback}
					</div>
				</div>
			</div>
		</section>
	);
}
