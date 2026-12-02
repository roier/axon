import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "esbuild";

const rootDir = resolve(import.meta.dirname, "..");
const distDir = resolve(rootDir, "dist");

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

// 1. Bundle ESM library (yaml bundled in, React externalized as peerDependency)
await build({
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
});

// 2. Copy standalone CSS stylesheet
copyFileSync(resolve(rootDir, "src/axon.css"), resolve(distDir, "axon.css"));

// 3. Emit TypeScript declarations
execSync("npx tsc --emitDeclarationOnly --declaration --declarationDir dist", {
	cwd: rootDir,
	stdio: "inherit",
});

const jsSize = (statSync(resolve(distDir, "index.mjs")).size / 1024).toFixed(1);
const cssSize = (statSync(resolve(distDir, "axon.css")).size / 1024).toFixed(1);
console.log(`Built @roier/axon -> dist/index.mjs (${jsSize} KiB), dist/axon.css (${cssSize} KiB), dist/index.d.ts`);
