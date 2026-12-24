/** 本地记录、分支上传和公开发布分开执行。所有对外写入只推送本次实际通过检查的提交。 */
import { execFileSync, spawnSync } from 'node:child_process';
import { realpathSync, rmdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { entryFolders, slugPattern } from '../../src/lib/content-schemas.ts';
import { directory } from './entries-files.mjs';

function run(root, program, args) {
  const result = spawnSync(program, args, { cwd: root, encoding: 'utf8', timeout: 120000, maxBuffer: 8 * 1024 * 1024 });
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.message ?? (result.stderr || result.stdout).trim() ?? program + ' 失败');
  }
  return result.stdout.trimEnd();
}
const git = (root, ...args) => run(root, 'git', ['--literal-pathspecs', ...args]);
const branch = root => git(root, 'symbolic-ref', '--quiet', '--short', 'HEAD');
const head = root => git(root, 'rev-parse', '--verify', 'HEAD');
const changes = root => git(root, 'status', '--porcelain=v1', '--untracked-files=all');
const hasBase = root => Boolean(git(root, 'for-each-ref', '--format=%(objectname)', 'refs/remotes/origin/main'));

function clean(root) {
  if (changes(root)) throw new Error('工作区仍有未保存或未跟踪的改动。用 npm run site -- status 核对并保存后再运行。');
}

function commitId(root, value) {
  if (!/^[0-9a-f]{4,64}$/i.test(value)) throw new Error('请提供明确的 Git 提交号。');
  return git(root, 'rev-parse', '--verify', value + '^{commit}');
}

/** 兼容早期没有 .gitkeep 的条目。仅处理本次反向提交实际移除正文的目录，绝不递归删除。 */
function tidyRollback(root, log) {
  const deleted = git(root, 'diff', '--no-renames', '--name-only', '-z', '--diff-filter=D', 'HEAD^', 'HEAD', '--', 'content');
  for (const file of deleted.split('\0')) {
    const parts = file.split('/');
    if (parts.pop() !== 'index.md' || parts.shift() !== 'content') continue;
    const slug = parts.pop();
    if (!slug || !slugPattern.test(slug) || !Object.values(entryFolders).includes(parts.join('/'))) continue;
    const folder = file.slice(0, -'/index.md'.length);
    for (const path of [folder + '/figures', folder + '/files', folder]) {
      try {
        if (directory(root, path)) rmdirSync(join(root, path));
      } catch (error) {
        if (!['ENOTEMPTY', 'EEXIST', 'ENOENT'].includes(error.code)) log('已回退，保留无法安全清理的路径 ' + path);
      }
    }
  }
}

/** 不隐式暂存整库。--only 避免把此前暂存的其他改动混进作者本次提交。 */
function save(root, [message, delimiter, ...paths], log) {
  if (!message?.trim() || delimiter !== '--' || !paths.length) {
    throw new Error('请指定说明和路径，例如 npm run site -- save "更新文章" -- content/blog/my-note');
  }
  const files = paths.map(path => {
    const file = relative(root, resolve(root, path)).split(sep).join('/');
    if (!file || /^(?:\.\.|\.git|drafts|\.site-trash\.local)(?:\/|$)/i.test(file)) {
      throw new Error('请指定仓库内的具体文件或内容目录。不能保存整个仓库、本机草稿或回收站。');
    }
    return file;
  });
  git(root, 'add', '--', ...files);
  git(root, 'commit', '--only', '-m', message, '--', ...files);
  log('已保存到本地 Git · ' + head(root).slice(0, 10) + '，未上传。');
}

/** 只使用本地跟踪基线。尚未设置 origin/main 时显式展示首次公开的全部范围。 */
function review(root) {
  const base = hasBase(root);
  if (base) console.log(git(root, 'diff', '--name-status', 'refs/remotes/origin/main', '--'));
  execFileSync(process.execPath, ['scripts/preflight.mjs', ...(base ? [] : ['--initial'])], { cwd: root, stdio: 'inherit' });
}

function destination(root) {
  const urls = git(root, 'remote', 'get-url', '--push', '--all', 'origin').split('\n');
  if (urls.length !== 1 || !urls[0]) throw new Error('请先给 origin 设置唯一的推送地址。');
  return urls[0];
}

/** 只从本次推送地址解析仓库，无法确认所用 GitHub 仓库时先停止。 */
function github(root) {
  const match = destination(root).match(/^(?:git@github\.com:|https:\/\/github\.com\/|ssh:\/\/git@github\.com\/)([\w.-]+\/[\w.-]+?)(?:\.git)?$/i);
  if (!match) throw new Error('公开发布需要 origin 指向 GitHub 仓库，以便核验 Pages 部署。');
  return match[1];
}

