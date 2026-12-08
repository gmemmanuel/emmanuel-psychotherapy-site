// Page HTML from site data. Pure, so it can be checked in Node.
// Design: Leaf Light (DESIGN.md). Every word comes from the site_text and posts collections.
import {makeEditable} from './editable-html.mjs';
import {OPEN, SEP, CLOSE} from './shape.mjs';

// The live domain first, then the bare domain, which redirects to it.
export const PRODUCTION_HOSTS = ['www.emmanuelpsychotherapy.com', 'emmanuelpsychotherapy.com'];
export const ORIGIN = `https://${PRODUCTION_HOSTS[0]}`;
const TIME_ZONE = 'America/New_York';
const SOCIAL_IMAGE = `${ORIGIN}/assets/img/social-card.jpg`;
const ASSET_VERSION = '1';

export const escape = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// Text without the invisible click-to-edit markers.
const MARKERS = new RegExp(`${OPEN}\\d+${SEP}|${CLOSE}`, 'g');
export const plain = (value = '') => String(value).replace(MARKERS, '');
const attr = value => escape(plain(value));

// Footer notice describing what plugins/visit-counter does. Keep it true to the plugin;
// editable through site labels privacyTitle and privacyText.
const privacyClose = `<script>(function(){function shut(d,f){d.open=false;if(f)d.querySelector('summary').focus()}document.addEventListener('click',function(e){document.querySelectorAll('details.analytics-privacy[open]').forEach(function(d){if(e.target.closest&&e.target.closest('.analytics-close')&&d.contains(e.target))shut(d,true);else if(!d.contains(e.target))shut(d)})});document.addEventListener('keydown',function(e){if(e.key==='Escape')document.querySelectorAll('details.analytics-privacy[open]').forEach(function(d){shut(d,true)})})})();</script>`;
const privacyNotice = L => `<details class="analytics-privacy"><summary>${escape(plain(L.privacyTitle))}</summary><section aria-label="Privacy and analytics"><button type="button" class="analytics-close" aria-label="Close">&times;</button><h2>${escape(L.privacyTitle)}</h2>${(L.privacyText || []).map(p => `<p>${escape(p)}</p>`).join('')}</section></details>${privacyClose}`;

// Rich text: HTML from portable-text.mjs, or a placeholder for the inline editor.
const rich = (html, cls) => String(html || '').startsWith('@@GE-RICH-') ? `<p class="${cls}">${html}</p>` : `<div class="${cls}">${html || ''}</div>`;

const formatDate = iso => iso ? new Intl.DateTimeFormat('en-US', {month: 'long', day: 'numeric', year: 'numeric', timeZone: TIME_ZONE}).format(new Date(iso)) : '';
const isoDay = iso => iso ? new Date(iso).toLocaleDateString('en-CA', {timeZone: TIME_ZONE}) : '';

const mailto = (site, subject = true) => `mailto:${plain(site.email)}${subject && site.consultSubject ? `?subject=${encodeURIComponent(plain(site.consultSubject))}` : ''}`;
const tel = phone => `tel:+1${plain(phone).replace(/\D/g, '')}`;

export const postPath = post => `/post/${plain(post.slug)}`;
const findPost = (data, route) => data.posts.find(p => postPath(p) === route);

export function searchMetadata(data, route) {
  const site = data.site;
  const siteName = plain(site.name);
  const canonical = `${ORIGIN}${route}`;
  if (route === '/') {
    const home = data.pages.home || {};
    return {title: plain(home.title || siteName), description: plain(home.description || site.description || ''), canonical, type: 'website'};
  }
  if (route === '/blog') {
    const blog = data.pages.blog || {};
    return {title: plain(blog.title || siteName), description: plain(blog.description || ''), canonical, type: 'website'};
  }
  const post = findPost(data, route);
  if (!post) return {title: siteName, description: plain(site.description || ''), canonical, type: 'website'};
  const seo = data.seo || {};
  const abs = v => (v.startsWith('/') ? `${ORIGIN}${v}` : v);
  return {
    title: `${plain(seo.title || post.title)} | ${siteName}`,
    ogTitle: plain(seo.title || post.title),
    description: plain(seo.description || post.excerpt || ''),
    canonical: seo.canonical && /^(https?:|\/)/.test(seo.canonical) ? abs(seo.canonical) : canonical,
    image: seo.image && /^(https?:|\/)/.test(seo.image) ? abs(seo.image) : post.image ? abs(post.image) : SOCIAL_IMAGE,
    noIndex: Boolean(seo.noIndex),
    type: 'article',
    post,
  };
}

