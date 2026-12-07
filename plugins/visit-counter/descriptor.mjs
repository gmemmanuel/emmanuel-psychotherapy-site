// Visit Counter: the descriptor that astro.config.mjs passes to emdash({ plugins }).
// Kept apart from index.mjs so the Astro config does not load EmDash runtime code.

import { fileURLToPath } from "node:url";

import { CAPABILITIES, PLUGIN_ID, VERSION } from "./core.mjs";

export function visitCounter() {
	return {
		id: PLUGIN_ID,
		displayName: "Visit Counter",
		description: "This site's own cookie-free visit counts. Stores daily and hourly totals and same-day visit paths, never IP addresses. Counts only the live site, and skips signed-in editors and bots.",
		version: VERSION,
		format: "native",
		entrypoint: fileURLToPath(new URL("./index.mjs", import.meta.url)),
		capabilities: [...CAPABILITIES],
		storage: {
			counts: { indexes: ["day", "kind"] },
			seen: { indexes: ["day"] },
		},
	};
}
