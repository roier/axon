#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
	ARCHITECTURE_STRATEGY_IDS,
	architectureToYaml,
	formatCostRange,
	formatQuoteMarkdown,
	planArchitecture,
	quoteArchitecture,
} from "../dist/architect.mjs";
import {
	fromDockerCompose,
	fromDockerComposeToYaml,
} from "../dist/compose.mjs";
import { renderStaticSvg } from "../dist/renderStaticSvg.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const VALID_THEMES = new Set(["light", "dark", "print"]);
const VALID_COMPOSE_FORMATS = new Set(["yaml", "json", "svg"]);
const VALID_ARCHITECT_FORMATS = new Set(["markdown", "md", "yaml", "json", "svg"]);
const VALID_STRATEGIES = new Set(ARCHITECTURE_STRATEGY_IDS);
const VALID_SCALES = new Set(["hobby", "startup", "growth", "scale"]);
const VALID_CURRENCIES = new Set(["USD", "MXN", "EUR"]);

function readVersion() {
	try {
		const pkgPath = resolve(__dirname, "../package.json");
		const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
		return typeof pkg.version === "string" ? pkg.version : "0.0.0";
	} catch {
		return "0.0.0";
	}
}

function printHelp() {
	const version = readVersion();
	process.stdout.write(
		`@roier/axon v${version} — Declarative Isometric Architecture, Compose & Quoter CLI

Usage:
  axon render <spec.yaml|spec.json|-> [options]
  axon from-compose <docker-compose.yml|compose.yaml|-> [options]
  axon architect "<app description>" [options]
  axon quote "<app description>" [options]

Render Options:
  -o, --out <file>             Write output to file (defaults to stdout)
  -s, --stage <id|index>       Stage ID or 0-based stage index (default: 0)
  -t, --theme <light|dark|print>
                               Surface theme preset (overrides spec.theme)
  -w, --width <px>             Output SVG width in pixels (height scales proportionally)

From-Compose Options:
  -f, --format <yaml|json|svg> Output format (default: inferred from --out extension, or yaml)
      --title <text>           Override generated diagram title
      --subtitle <text>        Override generated diagram subtitle
      --no-zones               Do not map Compose networks to isometric zones
      --no-stages              Emit only the full topology stage

Architect / Quote Options (Vendor-Neutral Infrastructure & Cost Estimator):
      --strategy <id>          edge-lean | modern-paas | self-hosted-vps | cloud-native
      --scale <tier>           hobby | startup | growth | scale
      --currency <code >       USD | MXN | EUR (default: USD)
      --compare                Compare all 4 hosting strategies side-by-side
  -f, --format <markdown|yaml|json|svg>
                               Output format (default: inferred from --out, or markdown)
      --no-zones               Do not emit isometric zones

General Options:
  -h, --help                   Show this help message
  -v, --version                Print CLI version

Examples:
  npx @roier/axon render examples/headless-migration.yaml --out diagram.svg
  npx @roier/axon from-compose docker-compose.yml --out architecture.axon.yaml
  npx @roier/axon architect "Landing page con blog y formulario" --compare
  npx @roier/axon quote "SaaS multi-tenant con auth, Stripe y colas" --strategy self-hosted-vps --currency MXN
  npx @roier/axon architect "E-commerce headless" --strategy edge-lean --out store.svg --theme dark
`,
	);
}

