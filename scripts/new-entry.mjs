/**
 * 从可直接复制的 Markdown 模板新建一份草稿。所有路径相对本仓库解析，
 * 无需安装依赖，不会改动已有条目或自动提交文件。
 */
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const root = resolve(import.meta.dirname, '..');
const folders = new Map([
  ['blog', 'content/blog'],
  ['work', 'content/research'],
  ['research', 'content/research'],
  ['work-block', 'content/blocks/work'],
  ['blog-block', 'content/blocks/blog'],
  ['records', 'content/about/sections'],
  ['experience', 'content/about/sections'],
  ['page', 'content/about/sections'],
  ['interests', 'content/about/sections'],
  ['section', 'content/about/sections'],
]);

const help = `用法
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

/** 生成作者所在时区的日历日期，避免午夜前后相差一天。 */
function today() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * 仅更新模板的元数据。使用 JSON 双引号字符串，让 YAML 正确读取引号和冒号。
 * @param {string} type 模板目录名
 * @param {string} title 用户提供的标题
 * @param {string | undefined} date 日期，首页小节不使用
 */
function renderDraft(type, title, date) {
  const template = readFileSync(join(root, 'templates', type, 'index.md'), 'utf8');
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
 * @param {string} folder 由 folders 白名单选出的父目录
 * @param {string} slug 已检查的单段目录名
 * @param {string} markdown 草稿全文
 */
function createDraft(folder, slug, markdown) {
  let parent = root;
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
  mkdirSync(join(target, 'figures'));
  mkdirSync(join(target, 'files'));
  writeFileSync(join(target, 'index.md'), markdown, { flag: 'wx' });
}

/** 校验全部参数后才允许创建目录。 */
function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      title: { type: 'string' },
      date: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help || process.argv.length === 2) return console.log(help);
  const [type, slug] = positionals;
  const folder = folders.get(type);
  if (!folder || positionals.length !== 2) throw new Error(help);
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

  createDraft(folder, slug, renderDraft(template, title, date));
  console.log(`已创建 ${folder}/${slug}/index.md。编辑完成后将 draft 改为 false。\n公开仓库中的草稿源码和文件仍可被访问，请勿提交私密材料。`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
