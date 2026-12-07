// Turns backed-up content files (from export-content.mjs) back into SQL that puts those rows
// into the database. It writes rows back as they were in the backup and leaves every other
// row alone, so it can restore one entry, one table or everything.
//
//   node scripts/restore-content.mjs <file-or-folder>... > restore.sql
//   npx wrangler d1 execute <worker-name> --remote --file restore.sql
//
// Each row is an upsert: a row with the same key is updated in place, a missing row is added.
// Rows added since the backup are not deleted. See content-backup/README.md.

import fs from "node:fs/promises";
import path from "node:path";

const quoteIdent = (name) => `"${String(name).replace(/"/g, '""')}"`;

function literal(value) {
	if (value === null || value === undefined) return "NULL";
	if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
	if (typeof value === "boolean") return value ? "1" : "0";
	return `'${String(value).replace(/'/g, "''")}'`;
}

export function fileToRow(file) {
	const { _json = [], ...row } = file;
	for (const col of _json) if (col in row) row[col] = JSON.stringify(row[col]);
	return row;
}

export function upsert(table, row) {
	const cols = Object.keys(row);
	const values = cols.map((c) => literal(row[c])).join(", ");
	const updates = cols.map((c) => `${quoteIdent(c)} = excluded.${quoteIdent(c)}`).join(", ");
	return `INSERT INTO ${quoteIdent(table)} (${cols.map(quoteIdent).join(", ")}) VALUES (${values}) ON CONFLICT DO UPDATE SET ${updates};`;
}

// Tables whose rows others point at go first, so a restore into an empty database works.
const ORDER = ["_emdash_collections", "_emdash_fields", "media_folders", "media", "_emdash_bylines"];
const rank = (table) => (ORDER.includes(table) ? ORDER.indexOf(table) : table.startsWith("ec_") ? 10 : table === "revisions" ? 11 : 20);

async function collect(target, out) {
	const stat = await fs.stat(target);
	if (stat.isDirectory()) {
		for (const entry of (await fs.readdir(target)).sort()) await collect(path.join(target, entry), out);
	} else if (target.endsWith(".json") && !path.basename(target).startsWith("_")) {
		out.push(target);
	}
}

export async function restoreSql(targets) {
	const files = [];
	for (const t of targets) await collect(t, files);
	const rows = [];
	for (const f of files) {
		const table = path.basename(path.dirname(f));
		if (!/^[A-Za-z0-9_]+$/.test(table)) throw new Error(`Not a backup file: ${f}`);
		rows.push({ table, row: fileToRow(JSON.parse(await fs.readFile(f, "utf8"))) });
	}
	rows.sort((a, b) => rank(a.table) - rank(b.table));
	return ["PRAGMA defer_foreign_keys = true;", ...rows.map(({ table, row }) => upsert(table, row))].join("\n") + "\n";
}

if (import.meta.url === `file://${process.argv[1]}`) {
	const targets = process.argv.slice(2);
	if (!targets.length) {
		console.error("Usage: node restore-content.mjs <file-or-folder>... > restore.sql");
		process.exit(2);
	}
	process.stdout.write(await restoreSql(targets));
}
