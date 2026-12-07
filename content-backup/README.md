# EmDash content backup

This folder is a copy of the site's content from its EmDash database, written each night by
`.github/workflows/content-backup.yml`. A new commit appears only on nights when content
changed, so the git history of this folder is the history of every edit.

Each database row is one JSON file, in a folder named after its table:

- `ec_site_text/` (and any other `ec_` collection): every entry, including
  drafts and trashed entries, named `slug--id.json`
- `revisions/`: saved versions of entries, including unpublished drafts
- `_emdash_collections/`, `_emdash_fields/`: the collection and field definitions
- menus, widgets, sections, SEO, redirects, taxonomies, bylines and block types, once any exist
- `media/`: records of uploaded files (name, size, alt text), not the files themselves
- `options/`: site title, tagline and site address
- `_plugin_state/`: which plugins are on, and their settings
- `_schema.json`: the EmDash migration the rows belong to, and row counts

Not included: user accounts and emails, sign-in data, tokens and secrets, visitor comments,
analytics counts, logs and search indexes. Columns that hold JSON are stored as JSON and listed
under `"_json"` in each file, so the restore script can turn them back into text.

## Restore

Two ways back, depending on how far:

**Whole database, recent days.** Cloudflare D1 keeps a point-in-time history: 30 days on the
Workers Paid plan, 7 on the free plan:

```sh
npx wrangler d1 time-travel info <worker-name>
npx wrangler d1 time-travel restore <worker-name> --timestamp=2026-12-01T12:00:00Z
```

This rolls back everything in the database, analytics and sign-ins included, to that moment.

**One entry, one table or everything, any date.** Use the files here.

1. Find the commit with the version you want: `git log -- content-backup/ec_site_text/site--*.json`
2. Check the files out into a scratch folder:
   `git archive <commit> content-backup | tar -x -C /tmp/restore`
3. Make the SQL, naming files or folders (a single entry, a table folder, or the whole thing):
   `node scripts/restore-content.mjs /tmp/restore/content-backup/ec_site_text/site--<id>.json > restore.sql`
4. Apply it:
   `npx wrangler d1 execute <worker-name> --remote --file restore.sql`

Each row is written back as it was in the backup. Rows created since then are left in place;
delete those in the editor if needed. If the entry also has a newer draft, restore its
`revisions/` files from the same commit. Wrangler needs to be signed in to the Cloudflare
account (`npx wrangler login`).

To restore into a fresh database, deploy the site first so EmDash creates its tables (the
migration named in `_schema.json` or later), finish setup, then run step 3 on the whole
`content-backup` folder. Entries keep their original author IDs; reassign authors in the editor
if the new admin account has a different ID.

## Media

There are no uploaded files yet: site images are static files in the repo. Once uploads are
turned on they will live in an R2 bucket, which git does not back up. Keep them safe by adding
a step to the nightly workflow that copies the bucket elsewhere with `rclone copy` (R2 speaks
the S3 API), which never deletes from the copy.
