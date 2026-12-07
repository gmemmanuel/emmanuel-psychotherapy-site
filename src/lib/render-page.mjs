// Page HTML from site data. Pure, so it can be checked in Node.
// TODO-SITE: replace pageBody with the site's own templates (built with site-director).
import {makeEditable} from './editable-html.mjs';

// TODO-SITE: the live domain first, then its www.
export const PRODUCTION_HOSTS = ['example.com', 'www.example.com'];

export const escape = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// Text without the invisible click-to-edit markers.
export const plain = (value = '') => String(value).replace(/\d+|/g, '');

// Footer notice describing what plugins/visit-counter does. Keep it true to the plugin;
// editable through site labels privacyTitle and privacyText.
const privacyClose = `<script>(function(){function shut(d,f){d.open=false;if(f)d.querySelector('summary').focus()}document.addEventListener('click',function(e){document.querySelectorAll('details.analytics-privacy[open]').forEach(function(d){if(e.target.closest&&e.target.closest('.analytics-close')&&d.contains(e.target))shut(d,true);else if(!d.contains(e.target))shut(d)})});document.addEventListener('keydown',function(e){if(e.key==='Escape')document.querySelectorAll('details.analytics-privacy[open]').forEach(function(d){shut(d,true)})})})();</script>`;
const privacyNotice = L => `<details class="analytics-privacy"><summary>${escape(plain(L.privacyTitle))}</summary><section aria-label="Privacy and analytics"><button type="button" class="analytics-close" aria-label="Close">&times;</button><h2>${escape(L.privacyTitle)}</h2>${(L.privacyText || []).map(p => `<p>${escape(p)}</p>`).join('')}</section></details>${privacyClose}`;

const paragraphs = text => String(text || '').split(/\n{2,}/).filter(Boolean).map(p => p.startsWith('@@GE-RICH-') ? `<p>${p}</p>` : `<p>${escape(p)}</p>`).join('');

export function searchMetadata(data, route) {
  const page = route === '/' ? data.pages.home : data.pages[route.replace(/\//g, '')] || {};
  const title = plain(page.title || data.site.name);
  return {title, description: plain(page.description || data.site.description || ''), canonical: `https://${PRODUCTION_HOSTS[0]}${route}`};
}

export function head({data, route}) {
  const {title, description, canonical} = searchMetadata(data, route);
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title><meta name="description" content="${escape(description)}"><meta name="robots" content="${data.publish ? 'index,follow' : 'noindex,nofollow'}"><link rel="canonical" href="${escape(canonical)}"><link rel="stylesheet" href="/assets/styles.css">`;
}

function pageBody(view, route) {
  const site = view.site, L = site.labels || {}, home = view.pages.home || {};
  if (route !== '/') throw new Error('No template for ' + route);
  return `<header class="site-header"><a class="site-name" href="/">${escape(site.name)}</a></header><main><h1>${escape(home.headline)}</h1>${paragraphs(home.introduction)}</main><footer class="site-footer"><div class="footer-links"><span>${escape(L.footerText || '')}</span></div></footer>`;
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

export const robotsText = data => data.publish ? `User-agent: *\nAllow: /\nSitemap: https://${PRODUCTION_HOSTS[0]}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n';
export const llmsText = data => `# ${plain(data.site.name)}\n\n> ${plain(data.site.description || '')}\n`;
