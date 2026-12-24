/** 只为 Work 和 Blog 的独立 Markdown 文件启用数学语法与静态输出。 */
import { satteri } from '@astrojs/markdown-satteri';

const articlePath = /\/(?:content|examples|drafts)\/(?:blog|research)\/[^/]+\/index\.md$/;

/** 高亮器会裁掉末尾空行。临时保留原始代码，不把第二份代码写入网页。 */
const rememberCode = {
  name: 'article-source',
  code(node, ctx) {
    (ctx.data.articleCode ??= []).push(node.value);
  },
};

function articleBlocks() {
  let cursor = 0;
  return {
    name: 'article-blocks',
    element: {
      filter: ['pre', 'p'],
      visit(node, ctx) {
        const child = node.children[0];
        if (node.tagName === 'pre') {
          if (child?.tagName !== 'code' || child.properties.className?.includes('math-display')) return;
          const original = ctx.data.articleCode?.[cursor++];
          if (original == null) return;
          if (child.properties.className?.includes('language-output')) {
            ctx.setProperty(node, 'data-language', 'output');
            ctx.setField(child, 'children', [{ type: 'text', value: original }]);
          } else {
            const rendered = ctx.textContent(node);
            if (original.startsWith(rendered) && original.length > rendered.length) {
              ctx.appendChild(child, { type: 'text', value: original.slice(rendered.length) });
            }
          }
          return;
        }
        if (node.children.length !== 1 || child?.tagName !== 'img') return;
        ctx.setField(node, 'tagName', 'figure');
        const caption = child.properties.title;
        if (caption) {
          ctx.setProperty(child, 'title', null);
          ctx.appendChild(node, { type: 'element', tagName: 'figcaption', properties: {}, children: [{ type: 'text', value: caption }] });
        }
      },
    },
  };
}

/**
 * 沿用 Astro 的标题、图片与高亮处理。两个处理器共用已登记的附件插件，
 * 基础页面不启用美元符号数学语法。按需创建，每类处理器只初始化一次。
 */
export function articleMarkdown() {
  const processor = satteri();
  const basic = processor.createRenderer;
  processor.createRenderer = async (shared) => {
    let plain, article;
    return {
      async render(source, options) {
        if (!articlePath.test(options?.fileURL?.pathname ?? '')) {
          plain ??= basic(shared);
          return (await plain).render(source, options);
        }
        article ??= satteri({
          features: { ...processor.options.features, math: true },
          mdastPlugins: [...processor.options.mdastPlugins, rememberCode],
          hastPlugins: [...processor.options.hastPlugins, articleBlocks],
        }).createRenderer({ ...shared, syntaxHighlight: { type: 'shiki', excludeLangs: ['math', 'output'] } });
        return (await article).render(source, options);
      },
    };
  };
  return processor;
}
