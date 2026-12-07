import type {APIRoute} from 'astro';
import {loadSiteData, routesFor} from '../lib/site-data.mjs';
import {PRODUCTION_HOSTS, escape} from '../lib/render-page.mjs';

// Previews publish an empty sitemap.
export const GET: APIRoute = async ({url}) => {
	const data = await loadSiteData();
	const urls = PRODUCTION_HOSTS.includes(url.hostname)
		? routesFor(data).map(route => `<url><loc>${escape(`https://${PRODUCTION_HOSTS[0]}${route}`)}</loc></url>`).join('')
		: '';
	return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {headers: {'Content-Type': 'application/xml; charset=utf-8'}});
};
