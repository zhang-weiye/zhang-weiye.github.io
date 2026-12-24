/** 管理单个 Markdown 条目的物理边界。跨目录操作前检查整包，不跟随链接。 */
import { constants, copyFileSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { isScalar, parseDocument } from 'yaml';
import { inspectEntry } from '../../src/integrations/content-check.mjs';
import { createDraft, draftText } from '../new-entry.mjs';

export const trash = '.site-trash.local';
export const locations = ['drafts', 'content', trash + '/drafts', trash + '/content'];
const headerPattern = /^(\uFEFF?---[ \t]*\r?\n)([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m;
const ignored = new Set(['.gitkeep', '.DS_Store', 'Thumbs.db']);
const stat = path => lstatSync(path, { throwIfNoEntry: false });

/** 目录参数均来自固定映射或已通过 slug 检查。不存在时不为查询和预演创建目录。 */
export function directory(root, folder, create = false) {
  let path = root;
  for (const part of ['', ...folder.split('/')]) {
    path = join(path, part);
    if (!stat(path)) {
      if (!create) return false;
      mkdirSync(path);
    }
    if (!stat(path).isDirectory()) throw new Error(path + ' 必须是普通目录，不能是符号链接。');
  }
  return true;
}

function regular(path) {
  const meta = stat(path);
  if (!meta?.isFile() || meta.nlink !== 1) throw new Error(path + ' 需要普通文件，不能缺失或使用符号链接、硬链接。');
}

/** 外部导入以指定文件为入口，检查从共同父目录到文件的每级路径。 */
function sourceFile(root, input) {
  const path = resolve(input);
  if (!/\.md$/i.test(path)) throw new Error('请指定一个 Markdown 文件，例如 ./study/index.md。');
  for (let parent = dirname(path); ; parent = dirname(parent)) {
    const rel = relative(parent, root);
    if ((!isAbsolute(rel) && rel.split(sep)[0] !== '..') || parent === resolve(tmpdir()) || parent === dirname(parent)) break;
    if (!stat(parent)?.isDirectory()) throw new Error(parent + ' 不能是符号链接或不存在的目录。');
  }
  regular(path);
  return path;
}

/** 只收取当前条目约定的两类素材。已有条目中的其他文件不能被连带移动或删除。 */
export function bundle(folder, name = 'index.md', importing = false) {
  const file = join(folder, name);
  regular(file);
  const assets = [];
  if (!importing) {
    for (const entry of readdirSync(folder)) {
      if (ignored.has(entry)) regular(join(folder, entry));
      else if (![name, 'figures', 'files'].includes(entry)) throw new Error(folder + ' 中发现额外文件 ' + entry + '，请先单独保存。');
    }
  }
  for (const group of ['figures', 'files']) {
    if (!directory(folder, group)) continue;
    for (const item of readdirSync(join(folder, group))) {
      regular(join(folder, group, item));
      if (ignored.has(item)) continue;
      if (item.startsWith('.')) throw new Error('请先移走隐藏文件 ' + join(folder, group, item));
      assets.push(group + '/' + item);
    }
  }
  return { file, assets, text: readFileSync(file, 'utf8') };
}

/** 目录列表兼容尚未写完的条目。读取摘要不能触发草稿公开或全站校验。 */
export function summary(folder) {
  const file = join(folder, 'index.md');
  if (!stat(file)) return { title: '待放入 index.md' };
  regular(file);
  const header = headerPattern.exec(readFileSync(file, 'utf8'));
  if (header?.index !== 0) return {};
  const doc = parseDocument(header[2]);
  if (doc.errors.length || doc.warnings.length) return {};
  const title = doc.get('title');
  return { draft: doc.get('draft'), placement: doc.get('placement') ?? 'section', title: typeof title === 'string' ? title.replace(/[\x00-\x1f]/g, ' ') : '' };
}

/** 仅替换 YAML 中 draft 标量所在的范围，保留正文、注释和原有换行。 */
export function withDraft(text, value, allowMissing = false) {
  const header = headerPattern.exec(text);
  if (header?.index !== 0) throw new Error('请检查 index.md 顶部的 --- 文件头。');
  const doc = parseDocument(header[2]);
  if (doc.errors.length || doc.warnings.length) throw new Error('文件头格式有误，检查 draft 和其他字段是否重复。');
  const field = doc.get('draft', true);
  const start = header[1].length;
  if (allowMissing && !doc.has('draft')) return header[1] + 'draft: true' + (header[1].endsWith('\r\n') ? '\r\n' : '\n') + text.slice(start);
  if (!isScalar(field) || typeof field.value !== 'boolean' || field.anchor || !field.range) {
    throw new Error('draft 必须是单独的布尔值 true 或 false。');
  }
  return text.slice(0, start + field.range[0]) + value + text.slice(start + field.range[1]);
}

/** 导入和转为公开状态时复用构建校验。预览失败的条目仍可编辑、改名、撤下和找回。 */
export function validate(item, kind) {
  const entry = inspectEntry(item.file, kind, item.text);
  const assets = new Set(item.assets.map(path => path.normalize()));
  for (const ref of entry.refs) {
    if (ref.path && !assets.has(ref.path)) throw new Error(ref.location + ' 找不到 ' + ref.path);
  }
  return entry.data;
}

/** 源文件不改动。素材复制失败只清理本次独占创建的目录。 */
export function add(root, type, kind, folder, slug, values, input) {
  const local = 'drafts/' + folder;
  const target = join(root, local, slug);
  const file = input && sourceFile(root, input);
  const item = file ? bundle(dirname(file), basename(file), true) : { assets: [], file: join(target, 'index.md') };
  if (!file || !/^\uFEFF?---[ \t]*\r?\n/.test(item.text)) {
    const md = draftText(root, type, slug, values);
    item.text = file ? md.match(/^---\r?\n[\s\S]*?^---\r?\n/m)[0] + '\n' + item.text : md;
  } else {
    item.text = withDraft(item.text, true, true);
  }
  if (!validate(item, kind).draft) throw new Error('本机草稿必须保留 draft: true。');
  createDraft(root, local, slug, item.text);
  try {
    for (const asset of item.assets) copyFileSync(join(dirname(file), asset), join(target, asset), constants.COPYFILE_EXCL);
  } catch (error) {
    rmSync(target, { recursive: true, force: true });
    throw error;
  }
  console.log('已创建 ' + local + '/' + slug + '/index.md。正文和 ' + item.assets.length + ' 个素材仅存本机。');
}

/** 同盘改名保留整包。先确认目标空闲；元数据替换失败时将整包移回来源。 */
export function move(root, from, to, text) {
  const source = join(root, from), target = join(root, to);
  if (source !== target) {
    directory(root, to.slice(0, to.lastIndexOf('/')), true);
    if (stat(target)) throw new Error(to + ' 已存在，不能覆盖。');
    renameSync(source, target);
  }
  if (text === undefined) return;
  const file = join(target, 'index.md'), temp = join(target, '.update-' + randomUUID());
  try {
    writeFileSync(temp, text, { flag: 'wx', mode: lstatSync(file).mode });
    renameSync(temp, file);
  } catch (error) {
    rmSync(temp, { force: true });
    if (source !== target && !stat(source)) renameSync(target, source);
    throw error;
  }
}
