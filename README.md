# Emmanuel Psychotherapy

Erin Emmanuel's therapy practice site, www.emmanuelpsychotherapy.com. Built on the free EmDash stack: Cloudflare Workers and D1, EmDash for editing on the page, Visit Counter for cookie-free analytics readable in Claude and ChatGPT, nightly content backups to this repo, and Dependabot for EmDash updates.

Setup checklist: https://claude.ai/artifact/RPwE7J8ZwBB3USjjbkzD41

Content model, URLs and design notes are in `DESIGN.md`.

## How to edit the site

1. Go to `/_emdash/admin` and sign in with your passkey.
2. Open the site, turn on Edit in the bottom toolbar, click any text, change it, and press Enter to save a draft.
3. Press Publish in the toolbar.

To write a blog post: in the admin, Blog posts, New. Give it a title, a date and the post itself. Summary is the short text on the blog list. The SEO panel sets what search results and link previews show; leave it empty to use the title and summary. Save as a draft, preview, then Publish, or schedule it for later.

Content history is in `content-backup/`; restore steps are in its README.

## Commands

- `npm test`: Visit Counter tests (no install needed)
- `npm run dev`: local site with a local database
- `npm run build`
- `node scripts/make-seed.mjs`: rebuilds `seed/seed.json` from `scripts/make-seed.mjs` and `seed-content/posts/` (only used by the setup wizard on an empty database)
