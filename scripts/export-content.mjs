// Exports the site's EmDash content from D1 into readable JSON files, one per row, so that
// every content change shows up as a small git diff and can be restored.
//
//   node scripts/export-content.mjs <out-dir>                 reads the live D1 database
//   node scripts/export-content.mjs <out-dir> --sqlite <file>  reads a local SQLite file
//
// Live mode needs CLOUDFLARE_API_TOKEN (a token with D1 Read on this account) and reads
// D1_DATABASE_ID and CLOUDFLARE_ACCOUNT_ID when set. The out-dir is emptied and rewritten
// each run, so deleted entries disappear from it too.
//
// What is kept: every content collection (ec_* tables, published, draft and trashed rows),
// all revisions (drafts and history), collection and field schemas, menus, widgets, sections,
// SEO, redirects, taxonomies, bylines, block types, media records (not the files), plugin
// settings and the site's own settings. What is left out: users and their emails, sign-in
// data, tokens, secrets and salts, visitor comments, analytics counts, logs, caches and
// search indexes. See content-backup/README.md for restore steps.

import fs from "node:fs/promises";
import path from "node:path";

const DATABASE_ID = process.env.D1_DATABASE_ID;

// Tables kept besides ec_*. `omit` drops columns that change without anyone editing (hit
// counters); `where` keeps only some rows.
export const TABLES = {
	revisions: {},
	_emdash_collections: {},
	_emdash_fields: {},
	_emdash_relations: {},
	_emdash_content_references: {},
	_emdash_menus: {},
	_emdash_menu_items: {},
	_emdash_widget_areas: {},
	_emdash_widgets: {},
	_emdash_sections: {},
	_emdash_seo: {},
	_emdash_redirects: { omit: ["hits", "last_hit_at"] },
	taxonomies: {},
	_emdash_taxonomy_defs: {},
	_emdash_taxonomy_def_groups: {},
	content_taxonomies: {},
	_emdash_bylines: {},
	_emdash_byline_fields: {},
	_emdash_byline_field_values: {},
	_emdash_byline_field_group_values: {},
	_emdash_content_bylines: {},
	_emdash_block_types: {},
	_emdash_block_type_versions: {},
	media: {},
	media_folders: {},
	// Site settings only. Other options hold secrets, salts and timestamps.
	options: { omit: ["revision"], where: "name LIKE 'site:%' OR name IN ('emdash:site_url', 'byline_fields_version')" },
	_plugin_state: {
		pick: ["plugin_id", "version", "status", "source", "display_name", "description", "data", "mcp_tools_enabled", "mcp_tools_consent"],
	},
};

const quoteIdent = (name) => `"${String(name).replace(/"/g, '""')}"`;

async function liveQuery() {
	const token = process.env.CLOUDFLARE_API_TOKEN;
	if (!token) throw new Error("CLOUDFLARE_API_TOKEN is not set");
	if (!DATABASE_ID) throw new Error("D1_DATABASE_ID is not set");
	const api = "https://api.cloudflare.com/client/v4";
	const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
	let account = process.env.CLOUDFLARE_ACCOUNT_ID;
	if (!account) {
		const res = await (await fetch(`${api}/accounts`, { headers })).json();
		if (!res.success || res.result.length !== 1) throw new Error("Set CLOUDFLARE_ACCOUNT_ID: the token sees " + (res.result?.length ?? 0) + " accounts");
		account = res.result[0].id;
	}
	return async (sql) => {
		for (let attempt = 1; ; attempt++) {
			const res = await fetch(`${api}/accounts/${account}/d1/database/${DATABASE_ID}/query`, {
				method: "POST",
				headers,
				body: JSON.stringify({ sql }),
			});
			const body = await res.json().catch(() => ({}));
			if (body.success) return body.result[0].results;
			if (attempt >= 4 || (res.status < 500 && res.status !== 429)) {
				throw new Error(`D1 query failed (${res.status}): ${JSON.stringify(body.errors ?? body)}`);
			}
			await new Promise((r) => setTimeout(r, attempt * 2000));
		}
	};
}

async function sqliteQuery(file) {
	const { DatabaseSync } = await import("node:sqlite");
	const db = new DatabaseSync(file, { readOnly: true });
	return async (sql) => db.prepare(sql).all().map((row) => ({ ...row }));
}

