/** 发布命令只访问临时工作区与同目录的裸仓库。用替身检查顺序，避免递归启动整套测试。 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { confirmDeployment, release } from '../scripts/site/release.mjs';

const article = 'content/blog/note/index.md';
const isolatedKeys = () => Object.keys(process.env).filter(key => key.startsWith('GIT_') ||
  ['SITE_BASE', 'SITE_CONTENT', 'LOCAL_DRAFT_PREVIEW'].includes(key));
const inherited = Object.fromEntries(isolatedKeys().map(key => [key, process.env[key]]));

// 包括 release 启动的子进程。不能继承外部工作区、用户钩子、凭据或远程 URL 改写。
before(() => {
  for (const key of isolatedKeys()) delete process.env[key];
  Object.assign(process.env, {
    GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1', GIT_ALLOW_PROTOCOL: 'file',
    GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: devNull,
  });
});
after(() => {
  for (const key of isolatedKeys()) delete process.env[key];
  Object.assign(process.env, inherited);
});

/** 每项独立建立 main 的已推送基线。检查远端时直接读裸仓库，不依赖本地跟踪引用。 */
function fixture(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'three-worlds-release-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, 'site'), origin = join(dir, 'origin.git');
  mkdirSync(root);
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe', encoding: 'utf8' }).trim();
  const write = (path, value) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), value);
  };
  const head = () => git('rev-parse', 'HEAD');
  const remote = (branch = 'main') => git('--git-dir=' + origin, 'for-each-ref', '--format=%(objectname)', 'refs/heads/' + branch);
  const change = () => {
    write(article, 'second edition\n');
    git('commit', '-qam', 'Update note');
    return head();
  };
  git('init', '-q', '-b', 'main', '--template=');
  git('config', 'user.name', 'Release Fixture');
  git('config', 'user.email', 'release@example.invalid');
  git('init', '-q', '--bare', '-b', 'main', '--template=', origin);
  git('remote', 'add', 'origin', origin);
  write(article, 'first edition\n');
  git('add', '--', article);
  git('commit', '-qm', 'Baseline');
  git('push', '-qu', 'origin', 'main');
  const initial = head(), calls = [];
  const run = async (command, args = [], hooks = {}) => release(root, command, args, {
    review(path) {
      assert.equal(path, root);
      calls.push('review');
      hooks.review?.();
    },
    async verify(path) {
      assert.equal(path, root);
      calls.push('verify');
      await hooks.verify?.();
    },
    async deploy(path, sha) {
      assert.equal(path, root);
      assert.equal(sha, remote(), '核验部署前必须已推送这一版 main');
      assert.equal(sha, head());
      calls.push('deploy');
      await hooks.deploy?.();
    },
    log() {},
  });
  return { git, head, write, remote, initial, change, run, calls, dir };
}

test('回退旧条目只收起本次遗留的空目录，保留忽略的文件、目录链接和无关目录', async t => {
  const { dir, git, write, run, remote, initial } = fixture(t);
  const site = join(dir, 'site');
  const folders = ['about/sections/job', 'research/study', 'blog/read', 'blocks/work/intro', 'blocks/blog/intro'];
  write('.gitignore', '*.local\n');
  for (const folder of folders) {
    write('content/' + folder + '/index.md', 'example');
    for (const child of ['files', 'figures']) mkdirSync(join(site, 'content', folder, child));
  }
  git('add', '--', 'content', '.gitignore');
  git('commit', '-qm', 'Add entries');
  const spare = join(site, 'content/blog/spare/files');
  mkdirSync(spare, { recursive: true });
  const link = join(site, 'content/blocks/blog/intro/files');
  rmSync(link, { recursive: true });
  symlinkSync(spare, link, 'junction');
  write('content/blocks/work/intro/figures/data.local', 'keep');
  // 忽略规则在真实项目中随基线保留，此处也把它写进本地排除表。
  write('.git/info/exclude', '*.local\nfiles\n');
  await run('rollback', [git('rev-parse', 'HEAD')]);
  for (const folder of folders.slice(0, 3)) assert.equal(existsSync(join(site, 'content', folder)), false);
  assert.equal(realpathSync(link), spare);
  assert.equal(readFileSync(join(site, 'content/blocks/work/intro/figures/data.local'), 'utf8'), 'keep');
  assert.equal(remote(), initial);
});

