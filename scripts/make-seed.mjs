// Builds seed/seed.json: the content model and the starting content. EmDash applies it
// once, when the setup wizard runs on an empty database; later edits live in D1.
// The model is described in DESIGN.md. Every word here comes from Erin's current site.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {markdownToPortableText} from '../src/lib/portable-text.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const pt = md => markdownToPortableText(md).blocks;

const email = 'erin.emmanuel.therapy@gmail.com';

// Every button, nav item, heading and footer phrase lives here, so all text is click-to-edit.
const labels = {
  navHome: 'Home',
  navAbout: 'About',
  navServices: 'Services & Fees',
  navBlog: 'Attuned Processing',
  contactButton: 'Contact Erin',
  contactHeading: 'Contact',
  safeSpaceHeading: 'Safe Space',
  safeSpaceText: 'Emmanuel Psychotherapy Practices Inclusive Care',
  footerTagline: 'Attuned Processing of Life Transitions',
  postCta: "If anything you read here resonates, I'd love to connect!",
  allPosts: 'All posts',
  morePosts: 'More from Attuned Processing',
  photoBy: 'Photo by',
  onUnsplash: 'on Unsplash',
  privacyTitle: 'Privacy & analytics',
  privacyText: [
    'This site counts visits with its own small analytics code, which runs on the same Cloudflare account as the site and sends nothing to anyone else. No cookies are set and nothing is stored on your device.',
    'It counts which pages are viewed and at what hour, which links and buttons are clicked, which sections of a page come into view, the name of the website that sent you, campaign tags, your country, your browser and operating system (for example, Safari on iOS), and whether you are on a phone, tablet or computer.',
    'To count unique visitors, your IP address and browser type are mixed with a random key that is replaced every day, and only the scrambled result is kept, for that day only. Pages you view that day are linked to the scrambled result, so the site can count the order of pages in a visit and how long it lasted. That link is deleted when the day ends. Your IP address is never stored, and visits cannot be linked from one day to the next.',
    'Browsers that send a Global Privacy Control or Do Not Track signal are not counted. Neither are people signed in to edit the site, bots, automated browsers, or visits from cloud server networks. External links open services with their own privacy policies.',
  ],
};

const site = {
  name: 'Emmanuel Psychotherapy',
  description: 'Attuned Processing of Life Transitions. Erin Emmanuel, LICSW, clinical social worker and psychotherapist in Boston, MA.',
  practitioner: 'Erin Emmanuel, LICSW',
  email,
  consultSubject: 'Therapy Consultation ',
  phone: '617-564-0115',
  address: 'Boston, MA 02131',
  city: 'Boston',
  region: 'MA',
  postalCode: '02131',
  labels,
};

