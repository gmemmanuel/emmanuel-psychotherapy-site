// Visit Counter: the logic, kept free of EmDash imports so it can be tested with plain Node.
//
// What it stores: daily counts only. One row per day per thing counted, for example
// "2026-12-01 | page | /about/ | 14", plus counts by hour of the day. No IP address, no
// cookie, no device ID, no full user agent and no full referrer URL is ever written.
// Browser and operating system are kept only as a family name ("Safari", "iOS").
//
// Unique visitors: each day gets a fresh random salt. A visitor is hashed from that salt,
// their IP and their browser string. Only the hash is kept, and only for the current day.
// Yesterday's salt is deleted, so a hash cannot be turned back into an IP or linked to
// the same person on another day. This is the method Plausible documents.
//
// Visit paths: the same daily hash carries the current visit's pages in order (at most
// eight), its start time and its last page, so the counts can show entry pages, exit
// pages, page-to-page steps, whole paths, pages per visit and visit length. A visit ends
// after 30 minutes without a page view. These per-visitor rows are deleted with the salt.

export const PLUGIN_ID = "visit-counter";
export const VERSION = "0.3.0";

/** The only EmDash permission this plugin asks for: adding its script to public pages. */
export const CAPABILITIES = ["hooks.page-fragments:register"];

/** Its own tables. counts: one row per day per thing counted. seen: today's visitor hashes and their current visit only. */
export const STORAGE = {
	counts: { indexes: ["day", "kind", ["kind", "day"]] },
	seen: { indexes: ["day"] },
};
// TODO-SITE: the client's time zone.
export const TIME_ZONE = "America/New_York";

/** Paths that are never counted: the EmDash admin and its API. TODO-SITE: add private paths. */
export const EXCLUDED_PREFIXES = ["/_emdash"];

const BOT_UA =
	/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|curl|wget|python|httpclient|okhttp|go-http|java\/|monitor|uptime|scan|fetch/i;

/** Hosts whose visits are counted: the live site, plus local development. Any other host
 * (a preview build on workers.dev) gets a dry run: the hit is checked but nothing is stored. */
// TODO-SITE: the live domain and its www. Set before the first deploy.
export const COUNTED_HOSTS = ["example.com", "www.example.com", "localhost", "127.0.0.1"];

/** Networks of cloud server providers. Real visitors browse from home, office and phone
 * networks; visits from these are scripts and automated browsers. Matched against the
 * network name Cloudflare attaches to the request, which is never stored. Cloudflare,
 * Akamai and Fastly are left out on purpose: iCloud Private Relay and WARP use them. */
const CLOUD_NETWORK =
	/amazon|google cloud|google llc|microsoft|digitalocean|linode|hetzner|ovh|oracle|alibaba|tencent|vultr|choopa|constant company|scaleway|contabo|leaseweb|m247/i;

export function isCountedHost(hostname = "") {
	return COUNTED_HOSTS.includes(String(hostname).toLowerCase());
}

export function isCloudNetwork(name = "") {
	return Boolean(name) && !/fiber/i.test(name) && CLOUD_NETWORK.test(name);
}

/**
 * Why a hit should not be counted, or null if it should. Checked in this order:
 * someone signed in to the EmDash editor, a bot or automated browser, a request that
 * did not come from a page on this site, a cloud server network. The host is checked
 * separately so a preview can still report what would have happened.
 */
export function skipReason({ signedIn, userAgent, secChUa, origin, host, secFetchSite, acceptLanguage, network } = {}) {
	if (signedIn) return "signed in to the editor";
	if (isBot(userAgent) || /headless/i.test(secChUa ?? "")) return "bot or automated browser";
	let originHost = "";
	try {
		originHost = origin ? new URL(origin).host : "";
	} catch {}
	if (!originHost || originHost !== host) return "not sent from a page on this site";
	if (secFetchSite && secFetchSite !== "same-origin") return "not sent from a page on this site";
	if (!acceptLanguage) return "bot or automated browser";
	if (isCloudNetwork(network)) return "cloud server network";
	return null;
}

const KIND = new Set(["pv", "click", "section"]);
const MAX_KEY = 160;
export const VISIT_GAP_MS = 30 * 60 * 1000;
export const MAX_PATH_STEPS = 8;
export const DEPTH_BUCKETS = ["1", "2", "3", "4", "5", "6", "7", "8+"];
export const DURATION_BUCKETS = ["one page", "under 30s", "30s to 1m", "1 to 3m", "3 to 10m", "10m or more"];

