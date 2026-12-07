// Builds seed/seed.json: the content model and the starting content. EmDash applies it
// once, when the setup wizard runs on an empty database; later edits live in D1.
// TODO-SITE: the collections Gideon agreed (DESIGN.md) and the site's real starting content.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {markdownToPortableText} from '../src/lib/portable-text.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

// Every button, nav item, heading and footer phrase lives here, so all text is click-to-edit.
const labels = {
  "footerText": "TODO-SITE footer line",
  "privacyTitle": "Privacy & analytics",
  "privacyText": [
    "This site counts visits with its own small analytics code, which runs on the same Cloudflare account as the site and sends nothing to anyone else. No cookies are set and nothing is stored on your device.",
    "It counts which pages are viewed and at what hour, which links and buttons are clicked, which sections of a page come into view, the name of the website that sent you, campaign tags, your country, your browser and operating system (for example, Safari on iOS), and whether you are on a phone, tablet or computer.",
    "To count unique visitors, your IP address and browser type are mixed with a random key that is replaced every day, and only the scrambled result is kept, for that day only. Pages you view that day are linked to the scrambled result, so the site can count the order of pages in a visit and how long it lasted. That link is deleted when the day ends. Your IP address is never stored, and visits cannot be linked from one day to the next.",
    "Browsers that send a Global Privacy Control or Do Not Track signal are not counted. Neither are people signed in to edit the site, bots, automated browsers, or visits from cloud server networks. External links open services with their own privacy policies."
  ]
};

const site = {name: 'TODO-SITE name', description: 'TODO-SITE one-line description', labels};

const textBlocks = [
  {id: 'text-site', slug: 'site', status: 'published', data: {title: 'Site settings and wording', data: site}},
  {id: 'text-home', slug: 'home', status: 'published', data: {
    title: 'Home page',
    headline: 'TODO-SITE headline',
    introduction: markdownToPortableText('TODO-SITE introduction.').blocks,
    data: {},
  }},
];

const seed = {
  $schema: 'https://emdashcms.com/seed.schema.json',
  version: '1',
  meta: {name: site.name, description: 'Site content model'},
  settings: {title: site.name, tagline: site.description},
  collections: [
    {
      slug: 'site_text',
      label: 'Site text',
      labelSingular: 'Text block',
      description: 'Copy for each page. Headline and introduction are their own fields; the rest of the page is in Data.',
      supports: ['drafts', 'revisions'],
      fields: [
        {slug: 'title', label: 'Title', type: 'string', required: true},
        {slug: 'headline', label: 'Headline', type: 'string'},
        {slug: 'introduction', label: 'Introduction', type: 'portableText'},
        {slug: 'data', label: 'Data', type: 'json'},
      ],
    },
  ],
  content: {site_text: textBlocks},
};

await fs.mkdir(path.join(here, '../seed'), {recursive: true});
await fs.writeFile(path.join(here, '../seed/seed.json'), JSON.stringify(seed, null, 2) + '\n');
console.log(`Seed: ${textBlocks.length} text blocks.`);