const jsonLd = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

function structuredData(data, route, meta) {
  const site = data.site;
  const name = plain(site.name);
  const blogName = plain(data.pages.blog?.heading || 'Attuned Processing');
  const erin = {'@type': 'Person', '@id': `${ORIGIN}/#erin`, name: 'Erin Emmanuel', honorificSuffix: 'LICSW', jobTitle: 'Clinical social worker and psychotherapist', image: `${ORIGIN}/assets/img/erin-square.jpg`, url: `${ORIGIN}/`};
  const publisher = {'@type': 'Organization', name, logo: {'@type': 'ImageObject', url: `${ORIGIN}/assets/img/logo.png`}};
  if (route === '/') {
    const practice = {
      '@type': 'ProfessionalService', '@id': `${ORIGIN}/#practice`, name, url: `${ORIGIN}/`,
      description: plain(site.description || ''), image: SOCIAL_IMAGE, logo: `${ORIGIN}/assets/img/logo.png`,
      telephone: `+1-${plain(site.phone)}`, email: plain(site.email),
      address: {'@type': 'PostalAddress', addressLocality: plain(site.city || 'Boston'), addressRegion: plain(site.region || 'MA'), postalCode: plain(site.postalCode || ''), addressCountry: 'US'},
      founder: {'@id': erin['@id']},
    };
    return jsonLd({'@context': 'https://schema.org', '@graph': [practice, erin, {'@type': 'WebSite', '@id': `${ORIGIN}/#website`, name, url: `${ORIGIN}/`, publisher: {'@id': practice['@id']}}]});
  }
  if (route === '/blog') {
    return jsonLd({'@context': 'https://schema.org', '@type': 'Blog', name: blogName, url: `${ORIGIN}/blog`, author: erin, publisher,
      blogPost: data.posts.map(p => ({'@type': 'BlogPosting', headline: plain(p.title), url: `${ORIGIN}${postPath(p)}`, datePublished: p.date}))});
  }
  if (meta.post) {
    const p = meta.post;
    return jsonLd({'@context': 'https://schema.org', '@type': 'BlogPosting', headline: plain(p.title), description: meta.description, image: meta.image,
      datePublished: p.date, dateModified: p.updated || p.date, author: erin, publisher,
      mainEntityOfPage: meta.canonical, isPartOf: {'@type': 'Blog', name: blogName, url: `${ORIGIN}/blog`}});
  }
  return '';
}

export function head({data, route}) {
  const meta = searchMetadata(data, route);
  const index = data.publish && !meta.noIndex;
  const image = meta.image || SOCIAL_IMAGE;
  const tags = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    `<title>${escape(meta.title)}</title>`,
    `<meta name="description" content="${escape(meta.description)}">`,
    `<meta name="robots" content="${index ? 'index,follow,max-image-preview:large' : 'noindex,nofollow'}">`,
    `<link rel="canonical" href="${escape(meta.canonical)}">`,
    '<meta name="color-scheme" content="light"><meta name="theme-color" content="#f5efe4">',
    `<meta property="og:site_name" content="${attr(data.site.name)}">`,
    `<meta property="og:type" content="${meta.type}">`,
    `<meta property="og:title" content="${escape(meta.ogTitle || meta.title)}">`,
    `<meta property="og:description" content="${escape(meta.description)}">`,
    `<meta property="og:url" content="${escape(meta.canonical)}">`,
    `<meta property="og:image" content="${escape(image)}">`,
    image === SOCIAL_IMAGE ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : '',
    '<meta property="og:locale" content="en_US">',
    meta.post?.date ? `<meta property="article:published_time" content="${escape(meta.post.date)}"><meta property="article:author" content="Erin Emmanuel">` : '',
    meta.post?.updated ? `<meta property="article:modified_time" content="${escape(meta.post.updated)}">` : '',
    '<meta name="twitter:card" content="summary_large_image">',
    '<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32"><link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    `<link rel="alternate" type="application/rss+xml" title="${attr(data.pages.blog?.heading || 'Attuned Processing')}" href="/rss.xml">`,
    '<link rel="preload" href="/assets/fonts/newsreader-var.woff2" as="font" type="font/woff2" crossorigin>',
    `<link rel="stylesheet" href="/assets/styles.css?v=${ASSET_VERSION}">`,
    '<script>document.documentElement.classList.add(\'js\')</script>',
    structuredData(data, route, meta),
  ];
  return tags.filter(Boolean).join('');
}