// Sorts object keys at every level so the same content always writes the same bytes.
function sortKeys(value) {
	if (Array.isArray(value)) return value.map(sortKeys);
	if (value && typeof value === "object") {
		return Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortKeys(value[k])]));
	}
	return value;
}

// Text columns that hold JSON are stored parsed, so diffs show the change inside them.
// Their names go in "_json" so a restore can turn them back into text.
export function rowToFile(row) {
	const out = {};
	const json = [];
	for (const [col, value] of Object.entries(row)) {
		if (typeof value === "string" && /^\s*[[{]/.test(value)) {
			try {
				out[col] = JSON.parse(value);
				json.push(col);
				continue;
			} catch {}
		}
		out[col] = value;
	}
	const file = sortKeys(out);
	return json.length ? { _json: json.sort(), ...file } : file;
}

const safe = (s) => String(s ?? "").replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 80) || "_";

function fileName(table, row, pk) {
	if (table.startsWith("ec_")) {
		const locale = row.locale && row.locale !== "en" ? `.${safe(row.locale)}` : "";
		return `${safe(row.slug || row.id)}${locale}--${safe(row.id)}.json`;
	}
	const key = pk.length ? pk.map((c) => safe(row[c])).join("--") : null;
	return `${key ?? safe(JSON.stringify(row)).slice(0, 60)}.json`;
}

export async function exportContent(query, outDir) {
	const all = (await query("SELECT name FROM sqlite_master WHERE type = 'table'")).map((r) => r.name);
	const tables = all.filter((t) => /^ec_[a-z0-9_]+$/.test(t)).sort();
	for (const t of Object.keys(TABLES)) if (all.includes(t)) tables.push(t);

	await fs.mkdir(outDir, { recursive: true });
	for (const entry of await fs.readdir(outDir)) {
		if (entry !== "README.md") await fs.rm(path.join(outDir, entry), { recursive: true, force: true });
	}

	const summary = {};
	for (const table of tables) {
		const spec = TABLES[table] ?? {};
		const info = await query(`SELECT name, pk FROM pragma_table_info('${table.replace(/'/g, "''")}')`);
		let cols = info.map((c) => c.name);
		if (spec.pick) cols = cols.filter((c) => spec.pick.includes(c));
		if (spec.omit) cols = cols.filter((c) => !spec.omit.includes(c));
		const pk = info.filter((c) => c.pk > 0).sort((a, b) => a.pk - b.pk).map((c) => c.name);
		const order = (pk.length ? pk : cols).map(quoteIdent).join(", ");
		const where = spec.where ? ` WHERE ${spec.where}` : "";
		const rows = await query(`SELECT ${cols.map(quoteIdent).join(", ")} FROM ${quoteIdent(table)}${where} ORDER BY ${order}`);
		if (!rows.length) continue;
		const dir = path.join(outDir, table);
		await fs.mkdir(dir, { recursive: true });
		const used = new Set();
		for (const row of rows) {
			let name = fileName(table, row, pk);
			for (let n = 2; used.has(name); n++) name = name.replace(/(--\d+)?\.json$/, `--${n}.json`);
			used.add(name);
			await fs.writeFile(path.join(dir, name), JSON.stringify(rowToFile(row), null, "\t") + "\n");
		}
		summary[table] = rows.length;
	}

	// Which EmDash schema the rows belong to, for restoring into a fresh database.
	const migrations = all.includes("_emdash_migrations")
		? (await query("SELECT name FROM _emdash_migrations ORDER BY name")).map((r) => r.name)
		: [];
	await fs.writeFile(
		path.join(outDir, "_schema.json"),
		JSON.stringify({ latestMigration: migrations.at(-1) ?? null, migrationCount: migrations.length, rows: summary }, null, "\t") + "\n",
	);
	return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
	const [outDir, flag, file] = process.argv.slice(2);
	if (!outDir) {
		console.error("Usage: node export-content.mjs <out-dir> [--sqlite <file>]");
		process.exit(2);
	}
	const query = flag === "--sqlite" ? await sqliteQuery(file) : await liveQuery();
	const summary = await exportContent(query, outDir);
	for (const [table, n] of Object.entries(summary)) console.log(`${table}: ${n}`);
}
