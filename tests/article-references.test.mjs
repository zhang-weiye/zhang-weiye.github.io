/** 使用与正文相同的 Satteri HTML 片段，核对文献编号、脚注语义和全部回跳锚点。 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { markdownToHtml, htmlToHast, hastToHtml } from 'satteri';
import { addReferences } from '../src/lib/article-references.mjs';

const file = 'content/blog/field-notes/index.md';
const labels = { references: '参考文献', footnotes: '脚注', backToCitation: '返回引用', backToNote: '返回注释' };
const book = { id: 'book', text: 'A <book> & an essay', url: 'https://example.org/book' };
const method = { id: 'method-1', text: '比较方法' };

function render(html, references) {
  const root = htmlToHast(html, { fragment: true });
  addReferences(root, { references, labels, file });
  return hastToHtml(root);
}

/** 同一页内的跳转目标必须唯一，且所有回链可直达。 */
function checkTargets(html) {
  const targets = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  const ids = new Set(targets);
  assert.equal(ids.size, targets.length);
  for (const [, id] of html.matchAll(/ href="#([^"]+)"/g)) assert.ok(ids.has(id), id);
}

test('首次引用编号，重复和相邻引用各自回跳，未引用条目按配置顺序列在末尾', () => {
  const references = Object.freeze([book, { id: 'other', text: '另一本书' }, method, { id: 'last', text: '附加资料' }]);
  const html = render('<p>前文[@method-1][@book]。<em>再看[@method-1]</em>。</p>', references);
  assert.deepEqual([...html.matchAll(/<li id="ref-([^"]+)"/g)].map(match => match[1]), ['method-1', 'book', 'other', 'last']);
  assert.deepEqual([...html.matchAll(/class="citation"[^>]*>\[(\d+)\]/g)].map(match => match[1]), ['1', '2', '1']);
  assert.match(html, /<section class="references".*<h2 id="article-references">参考文献<\/h2><ol>/);
  assert.match(html, /前文<a [^>]+href="#ref-method-1"/);
  assert.match(html, /href="#cite-1-1" aria-label="返回引用 1.1"/);
  assert.match(html, /href="#cite-1-2" aria-label="返回引用 1.2"/);
  assert.match(html, /<a href="https:\/\/example.org\/book">A &lt;book&gt; &amp; an essay<\/a>/);
  assert.equal((html.match(/class="citation-backref"/g) ?? []).length, 3);
  checkTargets(html);
});

test('复用 GFM 脚注，修复重复引用与名称后缀碰撞，脚注内也能引用文献', () => {
  const source = '甲[^memo]，乙[^memo]，丙[^memo-2]，丁[^中文]。\n\n[^memo]: 见 [@book]。\n\n[^memo-2]: 另一处。\n\n[^中文]: 备注。';
  const { html } = markdownToHtml(source, { features: { gfm: true } });
  const page = render(html, [book]);
  assert.match(page, /<h2 id="footnote-label">脚注<\/h2>/);
  assert.doesNotMatch(page, /sr-only|Back to reference/);
  assert.equal((page.match(/data-footnote-ref=/g) ?? []).length, 4);
  assert.equal((page.match(/data-footnote-backref=/g) ?? []).length, 4);
  assert.deepEqual([...page.matchAll(/aria-label="返回注释 ([\d.]+)"/g)].map(match => match[1]), ['1.1', '1.2', '2', '3']);
  assert.match(page, /见 <a [^>]*href="#ref-book"/);
  checkTargets(page);
});

test('保留代码、数学公式、链接、控件、属性与注释中的示例，不给普通文章增加段落', () => {
  const source = '<pre><code>[@none]</code></pre><code>[^x]</code><a href="./files/guide.pdf">[@none]</a>' +
    '<span class="katex">[@none]</span><math><mtext>[^x]</mtext></math><span class="math-inline">[@none]</span>' +
    '<button>[@none]</button><img src="/assets/p.png" alt="[@none]"><!-- [^x] -->';
  assert.equal(render(source), hastToHtml(htmlToHast(source, { fragment: true })));
  assert.equal(render('<p>短文</p>'), '<p>短文</p>');
});

test('未知文献、重复文献与缺失脚注都指出源文件、标识和修正位置', () => {
  for (const [content, refs, issue, help] of [
    ['<p>看 [@missing]。</p>', [book], '[@missing]', 'references'],
    ['<p>读文献</p>', [book, book], 'book', '重复'],
    ['<p>说明[^遗漏]。</p>', [], '[^遗漏]', '脚注内容'],
  ]) {
    assert.throws(() => render(content, refs), error =>
      error.message.includes(file) && error.message.includes(issue) && error.message.includes(help));
  }
});
