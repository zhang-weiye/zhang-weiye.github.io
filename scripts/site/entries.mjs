/** 本机条目命令。路径与内容来源分离，不改来源选择，不接触 Git、网络或演示条目。 */
import { spawnSync } from 'node:child_process';
import { readdirSync, rmSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { entryFolders, slugPattern } from '../../src/lib/content-schemas.ts';
import { folders } from '../new-entry.mjs';
import { add, bundle, directory, locations, move, summary, trash, validate, withDraft } from './entries-files.mjs';

export const entryHelp = `内容管理（npm run site -- 后接下列命令）
  list [类型]                               列出本机草稿、正式目录、回收站
  new 类型 名称 [--title 标题] [--date 日期]  用模板新建本机草稿
  import 类型 ./study/index.md [--slug 名称]  复制 Markdown 及同级 figures/、files/
  edit 类型 名称 [--editor 程序]             打开 index.md，程序名不带参数
  rename 类型 旧名 新名 [--confirm 旧名]      改整个目录名，旧网址不会自动跳转
  promote 类型 名称 [--confirm 名称]         从 drafts/ 转入 content/ 并设 draft: false
  unpublish 类型 名称                        设 draft: true，不清除仓库历史
  restore 类型 名称 [--confirm 名称]         从回收站原样还原，或恢复已撤下的条目
  delete 类型 名称                           移入本机回收站 .site-trash.local/
  delete 类型 名称 --permanent [--confirm 名称]  仅永久删除已进入回收站的条目

类型有 blog、work（可写 research）、section、page、records、experience、interests、
work-block、blog-block。名称用小写英文、数字和单连字符。新建和导入只写 drafts/。
改名、公开、永久删除先省略 --confirm 查看影响，确认后带上现有名称重跑。
只操作本地文件。栏目使用 demo 时正式条目不会显示，命令不会修改来源或上传。`;

const string = { type: 'string' };
const confirm = { confirm: string };
const flags = new Map([
  ['list', {}], ['new', { title: string, date: string }], ['import', { slug: string }],
  ['edit', { editor: string }], ['rename', confirm], ['promote', confirm],
  ['unpublish', {}], ['restore', confirm], ['delete', { ...confirm, permanent: { type: 'boolean' } }],
]);

function checkName(slug) {
  if (!slug || !slugPattern.test(slug)) throw new Error('名称请使用小写英文、数字和单个连字符，例如 my-note。');
  return slug;
}

function locate(root, folder, slug) {
  const hits = locations.map(base => base + '/' + folder + '/' + slug).filter(path => directory(root, path));
  if (hits.length > 1) throw new Error('存在同名条目，请先手动核对：' + hits.join('、'));
  return hits[0];
}

function vacant(root, folder, slug) {
  const path = locate(root, folder, checkName(slug));
  if (path) throw new Error(path + ' 已存在。请另取名称，或先恢复回收站内容。');
  if (directory(root, 'examples/' + folder + '/' + slug)) {
    console.warn('演示目录有同名条目。试读这份草稿时请运行 npm run site -- preview --real --drafts。');
  }
}

function list(root, selected) {
  const rows = [];
  for (const folder of new Set(selected ? [selected] : folders.values())) {
    for (const base of locations) {
      const parent = base + '/' + folder;
      if (!directory(root, parent)) continue;
      for (const slug of readdirSync(join(root, parent)).sort()) {
        if (!slugPattern.test(slug)) continue;
        const path = parent + '/' + slug;
        directory(root, path);
        const { title, draft } = summary(join(root, path));
        const state = base.startsWith(trash) ? '回收站' : base === 'drafts' ? '本机草稿'
          : draft === false ? '正式目录' : draft === true ? '已撤下' : '待检查';
        rows.push([state, path, title].filter(Boolean).join('  '));
      }
    }
  }
  console.log('以下仅列本机草稿、正式目录和回收站。演示条目单独保存在 examples/。');
  console.log(rows.join('\n') || '没有找到条目。');
}

function edit(file, editor) {
  const program = editor || process.env.VISUAL || process.env.EDITOR ||
    ({ darwin: 'open', win32: 'notepad.exe' }[process.platform] ?? 'xdg-open');
  const result = spawnSync(program, [file], { stdio: 'inherit', shell: false });
  if (result.status !== 0) throw new Error('无法用 ' + program + ' 打开 ' + file + '。请用 --editor 指定单个可执行程序，或直接编辑此文件。');
}

function route(folder, slug, data) {
  if (folder === 'about/sections') return data.placement === 'section' ? '/#' + slug : '/about/' + slug + '/';
  if (folder.startsWith('blocks/')) return '/' + basename(folder) + '/（列表区块）';
  return '/' + (folder === 'research' ? 'work' : 'blog') + '/' + slug + '/';
}

/** 不带确认名时只说明具体影响，允许作者先核对再重跑同一命令。 */
function confirmed(slug, supplied, impact) {
  if (supplied !== undefined && supplied !== slug) throw new Error('--confirm 应为现有名称 ' + slug + '。未做修改。');
  console.log(impact);
  if (supplied === slug) return true;
  console.log('仅预览，未做修改。确认后请在原命令末尾加上 --confirm ' + slug + '。');
  return false;
}

/** 在调用方给出的项目根目录内处理一个条目。外部导入路径按当前工作目录解析。 */
export function entries(root, command, args) {
  if (!flags.has(command)) throw new Error(entryHelp);
  const { values, positionals } = parseArgs({ args, options: flags.get(command), allowPositionals: true });
  const [type, name, next] = positionals;
  const folder = folders.get(type);
  if (command === 'list' && (!positionals.length || (folder && positionals.length === 1))) return list(root, folder);
  if (!folder || !name || command === 'list' || positionals.length !== (command === 'rename' ? 3 : 2)) throw new Error(entryHelp);
  const kind = Object.keys(entryFolders).find(key => entryFolders[key] === folder);
  const slug = checkName(command !== 'import' ? name : values.slug ??
    (basename(name) === 'index.md' ? basename(dirname(resolve(name))) : basename(name, extname(name))));
  if (command === 'new' || command === 'import') {
    vacant(root, folder, slug);
    return add(root, type, kind, folder, slug, values, command === 'import' ? name : undefined);
  }

  const from = locate(root, folder, slug);
  if (!from) throw new Error('找不到条目 ' + slug + '。请用 list ' + type + ' 核对目录。');
  const removed = from.startsWith(trash + '/');
  const original = removed ? from.slice(trash.length + 1) : from;
  const local = original.startsWith('drafts/');
  const item = bundle(join(root, from));
  const confirmChange = impact => confirmed(slug, values.confirm, from + '（正文和 ' + item.assets.length + ' 个素材）\n' + impact);

  if (values.permanent) {
    if (!removed) throw new Error('只能永久删除回收站中的条目。请先使用 delete 移入回收站。');
    if (!confirmChange('将永久删除整个文件夹，无法通过 restore 恢复。')) return;
    rmSync(join(root, from), { recursive: true });
    return console.log('已永久删除 ' + from);
  }
  if (removed && command !== 'restore') throw new Error('该条目已在回收站，请先执行 restore。');
  if (command === 'edit') return edit(item.file, values.editor);
  if (command === 'delete') {
    if (values.confirm !== undefined) throw new Error('可恢复的删除无需 --confirm。请核对命令。');
    move(root, from, trash + '/' + from);
    return console.log('已移入本机回收站。可运行 npm run site -- restore ' + type + ' ' + slug + '。');
  }

  // 即使误删的草稿还没有写完，也要能原样找回。正式目录状态不明时按公开处理。
  if (removed) {
    if (!local && summary(join(root, from)).draft !== true &&
        !confirmChange('将原样恢复至 ' + original + '，可能重新公开正文和全部素材。')) return;
    move(root, from, original);
    return console.log('已原样恢复 ' + original);
  }

  const data = summary(join(root, from));
  if (command === 'rename') {
    vacant(root, folder, next);
    const target = dirname(from).replaceAll('\\', '/') + '/' + next;
    const addresses = route(folder, slug, data) + ' → ' + route(folder, next, data);
    if (!confirmChange('新目录 ' + target + '。对应地址 ' + addresses + '。旧链接及附件地址不会自动跳转，请检查引用。')) return;
    move(root, from, target);
    return console.log('已改名为 ' + target);
  }
  if (command === 'unpublish') {
    if (local || data.draft) throw new Error('此条目已是草稿，无需撤下。');
    move(root, from, from, withDraft(item.text, true));
    return console.log('已在本地撤下。保留全部文件，仓库中已公开的源码和历史不会消失。');
  }
  if (command === 'promote' && !local) throw new Error('promote 仅适用于本机草稿。已撤下的正式条目请用 restore。');
  if (command === 'restore' && (local || !data.draft)) throw new Error('没有已撤下的条目可恢复。');
  if (!validate(item, kind).draft) throw new Error('本机草稿须保留 draft: true。');
  const target = 'content/' + folder + '/' + slug;
  if (!confirmChange('将写入 ' + target + '，draft: false。选择正式来源后可在 ' + route(folder, slug, data) +
    ' 展示。提交到公开仓库会公开整包文件，包括未引用的素材。')) return;
  move(root, from, target, withDraft(item.text, false));
  console.log('已准备公开，未切换来源、提交或上传。');
}
