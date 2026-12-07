import type {APIRoute} from 'astro';
import {loadSiteData} from '../lib/site-data.mjs';
import {rssXml} from '../lib/render-page.mjs';

export const GET: APIRoute = async () => {
	const data = await loadSiteData();
	return new Response(rssXml(data), {headers: {'Content-Type': 'application/rss+xml; charset=utf-8'}});
};
