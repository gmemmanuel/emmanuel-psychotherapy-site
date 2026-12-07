// Loads the site's content from EmDash. When an editor has Edit on (EmDash gives entries
// a live edit proxy only then), data.editView holds the same data marked for click-to-edit.
import {getEmDashCollection, getEmDashEntry} from 'emdash';
import {shape, entryRef} from './shape.mjs';

async function all(collection, orderBy = {created_at: 'asc'}) {
  const {entries, error} = await getEmDashCollection(collection, {limit: 500, orderBy});
  if (error) throw error;
  return entries;
}

export async function loadSiteData() {
  const [blocks, posts] = await Promise.all([all('site_text'), all('posts', {published_at: 'desc'})]);
  const data = shape({blocks, posts});
  if ([...blocks, ...posts].some(entry => entryRef(entry))) {
    Object.defineProperty(data, 'editView', {value: shape({blocks, posts, editing: true}), enumerable: false});
  }
  return data;
}

// A post's SEO panel (title, description, image, canonical, no-index) comes only with the
// single-entry query.
export async function loadPostSeo(slug) {
  const {entry} = await getEmDashEntry('posts', slug);
  return entry?.data?.seo || null;
}

// Wix-era addresses kept working: old booking and service pages land on Services & Fees.
export const REDIRECTS = {
  '/book-online': '/#services',
  '/service-page/service-1-1': '/#services',
  '/service-page/service-2': '/#services',
  '/service-page/service-3-1': '/#services',
};

export const routesFor = data => ['/', '/blog', ...data.posts.map(p => `/post/${p.slug}`)];