test('保存只提交点名的文件，原有暂存区和远端不变', async t => {
  const { git, write, remote, initial, run, calls } = fixture(t);
  write('notes.md', 'staged');
  git('add', '--', 'notes.md');
  write('notes.md', 'later edit');
  write(article, 'new edition');
  const image = 'content/blog/note/figures/test image.png';
  write(image, 'picture');
  await run('save', ['Update one entry', '--', article, image]);
  assert.equal(git('log', '-1', '--format=%s'), 'Update one entry');
  assert.deepEqual(git('diff', '--name-only', initial, 'HEAD').split('\n').sort(), [article, image].sort());
  assert.equal(git('diff', '--cached', '--name-only'), 'notes.md');
  assert.equal(git('show', ':notes.md'), 'staged');
  assert.equal(git('diff', '--name-only'), 'notes.md');
  assert.equal(remote(), initial);
  assert.deepEqual(calls, []);
});

test('保存不能把本机草稿或回收站带入历史，即使临时项目没有忽略规则', async t => {
  const { write, head, initial, run, git } = fixture(t);
  for (const file of ['drafts/blog/secret/index.md', '.site-trash.local/content/blog/removed/index.md']) {
    write(file, 'local only');
    await assert.rejects(run('save', ['Never commit this', '--', file]));
    assert.equal(head(), initial);
    assert.equal(git('diff', '--cached', '--name-only'), '');
  }
});

test('已经从工作区删除的本机草稿也不能随中间提交进入远端', async t => {
  const { git, write, run, calls, remote, initial } = fixture(t);
  const draft = 'drafts/blog/secret/index.md';
  write(draft, 'never upload');
  git('add', '--', draft);
  git('commit', '-qm', 'Accidentally saved a draft');
  git('rm', '-q', '--', draft);
  git('commit', '-qm', 'Deleted the draft');
  await assert.rejects(run('publish'));
  assert.equal(remote(), initial);
  assert.ok(!calls.includes('deploy'));
});

test('可以在主分支和其他分支离线预演发布，每次先核对再验证，不触发部署', async t => {
  const { git, change, dir, run, calls, initial, remote } = fixture(t);
  change();
  await run('publish', ['--dry-run']);
  assert.deepEqual(calls, ['review', 'verify']);
  assert.equal(remote(), initial);
  calls.length = 0;
  git('switch', '-qc', 'notes');
  git('remote', 'set-url', 'origin', join(dir, 'missing.git'));
  for (const command of ['push', 'publish']) await run(command, ['--dry-run']);
  assert.deepEqual(calls, ['review', 'verify', 'review', 'verify']);
  assert.equal(remote(), initial);
  assert.equal(remote('notes'), '');
});

test('上传仅更新同名分支，主分支只能走发布，其他分支不能代为发布', async t => {
  const { git, change, run, calls, initial, remote } = fixture(t);
  const next = change();
  await assert.rejects(run('push'));
  assert.equal(remote(), initial);
  git('switch', '-qc', 'topic/article');
  await assert.rejects(run('publish'));
  assert.equal(remote('topic/article'), '');
  assert.equal(remote(), initial);
  calls.length = 0;
  await run('push');
  assert.deepEqual(calls, ['review', 'verify']);
  assert.equal(remote('topic/article'), next);
  assert.equal(remote(), initial);
});

test('正式发布拒绝已修改、已暂存或未纳入版本的内容', async t => {
  const { git, write, change, run, calls, initial, remote } = fixture(t);
  change();
  write(article, 'not reviewed');
  await assert.rejects(run('publish'));
  git('add', '--', article);
  await assert.rejects(run('publish'));
  git('restore', '--staged', '--worktree', '--', article);
  write('untracked.md', 'not reviewed');
  await assert.rejects(run('publish'));
  assert.ok(!calls.includes('deploy'));
  assert.equal(remote(), initial);
});

