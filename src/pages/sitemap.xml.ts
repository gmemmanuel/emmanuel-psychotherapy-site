import type {APIRoute} from 'astro';
import {loadSiteData} from '../lib/site-data.mjs';
import {PRODUCTION_HOSTS, sitemapXml} from '../lib/render-page.mjs';

// Previews publish an empty sitemap.
export const GET: APIRoute = async ({url}) => {
	const data = await loadSiteData();
	data.publish = PRODUCTION_HOSTS.includes(url.hostname);
	return new Response(sitemapXml(data), {headers: {'Content-Type': 'application/xml; charset=utf-8'}});
};
