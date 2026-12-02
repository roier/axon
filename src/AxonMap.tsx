import { AxonMapWithParser, RISOGRAPH_PALETTES } from "./AxonMapCore.js";
import { parseAxonSpec } from "./parser.js";
import type { AxonMapProps } from "./types.js";

/**
 * Interactive Risograph isometric architecture diagram renderer.
 * Accepts either a parsed `AxonSpec` object or raw YAML/JSON string.
 */
export function AxonMap(props: AxonMapProps) {
	return <AxonMapWithParser {...props} parseSpec={parseAxonSpec} />;
}

export { RISOGRAPH_PALETTES };
