import { execFile } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { build } from "esbuild";

const execFileAsync = promisify(execFile);

const rootDir = resolve(import.meta.dirname, "..");
const distDir = resolve(rootDir, "dist");
const tsgoBin = resolve(
	rootDir,
	"node_modules",
	".bin",
	process.platform === "win32" ? "tsgo.cmd" : "tsgo",
);

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

// Run all 3 esbuild bundles, CSS copy, and native tsgo .d.ts emission in parallel (zero npx overhead)
copyFileSync(resolve(rootDir, "src/axon.css"), resolve(distDir, "axon.css"));

await Promise.all([
	// 1. Bundle full ESM library (yaml bundled in, React externalized as peerDependency)
	build({
		entryPoints: [resolve(rootDir, "src/index.ts")],
		outfile: resolve(distDir, "index.mjs"),
		bundle: true,
		format: "esm",
		platform: "neutral",
		target: "es2022",
		jsx: "automatic",
		external: ["react", "react-dom", "react/jsx-runtime"],
		sourcemap: true,
		minify: false,
	}),

	// 2. Bundle tree-shaken core ESM library (ZERO yaml parser, React externalized)
	build({
		entryPoints: [resolve(rootDir, "src/core.ts")],
		outfile: resolve(distDir, "core.mjs"),
		bundle: true,
		format: "esm",
		platform: "neutral",
		target: "es2022",
		jsx: "automatic",
		external: ["react", "react-dom", "react/jsx-runtime"],
		sourcemap: true,
		minify: false,
		minifySyntax: true,
	}),

	// 3. Bundle standalone static SVG renderer for Node & CLI (ZERO React dependency)
	build({
		entryPoints: [resolve(rootDir, "src/renderStaticSvg.ts")],
		outfile: resolve(distDir, "renderStaticSvg.mjs"),
		bundle: true,
		format: "esm",
		platform: "neutral",
		target: "es2022",
		sourcemap: true,
		minify: false,
	}),

	// 4. Bundle standalone Docker Compose extractor for Node & CLI (ZERO React dependency)
	build({
		entryPoints: [resolve(rootDir, "src/compose.ts")],
		outfile: resolve(distDir, "compose.mjs"),
		bundle: true,
		format: "esm",
		platform: "neutral",
		target: "es2022",
		sourcemap: true,
		minify: false,
	}),

	// 5. Bundle standalone vendor-neutral Infrastructure Architect & Quoter (ZERO React, ZERO yaml)
	build({
		entryPoints: [resolve(rootDir, "src/architect.ts")],
		outfile: resolve(distDir, "architect.mjs"),
		bundle: true,
		format: "esm",
		platform: "neutral",
		target: "es2022",
		sourcemap: true,
		minify: false,
	}),

	// 6. Bundle standalone live telemetry controller & API connectors (ZERO React, ZERO yaml)
	build({
		entryPoints: [resolve(rootDir, "src/live.ts")],
		outfile: resolve(distDir, "live.mjs"),
		bundle: true,
		format: "esm",
		platform: "neutral",
		target: "es2022",
		sourcemap: true,
		minify: false,
	}),

	// 7. Bundle standalone racing benchmark comparison component (ZERO yaml, React externalized)
	build({
		entryPoints: [resolve(rootDir, "src/benchmarkEntry.ts")],
		outfile: resolve(distDir, "benchmark.mjs"),
		bundle: true,
		format: "esm",
		platform: "neutral",
		target: "es2022",
		jsx: "automatic",
		external: ["react", "react-dom", "react/jsx-runtime"],
		sourcemap: true,
		minify: false,
	}),

	// 8. Emit TypeScript declarations directly via native tsgo (no npx wrapper)
	execFileAsync(
		tsgoBin,
		["--emitDeclarationOnly", "--declaration", "--declarationDir", distDir],
		{ cwd: rootDir },
	).then(({ stdout, stderr }) => {
		if (stdout) process.stdout.write(stdout);
		if (stderr) process.stderr.write(stderr);
	}),
]);

const jsSize = (statSync(resolve(distDir, "index.mjs")).size / 1024).toFixed(1);
const coreSize = (statSync(resolve(distDir, "core.mjs")).size / 1024).toFixed(1);
const svgSize = (
	statSync(resolve(distDir, "renderStaticSvg.mjs")).size / 1024
).toFixed(1);
const composeSize = (
	statSync(resolve(distDir, "compose.mjs")).size / 1024
).toFixed(1);
const architectSize = (
	statSync(resolve(distDir, "architect.mjs")).size / 1024
).toFixed(1);
const liveSize = (statSync(resolve(distDir, "live.mjs")).size / 1024).toFixed(1);
const benchmarkSize = (
	statSync(resolve(distDir, "benchmark.mjs")).size / 1024
).toFixed(1);
const cssSize = (statSync(resolve(distDir, "axon.css")).size / 1024).toFixed(1);
console.log(
	`Built @roier/axon -> dist/index.mjs (${jsSize} KiB), dist/core.mjs (${coreSize} KiB), dist/benchmark.mjs (${benchmarkSize} KiB), dist/renderStaticSvg.mjs (${svgSize} KiB), dist/compose.mjs (${composeSize} KiB), dist/architect.mjs (${architectSize} KiB), dist/live.mjs (${liveSize} KiB), dist/axon.css (${cssSize} KiB)`,
);
