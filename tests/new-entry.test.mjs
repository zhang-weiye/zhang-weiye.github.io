/** 在独立临时仓库中运行真实命令，避免测试草稿进入网站。 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

/** 只复制命令和模板。故意从另一个目录执行，确认所有路径都相对于脚本所在的项目。 */
function fixture(t) {
  const repo = resolve(import.meta.dirname, '..');
  const root = mkdtempSync(join(tmpdir(), 'three-worlds-entry-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const command = join(root, 'scripts/new-entry.mjs');
  cpSync(join(repo, 'scripts/new-entry.mjs'), command);
  cpSync(join(repo, 'templates'), join(root, 'templates'), { recursive: true });
  const run = (...args) => spawnSync(process.execPath, [command, ...args], { cwd: tmpdir(), encoding: 'utf8' });
  return { root, run };
}

test('三种模板创建草稿，保留中文、标点和合法闰日', (t) => {
  const { root, run } = fixture(t);
  const title = '研究: "引号" 与 $& #1';
  for (const [type, folder] of [['blog', 'blog'], ['research', 'research'], ['section', 'about/sections']]) {
    const args = type === 'section' ? [] : ['--date', '2024-02-29'];
    const result = run(type, 'paper-01', '--title', title, ...args);
    assert.equal(result.status, 0, result.stderr);
    const item = join(root, 'content', folder, 'paper-01');
    const text = readFileSync(join(item, 'index.md'), 'utf8');
    assert.equal(JSON.parse(text.match(/^title: (.+)$/m)[1]), title);
    assert.match(text, /^draft: true$/m);
    assert.match(text, type === 'section' ? /^order: 10/m : /^date: "2024-02-29"$/m);
    if (type === 'research') {
      assert.match(text, /^# status: /m);
      assert.match(text, /^description: /m);
    }
    for (const dir of ['figures', 'files']) {
      assert.ok(existsSync(join(root, 'templates', type, dir)), '复制文件夹和命令创建的材料目录应当一致');
      assert.ok(existsSync(join(item, dir)));
    }
  }
});

test('不覆盖同名条目，保留模板正文中的分隔线', (t) => {
  const { root, run } = fixture(t);
  const template = join(root, 'templates/blog/index.md');
  writeFileSync(template, '\n---\n保留正文。\n', { flag: 'a' });
  assert.equal(run('blog', 'notes').status, 0);
  const entry = join(root, 'content/blog/notes/index.md');
  const before = readFileSync(entry, 'utf8');
  assert.match(before, /^date: "\d{4}-\d{2}-\d{2}"$/m);
  assert.match(before, /---\n保留正文。/);
  const duplicate = run('blog', 'notes', '--title', '替换');
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.stderr, /已存在/);
  assert.equal(readFileSync(entry, 'utf8'), before);
});

test('帮助和无效参数不创建目录，拒绝意外改成发布状态的模板', (t) => {
  const { root, run } = fixture(t);
  assert.equal(run('--help').status, 0);
  assert.match(run().stdout, /npm run new -- blog/);
  for (const args of [
    ['blog', '../escape'], ['blog', 'a/b'], ['blog', 'a\\b'], ['blog', 'A-b'], ['blog', 'a--b'],
    ['unknown', 'entry'], ['section', 'entry', '--date', '2026-09-10'],
    ['blog', 'entry', '--date', '2025-02-29'], ['research', 'entry', '--date', '2024-13-05'],
    ['section', 'entry', '--title', '  '], ['blog', 'entry', '--title', 'one\ndraft: false'],
  ]) assert.equal(run(...args).status, 1, args.join(' '));
  const template = join(root, 'templates/blog/index.md');
  writeFileSync(template, readFileSync(template, 'utf8').replace('draft: true', 'draft: false'));
  assert.equal(run('blog', 'notes').status, 1);
  assert.equal(existsSync(join(root, 'content')), false);
});

test('拒绝通过符号链接写入其他目录', (t) => {
  const { root, run } = fixture(t);
  const outside = join(root, 'outside');
  mkdirSync(outside);
  mkdirSync(join(root, 'content'));
  symlinkSync(outside, join(root, 'content/blog'), 'junction');
  assert.equal(run('blog', 'escape').status, 1);
  assert.equal(existsSync(join(outside, 'escape')), false);
});

test('Work 别名、首页记录、独立页和列表区块从对应的模板创建', (t) => {
  const { root, run } = fixture(t);
  const cases = [
    ['work', 'research', 'research'], ['work-block', 'blocks/work', 'block'],
    ['blog-block', 'blocks/blog', 'block'], ['page', 'about/sections', 'page'],
    ['records', 'about/sections', 'records'], ['experience', 'about/sections', 'experience'],
    ['interests', 'about/sections', 'interests'],
  ];
  for (const [type, parent, template] of cases) {
    const source = readFileSync(join(root, 'templates', template, 'index.md'), 'utf8');
    const args = type === 'work' ? ['--date', '2026-04-03'] : [];
    const result = run(type, 'my-' + type, '--title', 'New entry', ...args);
    assert.equal(result.status, 0, result.stderr);
    const created = readFileSync(join(root, 'content', parent, 'my-' + type, 'index.md'), 'utf8');
    assert.equal(created, source.replace(/^title: .*$/m, 'title: "New entry"').replace(/^date: .*$/m, 'date: "2026-04-03"'));
  }
  assert.equal(run('research', 'my-work').status, 1);
  assert.equal(run('introduction', 'new').status, 1);
});
