/** 命令只接收临时目录，不读取当前工作区的个人草稿、回收站或设置。 */
import assert from 'node:assert/strict';
import { cpSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { entries } from '../scripts/site/entries.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'entry-commands-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = (...args) => join(root, ...args);
  cpSync(join(import.meta.dirname, '../templates'), path('templates'), { recursive: true });
  cpSync(join(import.meta.dirname, 'fixtures/settings'), path('content/settings'), { recursive: true });
  const read = file => readFileSync(path(file), 'utf8');
  const exists = file => existsSync(path(file));
  const run = (command, ...args) => {
    const messages = [];
    const previous = console.log;
    try {
      console.log = line => messages.push(line);
      entries(root, command, args);
    } finally {
      console.log = previous;
    }
    return messages.join('\n');
  };
  return { root, path, read, exists, run };
}

test('完整条目从导入、编辑、改名、公开、撤下到回收与恢复，始终保留图文和来源', t => {
  const { path, read, exists, run } = fixture(t);
  const sources = read('content/settings/sources.md');
  cpSync(join(import.meta.dirname, 'fixtures/reading/near-duplicates'), path('incoming/study'), { recursive: true });
  const md = read('incoming/study/index.md').replace('draft: true', 'draft: false # 保留').replace(/\r?\n/g, '\r\n');
  writeFileSync(path('incoming/study/index.md'), md);
  run('import', 'work', path('incoming/study/index.md'));
  const local = 'drafts/research/study';
  assert.equal(read('incoming/study/index.md'), md);
  assert.equal(read(local + '/index.md'), md.replace('draft: false', 'draft: true'));
  assert.match(run('list', 'work'), /drafts\/research\/study/);
  assert.throws(() => run('edit', 'work', 'study', '--editor', path('missing-editor')), /index\.md/);
  assert.match(run('rename', 'work', 'study', 'new'), /\/work\/study\/.*\/work\/new\//);
  assert.ok(exists(local));
  assert.throws(() => run('rename', 'work', 'study', 'new', '--confirm', 'new'), /未做修改/);
  run('rename', 'research', 'study', 'new', '--confirm', 'study');
  assert.match(run('promote', 'work', 'new'), /仅预览/);
  assert.ok(exists('drafts/research/new'));
  run('promote', 'work', 'new', '--confirm', 'new');
  const live = 'content/research/new';
  assert.ok(!exists('drafts/research/new'));
  assert.equal(read(live + '/index.md'), md);
  run('unpublish', 'work', 'new');
  assert.match(run('restore', 'work', 'new'), /仅预览/);
  assert.equal(read(live + '/index.md'), md.replace('draft: false', 'draft: true'));
  run('restore', 'work', 'new', '--confirm', 'new');
  run('delete', 'work', 'new');
  assert.ok(!exists(live));
  assert.match(run('list'), /回收站/);
  assert.match(run('restore', 'work', 'new'), /仅预览/);
  run('restore', 'work', 'new', '--confirm', 'new');
  for (const file of ['index.md', 'files/ranking.csv', 'figures/ranking.svg']) {
    assert.deepEqual(readFileSync(path(live, file)), readFileSync(path('incoming/study', file)));
  }
  assert.equal(read('content/settings/sources.md'), sources);
});

test('默认删除可恢复，永久删除仅限已回收且提供原名确认的条目', t => {
  const { exists, run, read } = fixture(t);
  run('new', 'blog', 'note', '--title', '一篇文章', '--date', '2024-02-29');
  const file = 'drafts/blog/note/index.md';
  const original = read(file);
  assert.match(original, /一篇文章/);
  assert.match(original, /date: "2024-02-29"/);
  assert.throws(() => run('delete', 'blog', 'note', '--permanent', '--confirm', 'note'), /回收站/);
  run('delete', 'blog', 'note');
  assert.throws(() => run('new', 'blog', 'note'), /已存在/);
  run('restore', 'blog', 'note');
  assert.equal(read(file), original);
  run('delete', 'blog', 'note');
  assert.match(run('delete', 'blog', 'note', '--permanent'), /无法通过 restore/);
  assert.throws(() => run('delete', 'blog', 'note', '--permanent', '--confirm', 'other'), /未做修改/);
  assert.equal(read('.site-trash.local/' + file), original);
  run('delete', 'blog', 'note', '--permanent', '--confirm', 'note');
  assert.ok(!exists('.site-trash.local/' + file));
  assert.ok(!exists(file));
});

test('沿用全部模板，纯正文导入自动补文件头，已有 YAML 只更新草稿字段', t => {
  const { path, read, exists, run } = fixture(t);
  for (const kind of ['records', 'experience', 'section', 'page', 'interests', 'work-block', 'blog-block']) {
    run('new', kind, kind);
    assert.match(run('list', kind), new RegExp('drafts/.*/' + kind));
  }
  writeFileSync(path('post.md'), '原文\n---\ndraft: false\n');
  run('import', 'blog', path('post.md'), '--slug', 'notes');
  assert.match(read('drafts/blog/notes/index.md'), /draft: true[\s\S]*原文\n---\ndraft: false/);
  writeFileSync(path('post.md'), '---\ntitle: 标题\ndate: "2026-01-01"\n---\n正文');
  run('import', 'blog', path('post.md'));
  assert.match(read('drafts/blog/post/index.md'), /draft: true\ntitle: 标题/);
  for (const [slug, source] of [
    ['bad', '---\ndraft: false\ndraft: true\n---\n'],
    ['missing', '![缺失](./figures/none.png)'],
    ['escape', '![越界](../outside.png)'],
  ]) {
    writeFileSync(path(slug + '.md'), source);
    assert.throws(() => run('import', 'blog', path(slug + '.md')));
    assert.ok(!exists('drafts/blog/' + slug));
  }
});

test('同名、非法路径、错误参数和跨区歧义不覆盖、不误删', t => {
  const { path, read, exists, run } = fixture(t);
  run('new', 'blog', 'note');
  run('new', 'blog', 'other');
  const file = 'drafts/blog/note/index.md';
  const original = read(file);
  for (const name of ['../escape', 'a/b', 'a\\b', '.', '', 'ABC', 'a--b']) {
    assert.throws(() => run('new', 'blog', name));
    assert.throws(() => run('rename', 'blog', 'note', name, '--confirm', 'note'));
  }
  assert.throws(() => run('rename', 'blog', 'note', 'other', '--confirm', 'note'), /已存在/);
  assert.throws(() => run('delete', 'blog', 'note', '--force'));
  cpSync(path('drafts/blog/note'), path('content/blog/note'), { recursive: true });
  for (const command of ['unpublish', 'promote', 'restore', 'delete', 'edit']) {
    assert.throws(() => run(command, 'blog', 'note'), /同名/);
  }
  assert.equal(read(file), original);
  assert.equal(read('content/blog/note/index.md'), original);
  assert.ok(!exists('.site-trash.local'));
});

test('外部目录、素材、草稿区或回收站中的链接不可越界读写', t => {
  const { path, run, read, exists } = fixture(t);
  mkdirSync(path('outside'));
  writeFileSync(path('outside/story.md'), '原件不动');
  symlinkSync(path('outside'), path('alias'), 'junction');
  assert.throws(() => run('import', 'blog', path('alias/story.md')), /链接/);
  symlinkSync(path('outside'), path('drafts'), 'junction');
  assert.throws(() => run('new', 'blog', 'note'), /链接/);
  unlinkSync(path('drafts'));
  run('new', 'blog', 'note');
  const attachment = path('drafts/blog/note/files/private.txt');
  linkSync(path('outside/story.md'), attachment);
  assert.throws(() => run('promote', 'blog', 'note', '--confirm', 'note'), /链接/);
  rmSync(attachment);
  symlinkSync(path('outside'), path('.site-trash.local'), 'junction');
  assert.throws(() => run('delete', 'blog', 'note'), /链接/);
  assert.ok(exists('drafts/blog/note/index.md'));
  assert.equal(read('outside/story.md'), '原件不动');
  assert.ok(!exists('outside/blog'));
});

test('未完成的草稿仍能找回，允许正式与演示同名但不覆盖，拒绝链接模板', t => {
  const { path, exists, run, read } = fixture(t);
  run('new', 'blog', 'trial');
  const file = 'drafts/blog/trial/index.md';
  writeFileSync(path(file), '暂未补足文件头');
  run('delete', 'blog', 'trial');
  run('restore', 'blog', 'trial');
  assert.equal(read(file), '暂未补足文件头');
  mkdirSync(path('examples/blog/same'), { recursive: true });
  writeFileSync(path('examples/blog/same/index.md'), 'Demo');
  run('new', 'blog', 'same');
  assert.equal(read('examples/blog/same/index.md'), 'Demo');
  assert.ok(exists('drafts/blog/same/index.md'));
  rmSync(path('templates/blog'), { recursive: true });
  symlinkSync(path('templates/section'), path('templates/blog'), 'junction');
  assert.throws(() => run('new', 'blog', 'unsafe'), /链接/);
  assert.ok(!exists('drafts/blog/unsafe'));
});
