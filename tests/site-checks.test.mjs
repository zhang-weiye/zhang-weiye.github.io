/** 核对分组完整性及统一入口的诊断。所有修改均限于临时项目。 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { checkContent, groups, testPlan } from '../scripts/site/checks.mjs';
import { previewOptions } from '../scripts/site/preview.mjs';
import { project } from './project.mjs';

const root = resolve(import.meta.dirname, '..');
const cli = (cwd, ...args) => spawnSync(process.execPath, ['scripts/site.mjs', ...args], {
  cwd, encoding: 'utf8', env: { ...process.env, SITE_CONTENT: 'real', ASTRO_TELEMETRY_DISABLED: '1' },
});

test('五组测试逐一登记，新增未登记的文件会阻止漏测', t => {
  const names = ['content', 'build', 'interaction', 'reading', 'performance'];
  assert.deepEqual(testPlan(root, 'all'), names);
  for (const name of names) {
    assert.deepEqual(testPlan(root, name), [name]);
    assert.ok(groups[name][1].length);
  }
  assert.throws(() => testPlan(root, 'constructor'), /未知测试组/);
  const cwd = project(t);
  mkdirSync(join(cwd, 'tests'));
  writeFileSync(join(cwd, 'tests/new.test.mjs'), '');
  assert.throws(() => testPlan(cwd, 'all'), /new\.test\.mjs/);
});

test('同一套预览选项可组合来源、草稿、端口，拒绝冲突和非本机参数', () => {
  assert.deepEqual(previewOptions([]), { source: undefined, drafts: false, port: 4321 });
  assert.deepEqual(previewOptions(['--demo']), { source: 'demo', drafts: false, port: 4321 });
  assert.deepEqual(previewOptions(['--real', '--drafts', '--port', '4765']), { source: 'real', drafts: true, port: 4765 });
  for (const flags of [['--demo', '--real'], ['--port', '0'], ['--port', '65536'], ['--host', '0.0.0.0']]) {
    assert.throws(() => previewOptions(flags));
  }
});

test('命令行在测试副本中定位 Blog 缺图栏目、来源文件、行号和文件名，修正后可以继续', t => {
  const cwd = project(t);
  const blog = join(cwd, 'content/blog/check-picture');
  const source = join(blog, 'index.md');
  mkdirSync(join(blog, 'figures'), { recursive: true });
  mkdirSync(join(cwd, 'content/about'));
  writeFileSync(join(cwd, 'content/about/index.md'), '---\ntitle: Home\n---\n');
  writeFileSync(source, '---\ntitle: Picture\ndate: "2026-12-24"\ndraft: false\n---\n![配图](./figures/chart.png)\n');
  // 只提供目录清单，故障应在执行任何子测试前被发现，不递归运行整套检查。
  mkdirSync(join(cwd, 'tests'));
  for (const [, files] of Object.values(groups)) {
    for (const file of files) writeFileSync(join(cwd, 'tests', file + '.test.mjs'), 'throw new Error("unexpected nested run")');
  }
  const result = cli(cwd, 'test', 'content');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /\/blog\/check-picture\//);
  assert.match(result.stderr, /content\/blog\/check-picture\/index\.md 第 6 行.*figures\/chart.png/);
  assert.doesNotMatch(result.stderr, /unexpected nested run/);
  cpSync(join(import.meta.dirname, 'fixtures/browser/portrait.png'), join(blog, 'figures/chart.png'));
  assert.doesNotThrow(() => checkContent(cwd, 'real'));
  assert.equal(existsSync(join(cwd, 'dist')), false);
});

test('真实统一入口可以新建并用指定编辑器打开草稿，帮助和参数错误都不发布', t => {
  const cwd = project(t);
  const before = readFileSync(join(cwd, 'content/settings/sources.md'));
  assert.match(cli(cwd, 'help').stdout, /publish --dry-run/);
  assert.equal(cli(cwd, 'new', 'blog', 'alpha', '--title', '第一篇').status, 0);
  assert.match(cli(cwd, 'list', 'blog').stdout, /本机草稿.*第一篇/);
  if (process.platform !== 'win32') {
    const script = join(cwd, 'local editor');
    writeFileSync(script, '#!/bin/sh\nprintf "%s" "$1" > opened.txt\n', { mode: 0o700 });
    assert.equal(cli(cwd, 'edit', 'blog', 'alpha', '--editor', script).status, 0);
    assert.equal(readFileSync(join(cwd, 'opened.txt'), 'utf8'), realpathSync(join(cwd, 'drafts/blog/alpha/index.md')));
  }
  assert.equal(cli(cwd, 'test', 'all', 'extra').status, 1);
  assert.equal(cli(cwd, 'unknown-command').status, 1);
  assert.equal(existsSync(join(cwd, 'content/blog/alpha')), false);
  assert.deepEqual(readFileSync(join(cwd, 'content/settings/sources.md')), before);
});
