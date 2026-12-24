/** 只读对照两套文件。Git 基线永远使用本地对象，不切换分支或运行旧版本的代码。 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join, posix } from 'node:path';
import { inspectEntry, validateContent } from '../../src/integrations/content-check.mjs';
import { entryFolders } from '../../src/lib/content-schemas.ts';
import { contentSources } from '../../src/lib/content-sources.ts';
import { readSettings } from '../../src/lib/settings.ts';

const configPath = name => 'content/settings/' + name + '.md';
const types = new Map(Object.entries(entryFolders).map(([type, folder]) => [folder, type]));

/** 仅按集合层级识别入口。files 或 figures 也可以是合法的条目短名。 */
function entryType(file) {
  if (!file.endsWith('/index.md')) return;
  const relative = file.slice(file.indexOf('/') + 1);
  return relative === 'about/index.md' ? 'about' : types.get(posix.dirname(posix.dirname(relative)));
}

/** 禁用按需下载。输出以原始字节读取，避免文件名中的空格或中文丢失。 */
function git(cwd, args, input) {
  return execFileSync('git', args, {
    cwd, input, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 128 * 1024 * 1024,
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '', GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' },
  });
}

function settings(read, hasShare = true) {
  const keys = ['site', 'home', 'work', 'blog'];
  if (hasShare) keys.push('share');
  return Object.fromEntries(keys.map(key => [key, readSettings(key, read(configPath(key)))]));
}

/** 按对象 ID 批量读取文本，严格依照字节长度切分，不读取历史中的图片或附件原件。 */
function readMarkdown(root, files) {
  const entries = [...files].filter(([file]) => entryType(file) || (file.startsWith('content/settings/') && file.endsWith('.md')));
  const input = entries.map(([, id]) => id + '\n').join('');
  const bytes = git(root, ['cat-file', '--batch'], input);
  const result = new Map();
  let offset = 0;
  for (const [file, id] of entries) {
    const start = bytes.indexOf(10, offset) + 1;
    const [actual, kind, size] = bytes.toString('ascii', offset, start - 1).split(' ');
    if (actual !== id || kind !== 'blob') throw new Error('本机缺少基线文件 ' + file + '，请换用完整的本地提交。');
    result.set(file, bytes.toString('utf8', start, start + Number(size)));
    offset = start + Number(size) + 1;
  }
  return result;
}

/** 兼容 6.8 和更早的单内容目录。没有来源设置的老版本只从 content/ 读取。 */
export function baseline(root, ref) {
  if (!ref) return null;
  let commit;
  try {
    if (realpathSync(git(root, ['rev-parse', '--show-toplevel']).toString().trim()) !== realpathSync(root)) throw new Error();
    const revision = ref === 'origin/main' ? 'refs/remotes/origin/main' : ref;
    commit = git(root, ['rev-parse', '--verify', '--end-of-options', revision + '^{commit}']).toString().trim();
  } catch {
    throw new Error('无法在本机确认基线 ' + ref + '。请用 --base 指定有效的本地提交。首次发布或无 Git 历史时可用 --initial 查看全部。');
  }
  const files = new Map();
  for (const line of git(root, ['ls-tree', '-rz', commit, '--', 'content', 'examples']).toString().split('\0')) {
    if (!line) continue;
    const tab = line.indexOf('\t');
    const [mode, kind, id] = line.slice(0, tab).split(' ');
    const file = line.slice(tab + 1).normalize();
    if (!mode.startsWith('100') || kind !== 'blob') throw new Error('基线含非常规文件，请核对 ' + file);
    files.set(file, id);
  }
  const texts = readMarkdown(root, files);
  const read = path => {
    if (!texts.has(path)) throw new Error('基线缺少 ' + path + '，请用 --base 指定可比较的主页版本。');
    return texts.get(path);
  };
  const sources = texts.has(configPath('sources')) ? contentSources(read(configPath('sources')))
    : { home: 'content', work: 'content', blog: 'content' };
  const entries = [];
  for (const [path, text] of texts) {
    const type = entryType(path);
    if (type) entries.push(inspectEntry(path, type, text));
  }
  if (!texts.has(sources.home + '/about/index.md')) throw new Error('基线缺少首页，请用 --base 选择可比较的主页版本。');
  return { ref, commit, sources, entries, legacy: !texts.has(configPath('sources')), settings: settings(read, texts.has(configPath('share'))), asset: path => files.get(path) };
}

/** 即使按首次发布核对，也要检查被强制加入索引的本机草稿。不读取文件内容。 */
function trackedFiles(root) {
  if (!existsSync(join(root, '.git'))) return null;
  return new Set(git(root, ['ls-files', '-z', '--', 'content', 'examples', 'drafts', '.site-trash.local']).toString().split('\0').filter(Boolean).map(s => s.normalize()));
}

/** 不读取本机 drafts/。工作区只为实际引用的素材计算 Git 对象标识，文件替换也能列为更新。 */
export function workspace(root, base, issues, override) {
  const read = path => readFileSync(join(root, path), 'utf8');
  const sources = contentSources(read(configPath('sources')), override);
  const entries = [];
  validateContent(root, sources, false, { onEntry: entry => entries.push(entry), onIssue: message => issues.push(message) });
  const algorithm = base?.commit.length === 64 ? 'sha256' : 'sha1';
  function asset(path) {
    if (!existsSync(join(root, path))) return;
    const bytes = readFileSync(join(root, path));
    return createHash(algorithm).update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
  }
  return { sources, entries, settings: settings(read), asset, tracked: trackedFiles(root) };
}
