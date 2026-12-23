/** 只在临时内容目录复现作者常见误操作。这里与 Astro 构建入口调用相同的检查函数。 */
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { validateContent } from '../src/integrations/content-check.mjs';
import { schemas } from '../src/lib/content-schemas.ts';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'three-worlds-content-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function write(path, body) {
    const file = join(root, 'content', path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  cpSync(new URL('./fixtures/settings/', import.meta.url), join(root, 'content/settings'), { recursive: true });
  write('about/index.md', '---\ntitle: Example\n---\nShort bio');
  return { write, check: () => validateContent(root) };
}

const project = 'title: Example\ndescription: Summary';
const article = 'title: Post\ndate: "2026-01-03"';
const section = 'title: History\nformat: records';
const markdown = (fields, body = '') => `---\n${fields}\n---\n${body}`;

test('空列表和先上传的素材不产生误报。工作、博客、主页记录和独立区块都能通过校验', t => {
  const { write, check } = fixture(t);
  check();
  write('research/new/figures/chart.png', 'chart');
  write('research/new/files/论文 2026.pdf', 'file');
  check();
  write('research/new/index.md', markdown(project + '\ndraft: false\nstatus: Accepted\ncontribution: Author\nlinks:\n  - url: https://github.com/example/code',
    '![图](./figures/chart.png)\n\n[论文](<./files/论文 2026.pdf#page=2>)\n\n<!-- [注释](./files/none.pdf) -->\n\n`[代码](./files/none.pdf)`'));
  write('blog/post/index.md', markdown(article + '\ndraft: true'));
  write('about/sections/history/index.md', markdown(section + '\ndisplay: timeline\ndraft: false',
    '- 2026 | Example | Short\n- 2025 | Earlier | Short | Longer text'));
  write('blocks/work/news/index.md', markdown('title: News\ndraft: false'));
  write('blocks/blog/links/index.md', markdown('title: Links\nplacement: after\norder: 5\ndraft: true'));
  check();
  assert.deepEqual(schemas.workBlocks.parse({ title: 'News', draft: false }),
    { title: 'News', draft: false, order: 0, placement: 'before' });
  assert.equal(schemas.research.parse({ title: 'Lab', description: 'Demo', draft: false, emblem: 'lens' }).emblem, 'laptop');
});

for (const [name, fields, error] of [
  ['误拼草稿字段', 'dratf: true', /未知字段 dratf/],
  ['草稿冒号后缺空格', 'draft:true', /文件头格式有误/],
  ['漏填草稿状态', 'tags: [demo]', /draft: true/],
  ['用字符串冒充布尔值', 'draft: "false"', /不要加引号/],
  ['重复字段', 'draft: true\ndraft: false', /第 5 行.*字段重复/],
  ['重复链接字段', 'draft: true\nlinks:\n  - url: https://example.org\n    url: https://example.com', /第 7 行.*字段重复/],
  ['误拼资源列表', 'draft: true\nlink: []', /未知字段 link/],
  ['误拼内层字段', 'draft: true\nlinks:\n  - url: https://example.org\n    lable: Code', /未知字段 lable/],
  ['资源缺地址', 'draft: false\nlinks:\n  - label: Code', /links\[1\]\.url/],
  ['资源协议有误', 'draft: false\nlinks:\n  - url: javascript:void(0)', /完整网址/],
  ['网址缺斜线', 'draft: false\nlinks:\n  - url: https:example.com', /完整网址/],
  ['日期不合法', 'draft: false\ndate: "2025-02-29"', /有效日期/],
  ['未知卡片插画', 'draft: false\nemblem: bad', /laptop、chip、arm/],
  ['状态为空', 'draft: false\nstatus: "  "', /status.*非空/],
  ['贡献为空', 'draft: false\ncontribution: ""', /contribution.*非空/],
]) {
  test('禁止发布：' + name, t => {
    const { write, check } = fixture(t);
    write('research/example/index.md', markdown(project + '\n' + fields));
    assert.throws(check, error);
  });
}

for (const [path, body, error] of [
  ['about/index.md', markdown('title: Home\nportrait: ./figures/missing.png'), /portrait 找不到/],
  ['about/index.md', markdown('title: Home\nportrait: ../test.jpg'), /简介目录下的图片/],
  ['about/index.md', markdown('title: Home\nportraitFrame: { width: 101, background: "#cecbbe" }'), /1 到 100/],
  ['about/index.md', markdown('title: Home\nportraitFrame: { width: 67, background: red }'), /六位十六进制/],
  ['about/index.md', markdown('title: Home\ndraft:true'), /文件头格式有误/],
  ['about/index.md', markdown('title: Home\ndraft: true'), /未知字段 draft/],
  ['about/index.md', markdown('title: Home\nemblem: bad'), /branch、bloom、butterfly/],
  ['about/sections/demo/index.md', markdown('title: Demo\ndraft:true'), /文件头格式有误/],
  ['blog/post/index.md', markdown(article + '\ndraft: true\nemblem: bad'), /quill、hourglass、book/],
  ['work/post/index.md', '', /content\/research/],
  ['blog/unexpected.md', '', /my-entry\/index.md/],
  ['blog/My_Post/index.md', '', /小写英文/],
  ['blog/post/Index.md', '', /index.md/],
  ['blog/post/a.png', '', /figures/],
  ['settings/extra.md', '', /设置目录/],
  ['settings/work.md', markdown('label: New'), /content\/settings\/work.md/],
  ['blocks/blog/info/index.md', markdown('title: Info'), /draft: true/],
  ['blocks/work/info/index.md', markdown('title: Info\ndraft: true\nplacement: top'), /before、after/],
  ['about/sections/awards/index.md', markdown(section + '\ndraft: false', '\n- 2026 | No description'), /第 7 行.*3 或 4/],
  ['about/sections/jobs/index.md', markdown(section + '\ndraft: false', '- 2026 | | Short | Full'), /3 或 4/],
  ['about/sections/history/index.md', markdown('title: Demo\ndisplay: list\ndraft: false'), /format: records/],
  ['about/sections/interests/index.md', markdown('title: Demo\nplacement: page\ndraft: false\ntopics:\n  - title: Film\n    icon: unknown'), /film、gamepad/],
  ['blog/post/index.md', markdown(article + '\ndraft: false', '[下载](./files/lost.pdf)'), /第 6 行.*找不到 files\/lost.pdf/],
  ['blog/post/index.md', markdown(article + '\ndraft: false', '![插图](./figures/chart.png)'), /找不到 figures\/chart.png/],
  ['blog/post/index.md', markdown(article + '\ndraft: false', '[错误](javascript:void(0))'), /链接地址无效/],
]) {
  test('检查 ' + path + ' ' + error.source, t => {
    const { write, check } = fixture(t);
    write(path, body);
    assert.throws(check, error);
  });
}

test('设置保留占位符，不接受空数组、错别字、越界容量或重复区块', t => {
  const { write, check } = fixture(t);
  for (const [file, fields, issue] of [
    ['blog', 'blocks: [entries, entries]', /区块不能重复/],
    ['blog', 'blocks: []', /至少一组/],
    ['work', 'pageSize: 0', /1 至 100/],
    ['home', 'blocks: [entries]', /intro, sections/],
    ['site', 'back: Back', /保留占位符/],
    ['blog', 'lable: Новости', /未知字段 lable/],
  ]) {
    const path = 'settings/' + file + '.md';
    write(path, markdown(fields));
    assert.throws(check, issue);
    // 避免另一份设置的故意错误使本次断言误报。
    write(path, readFileSync(new URL('./fixtures/' + path, import.meta.url), 'utf8'));
  }
});
