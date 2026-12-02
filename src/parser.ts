import { parse as parseYaml } from "yaml";
import type { AxonParseResult, AxonSpec } from "./types.js";
import { validateAxonSpec } from "./validate.js";

/**
 * Parses and validates an Axon specification from a YAML string, JSON string,
 * or pre-constructed `AxonSpec` object. Returns human-readable validation errors
 * tailored for interactive editors and live playgrounds.
 */
export function parseAxonSpec(input: string | AxonSpec): AxonParseResult {
	let raw: unknown;

	if (typeof input === "string") {
		const trimmed = input.trim();
		if (trimmed.length === 0) {
			return { error: "Specification input is empty. Provide YAML or JSON." };
		}

		if (trimmed.startsWith("{")) {
			try {
				raw = JSON.parse(trimmed);
			} catch (err) {
				const message =
					err instanceof Error ? err.message : "Invalid JSON syntax";
				return { error: `JSON parse error: ${message}` };
			}
		} else {
			try {
				raw = parseYaml(trimmed);
			} catch (err) {
				const message =
					err instanceof Error ? err.message : "Invalid YAML syntax";
				return { error: `YAML parse error: ${message}` };
			}
		}
	} else {
		raw = input;
	}

	return validateAxonSpec(raw);
}
