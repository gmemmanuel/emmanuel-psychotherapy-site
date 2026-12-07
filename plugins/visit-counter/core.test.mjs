// Run with: node --test plugins/visit-counter/core.test.mjs   (no packages needed)
import assert from "node:assert/strict";
import { test } from "node:test";

import { clientScript } from "./client.mjs";
import { browserOf, campaignOf, dayKey, deviceOf, hourKey, isBot, isExcludedPath, osOf, parseEvent, rangeOf, record, sourceOf, summarize } from "./core.mjs";

// In-memory stand-ins for EmDash plugin storage and KV, with the same method shapes.
function fakeCollection() {
	const rows = new Map();
	const match = (data, where = {}) =>
		Object.entries(where).every(([k, v]) => {
			if (v && typeof v === "object") {
				if ("lt" in v && !(data[k] < v.lt)) return false;
				if ("gte" in v && !(data[k] >= v.gte)) return false;
				if ("lte" in v && !(data[k] <= v.lte)) return false;
				return true;
			}
			return data[k] === v;
		});
	return {
		rows,
		async get(id) {
			return rows.has(id) ? { ...rows.get(id) } : null;
		},
		async put(id, data) {
			rows.set(id, { ...data });
		},
		async updateIf(id, { where, delta }) {
			const row = rows.get(id);
			if (!row || !match(row, where)) return { applied: false };
			for (const [k, d] of Object.entries(delta ?? {})) row[k] = (row[k] ?? 0) + (d.inc ?? -d.dec);
			return { applied: true, data: row };
		},
		async compareAndSet(id, expected, data) {
			if (expected === null && rows.has(id)) return { applied: false };
			rows.set(id, { ...data });
			return { applied: true, revision: "1" };
		},
		async query({ where, limit = 50, cursor } = {}) {
			const all = [...rows.entries()].filter(([, d]) => match(d, where)).map(([id, data]) => ({ id, data }));
			const start = cursor ? Number(cursor) : 0;
			const items = all.slice(start, start + limit);
			const more = start + limit < all.length;
			return { items, hasMore: more, cursor: more ? String(start + limit) : undefined };
		},
		async deleteMany(ids) {
			ids.forEach((id) => rows.delete(id));
			return ids.length;
		},
	};
}
function fakeKv() {
	const m = new Map();
	return {
		m,
		async get(k) {
			return m.get(k) ?? null;
		},
		async compareAndSet(k, expected, v) {
			if (expected === null && m.has(k)) return { applied: false };
			m.set(k, v);
			return { applied: true, revision: "1" };
		},
		async list(prefix = "") {
			return [...m.entries()].filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value }));
		},
		async delete(k) {
			return m.delete(k);
		},
	};
}

const chrome = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/131 Safari/537.36";
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1";

test("parses only well-formed events", () => {
	assert.deepEqual(parseEvent('{"t":"pv","p":"/about/?x=1","r":"www.linkedin.com","s":""}'), {
		type: "pv",
		path: "/about/",
		referrer: "www.linkedin.com",
		campaign: "",
		medium: "",
		campaignName: "",
	});
	assert.equal(parseEvent("not json"), null);
	assert.equal(parseEvent('{"t":"pv","p":"https://evil.example/"}'), null);
	assert.equal(parseEvent('{"t":"click","p":"/"}'), null);
	assert.equal(parseEvent("x".repeat(2000)), null);
	assert.equal(parseEvent('{"t":"click","p":"/","l":"nav: Work | x"}').label, "nav: Work x");
});

