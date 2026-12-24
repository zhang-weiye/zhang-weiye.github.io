/** 文献与脚注均在构建时生成双向锚点。读者关闭脚本后仍能查阅与返回。 */
const text = value => ({ type: 'text', value });
const tag = (tagName, properties, children) => ({ type: 'element', tagName, properties, children });
const reserved = new Set(['a', 'code', 'pre', 'kbd', 'samp', 'math', 'svg', 'button', 'textarea', 'style', 'script', 'template']);

/** 仅改写普通正文的文本节点。内联代码、数学排版、链接和已有的交互控件原样保留。 */
function verbatim(node) {
  const props = node.properties ?? {};
  const classes = Array.isArray(props.className) ? props.className : String(props.className ?? props.class ?? '').split(/\s+/);
  return reserved.has(node.tagName) || props.dataMath != null ||
    classes.some(name => /^(?:katex|math|equation|code-output)(?:-|$)/.test(name));
}

/** GFM 已生成脚注及回链。按目标分组，处理 x 的第二处引用与 x-2 的首处引用同名的情形。 */
function connectNotes(notes, label) {
  const used = new Set();
  for (const { links, returns } of notes.values()) {
    links.forEach((link, index) => {
      const original = link.properties.id;
      let id = original;
      for (let suffix = 2; used.has(id); suffix++) id = original + '-' + suffix;
      used.add(id);
      link.properties.id = id;
      const back = returns[index];
      if (!back) return;
      back.properties.href = '#' + id;
      const number = link.children[0]?.value;
      back.properties.ariaLabel = label + ' ' + number + (links.length > 1 ? '.' + (index + 1) : '');
    });
  }
}

/** 未引用的文献跟随已引用的文献，按文件头原顺序展示。标题和文献文字始终作为纯文本写入。 */
function bibliography(items, labels) {
  const rows = items.map(({ id, text: description, url, number, count }) => {
    const children = [url ? tag('a', { href: url }, [text(description)]) : text(description)];
    for (let index = 1; index <= count; index++) {
      const label = labels.backToCitation + ' ' + number + (count > 1 ? '.' + index : '');
      children.push(text(' '), tag('a', {
        className: ['citation-backref'], href: '#cite-' + number + '-' + index,
        ariaLabel: label, role: 'doc-backlink',
      }, [text(count > 1 ? '↩' + index : '↩')]));
    }
    return tag('li', { id: 'ref-' + id }, children);
  });
  return tag('section', { className: ['references'], ariaLabelledBy: ['article-references'], role: 'doc-bibliography' }, [
    tag('h2', { id: 'article-references' }, [text(labels.references)]), tag('ol', {}, rows),
  ]);
}

/**
 * 按首次引用顺序为 [@id] 编号，复用 GFM 的脚注列表，原地修改文章的 HAST 片段。
 * @param {import('hast').Root} root 经 Satteri 解析的文章正文。
 * @param {{ references?: Array<{id: string, text: string, url?: string}>, labels: {references: string, footnotes: string, backToCitation: string, backToNote: string}, file: string }} options 通过字段检查的文献、显示文案和错误定位路径。
 */
export function addReferences(root, { references = [], labels, file }) {
  const byId = new Map();
  const ordered = [];
  const notes = new Map();
  for (const source of references) {
    if (byId.has(source.id)) throw new Error(file + ' 的 references 重复定义了 ' + source.id + '，请为每篇文献使用不同的 id。');
    byId.set(source.id, { ...source, count: 0 });
  }

  function cite(node) {
    if (!node.value.includes('[')) return node;
    const parts = [];
    let start = 0;
    for (const match of node.value.matchAll(/\[([@^])([^\[\]\r\n]+)\]/gu)) {
      const [token, kind, id] = match;
      if (kind === '^') throw new Error(file + ' 找不到脚注 ' + token + '，请在独立段落补上 ' + token + ': 脚注内容。');
      const item = byId.get(id);
      if (!item) throw new Error(file + ' 找不到文献 ' + token + '，请在文件头 references 中补充 id 为 ' + id + ' 的条目。');
      if (!item.count) item.number = ordered.push(item);
      item.count++;
      if (match.index > start) parts.push(text(node.value.slice(start, match.index)));
      parts.push(tag('a', {
        id: 'cite-' + item.number + '-' + item.count, href: '#ref-' + id,
        className: ['citation'], ariaLabel: labels.references + ' ' + item.number, role: 'doc-biblioref',
      }, [text('[' + item.number + ']')]));
      start = match.index + token.length;
    }
    if (!start) return node;
    if (start < node.value.length) parts.push(text(node.value.slice(start)));
    return parts;
  }

  function note(key) {
    if (!notes.has(key)) notes.set(key, { links: [], returns: [] });
    return notes.get(key);
  }

  function visit(parent, noteId) {
    parent.children = parent.children.flatMap(node => {
      if (node.type === 'text') return cite(node);
      if (node.type !== 'element') return node;
      const props = node.properties ?? {};
      if (props.dataFootnoteRef != null && props.href?.startsWith('#') && props.id) note(props.href.slice(1)).links.push(node);
      if (props.dataFootnoteBackref != null && noteId) note(noteId).returns.push(node);
      if (verbatim(node)) return node;
      if (parent.properties?.dataFootnotes != null && node.tagName === 'h2') {
        delete props.className;
        node.children = [text(labels.footnotes)];
      } else {
        visit(node, node.tagName === 'li' && props.id?.startsWith('user-content-fn-') ? props.id : noteId);
      }
      return node;
    });
  }

  visit(root);
  connectNotes(notes, labels.backToNote);
  for (const item of byId.values()) if (!item.count) ordered.push(item);
  if (ordered.length) root.children.push(bibliography(ordered, labels));
}
