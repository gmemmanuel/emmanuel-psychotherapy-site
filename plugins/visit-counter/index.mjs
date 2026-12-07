// Visit Counter: this site's own analytics plugin for EmDash. Runtime entry.
//
// Access it asks EmDash for: one capability, "hooks.page-fragments:register", so it can
// add its small script to public pages. Nothing else: no content access, no email, no
// outside network, no user list, no media. Its storage is its own two tables of counts.
//
// Routes (mounted under /_emdash/api/plugins/visit-counter/):
//   POST hit    public; the page script's beacon. Body is a short JSON string. Counted only on
//               the live domain (and localhost); skipped for anyone signed in to the
//               editor, bots, automated browsers and cloud server networks. On a preview host
//               it stores nothing and answers whether the hit would have counted.
//   POST stats  admin only (plugins:read); returns the summed counts for a date range.
// MCP tool: visit-counter__site_stats, which calls "stats". It is off until the admin
// turns on MCP tools for this plugin, and the assistant needs the plugin's MCP scope.

import { definePlugin } from "emdash";
import { z } from "zod";

import { clientScript } from "./client.mjs";
import { CAPABILITIES, PLUGIN_ID, STORAGE, VERSION, isCountedHost, isExcludedPath, parseEvent, rangeOf, record, skipReason, summarize } from "./core.mjs";

const ENDPOINT = `/_emdash/api/plugins/${PLUGIN_ID}/hit`;
const DAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const StatsInput = z.object({
	days: z.number().int().min(1).max(366).optional().describe("Number of days ending today. Default 30."),
	from: DAY.optional().describe("First day, YYYY-MM-DD, in America/New_York."),
	to: DAY.optional().describe("Last day, YYYY-MM-DD. Default today."),
	top: z.number().int().min(1).max(100).optional().describe("How many rows per list. Default 15."),
});

export function createPlugin() {
	return definePlugin({
		id: PLUGIN_ID,
		version: VERSION,
		capabilities: [...CAPABILITIES],
		storage: STORAGE,
		hooks: {
			"page:fragments": async (event) => {
				if (isExcludedPath(event.page.path ?? "/")) return null;
				return { kind: "inline-script", placement: "body:end", key: PLUGIN_ID, code: clientScript(ENDPOINT) };
			},
		},
		routes: {
			hit: {
				public: true,
				methods: ["POST"],
				request: { body: "text", maxBytes: 1024 },
				handler: async (ctx) => {
					const meta = ctx.requestMeta ?? {};
					const headers = ctx.request?.headers;
					const header = (name) => headers?.get(name) ?? "";
					let url;
					try {
						url = new URL(ctx.request.url);
					} catch {
						return { ok: true };
					}
					const counted = isCountedHost(url.hostname);
					const event = parseEvent(ctx.input);
					const reason =
						!event || isExcludedPath(event.path)
							? "not a counted page"
							: skipReason({
									signedIn: Boolean(ctx.user),
									userAgent: meta.userAgent ?? "",
									secChUa: header("sec-ch-ua"),
									origin: header("origin"),
									host: url.host,
									secFetchSite: header("sec-fetch-site"),
									acceptLanguage: header("accept-language"),
									network: ctx.request?.cf?.asOrganization ?? "",
								});
					// On a preview host nothing is stored; the answer says what would have happened,
					// so the counter can still be tested there (see the Network tab in the browser).
					if (!counted) return { ok: true, counted: false, wouldCount: !reason, reason: reason ?? "preview host, nothing stored" };
					if (reason) return { ok: true };
					try {
						await record(ctx, event, {
							ip: meta.ip ?? null,
							userAgent: meta.userAgent ?? "",
							country: meta.geo?.country ?? null,
						});
					} catch (error) {
						ctx.log.warn("visit-counter: could not record a hit", { message: String(error?.message ?? error) });
					}
					return { ok: true };
				},
			},
			stats: {
				permission: "plugins:read",
				input: StatsInput,
				handler: async (ctx) => {
					const input = ctx.input ?? {};
					const { from, to } = rangeOf(input);
					return summarize(ctx.storage.counts, from, to, input.top ?? 15);
				},
			},
		},
		mcp: {
			tools: {
				site_stats: {
					description:
						"Visits to emmanuelpsychotherapy.com (Emmanuel Psychotherapy, Erin Emmanuel's therapy practice) for a date range: page views, unique visitors and visits per day, activity by hour (New York time), top pages, where visitors came from, campaign tags, countries, device types, browsers, operating systems, clicked links and buttons, page sections viewed, entry and exit pages, page-to-page steps, whole visit paths, pages per visit and visit length. Visits are linked within one day only. Counts only; no personal data.",
					route: "stats",
					input: StatsInput,
				},
			},
		},
	});
}
