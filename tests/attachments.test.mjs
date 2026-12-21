/** 附件的输入边界和磁盘访问测试。完整页面与发布范围由 publishing.test.mjs 验证。 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { entryDirectory, openAttachment, parseAttachment } from '../src/integrations/attachments.mjs';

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
  assert.throws(() => entryDirectory('content/blog/../not-an-entry/index.md'), /附件目录/);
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