function header(view, route) {
  const L = view.site.labels || {};
  const current = path => (route === path || (path === '/blog' && route.startsWith('/post/'))) ? ' aria-current="page"' : '';
  return `<a class="skip" href="#content">Skip to content</a><header class="site-head"><div class="wrap head-row"><a class="brand" href="/" aria-label="${attr(view.site.name)}, home"><img src="/assets/img/logo.png" alt="${attr(view.site.name)}" width="1300" height="492"></a><nav aria-label="Site"><a class="nav-home" href="/"${current('/')}>${escape(L.navHome)}</a><a href="/#about">${escape(L.navAbout)}</a><a href="/#services">${escape(L.navServices)}</a><a href="/blog"${current('/blog')}>${escape(L.navBlog)}</a></nav></div></header>`;
}

function footer(view) {
  const site = view.site, L = site.labels || {};
  return `<footer class="site-foot" id="contact"><div class="wrap foot-grid"><div><img class="foot-logo" src="/assets/img/logo-light.png" alt="${attr(site.name)}" width="1300" height="492" loading="lazy"><p class="foot-tag">${escape(L.footerTagline)}</p></div><div><h2>${escape(L.contactHeading)}</h2><p>${escape(site.name)}</p><p><a href="${tel(site.phone)}">${escape(site.phone)}</a></p><p><a href="${mailto(site, false)}">${escape(site.email)}</a></p><p>${escape(site.address)}</p></div><div><h2>${escape(L.safeSpaceHeading)}</h2><p>${escape(L.safeSpaceText)}</p><a class="btn btn-light" href="${mailto(site)}">${escape(L.contactButton)}</a></div></div><div class="wrap foot-bottom"><div class="footer-links"><span>&copy; ${new Date().getFullYear()} ${escape(plain(site.name))}</span></div></div></footer>`;
}

const leaf = cls => `<img class="shadow ${cls}" src="/assets/img/leaf-shadow.svg" alt="" width="1200" height="900">`;

// The headline's first word is set in italic, as in the design. Editors see it plain.
function headline(text, editing) {
  if (editing) return escape(text);
  const [first, ...rest] = String(text || '').split(' ');
  return rest.length ? `<em>${escape(first)}</em> ${escape(rest.join(' '))}` : escape(first);
}

// Erin's office photos, with the home page's opening line beside them.
const OFFICE_PHOTOS = [
  {src: '/assets/img/office-entry.jpg', width: 1138, height: 832, alt: 'The entryway of Erin\u2019s office, with a leather bench, a lamp and a patterned rug'},
  {src: '/assets/img/office-room-wide.jpg', width: 1240, height: 832, alt: 'Erin\u2019s therapy room, with a gray sofa, armchairs, a round marble table and a patterned rug'},
  {src: '/assets/img/office-room.jpg', width: 1112, height: 832, alt: 'Another view of the therapy room, with the sofa, an armchair and a bookshelf by the windows'},
];
function officeSection(h) {
  const given = Array.isArray(h.office?.photos) ? h.office.photos.filter(p => p && typeof p.src === 'string' && /^\/assets\/img\/[\w.-]+$/.test(plain(p.src))) : [];
  const photos = given.length ? given : OFFICE_PHOTOS;
  const imgs = photos.slice(0, 3).map((p, i) => `<figure class="office-photo op-${i + 1} reveal"><img src="${attr(plain(p.src))}" alt="${attr(p.alt || '')}"${p.width ? ` width="${Number(p.width)}" height="${Number(p.height)}"` : ''} loading="lazy" decoding="async"></figure>`).join('');
  return `<section class="office"><div class="wrap office-grid"><div class="office-note reveal">${rich(h.introduction, 'office-line')}</div>${imgs}</div></section>`;
}

