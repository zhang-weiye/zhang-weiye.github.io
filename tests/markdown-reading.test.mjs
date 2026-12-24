/** 从 Markdown 源码到独立发布目录，复测读者行为依赖的结构、路径和公开边界。 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { htmlToHast } from 'satteri';
import { articleMarkdown } from '../src/integrations/article-markdown.mjs';
import { inspectEntry } from '../src/integrations/content-check.mjs';
import { prepareArticle } from '../src/lib/article.mjs';
import { project } from './project.mjs';

const labels = {
  contents: '目录', copy: '复制', copied: '已复制', manualCopy: '请手动复制', output: '结果', code: '代码',
  table: '表格', enlarge: '查看图片', references: '文献', footnotes: '注解', backToCitation: '返回引用', backToNote: '返回注解',
};
const file = 'content/blog/demo/index.md';
const renderer = await articleMarkdown().createRenderer({});
async function article(source, options = {}) {
  const { code } = await renderer.render(source, { fileURL: new URL(file, 'file:///tmp/') });
  return prepareArticle(code, { labels, file, ...options });
}

test('目录支持自动、指定开关和同名标题，正文计数不包括脚注和参考文献', async () => {
  const short = '## 说明\n\n## 说明\n\n### A\n\n## 短文\n\n段落[^1]\n\n[^1]: 备注';
  assert.deepEqual((await article(short)).headings, []);
  const long = short + '\n\n## 补充';
  assert.deepEqual((await article(long)).headings.map(h => h.id), ['说明', '说明-1', 'a', '短文', '补充', 'footnote-label']);
  assert.deepEqual((await article(long, { toc: false })).headings, []);
  assert.equal((await article('### 小节', { toc: true })).headings[0].label, '小节');
  const same = await article('## Article references\n\n## 🌼', { toc: true, references: [{ id: 'a', text: 'A' }] });
  assert.deepEqual(same.headings.map(h => h.id), ['article-references-2', 'section-2', 'article-references']);
});

test('语法高亮与结果块保持原始空格、空行和特殊符号，代码内示例不被解释', async () => {
  const input = '  print("<b>&")  \n\n  # [@none] $x$ \\eqref{missing}\n';
  const output = ' A  3\n<script>ignored()</script>\n';
  const { html, math } = await article('```python\n' + input + '\n```\n\n```output\n' + output + '\n```');
  const root = htmlToHast(html, { fragment: true });
  const content = node => node.value ?? node.children.map(content).join('');
  const values = [];
  function collect(node) {
    if (node.tagName === 'code') values.push(content(node));
    else node.children?.forEach(collect);
  }
  collect(root);
  assert.equal(math, false);
  assert.deepEqual(values, [input, output]);
  assert.equal(html.match(/class="code-copy"/g)?.length, 1);
  assert.match(html, /class="line"/);
  assert.match(html, /class="output-label">结果/);
  assert.doesNotMatch(html, /<script>/);
});

test('公式预排版、前向编号、无脚本链接和中文文件定位', async () => {
  const source = '见式 \\eqref{eq:test}。行内 $x+1$。\n\n$$\n\\frac{x}{2}\n\\label{eq:test}\n$$';
  const { html, math } = await article(source);
  assert.equal(math, true);
  assert.match(html, /href="#equation-eq:test">\(1\)/);
  assert.match(html, /class="equation" id="equation-eq:test"/);
  assert.equal(html.match(/class="katex-mathml"/g)?.length, 2);
  assert.doesNotMatch(html, /<script|\\label\{/);
  for (const [bad, cause] of [
    ['见 \\eqref{missing}', '找不到公式 missing'],
    [source + '\n\n' + source, '公式标识重复'],
    ['行内 $x\\label{a}$。', '独立公式'],
    ['$$\n\\badCommand{x}\n$$', '第 1 个公式'],
    ['[@absent]', '找不到文献'],
  ]) await assert.rejects(article(bad), error => error.message.includes(file) && error.message.includes(cause));
  const { code } = await renderer.render('金额 $20 和 $30', { fileURL: new URL('file:///tmp/content/about/index.md') });
  assert.equal(code.trim(), '<p>金额 $20 和 $30</p>');
});

test('文件头只接收布尔目录开关、合法文献标识和完整链接', () => {
  const post = fields => inspectEntry(file, 'blog', '---\ntitle: Demo\ndate: "2026-12-24"\ndraft: false\n' + fields + '\n---\n');
  assert.throws(() => post('toc: "true"'), /toc/);
  assert.throws(() => post('references: [{id: Bad-ID, text: A}]'), /文献 id/);
  assert.throws(() => post('references: [{id: ok, text: A, url: "file:\/\/local"}]'), /HTTP/);
  assert.doesNotThrow(() => post('toc: true\nreferences: [{id: ref-1, text: 论文}]'));
});

test('在子路径发布两栏长文、修改单篇、撤回内容与附件，短文和首页不加载数学资源', { timeout: 120000 }, t => {
  const cwd = project(t);
  const dist = join(cwd, 'dist');
  const read = route => readFileSync(join(dist, route, 'index.html'), 'utf8');
  const build = () => execFileSync(process.execPath, ['scripts/build.mjs'], {
    cwd, env: { ...process.env, SITE_BASE: '/preview', SITE_CONTENT: 'real', ASTRO_TELEMETRY_DISABLED: '1' },
  });
  const about = join(cwd, 'content/about');
  mkdirSync(about, { recursive: true });
  writeFileSync(join(about, 'index.md'), '---\ntitle: Home\n---\nHello');
  const folder = section => join(cwd, 'content', section, 'near-duplicates');
  const update = (section, change) => {
    const path = join(folder(section), 'index.md');
    writeFileSync(path, change(readFileSync(path, 'utf8')));
  };
  for (const section of ['blog', 'research']) {
    cpSync(join(import.meta.dirname, 'fixtures/reading/near-duplicates'), folder(section), { recursive: true });
    update(section, md => md.replace('draft: true', 'draft: false'));
  }
  const short = join(cwd, 'content/blog/short');
  mkdirSync(short);
  writeFileSync(join(short, 'index.md'), '---\ntitle: Short\ndate: "2026-12-21"\ndraft: false\n---\n## Short\n\nText.');
  build();
  for (const [page, section] of [['blog', 'blog'], ['work', 'research']]) {
    const html = read(page + '/near-duplicates');
    for (const marker of ['article-toc', 'code-output', 'data-language="python"', 'class="table-scroll"',
      'style="text-align: right"', 'figure-zoom', '<figcaption>图 1', 'class="image-viewer"', 'class="equation"',
      'class="references"', 'class="footnotes"', 'class="katex-mathml"', 'href="/preview/assets/tex/katex.css"',
      'href="/preview/downloads/' + section + '/near-duplicates/ranking.csv"', 'class="article-download" download']) {
      assert.ok(html.includes(marker), page + ' ' + marker);
    }
    assert.equal(html.match(/class="code-copy"/g)?.length, 2);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size);
    for (const [, id] of html.matchAll(/ href="#([^"]+)"/g)) assert.ok(ids.includes(id), id);
    assert.deepEqual(readFileSync(join(dist, 'downloads', section, 'near-duplicates/ranking.csv')), readFileSync(join(folder(section), 'files/ranking.csv')));
  }
  for (const route of ['', 'blog', 'work', 'blog/short']) assert.doesNotMatch(read(route), /assets\/tex|class="article-toc"|class="image-viewer"/);
  update('blog', md => md.replace('title: ', 'toc: false\ntitle: ').replace('为什么最有用的答案只排第三？', '本地修改'));
  build();
  assert.match(read('blog/near-duplicates'), /本地修改/);
  assert.doesNotMatch(read('blog/near-duplicates'), /class="article-toc"/);
  assert.match(read('work/near-duplicates'), /class="article-toc"/);
  for (const section of ['research', 'blog']) update(section, md => md.replace('draft: false', 'draft: true'));
  build();
  assert.ok(!existsSync(join(dist, 'assets/tex')));
  assert.ok(!readdirSync(dist, { recursive: true }).some(path => /near-duplicates|ranking\./.test(path)));
  assert.doesNotMatch(read('blog') + read('work'), /本地修改|最有用的答案/);
  assert.match(read('blog/short'), /Text\./);
});