function parseArgs(argv) {
	const opts = {
		command: null,
		input: null,
		out: null,
		format: undefined,
		stage: undefined,
		theme: undefined,
		width: undefined,
		title: undefined,
		subtitle: undefined,
		strategy: undefined,
		scale: undefined,
		currency: undefined,
		compare: false,
		includeZones: true,
		includeStages: true,
		help: false,
		version: false,
	};

	const positional = [];
	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];
		if (arg === "-h" || arg === "--help") {
			opts.help = true;
			return opts;
		}
		if (arg === "-v" || arg === "--version") {
			opts.version = true;
			return opts;
		}

		const takeValue = (flagName) => {
			if (arg.includes("=")) {
				return arg.slice(arg.indexOf("=") + 1);
			}
			const next = argv[i + 1];
			if (next === undefined || next.startsWith("-")) {
				throw new Error(`Missing value for ${flagName}.`);
			}
			i += 1;
			return next;
		};

		if (arg === "-o" || arg === "--out" || arg.startsWith("--out=")) {
			opts.out = takeValue("--out");
			continue;
		}
		if (arg === "-f" || arg === "--format" || arg.startsWith("--format=")) {
			opts.format = takeValue("--format").trim().toLowerCase();
			continue;
		}
		if (arg === "-s" || arg === "--stage" || arg.startsWith("--stage=")) {
			opts.stage = takeValue("--stage");
			continue;
		}
		if (arg === "-t" || arg === "--theme" || arg.startsWith("--theme=")) {
			const val = takeValue("--theme").trim();
			if (!VALID_THEMES.has(val)) {
				throw new Error(
					`Invalid --theme "${val}". Expected "light", "dark", or "print".`,
				);
			}
			opts.theme = val;
			continue;
		}
		if (arg === "-w" || arg === "--width" || arg.startsWith("--width=")) {
			const rawWidth = takeValue("--width");
			const parsed = Number(rawWidth);
			if (!Number.isFinite(parsed) || parsed <= 0) {
				throw new Error(
					`Invalid --width "${rawWidth}". Expected a positive number in pixels.`,
				);
			}
			opts.width = parsed;
			continue;
		}
		if (arg === "--title" || arg.startsWith("--title=")) {
			opts.title = takeValue("--title");
			continue;
		}
		if (arg === "--subtitle" || arg.startsWith("--subtitle=")) {
			opts.subtitle = takeValue("--subtitle");
			continue;
		}
		if (arg === "--strategy" || arg.startsWith("--strategy=")) {
			const val = takeValue("--strategy").trim().toLowerCase();
			if (!VALID_STRATEGIES.has(val)) {
				throw new Error(
					`Invalid --strategy "${val}". Expected one of: ${ARCHITECTURE_STRATEGY_IDS.join(", ")}.`,
				);
			}
			opts.strategy = val;
			continue;
		}
		if (arg === "--scale" || arg.startsWith("--scale=")) {
			const val = takeValue("--scale").trim().toLowerCase();
			if (!VALID_SCALES.has(val)) {
				throw new Error(
					`Invalid --scale "${val}". Expected "hobby", "startup", "growth", or "scale".`,
				);
			}
			opts.scale = val;
			continue;
		}
		if (arg === "--currency" || arg.startsWith("--currency=")) {
			const val = takeValue("--currency").trim().toUpperCase();
			if (!VALID_CURRENCIES.has(val)) {
				throw new Error(
					`Invalid --currency "${val}". Expected "USD", "MXN", or "EUR".`,
				);
			}
			opts.currency = val;
			continue;
		}
		if (arg === "--compare") {
			opts.compare = true;
			continue;
		}
		if (arg === "--no-zones") {
			opts.includeZones = false;
			continue;
		}
		if (arg === "--no-stages") {
			opts.includeStages = false;
			continue;
		}
		if (arg.startsWith("-") && arg !== "-") {
			throw new Error(`Unknown option "${arg}". Run "axon --help" for usage.`);
		}

		positional.push(arg);
	}

	if (positional.length === 0) {
		opts.help = true;
		return opts;
	}

	if (positional[0] === "render") {
		opts.command = "render";
		opts.input = positional[1] ?? null;
		if (positional.length > 2) {
			throw new Error(`Unexpected extra argument "${positional[2]}".`);
		}
	} else if (positional[0] === "from-compose") {
		opts.command = "from-compose";
		opts.input = positional[1] ?? null;
		if (positional.length > 2) {
			throw new Error(`Unexpected extra argument "${positional[2]}".`);
		}
		if (opts.format && !VALID_COMPOSE_FORMATS.has(opts.format)) {
			throw new Error(
				`Invalid --format "${opts.format}". Expected "yaml", "json", or "svg".`,
			);
		}
	} else if (positional[0] === "architect" || positional[0] === "quote") {
		opts.command = "architect";
		opts.input = positional.length > 1 ? positional.slice(1).join(" ") : null;
		if (opts.format && !VALID_ARCHITECT_FORMATS.has(opts.format)) {
			throw new Error(
				`Invalid --format "${opts.format}". Expected "markdown", "yaml", "json", or "svg".`,
			);
		}
	} else {
		opts.command = "render";
		opts.input = positional[0];
		if (positional.length > 1) {
			throw new Error(
				`Unknown command or extra argument "${positional[1]}". Use "axon render", "axon from-compose", or "axon architect".`,
			);
		}
	}

	return opts;
}

function inferComposeFormat(opts) {
	if (opts.format) return opts.format;
	if (opts.out) {
		const ext = extname(opts.out).toLowerCase();
		if (ext === ".svg") return "svg";
		if (ext === ".json") return "json";
	}
	return "yaml";
}

function inferArchitectFormat(opts) {
	if (opts.format) return opts.format === "md" ? "markdown" : opts.format;
	if (opts.out) {
		const ext = extname(opts.out).toLowerCase();
		if (ext === ".svg") return "svg";
		if (ext === ".json") return "json";
		if (ext === ".yaml" || ext === ".yml") return "yaml";
	}
	return "markdown";
}

function formatComparisonMarkdown(plan) {
	const { requirements, quotes } = plan;
	const rows = ARCHITECTURE_STRATEGY_IDS.map((id) => {
		const q = quotes[id];
		const host =
			q.selections.find((s) => s.slot === "frontend" || s.slot === "compute")
				?.selected.name ?? "Static";
		const db =
			q.selections.find((s) => s.slot === "database")?.selected.name ?? "None";
		return `| **${q.strategy.name}** | ${host} | ${db} | ${formatCostRange(q.summary.monthlyInfra, q.summary.currency, "/mo")} | ${q.summary.estimatedDevDays[0]}–${q.summary.estimatedDevDays[1]}d (${formatCostRange(q.summary.estimatedDevCost, q.summary.currency)}) | ${q.strategy.tradeoff} |`;
	});

	return [
		`# ${requirements.title} — Vendor-Neutral Strategy Comparison`,
		"",
		`> **Frameworks**: ${requirements.recommendedFrameworks.join(", ")} · **Scale**: ${requirements.trafficTier}`,
		"",
		"| Strategy | Primary Hosting | Database | Est. Infra / mo | Build Estimate | Key Trade-off |",
		"| :--- | :--- | :--- | ---: | ---: | :--- |",
		...rows,
		"",
	].join("\n");
}