function homeBody(view) {
  const site = view.site, L = site.labels || {}, h = view.pages.home || {};
  const contact = cls => `<a class="btn${cls ? ' ' + cls : ''}" href="${mailto(site)}">${escape(L.contactButton)}</a>`;
  const eyebrow = (h.eyebrow || []).map(escape).join(' <span aria-hidden="true">&middot;</span> ');
  const about = h.about || {}, mod = h.modalities || {}, focus = h.focus || {}, spec = h.specializations || {};
  const services = h.services || {}, ins = h.insurance || {}, fees = h.fees || {}, quote = h.quote || {};
  return `<main id="content">
<section class="hero">${leaf('shadow-a')}<div class="wrap hero-grid"><div class="hero-copy"><p class="eyebrow reveal">${eyebrow}</p><h1 class="reveal">${headline(h.headline, Boolean(view.editing))}</h1><div class="actions reveal">${contact()}<a class="text-link" href="#services">${escape(h.servicesLink)}</a></div></div><figure class="portrait reveal"><div class="arch"><img src="/assets/img/erin-portrait.jpg" alt="${attr(h.portraitAlt)}" width="1200" height="1500" fetchpriority="high"></div><figcaption>${escape(h.portraitCaption)}</figcaption></figure></div></section>
<section class="intro" id="about"><div class="wrap narrow"><h2 class="label reveal">${escape(about.heading)}</h2><p class="big reveal">${escape(about.lead)}</p><p class="reveal">${escape(about.text)}</p></div></section>
<section class="about">${leaf('shadow-b')}<div class="wrap about-grid"><article class="reveal"><h3>${escape(mod.heading)}</h3><p>${escape(mod.text)}</p></article><article class="reveal"><h3>${escape(focus.heading)}</h3><p>${escape(focus.text)}</p></article><article class="specs reveal"><h3>${escape(spec.heading)}</h3><ul>${(spec.items || []).map(i => `<li>${escape(i)}</li>`).join('')}</ul><p class="welcome">${escape(spec.welcome)}</p>${contact('btn-small')}</article></div></section>
<section class="services" id="services"><div class="wrap"><h2 class="section-title reveal">${escape(services.heading)}</h2><div class="service-list">${(services.items || []).map((s, i) => `<article class="service reveal"><p class="num">${String(i + 1).padStart(2, '0')}</p><h3>${escape(s.title)}</h3><p>${escape(s.text)}</p></article>`).join('')}</div>
<div class="fees"><div class="fee-card reveal"><h3>${ins.url ? `<a href="${attr(ins.url)}">${escape(ins.heading)}</a>` : escape(ins.heading)}</h3><ul class="plain">${(ins.plans || []).map(p => `<li>${escape(p)}</li>`).join('')}</ul><p class="small">${escape(ins.note)} ${ins.noteUrl ? `<a href="${attr(ins.noteUrl)}">${escape(ins.noteLinkText)}</a>` : escape(ins.noteLinkText)}</p></div><div class="fee-card reveal"><h3>${escape(fees.heading)}</h3><dl>${(fees.items || []).map(f => `<div><dt>${escape(f.name)}</dt><dd>${escape(f.price)}</dd></div>`).join('')}</dl></div></div></div></section>
${officeSection(h)}
<section class="quote">${leaf('shadow-c')}<figure class="wrap narrow reveal"><blockquote><p>${escape(quote.text)}</p></blockquote><figcaption>${escape(quote.author)}</figcaption></figure></section>
</main>`;
}

const sized = (url, w) => /^https:\/\/images\.unsplash\.com\//.test(url) ? url.replace(/([?&])w=\d+/, `$1w=${w}`) : url;
const postCard = (p, heading = 'h2') => `<article class="post-card reveal"><a class="post-link${p.image ? ' has-image' : ''}" href="${postPath(p)}">${p.image ? `<img class="post-thumb" src="${attr(sized(p.image, 720))}" alt="" loading="lazy" decoding="async">` : ''}<span class="post-text"><time datetime="${isoDay(p.date)}">${formatDate(p.date)}</time><${heading}>${escape(p.title)}</${heading}><p>${escape(p.excerpt)}</p></span></a></article>`;

function blogBody(view) {
  const b = view.pages.blog || {};
  return `<main id="content">
<section class="page-hero">${leaf('shadow-a')}<div class="wrap narrow"><h1 class="reveal">${escape(b.heading)}</h1><p class="page-sub reveal">${escape(b.headline)}</p>${rich(b.introduction, 'page-intro reveal')}</div></section>
<section class="post-list-section"><div class="wrap narrow post-list">${view.posts.map(p => postCard(p)).join('')}</div></section>
</main>`;
}

