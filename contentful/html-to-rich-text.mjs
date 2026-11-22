/*
 * HTML -> Contentful Rich Text document (subset the model enables):
 * p, h1-h6 (h1 folded to heading-2), ul/ol/li, blockquote, hr, a, strong/b,
 * em/i, u, br, table/tr/td/th, img (embedded asset when resolvable, else dropped).
 * Unknown wrappers (div, span, section...) are unwrapped.
 */
import { parse, NodeType } from 'node-html-parser';

const BLOCK = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'blockquote', 'hr', 'table', 'img', 'div', 'section', 'article', 'figure']);
const MARK = { strong: 'bold', b: 'bold', em: 'italic', i: 'italic', u: 'underline' };
const HEADING = { h1: 'heading-2', h2: 'heading-2', h3: 'heading-3', h4: 'heading-4', h5: 'heading-4', h6: 'heading-4' };

const decode = (s) => s
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&rsquo;|&lsquo;/g, "'").replace(/&rdquo;|&ldquo;/g, '"')
  .replace(/&ndash;/g, '–').replace(/&mdash;/g, '—')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));

const textNode = (value, marks = []) => ({ nodeType: 'text', value, marks: marks.map((type) => ({ type })), data: {} });
const para = (content) => ({ nodeType: 'paragraph', data: {}, content: content.length ? content : [textNode('')] });

export function htmlToRichText(html, { resolveUrl = (u) => u, resolveAsset = () => null } = {}) {
  if (!html || !html.trim()) return null;
  const root = parse(html, { comment: false });

  function inline(node, marks = []) {
    if (node.nodeType === NodeType.TEXT_NODE) {
      const v = decode(node.rawText).replace(/\s+/g, ' ');
      return v ? [textNode(v, marks)] : [];
    }
    if (node.nodeType !== NodeType.ELEMENT_NODE) return [];
    const tag = node.rawTagName?.toLowerCase();
    if (tag === 'br') return [textNode('\n', marks)];
    if (tag === 'a') {
      const href = node.getAttribute('href');
      const kids = node.childNodes.flatMap((c) => inline(c, marks));
      if (!href || href.startsWith('javascript:') || href === '#') return kids;
      return [{ nodeType: 'hyperlink', data: { uri: resolveUrl(href) }, content: kids.length ? kids : [textNode(href)] }];
    }
    const m = MARK[tag];
    return node.childNodes.flatMap((c) => inline(c, m && !marks.includes(m) ? [...marks, m] : marks));
  }

  const tidy = (content) => {
    // trim leading/trailing whitespace of the run, drop empties
    const out = content.filter((n) => n.nodeType !== 'text' || n.value !== '');
    if (out[0]?.nodeType === 'text') out[0].value = out[0].value.replace(/^\s+/, '');
    const last = out[out.length - 1];
    if (last?.nodeType === 'text') last.value = last.value.replace(/\s+$/, '');
    return out.filter((n) => n.nodeType !== 'text' || n.value !== '');
  };

  function blocks(node) {
    const out = [];
    let run = [];
    const flush = () => { const t = tidy(run); if (t.length) out.push(para(t)); run = []; };
    for (const c of node.childNodes) {
      const tag = c.nodeType === NodeType.ELEMENT_NODE ? c.rawTagName?.toLowerCase() : null;
      if (!tag || !BLOCK.has(tag)) { run.push(...inline(c)); continue; }
      flush();
      if (tag === 'p') { const t = tidy(inline(c)); if (t.length) out.push(para(t)); } else if (HEADING[tag]) {
        const t = tidy(inline(c)).map((n) => (n.nodeType === 'text' ? { ...n, marks: n.marks.filter((mk) => mk.type !== 'bold') } : n));
        if (t.length) out.push({ nodeType: HEADING[tag], data: {}, content: t });
      } else if (tag === 'ul' || tag === 'ol') {
        const items = c.childNodes.filter((li) => li.rawTagName?.toLowerCase() === 'li').map((li) => {
          const content = blocks(li).filter((b) => ['paragraph', 'unordered-list', 'ordered-list'].includes(b.nodeType));
          return { nodeType: 'list-item', data: {}, content: content.length ? content : [para([])] };
        });
        if (items.length) out.push({ nodeType: tag === 'ul' ? 'unordered-list' : 'ordered-list', data: {}, content: items });
      } else if (tag === 'blockquote') {
        const content = blocks(c).filter((b) => b.nodeType === 'paragraph');
        if (content.length) out.push({ nodeType: 'blockquote', data: {}, content });
      } else if (tag === 'hr') {
        out.push({ nodeType: 'hr', data: {}, content: [] });
      } else if (tag === 'img') {
        const id = resolveAsset(c.getAttribute('src'));
        if (id) out.push({ nodeType: 'embedded-asset-block', data: { target: { sys: { id, type: 'Link', linkType: 'Asset' } } }, content: [] });
      } else if (tag === 'table') {
        const rows = c.querySelectorAll('tr').map((tr) => ({
          nodeType: 'table-row',
          data: {},
          content: tr.childNodes.filter((td) => ['td', 'th'].includes(td.rawTagName?.toLowerCase())).map((td) => ({
            nodeType: td.rawTagName.toLowerCase() === 'th' ? 'table-header-cell' : 'table-cell',
            data: {},
            content: [para(tidy(inline(td)))],
          })),
        })).filter((r) => r.content.length);
        // Contentful requires rectangular tables
        const width = Math.max(0, ...rows.map((r) => r.content.length));
        rows.forEach((r) => { while (r.content.length < width) r.content.push({ nodeType: 'table-cell', data: {}, content: [para([])] }); });
        if (rows.length) out.push({ nodeType: 'table', data: {}, content: rows });
      } else {
        out.push(...blocks(c)); // div/section/figure: unwrap
      }
    }
    flush();
    return out;
  }

  const content = blocks(root);
  return content.length ? { nodeType: 'document', data: {}, content } : null;
}