test('公开范围核对失败或完整验证失败都不会上传', async t => {
  const { git, change, run, calls, initial, remote } = fixture(t);
  change();
  const fail = () => { throw new Error('fixture failure'); };
  await assert.rejects(run('publish', [], { review: fail }));
  assert.deepEqual(calls, ['review']);
  calls.length = 0;
  await assert.rejects(run('publish', [], { verify: fail }));
  assert.deepEqual(calls, ['review', 'verify']);
  git('switch', '-qc', 'notes');
  calls.length = 0;
  await assert.rejects(run('push', [], { verify: fail }));
  assert.deepEqual(calls, ['review', 'verify']);
  assert.equal(remote('notes'), '');
  assert.equal(remote(), initial);
});

for (const mode of ['改写正文', '新增提交']) {
  test('验证期间发生' + mode + '会阻止发布', async t => {
    const { git, write, change, run, calls, initial, remote } = fixture(t);
    change();
    await assert.rejects(run('publish', [], { verify() {
      if (mode === '改写正文') write(article, 'changed during verification');
      else git('commit', '-q', '--allow-empty', '-m', 'Unverified change');
    } }));
    assert.deepEqual(calls, ['review', 'verify']);
    assert.equal(remote(), initial);
  });
}

test('已推送后部署失败仍应报错，可在本地创建反向提交并重新发布', async t => {
  const { git, change, run, calls, head, initial, remote } = fixture(t);
  const pushed = change();
  await assert.rejects(run('publish', [], { deploy() { throw new Error('deployment failed'); } }),
    error => error.message.includes('review-deploy ' + pushed));
  assert.deepEqual(calls, ['review', 'verify', 'deploy']);
  assert.equal(remote(), pushed);
  calls.length = 0;
  await run('review-deploy', [pushed]);
  assert.deepEqual(calls, ['deploy']);
  calls.length = 0;
  await run('rollback', [pushed]);
  const reverted = head();
  assert.equal(git('rev-parse', 'HEAD^'), pushed);
  assert.equal(git('diff', '--name-only', initial, reverted), '');
  assert.equal(remote(), pushed);
  assert.deepEqual(calls, []);
  await run('publish');
  assert.deepEqual(calls, ['review', 'verify', 'deploy']);
  assert.equal(remote(), reverted);
});

// 以下只返回内存中的工作流数据，不启动 gh，也不调用真实计时器。
const sha = 'a'.repeat(40);
const done = {
  databaseId: 7, headSha: sha, url: 'https://example.invalid/runs/7', status: 'completed', conclusion: 'success',
};
const other = { ...done, headSha: 'b'.repeat(40), databaseId: 8 };
const deployed = { name: 'deploy', conclusion: 'success' };
const confirm = query => confirmDeployment(tmpdir(), sha, 'test/test', query, async () => {});

test('部署核验等待指定提交，核对 main 上的 Pages 推送和对应 deploy 作业', async () => {
  const pending = { ...done, status: 'in_progress', conclusion: null };
  const replies = [[other], [pending], [other, done]];
  let inspected = 0;
  const url = await confirm(args => {
    const option = key => args[args.indexOf(key) + 1];
    assert.equal(option('--repo'), 'test/test');
    if (args[1] === 'list') {
      assert.equal(option('--commit'), sha);
      assert.equal(option('--workflow'), 'pages.yml');
      assert.equal(option('--branch'), 'main');
      assert.equal(option('--event'), 'push');
      return JSON.stringify(replies.shift());
    }
    assert.deepEqual(args.slice(0, 3), ['run', 'view', '7']);
    inspected++;
    return JSON.stringify({ headSha: sha, jobs: [deployed] });
  });
  assert.equal(url, done.url);
  assert.equal(inspected, 1);
  assert.equal(replies.length, 0);
});

test('工作流失败、部署跳过或详情提交不符时，不能误报部署成功', async () => {
  for (const [run, detail] of [
    [{ ...done, conclusion: 'failure' }, null],
    [done, { headSha: sha, jobs: [{ name: 'build', conclusion: 'success' }, { ...deployed, conclusion: 'skipped' }] }],
    [done, { headSha: other.headSha, jobs: [deployed] }],
  ]) {
    await assert.rejects(confirm(args => JSON.stringify(args[1] === 'list' ? [run] : detail)),
      error => error.message.includes(done.url));
  }
});

test('始终只有其他提交的成功记录时，有界重试后仍应失败', async () => {
  let polls = 0;
  await assert.rejects(confirm(() => {
    polls++;
    return JSON.stringify([other]);
  }));
  assert.ok(polls > 1);
});