test("classifies sources, devices, bots and excluded paths", () => {
	assert.equal(sourceOf("www.google.com", ""), "Google");
	assert.equal(sourceOf("lnkd.in", ""), "LinkedIn");
	assert.equal(sourceOf("chatgpt.com", ""), "ChatGPT");
	assert.equal(sourceOf("", ""), "Direct");
	assert.equal(sourceOf("example.org", "Newsletter"), "tag: newsletter");
	assert.equal(deviceOf(iphone), "mobile");
	assert.equal(deviceOf(chrome), "desktop");
	assert.ok(isBot("Googlebot/2.1"));
	assert.ok(isBot(""));
	assert.ok(!isBot(chrome));
	assert.ok(isExcludedPath("/_emdash/admin"));
	assert.ok(isExcludedPath("/_emdash/admin"));
	assert.ok(!isExcludedPath("/about/"));
	assert.ok(!isExcludedPath("/about/"));
});

test("records counts and unique visitors without storing an IP", async () => {
	const ctx = { storage: { counts: fakeCollection(), seen: fakeCollection() }, kv: fakeKv() };
	const now = new Date("2026-12-01T17:00:00Z");
	const pv = (p, r = "") => parseEvent(JSON.stringify({ t: "pv", p, r }));
	await record(ctx, pv("/", "www.google.com"), { ip: "203.0.113.9", userAgent: chrome, country: "US" }, now);
	await record(ctx, pv("/about/"), { ip: "203.0.113.9", userAgent: chrome, country: "US" }, now);
	await record(ctx, pv("/"), { ip: "198.51.100.4", userAgent: iphone, country: "CA" }, now);
	await record(ctx, parseEvent('{"t":"click","p":"/","l":"#contact: Email me (email)"}'), {}, now);
	await record(ctx, parseEvent('{"t":"section","p":"/","l":"#work"}'), {}, now);

	const everything = JSON.stringify([...ctx.storage.counts.rows, ...ctx.storage.seen.rows, ...ctx.kv.m.keys()]);
	assert.ok(!everything.includes("203.0.113.9") && !everything.includes("198.51.100.4"), "no IP stored");
	assert.ok(!everything.includes("Chrome/131"), "no user agent stored");

	const s = await summarize(ctx.storage.counts, "2026-12-01", "2026-12-01");
	assert.equal(s.totals.views, 3);
	assert.equal(s.totals.visitors, 2);
	assert.equal(s.totals.clicks, 1);
	assert.deepEqual(s.pages[0], { name: "/", count: 2 });
	assert.deepEqual(
		s.sources.map((x) => x.name).sort(),
		["Direct", "Google"],
	);
	assert.deepEqual(s.countries.map((x) => x.name).sort(), ["CA", "US"]);
	assert.equal(s.clicks[0].name, "/ | #contact: Email me (email)");
	assert.equal(s.sections[0].name, "/ | #work");
});

test("a new day gets a new salt and forgets yesterday's visitor hashes", async () => {
	const ctx = { storage: { counts: fakeCollection(), seen: fakeCollection() }, kv: fakeKv() };
	const meta = { ip: "203.0.113.9", userAgent: chrome };
	const pv = parseEvent('{"t":"pv","p":"/"}');
	await record(ctx, pv, meta, new Date("2026-12-01T17:00:00Z"));
	const firstSalt = [...ctx.kv.m.keys()];
	await record(ctx, pv, meta, new Date("2026-12-02T17:00:00Z"));
	assert.notDeepEqual([...ctx.kv.m.keys()], firstSalt);
	assert.equal(ctx.kv.m.size, 1, "only today's salt remains");
	assert.ok([...ctx.storage.seen.rows.keys()].every((k) => k.startsWith("2026-12-02|")));
	const s = await summarize(ctx.storage.counts, "2026-12-01", "2026-12-02");
	assert.equal(s.totals.visitors, 2, "same person counts once per day");
	assert.equal(s.daily.length, 2);
});

test("ranges and day keys use New York time", () => {
	assert.equal(dayKey(new Date("2026-12-02T03:00:00Z")), "2026-12-01");
	assert.deepEqual(rangeOf({ days: 7 }, new Date("2026-12-01T17:00:00Z")), { from: "2026-11-25", to: "2026-12-01" });
});

