import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1 } from "@emdash-cms/cloudflare";
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";

import { visitCounter } from "./plugins/visit-counter/descriptor.mjs";

export default defineConfig({
	// TODO-SITE: the final domain.
	site: "https://example.com",
	output: "server",
	adapter: cloudflare(),
	trailingSlash: "ignore",
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			// No media library: images are static files in static/. For uploads in the editor,
			// turn on R2, add a MEDIA bucket to wrangler.jsonc and set storage: r2({ binding: "MEDIA" }).
			// Visit Counter's only EmDash permission is adding its script to public pages.
			plugins: [visitCounter()],
		}),
	],
	devToolbar: { enabled: false },
});
