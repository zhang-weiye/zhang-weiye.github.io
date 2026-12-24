/**
 * 从可直接复制的 Markdown 模板新建一份草稿。所有路径相对本仓库解析，
 * 无需安装依赖，不会改动已有条目或自动提交文件。
 */
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const root = resolve(import.meta.dirname, '..');
export const folders = new Map([
  ['blog', 'blog'],
  ['work', 'research'],
  ['research', 'research'],
  ['work-block', 'blocks/work'],
  ['blog-block', 'blocks/blog'],
  ['records', 'about/sections'],
  ['experience', 'about/sections'],
  ['page', 'about/sections'],
  ['interests', 'about/sections'],
  ['section', 'about/sections'],
]);

const examples = `用法
  npm run new -- blog my-first-post --title "第一篇文章" --date 2026-12-21
  npm run new -- work my-paper --title "论文标题"
  npm run new -- records awards --title "获奖经历"
  npm run new -- experience teaching --title "教学经历"
  npm run new -- section publications --title "发表"
  npm run new -- page hobbies --title "业余生活"
  npm run new -- interests pastimes --title "兴趣"
  npm run new -- work-block overview --title "项目概览"
  npm run new -- blog-block reading --title "阅读说明"

目录名用小写英文字母、数字和单个连字符。标题可省略，默认使用目录名。
work 与 research 共用项目目录。文章和项目默认使用本地今天的日期。其他类型按 order 排序。
每个新目录包含 index.md、figures/ 和 files/，默认不在站点展示。`;

/** 两种入口共享模板类型，只切换创建位置和后续提示。 */
function usage(local) {
  return local
    ? examples.replaceAll('npm run new', 'npm run draft') + '\n草稿保存在 drafts/，用 npm run dev:drafts 在本机预览。'
    : examples + '\n写入 content/。仅需本地草稿时，使用 npm run draft 代替 npm run new。';
}

/** 生成作者所在时区的日历日期，避免午夜前后相差一天。 */
function today() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * 仅更新模板的元数据。使用 JSON 双引号字符串，让 YAML 正确读取引号和冒号。
 * @param {string} base 项目根目录
 * @param {string} type 模板目录名
 * @param {string} title 用户提供的标题
 * @param {string | undefined} date 日期，首页小节不使用
 */
function renderDraft(base, type, title, date) {
  const templates = join(base, 'templates');
  const source = join(templates, type, 'index.md');
  if (!lstatSync(templates).isDirectory() || !lstatSync(join(templates, type)).isDirectory() ||
      !lstatSync(source).isFile() || lstatSync(source).nlink !== 1) {
    throw new Error('模板必须是仓库内的普通目录和文件，不能使用链接。');
  }
  const template = readFileSync(source, 'utf8');
  const parts = template.match(/^(---\r?\n)([\s\S]*?)(\r?\n---(?:\r?\n|$)[\s\S]*)$/);
  if (!parts || !/^draft: true$/m.test(parts[2])) {
    throw new Error('模板缺少有效的元数据或 draft: true，请检查 templates 目录。');
  }
  const fields = date ? { title, date } : { title };
  let content = parts[2];
  for (const [key, value] of Object.entries(fields)) {
    const field = new RegExp(`^${key}: .*$`, 'm');
    if (!field.test(content)) throw new Error(`模板缺少 ${key} 字段。`);
    content = content.replace(field, () => `${key}: ${JSON.stringify(value)}`);
  }
  return parts[1] + content + parts[3];
}

/**
 * 逐层拒绝符号链接。末级目录独占创建，即使另一条命令同时运行也不会覆盖文件。
 * @param {string} base 项目根目录
 * @param {string} folder 固定根目录与 folders 白名单共同确定的父目录
 * @param {string} slug 已检查的单段目录名
 * @param {string} markdown 草稿全文
 */
export function createDraft(base, folder, slug, markdown) {
  let parent = base;
  for (const segment of folder.split('/')) {
    parent = join(parent, segment);
    try {
      mkdirSync(parent);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (!lstatSync(parent).isDirectory()) {
        throw new Error(`${parent} 必须是普通目录，不能是符号链接或文件。`);
      }
    }
  }
  const target = join(parent, slug);
  try {
    mkdirSync(target);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error(`${folder}/${slug} 已存在。请换一个目录名，已有内容不会被覆盖。`);
  }
  // 与手工复制模板一致。Git 能在换机、切分支和回退时一并恢复或移走素材目录。
  for (const folder of ['figures', 'files']) {
    mkdirSync(join(target, folder));
    writeFileSync(join(target, folder, '.gitkeep'), '', { flag: 'wx' });
  }
  writeFileSync(join(target, 'index.md'), markdown, { flag: 'wx' });
}

/** 两种命令共享模板渲染与字段校验。只返回 Markdown，不创建文件。 */
export function draftText(base, type, slug, values = {}) {
  if (!folders.has(type)) throw new Error('未知内容类型。');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error('目录名请使用小写英文字母、数字和单个连字符，例如 my-first-post。');
  }
  const title = (values.title ?? slug).trim();
  if (!title || /[\r\n]/.test(title)) throw new Error('标题须为一行非空文字。');
  const template = type === 'work' ? 'research' : type.endsWith('-block') ? 'block' : type;
  const dated = template === 'blog' || template === 'research';
  if (!dated && values.date !== undefined) {
    throw new Error('这类内容使用 order 排序，请省略 --date。');
  }
  const date = dated ? (values.date ?? today()) : undefined;
  if (date !== undefined && (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) {
    throw new Error('请填写有效日期，例如 --date 2026-12-21。');
  }

  return renderDraft(base, template, title, date);
}

/** 校验全部参数后才允许创建目录。 */
function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      local: { type: 'boolean', default: false },
      title: { type: 'string' },
      date: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const help = usage(values.local);
  if (values.help || (!positionals.length && values.title === undefined && values.date === undefined)) return console.log(help);
  const [type, slug] = positionals;
  const parent = folders.get(type);
  if (!parent || positionals.length !== 2) throw new Error(help);
  const folder = (values.local ? 'drafts/' : 'content/') + parent;
  createDraft(root, folder, slug, draftText(root, type, slug, values));
  if (values.local) {
    const destination = `content/${parent}/${slug}`;
    console.log(`已创建本地草稿 ${folder}/${slug}/index.md。保留 draft: true，运行 npm run dev:drafts 预览。\n准备公开时，将整个条目移至 ${destination}/，核对内容和栏目来源后再改为 draft: false。`);
    for (const base of ['content', 'examples']) {
      const other = `${base}/${parent}/${slug}`;
      if (existsSync(join(root, other))) {
        console.warn(`${other}/ 已有同名目录。请给草稿换一个目录名，避免预览冲突或覆盖原件。`);
      }
    }
    return;
  }
  console.log(`已创建 ${folder}/${slug}/index.md。编辑完成后将 draft 改为 false。\n公开仓库中的草稿源码和文件仍可被访问，请勿提交私密材料。`);
}

if (import.meta.main) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