const home = {
  title: 'Emmanuel Psychotherapy | Boston',
  description: site.description,
  eyebrow: ['Erin Emmanuel, LICSW', 'Boston, MA'],
  servicesLink: 'Services & Fees',
  portraitAlt: 'Erin Emmanuel, smiling, outdoors by the Boston waterfront',
  portraitCaption: 'Erin Emmanuel, LICSW',
  about: {
    heading: 'About',
    lead: 'Erin Emmanuel is a well-versed clinical social worker and psychotherapist. Erin believes that attunement is a necessary ingredient for effective treatment.',
    text: 'With careful attention and insight, she provides her clients with the space to be seen, heard, and transformed through the process of psychotherapy. Her experience as an educator, movement specialist, and community health therapist informs her justice-oriented and inclusive approach.',
  },
  modalities: {
    heading: 'Modalities',
    text: 'Erin draws from a variety of standard therapy modalities, CBT, DBT, ACT, CFT, EFT, MI, as well as innovative mind-body approaches. Research continues to show the psychological is the physiological and Erin guides clients to shift to a more embodied existence, identifying the interplay of physical and emotional needs. The therapy Erin offers is evidence-based and is designed to be empowering, with a focus on de-pathologizing the person.',
  },
  focus: {
    heading: 'Focus Population',
    text: 'Erin’s practice prioritizes those in transitional seasons – young adults completing academic programs and stepping into careers, those who have recently relocated to the Boston area, new mothers/fathers seeking support as they adjust to parenthood, and couples hoping to shift dynamics and determine relationship goals. In all these categories of significant change, Erin empowers clients to obtain self-compassion, self-confidence, and ultimately cultivate an internal-equilibrium that can withstand life’s challenges.',
  },
  specializations: {
    heading: 'Specializations',
    items: ['Perinatal Mental Health', 'Trauma Processing & Recovery', 'Neurodivergence in Couple Dynamic', 'Life Adjustment Challenges'],
    welcome: 'Erin welcomes you to reach out and schedule a consultation!',
  },
  services: {
    heading: 'Services & Fees',
    items: [
      {title: 'Individual Therapy', text: 'A weekly set-apart space for clients to process their psychological well-being and gain insight on how to better care for themselves. Modalities include Cognitive Behavioral Therapy, Dialectical Behavioral Therapy, Acceptance and Commitment Therapy, Mindfulness, and mind-body trauma informed interventions. Specializing in life adjustments and perinatal mental health. Offering in-person and virtual sessions.'},
      {title: 'Couples Therapy', text: 'A safe and collaborative space for couples to address their relational dynamics and resolve ongoing issues with the guidance and instruction of a trained psychotherapist. Offering a specialization in parenting related issues, processing the impact of trauma in the couple dynamic as well communication challenges stemming from neurodivergence. Couples will gain practical skills to improve communication, trust, and intimacy. Offering in-person sessions only, insurance not accepted, out-of-pocket with sliding scale available.'},
      {title: 'Birth Stories Group Therapy', text: 'Birth Stories is a supportive group therapy space for postpartum women who desire to process their labor experience with other moms. Birth Stories honors the courageous effort and unique events present in all stories of laboring women. This groups runs twice a year for 8 weeks each time. This group is not billed to insurance. Offering in-person and virtual group sessions.'},
    ],
  },
  insurance: {
    heading: 'Insurance Accepted',
    url: 'https://care.headway.co/insurance/form',
    plans: ['Aetna', 'Blue Cross Blue Shield', 'Harvard Pilgrim', 'Point 32'],
    note: 'Insurance plans are billed through',
    noteLinkText: 'Headway',
    noteUrl: 'https://headway.co/providers/erin-emmanuel?utm_source=pem&utm_medium=direct_link&utm_campaign=43053',
  },
  fees: {
    heading: 'Out of Pocket Costs',
    items: [
      {name: 'Individual Therapy', price: '$180'},
      {name: 'Couples Therapy', price: '$200'},
      {name: 'Group Therapy', price: '$250/8wks'},
    ],
  },
  office: {
    photos: [
      {src: '/assets/img/office-entry.jpg', width: 1138, height: 832, alt: 'The entryway of Erin’s office, with a leather bench, a lamp and a patterned rug'},
      {src: '/assets/img/office-room-wide.jpg', width: 1240, height: 832, alt: 'Erin’s therapy room, with a gray sofa, armchairs, a round marble table and a patterned rug'},
      {src: '/assets/img/office-room.jpg', width: 1112, height: 832, alt: 'Another view of the therapy room, with the sofa, an armchair and a bookshelf by the windows'},
    ],
  },
  quote: {
    text: 'This is the first, the wildest and wisest thing I know: that the soul exists and is built entirely out of attentiveness.',
    author: 'Mary Oliver',
  },
};

const blog = {
  title: 'Attuned Processing | Emmanuel Psychotherapy',
  description: 'Erin Emmanuel reflects on psychotherapy, life transitions, embodiment, parenthood, and the endless ways life is re-shaping expectations.',
  heading: 'Attuned Processing',
};
const blogIntro = "Let's attune to what's real about being human in transition. Let's name what's hard and find camaraderie in all of the ways we're resisting the status quo. Thanks for journeying with me as I reflect on my favorite topics of psychotherapy, life transitions, embodiment, parenthood, and the endless ways life is re-shaping my expectations. If anything you read here resonates, I'd love to connect! -Erin";

