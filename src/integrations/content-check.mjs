/** 构建前检查原始目录和 YAML。Astro 的 glob 会忽略不匹配的文件，必须先检查。 */
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LineCounter, parseDocument } from 'yaml';
import { markdownToHast } from 'satteri';
import { entryFolders, isWebAddress, schemas, slugPattern } from '../lib/content-schemas.ts';
import { shareFile } from '../lib/share-settings.ts';
import { readSettings, settingsSchemas } from '../lib/settings.ts';
import { collectionRoots, contentSources } from '../lib/content-sources.ts';
import { parseProfileRows } from '../lib/profile.ts';
import { localDraftPreview } from './draft-mode.mjs';
import { parseAttachment } from './attachments.mjs';

const settings = new Set(Object.keys(settingsSchemas).map(name => name + '.md'));
const ignored = new Set(['.gitkeep', '.DS_Store', 'Thumbs.db']);

/** 将类型校验错误翻译成可直接修改的文件名、字段路径和修复建议。 */
function fieldMessage(issue) {
  const key = issue.path.at(-1);
  if (issue.code === 'unrecognized_keys') {
    const hint = issue.keys.includes('link') ? '请使用 links 列表，例如 links: [{ url: "https://github.com/example/demo" }]。'
      : issue.keys.includes('dratf') ? '草稿请写 draft: true。' : '请对照模板检查拼写。';
    return '未知字段 ' + issue.keys.join('、') + '，' + hint;
  }
  if (issue.code === 'invalid_value') return '请填写以下值之一：' + issue.values.join('、') + '。';
  if (issue.code === 'custom' || key === 'draft' || (key === 'portrait' && issue.code === 'invalid_format')) return issue.message;
  if (key === 'focusX' || key === 'focusY') return '请填 0 至 100 的整数，指定裁切焦点。';
  if (key === 'index') return '请填写 true 或 false。';
  if (key === 'width') return '请填 1 到 100 的整数，表示照片宽度占圆框直径的百分比。';
  if (key === 'background') return '请用引号包住六位十六进制背景色，例如 "#cecbbe"。';
  if (key === 'toc' || key === 'id') return issue.message;
  if (key === 'date') return '请填写有效日期，例如 "2026-12-21"。';
  if (key === 'order') return '请填写整数。';
  if (key === 'sample') return '请填写 true 或 false，不要加引号。';
  if (key === 'email') return '请填写完整的邮箱地址。';
  if (key === 'url') return '请填写以 https:// 或 http:// 开头的完整网址。';
  if (issue.code === 'invalid_format') return '填写账号或标识即可，请检查允许的字符。';
  if (issue.expected === 'array') return '请按模板填写列表，注意短横线和缩进。';
  if (issue.expected === 'object') return '请按模板填写成组的字段，注意缩进。';
  return '请填写非空文字，数字或日期形式的文字需要加引号。';
}

/** 读取原始文件头。保留行号，以便在重复键被后一次赋值覆盖前指出错误。 */
function readHeader(source, file, schema) {
  const boundary = /^---[ \t]*\n([\s\S]*?)^---[ \t]*(?:\n|$)/m.exec(source);
  if (boundary?.index !== 0) throw new Error(`${file} 需要在开头用两行 --- 包住文件头。`);
  const counter = new LineCounter();
  const doc = parseDocument(boundary[1], { lineCounter: counter, uniqueKeys: true });
  const error = doc.errors[0] ?? doc.warnings[0];
  if (error) {
    const line = (error.linePos?.[0].line ?? 1) + 1;
    const hint = error.code === 'DUPLICATE_KEY' ? '字段重复，每个字段在同一层只能填写一次。' : '文件头格式有误，请检查冒号、引号和缩进。';
    throw new Error(`${file} 第 ${line} 行：${hint}`);
  }
  const result = schema.safeParse(doc.toJS());
  if (!result.success) {
    const errors = result.error.issues.map(issue => {
      const path = issue.path.slice();
      if (issue.code === 'unrecognized_keys') path.push(issue.keys[0]);
      const offset = doc.getIn(path, true)?.range?.[0];
      const position = offset == null ? '' : ' 第 ' + (counter.linePos(offset).line + 1) + ' 行';
      const field = path.map(p => typeof p === 'number' ? '[' + (p + 1) + ']' : '.' + p).join('').replace(/^\./, '');
      return `${file}${position}（${field || '文件头'}）：${fieldMessage(issue)}`;
    });
    throw new Error(errors.join('\n'));
  }
  return { data: result.data, body: source.slice(boundary[0].length), firstLine: boundary[0].split('\n').length };
}

