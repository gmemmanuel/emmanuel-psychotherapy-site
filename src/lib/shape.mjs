// Shapes EmDash entries into plain page data. Pure (no EmDash imports), so it runs in Node.
//
// With `editing` on, every piece of display text is wrapped in invisible markers that say
// which entry, field and JSON path it came from (see editable-html.mjs), and rich text
// fields become placeholders the page fills with EmDash's inline rich text editor.
import {portableTextToHtml, portableTextToPlain} from './portable-text.mjs';

export const OPEN = '', SEP = '', CLOSE = '';

// Keys whose values are identifiers, links or settings rather than display text.
const NOT_TEXT = new Set(['slug', 'path', 'url', 'href', 'link', 'id', 'anchor', 'email', 'image', 'src', 'type', 'icon', 'target', 'style', 'theme', 'noteUrl', 'phone', 'consultSubject', 'postalCode', 'region', 'city']);
const looksLikeLink = v => /^(https?:\/\/|mailto:|tel:|\/|#|\.\.?\/)/.test(v) || /^[a-z0-9-]+\.(png|jpe?g|svg|webp|gif|mp4|pdf)$/i.test(v);

// Entry-level ref (collection, id, status, hasDraft) from EmDash's edit proxy.
export function entryRef(entry) {
  const raw = entry?.edit?.['data-emdash-ref'];
  if (typeof raw !== 'string' || !raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
const fieldRef = (entry, field) => {
  const raw = entry?.edit?.[field]?.['data-emdash-ref'];
  return typeof raw === 'string' && raw ? raw : null;
};
const isPortableText = v => Array.isArray(v) && v.every(b => b && typeof b === 'object' && typeof b._type === 'string');

export function shape({blocks, posts = [], editing = false}) {
  const marks = [];
  const rich = [];
  const tag = (value, mark) => {
    if (!editing || typeof value !== 'string' || !value.trim() || !mark) return value;
    marks.push(mark);
    return `${OPEN}${marks.length - 1}${SEP}${value}${CLOSE}`;
  };
  const tagJson = (value, base, path = []) => {
    if (!editing || !base) return value;
    if (typeof value === 'string') {
      const k = path.at(-1);
      if (NOT_TEXT.has(String(k)) || looksLikeLink(value)) return value;
      return tag(value, {...base, path: path.join('.')});
    }
    if (Array.isArray(value)) return value.map((v, i) => tagJson(v, base, [...path, i]));
    if (value && typeof value === 'object') {
      const leaf = v => v === null || typeof v !== 'object' || (Array.isArray(v) && v.every(x => x === null || typeof x !== 'object'));
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, NOT_TEXT.has(k) && leaf(v) ? v : tagJson(v, base, [...path, k])]));
    }
    return value;
  };
  const placeholder = (value, entry, field) => {
    const ref = entryRef(entry);
    if (!editing || !ref || !isPortableText(value)) return null;
    rich.push({value, collection: ref.collection, id: ref.id, field});
    return `@@GE-RICH-${rich.length - 1}@@`;
  };

  const text = {};
  for (const entry of blocks) {
    const slug = entry.data.slug || entry.slug || entry.id;
    const ref = entryRef(entry);
    const base = ref && {collection: ref.collection, id: ref.id, field: 'data'};
    const merged = {...(tagJson(structuredClone(entry.data.data), base) || {})};
    if (entry.data.headline) merged.headline = tag(entry.data.headline, {native: fieldRef(entry, 'headline')});
    if (entry.data.introduction) {
      merged.introduction = placeholder(entry.data.introduction, entry, 'introduction') ?? portableTextToHtml(entry.data.introduction);
    }
    text[slug] = merged;
  }
  if (!text.site) throw new Error('Missing site text block: site');

  const isoDate = v => {
    const d = v instanceof Date ? v : v ? new Date(v) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
  };
  const shapedPosts = posts.filter(e => e.slug || e.data.slug).map(entry => {
    const d = entry.data;
    const date = isoDate(d.published) || isoDate(d.publishedAt) || isoDate(d.createdAt);
    return {
      slug: d.slug || entry.slug,
      title: tag(d.title || '', {native: fieldRef(entry, 'title')}),
      excerpt: tag(d.excerpt || '', {native: fieldRef(entry, 'excerpt')}),
      date,
      updated: isoDate(d.updatedAt) || date,
      image: typeof d.image === 'string' ? d.image : '',
      imageAlt: typeof d.details?.imageAlt === 'string' ? d.details.imageAlt : '',
      credit: typeof d.details?.imageCredit === 'string' ? d.details.imageCredit : '',
      creditUrl: typeof d.details?.imageCreditUrl === 'string' && /^https:\/\//.test(d.details.imageCreditUrl) ? d.details.imageCreditUrl : '',
      body: placeholder(d.body, entry, 'body') ?? portableTextToHtml(d.body),
      plain: portableTextToPlain(d.body),
    };
  }).sort((a, b) => String(b.date).localeCompare(String(a.date)));

  return {
    site: text.site,
    pages: text,
    posts: shapedPosts,
    publish: true,
    editing: editing ? {marks, rich, refs: Object.fromEntries([...blocks, ...posts].map(e => [entryRef(e), e.edit?.['data-emdash-ref']]).filter(([r]) => r).map(([r, raw]) => [`${r.collection}\u0000${r.id}`, raw]))} : null,
  };
}
