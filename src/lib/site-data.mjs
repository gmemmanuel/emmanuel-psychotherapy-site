// Loads the site's content from EmDash. When an editor has Edit on (EmDash gives entries
// a live edit proxy only then), data.editView holds the same data marked for click-to-edit.
import {getEmDashCollection} from 'emdash';
import {shape, entryRef} from './shape.mjs';

async function all(collection) {
  const {entries, error} = await getEmDashCollection(collection, {limit: 500, orderBy: {created_at: 'asc'}});
  if (error) throw error;
  return entries;
}

export async function loadSiteData() {
  const blocks = await all('site_text');
  const data = shape({blocks});
  if (blocks.some(entry => entryRef(entry))) {
    Object.defineProperty(data, 'editView', {value: shape({blocks, editing: true}), enumerable: false});
  }
  return data;
}

// TODO-SITE: one route per page, plus one per entry of each repeating collection.
export const routesFor = () => ['/'];