test("the page script is valid JavaScript and sets nothing on the device", () => {
	const code = clientScript("/_emdash/api/plugins/visit-counter/hit");
	assert.doesNotThrow(() => new Function(code));
	assert.ok(!/cookie|localStorage|sessionStorage/.test(code));
});

test("browser and OS are kept as families only", () => {
	assert.equal(browserOf(chrome), "Chrome");
	assert.equal(osOf(chrome), "macOS");
	assert.equal(browserOf(iphone), "Safari");
	assert.equal(osOf(iphone), "iOS");
	assert.equal(browserOf("Mozilla/5.0 (Windows NT 10.0; Win64) AppleWebKit/537.36 Chrome/131 Safari/537.36 Edg/131.0"), "Edge");
	assert.equal(browserOf("Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0"), "Firefox");
	assert.equal(osOf("Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0"), "Android");
	assert.equal(campaignOf("LinkedIn", "social", "launch"), "linkedin / social / launch");
	assert.equal(campaignOf("newsletter", "", ""), "newsletter / - / -");
	assert.equal(campaignOf("", "", ""), "");
	assert.equal(hourKey(new Date("2026-12-03T23:30:00Z")), "18");
});

test("same-day visits become paths, entry and exit pages, depth and length", async () => {
	const ctx = { storage: { counts: fakeCollection(), seen: fakeCollection() }, kv: fakeKv() };
	const a = { ip: "203.0.113.9", userAgent: chrome, country: "US" };
	const b = { ip: "198.51.100.4", userAgent: iphone, country: "US" };
	const pv = (p, extra = {}) => parseEvent(JSON.stringify({ t: "pv", p, ...extra }));
	const at = (hhmm) => new Date(`2026-12-01T${hhmm}:00Z`);
	await record(ctx, pv("/", { s: "linkedin", m: "social", c: "launch" }), a, at("14:00"));
	await record(ctx, pv("/work/"), a, at("14:01"));
	await record(ctx, pv("/work/"), a, at("14:01"));
	await record(ctx, pv("/work/justus/"), a, at("14:03"));
	await record(ctx, pv("/about/"), b, at("15:00"));
	// 40 minutes later the same browser starts a new visit.
	await record(ctx, pv("/about/"), a, at("14:43"));

	const s = await summarize(ctx.storage.counts, "2026-12-01", "2026-12-01");
	assert.equal(s.totals.views, 6);
	assert.equal(s.totals.visitors, 2);
	assert.equal(s.totals.visits, 3);
	assert.deepEqual(s.paths.find((x) => x.name === "/ > /work/ > /work/justus/"), { name: "/ > /work/ > /work/justus/", count: 1 });
	assert.equal(s.paths.find((x) => x.name === "/"), undefined, "a path that grew is no longer counted at its shorter length");
	assert.deepEqual(s.entryPages.find((x) => x.name === "/"), { name: "/", count: 1 });
	assert.deepEqual(s.exitPages.map((x) => x.name).sort(), ["/about/", "/work/justus/"]);
	assert.equal(s.exitPages.find((x) => x.name === "/about/").count, 2);
	assert.deepEqual(s.pageToPage.map((x) => x.name).sort(), ["/ > /work/", "/work/ > /work/justus/"]);
	assert.equal(s.pagesPerVisit.find((x) => x.name === "1").count, 2);
	assert.equal(s.pagesPerVisit.find((x) => x.name === "3").count, 1);
	assert.equal(s.visitLength.find((x) => x.name === "3 to 10m").count, 1);
	assert.equal(s.visitLength.find((x) => x.name === "one page").count, 2);
	assert.deepEqual(s.campaigns, [{ name: "linkedin / social / launch", count: 1 }]);
	assert.deepEqual(s.browsers.map((x) => x.name).sort(), ["Chrome", "Safari"]);
	assert.equal(s.hours.find((h) => h.hour === "09").views, 5, "14:00 UTC is 9 AM in New York");
	assert.equal(s.hours.find((h) => h.hour === "10").views, 1);

	const stored = JSON.stringify([...ctx.storage.counts.rows, ...ctx.storage.seen.rows]);
	assert.ok(!stored.includes("203.0.113.9") && !stored.includes("Chrome/131"));
});

