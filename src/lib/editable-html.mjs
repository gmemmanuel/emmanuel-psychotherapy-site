// Turns page HTML rendered from marked data (see shape.mjs) into click-to-edit HTML.
// Each marked piece of text gets an attribute on the element that shows it:
//   data-emdash-ref  EmDash's own, for a whole field shown on its own (titles, headlines)
//   data-ge-edit     ours, for text inside a JSON field or shown with other content;
//                    handled by editor-assets/inline-edit.js
// Rich text placeholders become <!--ge-rich:n--> markers for the page to fill with
// EmDash's inline rich text editor. Only runs for signed-in editors with Edit on.
import {OPEN, SEP, CLOSE} from './shape.mjs';

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const BLOCK = new Set(['p', 'div', 'section', 'article', 'aside', 'header', 'footer', 'nav', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'figure', 'table', 'dl', 'details', 'main', 'form', 'blockquote']);
const MARKER = new RegExp(`${OPEN}(\\d+)${SEP}|${CLOSE}`, 'g');
const strip = s => s.replace(MARKER, '');
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function parse(html) {
  const root = {name: '#root', children: []};
  const stack = [root];
  const token = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)\b[^>]*>|[^<]+|</g;
  let m;
  while ((m = token.exec(html))) {
    const s = m[0];
    const top = stack.at(-1);
    if (s.startsWith('<!--') || m[1]) top.children.push({raw: strip(s)});
    else if (m[2]) {
      const name = m[2].toLowerCase();
      const at = stack.findLastIndex(n => n.name === name);
      if (at > 0) { stack[at].end = s; stack.length = at; } else top.children.push({raw: s});
    } else if (m[3]) {
      const el = {name: m[3].toLowerCase(), start: strip(s), children: [], end: '', parent: top};
      top.children.push(el);
      if (!VOID.has(el.name) && !s.endsWith('/>')) stack.push(el);
    } else {
      // Split text at markers.
      let last = 0, k;
      MARKER.lastIndex = 0;
      while ((k = MARKER.exec(s))) {
        if (k.index > last) top.children.push({text: s.slice(last, k.index), parent: top});
        top.children.push(k[1] !== undefined ? {open: Number(k[1]), parent: top} : {close: true, parent: top});
        last = MARKER.lastIndex;
      }
      if (last < s.length) top.children.push({text: s.slice(last), parent: top});
    }
  }
  return root;
}

const serialize = node => node.raw ?? node.text ?? (node.open !== undefined || node.close ? '' :
  node.name === '#root' ? node.children.map(serialize).join('') : node.start + node.children.map(serialize).join('') + node.end);
const blank = n => n.text !== undefined && !n.text.trim();
const decoration = n => blank(n) || (n.start && /aria-hidden="true"/.test(n.start));
const hasBlock = nodes => nodes.some(n => n.name && (BLOCK.has(n.name) || hasBlock(n.children)));

// Is `node` first (or last) in `ancestor`, ignoring blank text and decoration?
function edgeOf(node, ancestor, last) {
  for (let n = node; n !== ancestor; n = n.parent) {
    const siblings = n.parent.children;
    const i = siblings.indexOf(n);
    const rest = last ? siblings.slice(i + 1) : siblings.slice(0, i);
    if (!rest.every(s => decoration(s) || s.open !== undefined || s.close)) return false;
  }
  return true;
}
const ancestors = n => { const out = []; for (let p = n.parent; p; p = p.parent) out.push(p); return out; };

export function makeEditable(html, view) {
  const {marks, rich, refs} = view;
  const root = parse(html);
  // Document-order list of markers.
  const markers = [];
  (function walk(n) { for (const c of n.children || []) { if (c.open !== undefined || c.close) markers.push(c); walk(c); } })(root);
  const used = new Set();
  const skipped = [];
  for (let i = 0; i < markers.length; i++) {
    const open = markers[i];
    if (open.open === undefined) continue;
    const close = markers[i + 1];
    if (!close?.close) continue;
    const mark = marks[open.open];
    // Pick the element that shows exactly this text.
    let target = null, wrap = null;
    if (open.parent === close.parent) {
      const p = open.parent, kids = p.children;
      const a = kids.indexOf(open), b = kids.indexOf(close);
      const outside = [...kids.slice(0, a), ...kids.slice(b + 1)];
      if (p.name !== '#root' && outside.every(n => decoration(n) || n.open !== undefined || n.close)) target = p;
      else if (!hasBlock(kids.slice(a + 1, b))) wrap = [a, b];
    } else {
      const shared = ancestors(open).find(x => ancestors(close).includes(x));
      if (shared && shared.name !== '#root' && edgeOf(open, shared, false) && edgeOf(close, shared, true)) target = shared;
    }
    if (!mark || (!target && !wrap)) { skipped.push(mark); continue; }
    const pureText = target && target.children.every(n => n.text !== undefined || n.open !== undefined || n.close);
    const attr = mark.native && pureText
      ? ` data-emdash-ref="${esc(mark.native)}"`
      : ` data-ge-edit="${esc(JSON.stringify(mark.native ? {...JSON.parse(mark.native), path: ''} : mark))}"`;
    const key = mark.native ? JSON.parse(mark.native) : mark;
    used.add(`${key.collection}\u0000${key.id}`);
    if (target) {
      if (/\sdata-(emdash-ref|ge-edit)=/.test(target.start)) { skipped.push(mark); continue; }
      target.start = target.start.replace(/\s*\/?>$/, m => attr + m);
    } else {
      const p = open.parent;
      const span = {name: 'span', start: `<span${attr}>`, end: '</span>', parent: p};
      span.children = p.children.splice(wrap[0] + 1, wrap[1] - wrap[0] - 1, span);
      for (const c of span.children) c.parent = span;
    }
  }
  let out = serialize(root);
  // Rich text placeholders -> markers for EmDash's inline editor.
  out = out.replace(/<p((?:\s+class="([^"]*)")?)>@@GE-RICH-(\d+)@@<\/p>/g, (_, __, cls, n) => {
    const r = rich[Number(n)];
    used.add(`${r.collection}\u0000${r.id}`);
    return `<div class="${cls ? cls + ' ' : ''}ge-rich"><!--ge-rich:${n}--></div>`;
  });
  // A placeholder the templates showed some other way can't be edited in place; show it as text.
  out = out.replace(/@@GE-RICH-(\d+)@@/g, '');
  // Hidden entry refs, so EmDash's toolbar shows each entry's draft state and Publish.
  const hidden = [...used].map(k => refs[k]).filter(Boolean)
    .map(ref => `<span hidden data-emdash-ref="${esc(ref)}"></span>`).join('');
  return {html: out + hidden, skipped: skipped.filter(Boolean)};
}

// Plain text with the markers removed (for anything that isn't the page body).
export const unmark = strip;