function postBody(view, route) {
  const site = view.site, L = site.labels || {};
  const post = findPost(view, route);
  const more = view.posts.filter(p => p !== post).slice(0, 3);
  return `<main id="content">
<article class="post">${leaf('shadow-a')}<header class="wrap narrow post-head"><a class="back" href="/blog">${escape(L.allPosts)}</a><h1>${escape(post.title)}</h1><p class="post-meta"><time datetime="${isoDay(post.date)}">${formatDate(post.date)}</time> <span aria-hidden="true">&middot;</span> ${escape(site.practitioner)}</p></header>
<div class="wrap narrow">${post.image ? `<figure class="post-figure"><img class="post-image" src="${attr(post.image)}" alt="${attr(post.imageAlt)}" fetchpriority="high">${post.credit ? `<figcaption>${escape(L.photoBy || 'Photo by')} ${post.creditUrl ? `<a href="${attr(post.creditUrl)}" rel="noopener">${escape(post.credit)}</a>` : escape(post.credit)} ${escape(L.onUnsplash || 'on Unsplash')}</figcaption>` : ''}</figure>` : ''}${rich(post.body, 'post-body')}</div></article>
<section class="post-cta"><div class="wrap narrow"><p>${escape(L.postCta)}</p><a class="btn" href="${mailto(site)}">${escape(L.contactButton)}</a></div></section>
${more.length ? `<section class="more-posts"><div class="wrap narrow"><h2 class="label">${escape(L.morePosts)}</h2><div class="post-list">${more.map(p => postCard(p, 'h3')).join('')}</div></div></section>` : ''}
</main>`;
}

const revealScript = `<script>(function(){var els=document.querySelectorAll('.reveal');if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in')});return}var io=new IntersectionObserver(function(entries){entries.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target)}})},{rootMargin:'0px 0px -8% 0px',threshold:0.08});els.forEach(function(e){io.observe(e)})})();</script>`;

function pageBody(view, route) {
  let main;
  if (route === '/') main = homeBody(view);
  else if (route === '/blog') main = blogBody(view);
  else if (findPost(view, route)) main = postBody(view, route);
  else throw new Error('No template for ' + route);
  return header(view, route) + main + footer(view) + revealScript;
}

// For a signed-in editor with Edit on, data.editView carries the same content marked for
// click-to-edit; the page then carries edit attributes and rich text markers.
export function body({data, route}) {
  const view = data.editView || data;
  let html = pageBody(view, route);
  html = html.replace('<div class="footer-links">', '<div class="footer-links">' + privacyNotice(view.site.labels || {}));
  if (data.editView) html = makeEditable(html, data.editView.editing).html;
  return html;
}

export const robotsText = data => data.publish ? `User-agent: *\nAllow: /\nDisallow: /_emdash/\nSitemap: ${ORIGIN}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n';

export function llmsText(data) {
  const site = data.site, home = data.pages.home || {};
  return [`# ${plain(site.name)}`, '', `> ${plain(site.description || '')}`, '',
    `${plain(site.practitioner)}. ${plain(site.address)}. Tel ${plain(site.phone)}. Email ${plain(site.email)}.`, '',
    '## Pages', '', `- [Home](${ORIGIN}/): about Erin, services and fees`, `- [${plain(data.pages.blog?.heading || 'Blog')}](${ORIGIN}/blog): the blog`, '',
    '## Services', '', ...(home.services?.items || []).map(s => `- ${plain(s.title)}: ${plain(s.text)}`), '',
    '## Blog posts', '', ...data.posts.map(p => `- [${plain(p.title)}](${ORIGIN}${postPath(p)}): ${plain(p.excerpt)}`), ''].join('\n');
}

const xml = (value = '') => escape(plain(value));

export function sitemapXml(data) {
  const open = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
  if (!data.publish) return `${open}</urlset>`;
  const urls = [
    {loc: `${ORIGIN}/`},
    {loc: `${ORIGIN}/blog`, lastmod: data.posts[0]?.updated},
    ...data.posts.map(p => ({loc: `${ORIGIN}${postPath(p)}`, lastmod: p.updated})),
  ];
  return `${open}${urls.map(u => `<url><loc>${escape(u.loc)}</loc>${u.lastmod ? `<lastmod>${isoDay(u.lastmod)}</lastmod>` : ''}</url>`).join('')}</urlset>`;
}

export function rssXml(data) {
  const blog = data.pages.blog || {};
  const items = data.posts.slice(0, 20).map(p => `<item><title>${xml(p.title)}</title><link>${ORIGIN}${postPath(p)}</link><guid isPermaLink="true">${ORIGIN}${postPath(p)}</guid>${p.date ? `<pubDate>${new Date(p.date).toUTCString()}</pubDate>` : ''}<description>${xml(p.excerpt)}</description></item>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${xml(blog.heading || 'Attuned Processing')} | ${xml(data.site.name)}</title><link>${ORIGIN}/blog</link><atom:link href="${ORIGIN}/rss.xml" rel="self" type="application/rss+xml"/><description>${xml(blog.description || '')}</description><language>en-us</language>${items}</channel></rss>`;
}