/** 遍历真正渲染出的链接与配图，避免把代码块、注释里的示例误当成作者附件。 */
function inspectReferences(body, firstLine, file, report, article) {
  const refs = [];
  function visit(node) {
    const image = node.tagName === 'img';
    const value = image ? node.properties.src : node.tagName === 'a' && node.properties.href;
    if (value) {
      const location = file + ' 第 ' + (firstLine + (node.position?.start.line ?? 1) - 1) + ' 行';
      if (/^https?:/i.test(value) ? !isWebAddress(value) : /^(?:javascript|data|vbscript|file):/i.test(value)) {
        return report(location + '：链接地址无效，请用完整的 HTTP 或 HTTPS 网址。');
      }
      let path;
      try {
        if (image && !/^(?:https?:|\/\/)/i.test(value)) {
          const src = decodeURIComponent(value.split(/[?#]/)[0]).replaceAll('\\', '/');
          if (src.split('/').includes('..') || /^\/(?:drafts|content|examples)\//i.test(src)) {
            throw new Error('请把配图放到当前条目的 figures/ 下，不能引用其他条目的图片。');
          }
        }
        const attachment = parseAttachment(value);
        if (attachment) path = 'files/' + attachment.name;
        if (/^(?:\.\/)?figures\//.test(value)) {
          path = decodeURIComponent(value.split(/[?#]/)[0].replace(/^\.\//, ''));
        }
      } catch (error) {
        return report(location + '：' + error.message);
      }
      refs.push({ location, path: path?.normalize(), value, image });
    }
    for (const child of node.children ?? []) visit(child);
  }
  visit(markdownToHast(body, { features: { math: article, gfm: true } }));
  return refs;
}

function stop(message) { throw new Error(message); }

/**
 * 工作区和 Git 基线都按相同规则解析。只返回有效 Markdown 引用，代码示例不算附件。
 * 默认立即报错。清单可以收集多个缺失引用，但格式错误的条目不会被当成已撤下。
 */
export function inspectEntry(file, type, source, report = stop) {
  const { data, body, firstLine } = readHeader(source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), file, schemas[type]);
  if (data.format === 'records') parseProfileRows(body, file, firstLine);
  const refs = data.format === 'records' ? [] : inspectReferences(body, firstLine, file, report, type === 'blog' || type === 'research');
  if (data.portrait) refs.push({ path: data.portrait.slice(2).normalize(), location: file, image: true, value: data.portrait });
  return { file, type, data, body, refs };
}

/**
 * 逐层检查作者目录及条目文件。设置页由单独的文案读取器校验内容。
 * @param {string} root 项目根目录。只读本地文件，不发出网络请求。
 * @param {import('../lib/content-sources.ts').ContentSources} [sources] 与集合共用的来源，独立检查时读取设置文件。
 * @param {boolean} preview 是否额外读取本机草稿区。默认构建甚至不扫描该目录。
 * @param {{onEntry?: Function, onIssue?: Function}} [review] 只读清单可接收条目和素材问题，不改动构建的默认校验。
 * @returns {Record<string, string[]>} 每个物理集合内应在正式构建前排除的相对路径。
 */
export function validateContent(root, sources, preview = false, review = {}) {
  const report = review.onIssue ?? stop;
  const hidden = Object.create(null);
  const selected = sources ?? contentSources(readFileSync(join(root, 'content/settings/sources.md'), 'utf8'));
  const roots = collectionRoots(selected);
  const read = (path) => readdirSync(join(root, path), { withFileTypes: true }).filter(item => !ignored.has(item.name));
  const fail = (path, hint) => { throw new Error(`${path}：${hint}`); };

  function entry(folder, type) {
    const assets = new Set();
    let markdown;
    for (const item of read(folder)) {
      const path = folder + '/' + item.name;
      if (type === 'about' && item.name === 'sections' && item.isDirectory()) continue;
      if (item.name === 'index.md' && item.isFile()) {
        markdown = path;
      } else if (item.isDirectory() && ['figures', 'files'].includes(item.name)) {
        for (const asset of read(path)) {
          if (!asset.isFile()) fail(path + '/' + asset.name, '请将素材文件直接放入该目录，不要嵌套目录或使用符号链接。');
          assets.add((item.name + '/' + asset.name).normalize());
        }
      } else {
        fail(path, '每个条目只放 index.md、figures/ 配图和 files/ 附件，请检查拼写及目录层次。');
      }
    }
    // 允许先上传图片或附件。没有 index.md 的素材目录不生成任何页面。
    if (!markdown && type !== 'about' && assets.size) return;
    if (!markdown) fail(folder, '找不到 index.md，请从相应模板复制。');
    const item = inspectEntry(markdown, type, readFileSync(join(root, markdown), 'utf8'), report);
    const { data } = item;
    if (folder.startsWith('drafts/')) {
      if (!data.draft) fail(markdown, '本地草稿必须保留 draft: true。准备发布时先移入正式内容目录。');
      const other = roots[type] + '/' + markdown.slice('drafts/'.length);
      if (existsSync(join(root, other))) fail(markdown, '和 ' + other + ' 使用同一网址，请给本地草稿换一个目录名。');
    } else if (data.draft) {
      const cut = folder.lastIndexOf('/');
      (hidden[folder.slice(0, cut)] ??= []).push(markdown.slice(cut + 1));
    }
    for (const { path, location } of item.refs) {
      if (!path || assets.has(path)) continue;
      if (data.portrait?.slice(2).normalize() === path) {
        report(markdown + '：portrait 找不到 ' + data.portrait + '，请核对文件名和大小写，或删除 portrait 行。');
      } else {
        report(location + '：找不到 ' + path + '，请检查当前条目内的文件名、大小写和位置。');
      }
    }
    review.onEntry?.({ ...item, assets });
  }

  // 父目录从集合映射中推导。空列表无须占位文章。
  function scan(base, path) {
    const type = Object.keys(entryFolders).find(name => entryFolders[name] === path);
    const folder = path ? base + '/' + path : base;
    for (const item of read(folder)) {
      const rel = path ? path + '/' + item.name : item.name;
      const current = base + '/' + rel;
      if (type) {
        if (!item.isDirectory() || !slugPattern.test(item.name)) fail(current, '请使用小写英文、数字和单个连字符的目录，例如 ' + folder + '/my-entry/index.md。');
        entry(current, type);
      } else if (path === 'settings') {
        if (item.name === 'figures' && item.isDirectory()) {
          for (const asset of read(current)) {
            if (!asset.isFile() || !shareFile.test(asset.name)) fail(current + '/' + asset.name, '分享图请直接放入 PNG、JPG 或 WebP 文件，不能使用链接或嵌套目录。');
          }
          continue;
        }
        if (!item.isFile() || !settings.has(item.name)) fail(current, '设置目录只允许 sources.md、site.md、home.md、work.md、blog.md、share.md 和 figures/。');
        readSettings(item.name.slice(0, -3), readFileSync(join(root, current), 'utf8'));
      } else if (rel === 'about' && base !== 'drafts' && item.isDirectory()) {
        entry(current, 'about');
        if (existsSync(join(root, current, 'sections'))) scan(base, 'about/sections');
      } else if (item.isDirectory() && ((base === 'content' && rel === 'settings') || Object.values(entryFolders).some(dir => dir === rel || dir.startsWith(rel + '/')))) {
        scan(base, rel);
      } else {
        fail(current, '目录或文件名错误。项目放在 content/research/，文章放在 content/blog/，附加区块放在 content/blocks/work/ 或 content/blocks/blog/。');
      }
    }
  }
  if (!existsSync(join(root, 'content/about/index.md'))) fail('content/about/index.md', '请保留首页简介。');
  scan('content', '');
  if (existsSync(join(root, 'examples'))) scan('examples', '');
  for (const name of settings) {
    const path = 'content/settings/' + name;
    if (!existsSync(join(root, path))) fail(path, '缺少页面设置文件。');
  }
  if (preview && existsSync(join(root, 'drafts'))) {
    if (!lstatSync(join(root, 'drafts')).isDirectory()) fail('drafts/', '草稿区必须为普通目录。');
    scan('drafts', '');
  }
  for (const [section, dir] of [['home', 'about/index.md'], ['work', 'research'], ['blog', 'blog']]) {
    if (selected[section] === 'examples' && !existsSync(join(root, 'examples', dir))) {
      fail('examples/' + dir, '缺少所选演示内容。请恢复该目录或将 sources.md 中的 ' + section + ' 改为 real。');
    }
  }
  return hidden;
}

/** 挂在 Astro 本身，保证开发预览、检查与直接执行 astro build 均经过同一关。 */
export function contentCheck(sources) {
  return {
    name: 'three-worlds-content-check',
    hooks: {
      'astro:config:setup'({ config, command, updateConfig }) {
        const preview = localDraftPreview(command, config.server.host);
        const hidden = validateContent(fileURLToPath(config.root), sources, preview);
        // 普通开发时继续监听发布状态的变化，查询层负责隐藏。构建时须提前排除图片依赖。
        updateConfig({
          // 草稿预览可以和普通预览并行运行，不共享内容缓存或覆盖同名条目。
          ...(preview && {
            cacheDir: new URL('local-drafts/', config.cacheDir),
            prerenderConflictBehavior: 'error',
          }),
          vite: { define: {
            __DRAFT_PREVIEW__: JSON.stringify(preview),
            __HIDDEN_DRAFTS__: JSON.stringify(command === 'build' ? hidden : {}),
          } },
        });
      },
    },
  };
}
