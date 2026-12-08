# Design

Emmanuel Psychotherapy, Erin Emmanuel's therapy practice. The live site was on Wix at www.emmanuelpsychotherapy.com. This rebuild keeps all of her words, her logo and her photo, folds the old Home, About and Services pages into one landing page, and moves her blog, Attuned Processing, into EmDash.

## Content model

Two collections. Waiting on Gideon's yes before the client edits content.

- `posts` (Blog posts): one entry per Attuned Processing post, page at `/post/<slug>`, same URLs as Wix. Fields: `title`, `excerpt` (Summary, used on the blog list and as the search description when the SEO description is empty), `published` (Date), `body` (Portable Text), `image` (path to a static image, optional), `details` (JSON, spare). Supports drafts, revisions, search, scheduling and the SEO panel (title, description, image, canonical, noindex per post).
- `site_text` (Site text): one entry per page or section group, each with `headline`, `introduction` (Portable Text) and `data` (JSON).
  - `site`: practice name, practitioner, email, phone, address, and `labels` for every nav item, button, heading and footer phrase.
  - `home`: hero, About, Modalities, Focus Population, Specializations, the three services, insurance and fees, and the Mary Oliver quote.
  - `blog`: the Attuned Processing intro and its search title and description.

Computed text: the copyright year, post dates and the "More from Attuned Processing" list. Images are static files in `static/assets/img/` until R2 is on.

## URLs

`/`, `/blog` and `/post/<slug>` match Wix. `/book-online` and the three `/service-page/...` pages 301 to `/#services`. A trailing slash 308s to the same path without one. The bare domain goes to `www`.

## Look (Leaf Light)

- Paper `#f5efe4`, navy `#284f7a`, ink `#1f3550`, coral `#e2694a` for buttons and accents. All colors are root tokens in `static/assets/styles.css`.
- Newsreader for headings and the blog body, Figtree for everything else, both self-hosted.
- Her logo at its own proportions (`height: auto`). Her portrait in an arched frame. Soft leaf shadows are the only decoration.
- Motion: one gentle fade-up as sections enter. Off for `prefers-reduced-motion`.
- Office photos: on Dec 8 Gideon asked for her three office photos back (reversing the Dec 1 "no office photos" rule), with her line "This is a space for you to come as you are." beside them. They sit between Services & Fees and the Mary Oliver quote, as on her Wix site. All three are her own uploads. No draft watermark: this is the real site.

## SEO

Per page: title, description, canonical on `www`, Open Graph and Twitter tags, a social card made from her portrait. JSON-LD: ProfessionalService, Person and WebSite on the home page, Blog on `/blog`, BlogPosting on each post. `sitemap.xml` with last-modified dates, `rss.xml`, `robots.txt` and `llms.txt`. Any host other than the live domain answers noindex and an empty sitemap, so previews never compete with the real site.

## Open points

- Her service copy mentions in-person sessions three times (individual: "in-person and virtual", couples: "in-person sessions only", groups: "in-person and virtual group"). Erin confirmed Dec 8: keep all three.
- "Attunement" (January 2025) is live on Wix but missing from the Wix blog list. It is published here.
- Post dates come from the Wix sitemap and may be off by a few days. She can change them on each post.

## Sources

Concept from our own Leaf Light design (personal-website PR 36). Starter: emdash_starter. Motion defaults from Emil Kowalski's notes. No page generator used.
