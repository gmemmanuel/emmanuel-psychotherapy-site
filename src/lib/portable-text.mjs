// Converts between the site's small Markdown subset (see src/templates/render.mjs
// markdown() and case-markdown.mjs) and Portable Text, the rich text format that
// EmDash's click-to-edit editor works on. Pages still render through the existing
// Markdown templates, so the public HTML stays exactly as it was.

let counter = 0;
const key = () => `k${Date.now().toString(36)}${(counter++).toString(36)}`;

// Inline Markdown -> spans + markDefs.
function inlineToSpans(text, outer = [], markDefs = []) {
  const children = [];
  const push = (t, marks) => { if (t) children.push({_type: 'span', _key: key(), text: t, marks: [...outer, ...marks]}); };
  const nest = (t, mark) => children.push(...inlineToSpans(t, [...outer, mark], markDefs).children);
  const pattern = /\[([^\]]+)\]\(([^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g;
  let last = 0, m;
  while ((m = pattern.exec(text))) {
    push(text.slice(last, m.index), []);
    if (m[1] !== undefined) {
      const k = key();
      markDefs.push({_type: 'link', _key: k, href: m[2]});
      nest(m[1], k);
    } else if (m[3] !== undefined) nest(m[3], 'strong');
    else if (m[4] !== undefined) nest(m[4], 'em');
    else push(m[5], ['code']);
    last = pattern.lastIndex;
  }
  push(text.slice(last), []);
  if (!children.length && !outer.length) children.push({_type: 'span', _key: key(), text: '', marks: []});
  return {children, markDefs};
}

const block = (style, text, extra = {}) => ({_type: 'block', _key: key(), style, ...inlineToSpans(text), ...extra});

export function markdownToPortableText(markdown) {
  const blocks = [];
  const anchors = [];
  let paragraph = [];
  const flush = () => {
    if (!paragraph.length) return;
    const text = paragraph.join(' ');
    const ol = text.match(/^(\d+)\.\s(.+)$/);
    blocks.push(ol ? block('normal', ol[2], {listItem: 'number', level: 1}) : block('normal', text));
    paragraph = [];
  };
  for (const line of String(markdown || '').trim().split(/\r?\n/)) {
    const heading = line.match(/^(#{1,3}) (.+?)(?: \{#([a-z0-9-]+)\})?$/);
    if (!line.trim()) { flush(); continue; }
    if (line.startsWith('> ')) { flush(); blocks.push(block('blockquote', line.slice(2))); }
    else if (heading) {
      flush();
      blocks.push(block(heading[1].length === 3 ? 'h3' : 'h2', heading[2]));
      anchors.push({text: heading[2], id: heading[3] || slugify(heading[2])});
    } else if (line.startsWith('- ')) { flush(); blocks.push(block('normal', line.slice(2), {listItem: 'bullet', level: 1})); }
    else paragraph.push(line);
  }
  flush();
  return {blocks, anchors};
}

export const slugify = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function spansToInline(b) {
  const defs = new Map((b.markDefs || []).map(d => [d._key, d]));
  return (b.children || []).map(child => {
    if (child._type !== 'span') return '';
    let text = String(child.text || '').replace(/\s*\n\s*/g, ' ');
    if (!text) return '';
    const marks = child.marks || [];
    if (!marks.length || !text.trim()) return text;
    // Keep spaces outside the Markdown marks: "** bold**" would not render as bold.
    const lead = text.match(/^\s*/)[0], tail = text.match(/\s*$/)[0];
    text = text.trim();
    if (marks.includes('code')) text = '`' + text + '`';
    for (const m of marks) {
      const def = defs.get(m);
      if (def?._type === 'link' && def.href) text = `[${text}](${def.href})`;
    }
    if (marks.includes('em')) text = '*' + text + '*';
    if (marks.includes('strong')) text = '**' + text + '**';
    return lead + text + tail;
  }).join('');
}

// Portable Text -> Markdown. anchors keeps heading ids stable: a heading keeps its
// id when its text is unchanged, otherwise it takes the id at its position.
export function portableTextToMarkdown(value, anchors = []) {
  if (typeof value === 'string') return value; // not converted yet
  const out = [];
  const used = new Set();
  let headingIndex = 0, number = 0, prevList = null;
  for (const b of Array.isArray(value) ? value : []) {
    if (b?._type !== 'block') continue;
    const text = spansToInline(b).trim();
    if (!text) { prevList = null; continue; }
    const list = b.listItem || null;
    if (list !== 'number') number = 0;
    if (/^h[1-6]$/.test(b.style || '')) {
      let anchor = anchors.find(a => a.text === text && !used.has(a.id));
      if (!anchor && anchors[headingIndex] && !used.has(anchors[headingIndex].id)) anchor = anchors[headingIndex];
      const id = anchor ? anchor.id : slugify(text);
      used.add(id);
      headingIndex++;
      const hashes = Number(b.style[1]) >= 3 ? '###' : '##';
      out.push({sep: '\n\n', text: `${hashes} ${text}${id !== slugify(text) ? ` {#${id}}` : ''}`});
    } else if (b.style === 'blockquote') out.push({sep: '\n\n', text: `> ${text}`});
    else if (list === 'bullet') out.push({sep: prevList === 'bullet' ? '\n' : '\n\n', text: `- ${text}`});
    else if (list === 'number') out.push({sep: '\n\n', text: `${++number}. ${text}`});
    else out.push({sep: '\n\n', text});
    prevList = list;
  }
  return out.map((x, i) => (i ? x.sep : '') + x.text).join('');
}

// Plain paragraphs (blank-line separated) for fields rendered as paragraphs.
export const portableTextToParagraphs = value => portableTextToMarkdown(value, []);
