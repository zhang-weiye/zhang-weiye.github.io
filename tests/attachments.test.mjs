/** 附件的输入边界和磁盘访问测试。完整页面与发布范围由 publishing.test.mjs 验证。 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { attachments, entryDirectory, openAttachment, parseAttachment } from '../src/integrations/attachments.mjs';

test('附件名支持中英文、空格及页码，普通链接保持原状', () => {
  assert.deepEqual(parseAttachment('./files/论文%202026.pdf#page=3'), { name: '论文 2026.pdf', suffix: '#page=3' });
  assert.equal(parseAttachment('files/slides.PPTX').name, 'slides.PPTX');
  assert.equal(parseAttachment('./figures/chart.png'), null);
  assert.equal(parseAttachment('https://example.org/files/report.pdf'), null);
  assert.equal(entryDirectory('content/about/sections/awards/index.md'), 'about/sections/awards');
});

test('拒绝越界、隐藏文件、嵌套路径、错误编码和网页脚本', () => {
  for (const file of ['../secret.pdf', '%2E%2E%2Fsecret.pdf', '%5Csecret.pdf', '.private.pdf', 'sub/file.txt', '%ZZ.pdf', 'bad.html', 'script.js']) {
    assert.throws(() => parseAttachment('./files/' + file), /附件/);
  }
  for (const path of ['content/blog/../not-an-entry/index.md', 'examples/../content/about/index.md',
    'examples/blog/%2e%2e/index.md', '/examples/about/index.md', 'other/blog/post/index.md', 'examples/blog/post/other.md']) {
    assert.throws(() => entryDirectory(path), /附件目录/);
  }
});

test('示例和正式条目共用下载网址，仅读取当前来源的同名文件', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'three-worlds-sources-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const read = (source, name) => openAttachment(pathToFileURL(dir), source + '/blog/post/index.md', name);
  for (const source of ['examples', 'content']) {
    for (const folder of ['about', 'about/sections/work', 'research/paper', 'blog/post', 'blocks/work/intro', 'blocks/blog/intro']) {
      assert.equal(entryDirectory(source + '/' + folder + '/index.md'), folder);
    }
    const files = join(dir, source, 'blog/post/files');
    await mkdir(files, { recursive: true });
    await writeFile(join(files, 'report.pdf'), source);
    await writeFile(join(files, source + '.pdf'), source);
  }
  assert.equal(await (await read('content', 'report.pdf')).text(), 'content');
  assert.equal(await (await read('examples', 'report.pdf')).text(), 'examples');
  await assert.rejects(read('content', 'examples.pdf'), /请检查 content\//);
  await assert.rejects(read('examples', 'content.pdf'), /请检查 examples\//);
  await symlink(join(dir, 'content/blog/post/files/report.pdf'), join(dir, 'examples/blog/post/files/cross.pdf'));
  await assert.rejects(read('examples', 'cross.pdf'), /符号链接/);
});

test('开发预览拦截两个来源的附件直连，仅放行下载路由', () => {
  let handle;
  const middlewares = { use(fn) { handle = fn; } };
  attachments().hooks['astro:server:setup']({ server: { middlewares } });
  for (const url of ['/content/about/files/cv.pdf', '/preview/examples/blog/post/files/report.pdf', '/%65xamples/about/files/cv.pdf',
    '/.site-trash.local/content/blog/hidden/index.md', '/preview/%2esite-trash.local/drafts/blog/a/figures/private.png']) {
    const res = { statusCode: 200, end() {} };
    handle({ url }, res, () => assert.fail('不应直接访问源附件'));
    assert.equal(res.statusCode, 404);
  }
  const req = { url: '/preview/downloads/blog/post/report.pdf?version=1' };
  let allowed = false;
  handle(req, {}, () => { allowed = true; });
  assert.ok(allowed);
  assert.equal(req.url, '/preview/downloads/blog/post/report.pdf/?version=1');
});

test('正常读取条目文档，拒绝丢失文件与跨目录符号链接', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'three-worlds-files-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const files = join(dir, 'content/about/files');
  const read = name => openAttachment(pathToFileURL(dir), 'content/about/index.md', name);
  await mkdir(files, { recursive: true });
  await writeFile(join(files, 'CV.pdf'), 'sample');
  assert.equal(await (await read('CV.pdf')).text(), 'sample');
  await assert.rejects(read('missing.pdf'), /不存在|是否存在/);
  await writeFile(join(dir, 'private.pdf'), 'private');
  await symlink(join(dir, 'private.pdf'), join(files, 'linked.pdf'));
  await assert.rejects(read('linked.pdf'), /符号链接/);
});
