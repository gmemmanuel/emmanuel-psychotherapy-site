# EmDash starter

A template for sites on the free EmDash stack: Cloudflare Workers and D1, EmDash for editing on the page, Visit Counter for cookie-free analytics readable in Claude and ChatGPT, nightly content backups to this repo, and Dependabot for EmDash updates. The emdash-site-setup skill walks through using it.

## Fill in for each site

Search for `TODO-SITE` and `todo-site`:

- `wrangler.jsonc`: Worker and database name, compatibility date, preview database id
- `package.json`: name and description
- `astro.config.mjs`: final domain
- `plugins/visit-counter/core.mjs`: `COUNTED_HOSTS`, `TIME_ZONE`, `EXCLUDED_PREFIXES`
- `plugins/visit-counter/index.mjs`: the domain in the `site_stats` description (set before Agent access is turned on)
- `src/lib/render-page.mjs`: `PRODUCTION_HOSTS` and the page templates
- `src/lib/site-data.mjs`: routes
- `scripts/make-seed.mjs`: content model and starting content
- `static/`: styles, images, favicon
- `DESIGN.md`

## Commands

- `npm test`: Visit Counter tests (no install needed)
- `npm run dev`: local site with a local database
- `npm run build`

## Editing

Sign in at `/_emdash/admin`, open the site, turn on Edit in the bottom toolbar, click any text, Enter to save, then Publish. Content history is in `content-backup/`; restore steps are in its README.