test("long visits keep their first eight pages", async () => {
	const ctx = { storage: { counts: fakeCollection(), seen: fakeCollection() }, kv: fakeKv() };
	const meta = { ip: "203.0.113.9", userAgent: chrome };
	for (let i = 0; i < 11; i++) await record(ctx, parseEvent(JSON.stringify({ t: "pv", p: `/p${i}/` })), meta, new Date(`2026-12-01T17:${String(i).padStart(2, "0")}:00Z`));
	const s = await summarize(ctx.storage.counts, "2026-12-01", "2026-12-01");
	assert.equal(s.paths.length, 1);
	assert.ok(s.paths[0].name.endsWith("/p7/ > ..."));
	assert.equal(s.pagesPerVisit.find((x) => x.name === "8+").count, 1);
	assert.equal(s.exitPages[0].name, "/p10/");
});

import { isCloudNetwork, isCountedHost, skipReason } from "./core.mjs";

test("counts only the live site and local development", () => {
	assert.equal(isCountedHost("emmanuelpsychotherapy.com"), true);
	assert.equal(isCountedHost("www.emmanuelpsychotherapy.com"), true);
	assert.equal(isCountedHost("localhost"), true);
	assert.equal(isCountedHost("site.account.workers.dev"), false);
	assert.equal(isCountedHost("emmanuelpsychotherapy.com.evil.example"), false);
});

test("skips editors, bots, automated browsers, other origins and cloud networks", () => {
	const ok = {
		userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
		secChUa: "",
		origin: "https://example.com",
		host: "example.com",
		secFetchSite: "same-origin",
		acceptLanguage: "en-US,en;q=0.9",
		network: "Comcast Cable Communications, LLC",
	};
	assert.equal(skipReason(ok), null);
	assert.equal(skipReason({ ...ok, secFetchSite: "" }), null, "older browsers without Sec-Fetch-Site still count");
	assert.equal(skipReason({ ...ok, signedIn: true }), "signed in to the editor");
	assert.equal(skipReason({ ...ok, userAgent: "Mozilla/5.0 HeadlessChrome/120.0" }), "bot or automated browser");
	assert.equal(skipReason({ ...ok, secChUa: '"HeadlessChrome";v="120"' }), "bot or automated browser");
	assert.equal(skipReason({ ...ok, userAgent: "" }), "bot or automated browser");
	assert.equal(skipReason({ ...ok, origin: "" }), "not sent from a page on this site");
	assert.equal(skipReason({ ...ok, origin: "https://elsewhere.example" }), "not sent from a page on this site");
	assert.equal(skipReason({ ...ok, secFetchSite: "cross-site" }), "not sent from a page on this site");
	assert.equal(skipReason({ ...ok, acceptLanguage: "" }), "bot or automated browser");
	assert.equal(skipReason({ ...ok, network: "Google LLC" }), "cloud server network");
	assert.equal(skipReason({ ...ok, network: "Amazon.com, Inc." }), "cloud server network");
});

test("does not mistake privacy relays or home fiber for cloud servers", () => {
	assert.equal(isCloudNetwork("Cloudflare, Inc."), false);
	assert.equal(isCloudNetwork("Akamai Technologies, Inc."), false);
	assert.equal(isCloudNetwork("Fastly, Inc."), false);
	assert.equal(isCloudNetwork("Google Fiber Inc."), false);
	assert.equal(isCloudNetwork(""), false);
	assert.equal(isCloudNetwork("DigitalOcean, LLC"), true);
});

test("page script stops for editors and automated browsers", () => {
	const code = clientScript("/hit");
	assert.match(code, /data-vc-off/);
	assert.match(code, /webdriver/);
	assert.match(code, /headless/);
	assert.match(code, /credentials:"same-origin"/);
});
