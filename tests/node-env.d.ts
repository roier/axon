declare module "node:fs" {
	export function existsSync(path: string): boolean;
	export function mkdtempSync(prefix: string): string;
	export function readFileSync(path: string, encoding: "utf8"): string;
	export function rmSync(
		path: string,
		options?: { recursive?: boolean; force?: boolean },
	): void;
	export function statSync(path: string): { readonly size: number };
}

declare module "node:path" {
	export function join(...paths: string[]): string;
	export function resolve(...paths: string[]): string;
}

declare module "node:os" {
	export function tmpdir(): string;
}

declare module "node:child_process" {
	export function execFileSync(
		file: string,
		args: readonly string[],
		options: { cwd?: string; encoding: "utf8" },
	): string;
}

declare const process: {
	readonly execPath: string;
};

interface ImportMeta {
	readonly dirname: string;
}
