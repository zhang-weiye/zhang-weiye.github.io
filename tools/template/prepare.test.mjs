/** 仅在维护模板的源仓库运行。不会给独立作者仓库增加分发工具或依赖。 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { editions, inspect, validate } from './prepare.mjs';

const root = resolve(import.meta.dirname, '../..');
const { commit, blank, demo } = await editions();

test('所有应用、维护工具、作者模板、浏览器用例和字体许可都已纳入公共清单', () => {
  const tracked = execFileSync('git', ['ls-tree', '-rz', '--name-only', commit, '--',
    'src', 'scripts', 'tests', 'templates', 'public', 'licenses', '.github'], { cwd: root }).toString().split('\0').filter(Boolean);
  for (const path of tracked) assert(blank.has(path), path + ' 未审核，请先检查公共清单');
  for (const [path, bytes] of blank) {
    if (!/^content\/settings\/(?:sources|share)\.md$/.test(path)) assert(bytes.equals(demo.get(path)), path);
    assert(!/^(?:examples|tools)\//.test(path));
  }
  for (const path of demo.keys()) if (!blank.has(path)) assert(path.startsWith('examples/'), path);
});

test('三栏来源与收录默认值正确。演示只有公开的十份文稿和一张阅读窗插画', () => {
  for (const [tree, source] of [[blank, 'real'], [demo, 'demo']]) {
    const rules = tree.get('content/settings/sources.md').toString();
    for (const key of ['home', 'work', 'blog']) assert.match(rules, new RegExp('^' + key + ': ' + source + '$', 'm'));
    const share = tree.get('content/settings/share.md').toString();
    assert.match(share, /^index: false$/m);
    assert.match(share, /^origin: https:\/\/example\.org$/m);
    const content = [...tree.keys()].filter(path => /^content\/(?!settings\/).*\.md$/.test(path));
    assert.deepEqual(content, ['content/about/index.md']);
  }
  const examples = [...demo.keys()].filter(path => path.startsWith('examples/') && !path.endsWith('/.gitkeep'));
  for (const [prefix, count] of [['about', 4], ['blog', 3], ['research', 3]]) {
    assert.equal(examples.filter(path => path.startsWith('examples/' + prefix + '/') && path.endsWith('/index.md')).length, count);
  }
  assert.deepEqual(examples.filter(path => !path.endsWith('.md')), ['examples/about/figures/reading-window.png']);
  assert.match(demo.get('examples/about/index.md').toString(), /^portrait: \.\/figures\/reading-window\.png$/m);
});

test('拒绝历史、草稿、缓存、凭据和越界路径。故障样本全部在内存中', () => {
  for (const name of ['../file', '/file', 'src/../../outside', '.git/config', '.astro/cache', '.env.development',
    'drafts/note/index.md', '.site-trash.local/record', '.npmrc', 'x.pem', 'dist/index.html', 'node_modules/js']) {
    assert.throws(() => validate(name, Buffer.alloc(0), 'demo'), /禁止导出路径/);
  }
  assert.throws(() => validate('examples/blog/test/index.md', Buffer.from('---\ndraft: true\n---'), 'demo'), /未发布条目/);
  assert.throws(() => validate('docs/notes.md', Buffer.from('-----BEGIN PRIVATE KEY-----'), 'blank'), /需人工复核/);
});

test('候选核验对多余目录、字节变化、文件链接和缺失文件报错', t => {
  const dir = mkdtempSync(join(tmpdir(), 'three-worlds-template-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const expected = new Map([['site.md', Buffer.from('original')]]);
  const file = join(dir, 'site.md');
  const check = () => inspect(dir, expected);
  assert.throws(check, /缺少/);
  writeFileSync(file, 'changed');
  assert.throws(check, /不符/);
  writeFileSync(file, 'original');
  check();
  mkdirSync(join(dir, '.git'));
  assert.throws(check, /多余/);
  rmSync(join(dir, '.git'), { recursive: true });
  rmSync(file);
  symlinkSync(dir, file, 'junction');
  assert.throws(check, /不符/);
});
