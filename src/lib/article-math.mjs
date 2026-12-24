/** 公式在构建端渲染，正文中的 \eqref 可以指向前文或后文。 */
const tag = (tagName, properties, children) => ({ type: 'element', tagName, properties, children });
const text = value => ({ type: 'text', value });
const classes = node => node?.properties?.className ?? [];
const key = /^[a-zA-Z0-9][a-zA-Z0-9:._-]*$/;

/** 仅处理解析器标出的数学节点。代码、链接、示例和普通美元符号不参与交叉引用替换。 */
export async function typeset(root, file) {
  const formulas = [];
  const numbers = new Map();
  const paragraphs = [];
  const fail = message => { throw new Error(file + ' · ' + message); };

  function collect(parent) {
    for (const [index, node] of parent.children.entries()) {
      if (node.type === 'text') {
        if (node.value.includes('\\eqref{')) paragraphs.push(parent);
        continue;
      }
      if (node.type !== 'element') continue;
      const block = node.tagName === 'pre' && classes(node.children[0]).includes('math-display');
      const single = node.tagName === 'p' && node.children.length === 1 && classes(node.children[0]).includes('math-inline');
      const inline = node.tagName === 'code' && classes(node).includes('math-inline');
      if (block || single || inline) {
        const code = inline ? node : node.children[0];
        const source = code.children.map(child => child.value).join('');
        const labels = [...source.matchAll(/\\label\{([^{}]*)\}/g)];
        const name = labels[0]?.[1];
        if (labels.length) {
          if (inline || labels.length > 1 || !key.test(name)) fail('请在每个独立公式内只写一个有效标识，例如 \\label{eq:score}。');
          if (numbers.has(name)) fail('公式标识重复 ' + name + '，请为每条公式使用不同的标识。');
          numbers.set(name, numbers.size + 1);
        }
        formulas.push({ parent, index, source: source.replace(/\\label\{[^{}]*\}/g, '').trim(), name, inline });
      } else if (!['pre', 'code', 'a', 'svg', 'script', 'style', 'kbd', 'textarea'].includes(node.tagName)) {
        collect(node);
      }
    }
  }
  collect(root);

  if (formulas.length) {
    const { default: katex } = await import('katex');
    for (const [i, { parent, index, source, name, inline }] of formulas.entries()) {
      let value;
      try {
        value = katex.renderToString(source, {
          displayMode: !inline, output: 'htmlAndMathml', trust: false, throwOnError: true,
          strict: 'warn', maxExpand: 1000, maxSize: 50,
        });
      } catch (error) {
        fail('第 ' + (i + 1) + ' 个公式' + (name ? '（' + name + '）' : '') + ' 无法排版。' + error.message);
      }
      // 唯一的原始片段来自关闭 trust 的 KaTeX，不拼接作者 HTML。
      const rendered = { type: 'raw', value };
      if (inline) parent.children[index] = rendered;
      else {
        const id = name && 'equation-' + name;
        const children = [tag('div', { className: ['equation-scroll'], tabIndex: 0 }, [rendered])];
        if (name) children.push(tag('a', { className: ['equation-number'], href: '#' + id }, [text('(' + numbers.get(name) + ')')]));
        parent.children[index] = tag('div', { className: ['equation'], id }, children);
      }
    }
  }
  for (const parent of new Set(paragraphs)) {
    parent.children = parent.children.flatMap(node => {
      if (node.type !== 'text') return node;
      const parts = [];
      let at = 0;
      for (const match of node.value.matchAll(/\\eqref\{([^{}]*)\}/g)) {
        const name = match[1];
        if (!numbers.has(name)) fail('找不到公式 ' + name + '，请核对 \\eqref 和 \\label 的标识。');
        parts.push(text(node.value.slice(at, match.index)), tag('a', {
          className: ['equation-ref'], href: '#equation-' + name,
        }, [text('(' + numbers.get(name) + ')')]));
        at = match.index + match[0].length;
      }
      return at ? [...parts, text(node.value.slice(at))] : node;
    });
  }
  return formulas.length > 0;
}