function writeOutput(outPathArg, content, actionVerb) {
	if (outPathArg) {
		const outPath = resolve(process.cwd(), outPathArg);
		mkdirSync(dirname(outPath), { recursive: true });
		writeFileSync(outPath, content, "utf8");
		process.stderr.write(`${actionVerb} ${outPath}\n`);
	} else {
		process.stdout.write(content);
	}
}

function main() {
	try {
		const opts = parseArgs(process.argv.slice(2));

		if (opts.version) {
			process.stdout.write(`@roier/axon v${readVersion()}\n`);
			return;
		}

		if (opts.help) {
			printHelp();
			return;
		}

		if (!opts.input) {
			const usage =
				opts.command === "from-compose"
					? "Missing input file. Usage: axon from-compose <docker-compose.yml|compose.yaml> [--out diagram.yaml|diagram.svg]"
					: opts.command === "architect"
						? 'Missing application description. Usage: axon architect "<description>" [--strategy edge-lean|modern-paas|self-hosted-vps|cloud-native] [--compare]'
						: "Missing input spec file. Usage: axon render <spec.yaml|spec.json> [--out diagram.svg]";
			throw new Error(usage);
		}

		if (opts.command === "architect") {
			const description =
				opts.input === "-" ? readFileSync(0, "utf8").trim() : opts.input;
			const format = inferArchitectFormat(opts);
			const architectOpts = {
				title: opts.title,
				strategy: opts.strategy,
				trafficTier: opts.scale,
				currency: opts.currency,
				theme: opts.theme,
				includeZones: opts.includeZones,
			};

			if (opts.compare) {
				const plan = planArchitecture(description, architectOpts);
				if (format === "svg") {
					const svg = renderStaticSvg(plan.comparisonSpec, {
						stage: opts.stage ?? opts.strategy ?? 0,
						theme: opts.theme,
						width: opts.width,
					});
					writeOutput(opts.out, `${svg}\n`, "Rendered");
				} else if (format === "json") {
					writeOutput(
						opts.out,
						`${JSON.stringify(plan, null, 2)}\n`,
						"Generated",
					);
				} else if (format === "yaml") {
					const activeQuote = plan.quotes[plan.activeStrategy];
					writeOutput(
						opts.out,
						architectureToYaml(activeQuote),
						"Generated",
					);
				} else {
					writeOutput(
						opts.out,
						formatComparisonMarkdown(plan),
						"Generated",
					);
				}
				return;
			}

			const quote = quoteArchitecture(description, architectOpts);
			if (format === "svg") {
				const svg = renderStaticSvg(quote.spec, {
					stage: opts.stage ?? quote.spec.stages.length - 1,
					theme: opts.theme,
					width: opts.width,
				});
				writeOutput(opts.out, `${svg}\n`, "Rendered");
			} else if (format === "json") {
				writeOutput(
					opts.out,
					`${JSON.stringify(quote, null, 2)}\n`,
					"Generated",
				);
			} else if (format === "yaml") {
				writeOutput(opts.out, architectureToYaml(quote), "Generated");
			} else {
				writeOutput(opts.out, formatQuoteMarkdown(quote), "Generated");
			}
			return;
		}

		const source =
			opts.input === "-"
				? readFileSync(0, "utf8")
				: readFileSync(resolve(process.cwd(), opts.input), "utf8");

		if (opts.command === "from-compose") {
			const format = inferComposeFormat(opts);
			const composeOpts = {
				title: opts.title,
				subtitle: opts.subtitle,
				theme: opts.theme,
				includeZones: opts.includeZones,
				includeStages: opts.includeStages,
			};

			if (format === "svg") {
				const spec = fromDockerCompose(source, composeOpts);
				const svg = renderStaticSvg(spec, {
					stage: opts.stage,
					theme: opts.theme,
					width: opts.width,
				});
				writeOutput(opts.out, `${svg}\n`, "Rendered");
			} else if (format === "json") {
				const spec = fromDockerCompose(source, composeOpts);
				writeOutput(
					opts.out,
					`${JSON.stringify(spec, null, 2)}\n`,
					"Generated",
				);
			} else {
				const yamlText = fromDockerComposeToYaml(source, composeOpts);
				writeOutput(
					opts.out,
					yamlText.endsWith("\n") ? yamlText : `${yamlText}\n`,
					"Generated",
				);
			}
			return;
		}

		const svg = renderStaticSvg(source, {
			stage: opts.stage,
			theme: opts.theme,
			width: opts.width,
		});
		writeOutput(opts.out, `${svg}\n`, "Rendered");
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		process.stderr.write(`axon error: ${message}\n`);
		process.exitCode = 1;
	}
}

main();