export function dayKey(date = new Date(), timeZone = TIME_ZONE) {
	// en-CA formats as YYYY-MM-DD.
	return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Hour of the day, "00" to "23", in the site's time zone. */
export function hourKey(date = new Date(), timeZone = TIME_ZONE) {
	const h = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(date);
	return h.padStart(2, "0").slice(-2);
}

export function addDays(day, n) {
	const d = new Date(`${day}T12:00:00Z`);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
}

export function isBot(userAgent) {
	return !userAgent || BOT_UA.test(userAgent);
}

export function deviceOf(userAgent = "") {
	if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(userAgent)) return "tablet";
	if (/Mobi|Android|iPhone|iPod|Opera Mini|IEMobile/i.test(userAgent)) return "mobile";
	return "desktop";
}

/** Browser family only, never a version. Order matters: Edge and Opera also say "Chrome". */
export function browserOf(userAgent = "") {
	if (/Edg(e|A|iOS)?\//.test(userAgent)) return "Edge";
	if (/OPR\/|Opera/.test(userAgent)) return "Opera";
	if (/SamsungBrowser/.test(userAgent)) return "Samsung Internet";
	if (/Firefox\/|FxiOS/.test(userAgent)) return "Firefox";
	if (/CriOS|Chrome\/|Chromium/.test(userAgent)) return "Chrome";
	if (/Safari\//.test(userAgent)) return "Safari";
	return "Other";
}

/** Operating system family only, never a version. */
export function osOf(userAgent = "") {
	if (/iPad/.test(userAgent)) return "iPadOS";
	if (/iPhone|iPod/.test(userAgent)) return "iOS";
	if (/Android/.test(userAgent)) return "Android";
	if (/CrOS/.test(userAgent)) return "ChromeOS";
	if (/Windows/.test(userAgent)) return "Windows";
	if (/Macintosh|Mac OS X/.test(userAgent)) return "macOS";
	if (/Linux/.test(userAgent)) return "Linux";
	return "Other";
}

export function depthBucket(steps) {
	return steps >= 8 ? "8+" : String(Math.max(1, steps));
}

export function durationBucket(ms, steps) {
	if (steps <= 1) return "one page";
	const s = ms / 1000;
	if (s < 30) return "under 30s";
	if (s < 60) return "30s to 1m";
	if (s < 180) return "1 to 3m";
	if (s < 600) return "3 to 10m";
	return "10m or more";
}

export function isExcludedPath(path) {
	return EXCLUDED_PREFIXES.some((p) => path === p || path.startsWith(p.endsWith("/") ? p : `${p}/`));
}

const SOURCES = [
	[/(^|\.)google\./, "Google"],
	[/(^|\.)bing\.com$/, "Bing"],
	[/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
	[/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"],
	[/(^|\.)(t\.co|twitter\.com|x\.com)$/, "X"],
	[/(^|\.)(facebook\.com|fb\.me|instagram\.com)$/, "Meta"],
	[/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, "ChatGPT"],
	[/(^|\.)claude\.ai$/, "Claude"],
	[/(^|\.)perplexity\.ai$/, "Perplexity"],
	[/(^|\.)github\.com$/, "GitHub"],
	[/(^|\.)(mail\.google\.com|outlook\.live\.com|outlook\.office\.com)$/, "Email"],
];

/** Where a visit came from: a campaign tag, a known site's name, a bare hostname, or Direct. */
export function sourceOf(referrerHost, campaign) {
	const tag = clean(campaign, 40).toLowerCase();
	if (tag) return `tag: ${tag}`;
	const host = clean(referrerHost, 100).toLowerCase().replace(/^www\./, "");
	if (!host) return "Direct";
	for (const [re, name] of SOURCES) if (re.test(host)) return name;
	return host;
}

/** Full campaign tag as "source / medium / campaign", or "" when the link had no tags. */
export function campaignOf(source, medium, name) {
	const parts = [source, medium, name].map((v) => clean(v, 40).toLowerCase());
	if (!parts.some(Boolean)) return "";
	return parts.map((v) => v || "-").join(" / ");
}

/** Strips control characters and caps length so nothing odd ends up in a key. */
export function clean(value, max = MAX_KEY) {
	if (typeof value !== "string") return "";
	return value.replace(/[\u0000-\u001f\u007f|]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export function cleanPath(value) {
	if (typeof value !== "string" || !value.startsWith("/")) return "";
	const path = value.split(/[?#]/)[0];
	return clean(path, MAX_KEY);
}

/**
 * Parses the beacon body. Returns null for anything that is not a well-formed event.
 * Body shape: {t:"pv"|"click"|"section", p:"/path/", r?:"referrer.host", s?:"utm_source",
 *              m?:"utm_medium", c?:"utm_campaign", l?:"label"}
 */
export function parseEvent(text) {
	if (typeof text !== "string" || text.length > 1024) return null;
	let body;
	try {
		body = JSON.parse(text);
	} catch {
		return null;
	}
	if (!body || typeof body !== "object" || !KIND.has(body.t)) return null;
	const path = cleanPath(body.p);
	if (!path) return null;
	if (body.t === "pv")
		return { type: "pv", path, referrer: clean(body.r, 100), campaign: clean(body.s, 40), medium: clean(body.m, 40), campaignName: clean(body.c, 40) };
	const label = clean(body.l, 100);
	if (!label) return null;
	return { type: body.t, path, label };
}

export async function sha256Hex(text) {
	const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
	return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomSalt() {
	const bytes = crypto.getRandomValues(new Uint8Array(32));
	return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Adds 1 to a daily counter row, creating it if it does not exist yet. Safe under concurrent requests. */
export async function bump(counts, day, kind, key) {
	const id = `${day}|${kind}|${key}`;
	const inc = { where: {}, delta: { n: { inc: 1 } } };
	if ((await counts.updateIf(id, inc)).applied) return;
	if ((await counts.compareAndSet(id, null, { day, kind, key, n: 1 })).applied) return;
	await counts.updateIf(id, inc);
}

/** Takes 1 off a daily counter row, never below zero. Used when a visit's path or exit page moves on. */
export async function unbump(counts, day, kind, key) {
	await counts.updateIf(`${day}|${kind}|${key}`, { where: { n: { gte: 1 } }, delta: { n: { dec: 1 } } });
}

/**
 * Today's salt. Created on the first visit of the day; older salts and older visitor
 * hashes are deleted at the same moment.
 */
export async function todaysSalt(kv, seen, day) {
	const key = `state:salt:${day}`;
	const existing = await kv.get(key);
	if (existing) return existing;
	const fresh = randomSalt();
	const created = await kv.compareAndSet(key, null, fresh);
	if (!created.applied) return (await kv.get(key)) ?? fresh;
	for (const item of await kv.list("state:salt:")) if (item.key !== key) await kv.delete(item.key);
	await purgeSeen(seen, day);
	return fresh;
}

export async function purgeSeen(seen, today) {
	for (let i = 0; i < 50; i++) {
		const page = await seen.query({ where: { day: { lt: today } }, limit: 100 });
		if (!page.items.length) return;
		await seen.deleteMany(page.items.map((x) => x.id));
		if (!page.hasMore) return;
	}
}

/**
 * Records one beacon. `meta` comes from EmDash's request metadata. The IP is used only
 * inside the hash for today's unique-visitor check and is never written anywhere.
 */
export async function record({ storage, kv }, event, meta, now = new Date()) {
	const day = dayKey(now);
	const hour = hourKey(now);
	const { counts, seen } = storage;
	if (event.type === "click") {
		await bump(counts, day, "hour-clicks", hour);
		return bump(counts, day, "click", `${event.path} | ${event.label}`);
	}
	if (event.type === "section") return bump(counts, day, "section", `${event.path} | ${event.label}`);

	const ua = meta.userAgent ?? "";
	await bump(counts, day, "views", "all");
	await bump(counts, day, "hour-views", hour);
	await bump(counts, day, "page", event.path);
	await bump(counts, day, "source", sourceOf(event.referrer, event.campaign));
	const campaign = campaignOf(event.campaign, event.medium, event.campaignName);
	if (campaign) await bump(counts, day, "campaign", campaign);
	await bump(counts, day, "device", deviceOf(ua));
	await bump(counts, day, "browser", browserOf(ua));
	await bump(counts, day, "os", osOf(ua));
	if (meta.country) await bump(counts, day, "country", clean(meta.country, 8).toUpperCase());

	if (meta.ip) {
		const salt = await todaysSalt(kv, seen, day);
		const visitor = (await sha256Hex(`${salt}|${meta.ip}|${ua}`)).slice(0, 24);
		const id = `${day}|${visitor}`;
		const at = now.getTime();
		const fresh = { day, start: at, last: at, page: event.path, steps: 1, path: event.path };
		const created = await seen.compareAndSet(id, null, fresh);
		if (created.applied) {
			await bump(counts, day, "visitors", "all");
			return startVisit(counts, day, hour, fresh);
		}
		const visit = await seen.get(id);
		if (!visit || typeof visit.last !== "number" || at - visit.last > VISIT_GAP_MS) {
			await seen.put(id, fresh);
			return startVisit(counts, day, hour, fresh);
		}
		await continueVisit(seen, counts, day, id, visit, event.path, at);
	}
}

async function startVisit(counts, day, hour, visit) {
	await bump(counts, day, "visits", "all");
	await bump(counts, day, "hour-visits", hour);
	await bump(counts, day, "entry", visit.page);
	await bump(counts, day, "exit", visit.page);
	await bump(counts, day, "journey", visit.path);
	await bump(counts, day, "depth", depthBucket(1));
	await bump(counts, day, "duration", durationBucket(0, 1));
}

/** Moves a visit on by one page: the old path, exit page, depth and length lose a count and the new ones gain it. */
async function continueVisit(seen, counts, day, id, visit, page, at) {
	if (page === visit.page) {
		await seen.put(id, { ...visit, last: at });
		return;
	}
	const steps = visit.steps + 1;
	// Paths keep their first eight pages; a longer visit ends in " > ...".
	let path = `${visit.path} > ${page}`;
	if (visit.steps >= MAX_PATH_STEPS) path = visit.path.endsWith(" > ...") ? visit.path : `${visit.path} > ...`;
	const next = { ...visit, last: at, page, steps, path };
	await seen.put(id, next);

	await bump(counts, day, "step", `${visit.page} > ${page}`);
	await unbump(counts, day, "exit", visit.page);
	await bump(counts, day, "exit", page);
	if (next.path !== visit.path) {
		await unbump(counts, day, "journey", visit.path);
		await bump(counts, day, "journey", next.path);
	}
	const oldDepth = depthBucket(visit.steps);
	const newDepth = depthBucket(steps);
	if (oldDepth !== newDepth) {
		await unbump(counts, day, "depth", oldDepth);
		await bump(counts, day, "depth", newDepth);
	}
	const oldLen = durationBucket(visit.last - visit.start, visit.steps);
	const newLen = durationBucket(at - visit.start, steps);
	if (oldLen !== newLen) {
		await unbump(counts, day, "duration", oldLen);
		await bump(counts, day, "duration", newLen);
	}
}

const LISTS = {
	page: "pages",
	source: "sources",
	campaign: "campaigns",
	country: "countries",
	device: "devices",
	browser: "browsers",
	os: "operatingSystems",
	click: "clicks",
	section: "sections",
	entry: "entryPages",
	exit: "exitPages",
	step: "pageToPage",
	journey: "paths",
};
const HOURLY = { "hour-views": "views", "hour-visits": "visits", "hour-clicks": "clicks" };

/** Reads every counter row between two days (inclusive) and adds them up. */
export async function summarize(counts, from, to, top = 15) {
	const totals = { views: 0, visitors: 0, visits: 0, clicks: 0, sectionViews: 0 };
	const daily = new Map();
	const groups = Object.fromEntries(Object.keys(LISTS).map((k) => [k, new Map()]));
	const depth = new Map(DEPTH_BUCKETS.map((k) => [k, 0]));
	const duration = new Map(DURATION_BUCKETS.map((k) => [k, 0]));
	const hours = Array.from({ length: 24 }, (_, h) => ({ hour: String(h).padStart(2, "0"), views: 0, visits: 0, clicks: 0 }));
	let cursor;
	for (let i = 0; i < 400; i++) {
		const page = await counts.query({ where: { day: { gte: from, lte: to } }, limit: 100, cursor });
		for (const { data } of page.items) {
			const n = Number(data.n) || 0;
			if (n <= 0) continue;
			if (data.kind === "views" || data.kind === "visitors" || data.kind === "visits") {
				totals[data.kind] += n;
				const d = daily.get(data.day) ?? { day: data.day, views: 0, visitors: 0, visits: 0 };
				d[data.kind] += n;
				daily.set(data.day, d);
				continue;
			}
			if (HOURLY[data.kind]) {
				const h = hours[Number(data.key)];
				if (h) h[HOURLY[data.kind]] += n;
				continue;
			}
			if (data.kind === "depth" && depth.has(data.key)) depth.set(data.key, depth.get(data.key) + n);
			if (data.kind === "duration" && duration.has(data.key)) duration.set(data.key, duration.get(data.key) + n);
			if (data.kind === "click") totals.clicks += n;
			if (data.kind === "section") totals.sectionViews += n;
			const group = groups[data.kind];
			if (group) group.set(data.key, (group.get(data.key) ?? 0) + n);
		}
		if (!page.hasMore || !page.cursor) break;
		cursor = page.cursor;
	}
	const ranked = (m) =>
		[...m.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, top)
			.map(([name, count]) => ({ name, count }));
	const ordered = (m) => [...m.entries()].map(([name, count]) => ({ name, count }));
	const lists = Object.fromEntries(Object.entries(LISTS).map(([kind, name]) => [name, ranked(groups[kind])]));
	return {
		from,
		to,
		timeZone: TIME_ZONE,
		totals,
		daily: [...daily.values()].sort((a, b) => a.day.localeCompare(b.day)),
		hours,
		...lists,
		pagesPerVisit: ordered(depth),
		visitLength: ordered(duration),
	};
}

/** Resolves {days} or {from, to} into a date range ending today in the site's time zone. */
export function rangeOf({ days, from, to } = {}, now = new Date()) {
	const today = dayKey(now);
	const end = to && to <= today ? to : today;
	const start = from ?? addDays(end, -((days ?? 30) - 1));
	return { from: start <= end ? start : end, to: end };
}
