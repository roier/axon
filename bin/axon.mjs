#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderStaticSvg } from "../dist/renderStaticSvg.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const VALID_THEMES = new Set(["light", "dark", "print"]);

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
		`@roier/axon v${version} — Declarative Isometric Architecture SVG Exporter

Usage:
  axon render <spec.yaml|spec.json|-> [options]

Options:
  -o, --out <file>             Write standalone SVG to file (defaults to stdout)
  -s, --stage <id|index>       Stage ID or 0-based stage index (default: 0)
  -t, --theme <light|dark|print>
                               Surface theme preset (overrides spec.theme)
  -w, --width <px>             Output SVG width in pixels (height scales proportionally)
  -h, --help                   Show this help message
  -v, --version                Print CLI version

Examples:
  npx @roier/axon render examples/headless-migration.yaml --out diagram.svg
  npx @roier/axon render architecture.yaml --stage headless-ssr --theme dark --width 1200 --out hero.svg
  cat spec.json | npx @roier/axon render - --theme print > print.svg
`,
	);
}

function parseArgs(argv) {
	const opts = {
		command: null,
		input: null,
		out: null,
		stage: undefined,
		theme: undefined,
		width: undefined,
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
	} else {
		opts.command = "render";
		opts.input = positional[0];
		if (positional.length > 1) {
			throw new Error(
				`Unknown command or extra argument "${positional[1]}". Use "axon render <spec.yaml>".`,
			);
		}
	}

	return opts;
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
			throw new Error(
				'Missing input spec file. Usage: axon render <spec.yaml|spec.json> [--out diagram.svg]',
			);
		}

		const source =
			opts.input === "-"
				? readFileSync(0, "utf8")
				: readFileSync(resolve(process.cwd(), opts.input), "utf8");

		const svg = renderStaticSvg(source, {
			stage: opts.stage,
			theme: opts.theme,
			width: opts.width,
		});

		if (opts.out) {
			const outPath = resolve(process.cwd(), opts.out);
			mkdirSync(dirname(outPath), { recursive: true });
			writeFileSync(outPath, `${svg}\n`, "utf8");
			process.stderr.write(`Rendered ${outPath}\n`);
		} else {
			process.stdout.write(`${svg}\n`);
		}
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		process.stderr.write(`axon error: ${message}\n`);
		process.exitCode = 1;
	}
}

main();