/** 轮询指定提交的 Pages 工作流，需同时满足工作流与 deploy 作业成功。查询不会再次推送。 */
export async function confirmDeployment(root, sha, repo = github(root), query = args => run(root, 'gh', args), wait = delay) {
  for (let attempt = 0; attempt < 90; attempt++) {
    if (attempt) await wait(10000);
    const runs = JSON.parse(query(['run', 'list', '--repo', repo, '--workflow', 'pages.yml', '--commit', sha,
      '--branch', 'main', '--event', 'push', '--limit', '5', '--json', 'databaseId,headSha,status,conclusion,url']));
    const task = runs.find(item => item.headSha === sha);
    if (!task || task.status !== 'completed') continue;
    if (task.conclusion !== 'success') throw new Error('Pages 工作流未通过 · ' + task.url);
    const detail = JSON.parse(query(['run', 'view', String(task.databaseId), '--repo', repo, '--json', 'headSha,jobs']));
    if (detail.headSha !== sha || !detail.jobs.some(job => job.name === 'deploy' && job.conclusion === 'success')) {
      throw new Error('未找到该提交成功的 deploy 作业 · ' + task.url);
    }
    return task.url;
  }
  throw new Error('在等待时间内未确认该版本的部署结果。');
}

/** 保存和回退只改本地。测试替身仅由调用者注入，命令行没有跳过验证的开关。 */
export async function release(root, command, args, services = {}) {
  const log = services.log ?? console.log;
  if (realpathSync(git(root, 'rev-parse', '--show-toplevel')) !== realpathSync(root)) {
    throw new Error('请在主页自己的 Git 仓库里执行操作。');
  }
  if (command === 'save') return save(root, args, log);
  if (command === 'rollback' || command === 'review-deploy') {
    if (args.length !== 1) throw new Error('请只指定一个 Git 提交号。');
    const sha = commitId(root, args[0]);
    if (command === 'review-deploy') {
      const url = await (services.deploy ?? confirmDeployment)(root, sha);
      return log('已确认部署 · ' + sha.slice(0, 10) + ' ' + (url ?? ''));
    }
    clean(root);
    git(root, 'merge-base', '--is-ancestor', sha, 'HEAD');
    try { git(root, 'revert', '--no-edit', sha); }
    catch (error) { throw new Error('反向提交未完成，请用 git status 核对冲突。需要取消时可用 git revert --abort。\n' + error.message); }
    tidyRollback(root, log);
    return log('已创建本地反向提交 ' + head(root).slice(0, 10) + '，尚未上传。');
  }
  const dry = args.length === 1 && args[0] === '--dry-run';
  if (!['status', 'push', 'publish'].includes(command) || (args.length && (!dry || command === 'status'))) {
    throw new Error('status 无参数。push 和 publish 只接受可选的 --dry-run。');
  }
  if (process.env.SITE_CONTENT !== undefined || process.env.SITE_BASE || process.env.LOCAL_DRAFT_PREVIEW === '1') {
    throw new Error('请清除 SITE_CONTENT、SITE_BASE 和 LOCAL_DRAFT_PREVIEW，按仓库设置核对真实发布范围。');
  }
  const name = branch(root);
  const sha = head(root);
  const publishing = command === 'publish';
  const write = !dry && command !== 'status';
  log('本地分支 ' + name + ' · ' + sha.slice(0, 10) + '\n' + (changes(root) || '工作区干净'));
  if (write) {
    if (publishing !== (name === 'main')) throw new Error(publishing
      ? '只有 main 可以公开发布。请先完成合并并切换到 main。'
      : '推送 main 会公开部署。仅在准备发布时使用 publish。');
    clean(root);
  }
  const target = write ? destination(root) : null;
  if (command !== 'status') log((dry ? '仅本机预演 · ' : '目标 · ') + 'origin/' + (publishing ? 'main' : name));
  if (git(root, 'ls-files', '--', 'drafts', '.site-trash.local') ||
      git(root, 'log', '-1', '--format=%H', '--diff-filter=AMCRT', 'HEAD', '--not', '--remotes=origin', '--', 'drafts', '.site-trash.local')) {
    throw new Error('发现本机草稿或回收站文件进入 Git 跟踪或待上传历史。请先核对并移出。');
  }
  await (services.review ?? review)(root);
  if (command === 'status') return;
  let repository;
  if (publishing && write && !services.deploy) {
    repository = github(root);
    try { run(root, 'gh', ['auth', 'status', '--hostname', 'github.com']); }
    catch { throw new Error('核验部署需要 GitHub CLI。请安装 gh 并用 gh auth login 登录。本次未推送。'); }
  }
  const verify = services.verify ?? (async path => (await import('./checks.mjs')).checks(path, 'all'));
  await verify(root);
  if (dry) return log('预演通过。未联网推送或部署，真实上传时会重新检查。');
  clean(root);
  if (branch(root) !== name || head(root) !== sha || destination(root) !== target) {
    throw new Error('检查期间分支、版本或目标发生变化。请重新核对并验证。');
  }
  // 使用固定对象 ID 与同名分支。即使随后 HEAD 变化，也不会推送未经检查的版本。
  git(root, 'push', '--no-follow-tags', 'origin', sha + ':refs/heads/' + name);
  log('已推送 ' + sha.slice(0, 10) + ' 至 origin/' + name);
  if (!publishing) return;
  try {
    const url = await (services.deploy ?? confirmDeployment)(root, sha, repository);
    log('该提交的 Pages 部署已通过 · ' + (url ?? sha));
  } catch (error) {
    throw new Error('已推送，但尚未确认部署成功。' + error.message + '\n只复查部署  npm run site -- review-deploy ' + sha);
  }
}