const textBlocks = [
  {id: 'text-site', slug: 'site', status: 'published', data: {title: 'Site settings and wording', data: site}},
  {id: 'text-home', slug: 'home', status: 'published', data: {
    title: 'Home page',
    headline: 'Attuned Processing of Life Transitions',
    introduction: pt('This is a space for you to come as you are.'),
    data: home,
  }},
  {id: 'text-blog', slug: 'blog', status: 'published', data: {
    title: 'Blog page',
    headline: "Let's attune together...",
    introduction: pt(blogIntro),
    data: blog,
  }},
];

// Blog posts, saved from her current site. A post's summary is its opening sentences.
const plainMd = s => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim();
function summary(body) {
  const para = body.split(/\n{2,}/).map(p => p.trim()).find(p => p && !/^(#|-|\[|\*)/.test(p));
  const text = plainMd(para || '').replace(/\b(Dr|Mr|Mrs|Ms|St)\./g, '$1․');
  const sentences = (text.match(/[^.!?]+[.!?]+["”']?(\s|$)/g) || [text]).map(s => s.replace(/․/g, '.'));
  let out = '';
  for (const s of sentences) {
    if (out && (out + s).length > 260) break;
    out += s;
  }
  return out.trim();
}

const postDir = path.join(here, '../seed-content/posts');
const posts = [];
for (const file of (await fs.readdir(postDir)).filter(f => f.endsWith('.md')).sort()) {
  const raw = await fs.readFile(path.join(postDir, file), 'utf8');
  const [, front, body] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta = Object.fromEntries(front.split('\n').map(l => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map(m => [m[1], m[2]]));
  posts.push({
    id: `post-${meta.slug}`,
    slug: meta.slug,
    status: 'published',
    data: {
      title: meta.title,
      excerpt: summary(body),
      published: `${meta.date}T12:00:00.000Z`,
      body: pt(body),
      ...(meta.image ? {image: meta.image} : {}),
      ...(meta.image ? {details: {imageAlt: meta.imageAlt || '', imageCredit: meta.imageCredit || '', imageCreditUrl: meta.imageCreditUrl || ''}} : {}),
    },
  });
}
posts.sort((a, b) => b.data.published.localeCompare(a.data.published));

const seed = {
  $schema: 'https://emdashcms.com/seed.schema.json',
  version: '1',
  meta: {name: site.name, description: 'Emmanuel Psychotherapy content model'},
  settings: {title: site.name, tagline: labels.footerTagline},
  collections: [
    {
      slug: 'posts',
      label: 'Blog posts',
      labelSingular: 'Blog post',
      description: 'Attuned Processing, the blog. Each post has its own page at /post/your-slug.',
      supports: ['drafts', 'revisions', 'search', 'seo', 'scheduling'],
      urlPattern: '/post/{slug}',
      sortOrder: 1,
      titleField: 'title',
      dateField: 'published',
      fields: [
        {slug: 'title', label: 'Title', type: 'string', required: true, searchable: true},
        {slug: 'excerpt', label: 'Summary', type: 'text', searchable: true},
        {slug: 'published', label: 'Date', type: 'datetime'},
        {slug: 'body', label: 'Post', type: 'portableText', searchable: true},
        {slug: 'image', label: 'Image path', type: 'string'},
        {slug: 'details', label: 'Details', type: 'json'},
      ],
    },
    {
      slug: 'site_text',
      label: 'Site text',
      labelSingular: 'Text block',
      description: 'Copy for each page. Headline and introduction are their own fields; the rest of the page is in Data.',
      supports: ['drafts', 'revisions'],
      sortOrder: 2,
      fields: [
        {slug: 'title', label: 'Title', type: 'string', required: true},
        {slug: 'headline', label: 'Headline', type: 'string'},
        {slug: 'introduction', label: 'Introduction', type: 'portableText'},
        {slug: 'data', label: 'Data', type: 'json'},
      ],
    },
  ],
  content: {site_text: textBlocks, posts},
};

await fs.mkdir(path.join(here, '../seed'), {recursive: true});
await fs.writeFile(path.join(here, '../seed/seed.json'), JSON.stringify(seed, null, 2) + '\n');
console.log(`Seed: ${textBlocks.length} text blocks, ${posts.length} posts.`);
