import type {APIRoute} from 'astro';
import {loadSiteData} from '../lib/site-data.mjs';
import {robotsText, PRODUCTION_HOSTS} from '../lib/render-page.mjs';

export const GET: APIRoute = async ({url}) => {
	const data = await loadSiteData();
	data.publish = PRODUCTION_HOSTS.includes(url.hostname);
	return new Response(robotsText(data), {headers: {'Content-Type': 'text/plain; charset=utf-8'}});
};
