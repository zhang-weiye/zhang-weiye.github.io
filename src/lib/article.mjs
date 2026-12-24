/** 在 Astro 完成资源寻址后一次性生成阅读结构，浏览器只增强交互。 */
import { htmlToHast, hastToHtml } from 'satteri';
import { addReferences } from './article-references.mjs';
import { typeset } from './article-math.mjs';

const text = value => ({ type: 'text', value });
const tag = (tagName, properties, children) => ({ type: 'element', tagName, properties, children });
const block = (name, children) => tag('div', { className: [name] }, children);
const plain = node => node.type === 'text' ? node.value : (node.children ?? []).map(plain).join('');

/** 保留代码内的高亮与缩进。复制时只读 code，永远不包含标题和按钮。 */
function codeBlock(pre, labels) {
  pre.properties.tabIndex = 0;
  const lang = pre.properties.dataLanguage ||
    pre.children[0].properties.className?.find(name => name.startsWith('language-'))?.slice(9);
  if (lang === 'output') {
    return block('code-output', [tag('span', { className: ['output-label'] }, [text(labels.output)]), pre]);
  }
  const copy = tag('button', {
    className: ['code-copy'], type: 'button', hidden: true, ariaLive: 'polite',
    dataCopied: labels.copied, dataManual: labels.manualCopy,
  }, [text(labels.copy)]);
  const title = lang && lang !== 'plaintext' ? lang : labels.code;
  return block('code-block', [block('code-toolbar', [tag('span', {}, [text(title)]), copy]), pre]);
}

/**
 * @param {string} html Astro 渲染的单篇正文，含已解析的图片和附件路径。
 * @param {{file: string, toc?: boolean, references?: {id: string,text: string,url?: string}[], labels: Record<string,string>}} options 文件头及站点文案。
 * @returns 仅有四个及以上二级标题时自动生成目录，另可逐篇开关。
 */
export async function prepareArticle(html, options) {
  const { labels, file, toc } = options;
  const root = htmlToHast(html, { fragment: true });
  addReferences(root, options);
  const headings = [];
  const taken = new Set();
  let sections = 0, hasImages = false;
  function decorate(node, endnote = false) {
    if (node.type !== 'element') return node;
    const { properties, children, tagName } = node;
    const first = children[0];
    if (tagName === 'pre') {
      if (first?.tagName !== 'code' || first.properties.className?.includes('math-display')) return node;
      return codeBlock(node, labels);
    }
    if (tagName === 'code' || tagName === 'svg') return node;
    if (tagName === 'a' && /^\/(?!\/)(?:[^?#]*\/)?downloads\/(?:blog|research)\//.test(properties.href)) {
      properties.className = ['article-download'];
      if (!properties.href.includes('#')) properties.download = true;
    }
    if ((tagName === 'p' && children.length === 1 || tagName === 'figure') && first?.tagName === 'img') {
      const { src, alt, title } = first.properties;
      if (src) {
        hasImages = true;
        delete first.properties.title;
        node.tagName = 'figure';
        properties.className = ['article-figure'];
        children[0] = tag('a', { href: src, className: ['figure-zoom'], ariaLabel: [labels.enlarge, alt].filter(Boolean).join(' · ') }, [first]);
        if (title && children.length === 1) children.push(tag('figcaption', {}, [text(title)]));
      }
      return node;
    }
    if (tagName === 'h2' || tagName === 'h3') {
      const label = plain(node).trim();
      if (label) {
        // 纯符号标题可能没有 slug，英文标题也可能刚好与脚注、文献同名。
        const original = properties.id || 'section-' + (headings.length + 1);
        let id = original;
        if (!endnote) {
          for (let suffix = 2; taken.has(id); suffix++) id = original + '-' + suffix;
        }
        properties.id = id;
        taken.add(id);
        if (!endnote && tagName === 'h2') sections++;
        headings.push({ id, label, level: tagName === 'h2' ? 2 : 3 });
      }
    }
    const inNotes = endnote || properties.className?.some(name => ['footnotes', 'references'].includes(name));
    node.children = children.map(child => decorate(child, inNotes));
    if (tagName === 'table') {
      return tag('div', { className: ['table-scroll'], tabIndex: 0, role: 'region', ariaLabel: labels.table }, [node]);
    }
    return node;
  }
  // 在替换公式前读取标题，目录只保留标题文字。文末自动锚点优先于同名小节。
  function reserve(node, inNotes = false) {
    if (node.type !== 'element') return;
    const notes = inNotes || node.properties.className?.some(name => ['footnotes', 'references'].includes(name));
    if (node.properties.id && (notes || !['h2', 'h3'].includes(node.tagName))) taken.add(node.properties.id);
    for (const child of node.children) reserve(child, notes);
  }
  root.children.forEach(node => reserve(node));
  root.children = root.children.map(node => decorate(node));
  const math = await typeset(root, file);
  return { html: hastToHtml(root), headings: (toc ?? sections >= 4) ? headings : [], math, hasImages };
}
