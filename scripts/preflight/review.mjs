/** 用栏目、条目位置与实际访问地址比较两次内容快照。报告不包含 Markdown 正文或联系方式。 */
import { statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { collectionRoots } from '../../src/lib/content-sources.ts';
import { entryDirectory } from '../../src/integrations/attachments.mjs';
import { exampleIdentity, exampleWarnings } from './examples.mjs';
import { baseline, workspace } from './snapshot.mjs';

const sections = { home: 'Home', work: 'Work', blog: 'Blog' };
const library = root => root === 'examples' ? 'demo' : 'real';
const row = (entry, note = '') => ({ file: entry.file, title: entry.data.title, url: entry.url ?? '', note });

/** 隐藏列表不会关闭详情，普通首页小节没有独立详情。 */
function address(entry, settings) {
  const { type, data, key } = entry;
  const id = posix.basename(key);
  if (type === 'about') return '/';
  if (type === 'research') return '/work/' + id + '/';
  if (type === 'blog') return '/blog/' + id + '/';
  if (type === 'aboutSections') {
    if (data.placement !== 'section') return '/about/' + id + '/';
    return settings.home.blocks.includes('sections') ? '/#' + id : '';
  }
  const page = type === 'workBlocks' ? 'work' : 'blog';
  return settings[page].blocks.includes(data.placement) ? '/' + page + '/' : '';
}

/** 登记公开地址与素材版本。移动来源目录不会改变公开身份。 */
function inventory(snapshot, report) {
  const entries = new Map();
  const routes = new Set(['/', '/work/', '/blog/']);
  if (!snapshot) return { entries, routes };
  const { sources, settings } = snapshot;
  const roots = { ...collectionRoots(sources), about: sources.home };
  let hasProfile = false;
  for (const item of snapshot.entries) {
    const { type, file, data, body, refs } = item;
    const source = file.split('/')[0];
    const selected = source === roots[type];
    if (data.draft) {
      report?.drafts.push(row(item, library(source) + ' · 草稿，网页不显示'));
      continue;
    }
    if (!selected) {
      if (source === 'content') report?.excluded.push(row(item, '本栏使用 demo，切到 real 才会展示'));
      continue;
    }
    const key = entryDirectory(file);
    const entry = { ...item, key };
    entry.url = address(entry, settings);
    if (type === 'aboutSections' || (type === 'about' && (body.trim() || data.role || data.portrait || Object.keys(data.contacts ?? {}).length))) {
      hasProfile = true;
    }
    // 首页隐藏 sections 后，普通小节的已登记下载仍可直达。列表区块则跟随开关一起关闭。
    if (!entry.url && type !== 'aboutSections') {
      report?.excluded.push(row(item, '列表设置未启用 ' + data.placement + ' 区块'));
      continue;
    }
    const used = [...new Set(refs.map(ref => ref.path).filter(Boolean))].sort();
    if (data.share?.image?.startsWith('./figures/')) {
      const image = data.share.image.slice(2).normalize();
      if (item.assets && !item.assets.has(image)) report?.warnings.push(file + ' · 找不到分享图 ' + image + '，将使用三界主画。');
      if (!used.includes(image)) used.push(image);
    }
    const media = [];
    for (const path of used) {
      if (item.assets && !item.assets.has(path)) continue; // 预检查已给出文件与行号
      const asset = key + '/' + path;
      const full = source + '/' + asset;
      const id = snapshot.asset(full);
      if (id) media.push([path, id]);
      if (path.startsWith('files/') && refs.some(ref => ref.path === path && !ref.image)) routes.add('/downloads/' + key + '/' + encodeURIComponent(path.slice(6)));
    }
    if (!entry.url) {
      report?.excluded.push(row(item, '首页未启用 sections，已引用附件仍可下载'));
      if (media.every(([path]) => !path.startsWith('files/'))) continue;
    }
    if (entry.url) routes.add(entry.url);
    if (type === 'aboutSections' && data.placement === 'card' && settings.home.blocks.includes('sections')) {
      routes.add('/#' + posix.basename(key));
    }
    entry.media = media;
    entry.signature = JSON.stringify([data, body.trim(), media, entry.url]);
    entries.set(key, entry);
  }
  if (hasProfile) routes.add('/about/');
  for (const [page, type] of [['work', 'research'], ['blog', 'blog']]) {
    const { blocks, pageSize } = settings[page];
    const count = [...entries.values()].filter(entry => entry.type === type).length;
    if (blocks.includes('entries')) {
      for (let n = 2; n <= Math.ceil(count / pageSize); n++) routes.add('/' + page + '/page/' + n + '/');
    }
  }
  return { entries, routes };
}

/** 只检查本项目有明确规则的地址，不发网络请求或猜测外部资源状态。 */
function checkLinks(root, entry, routes, prior, errors, site) {
  const base = new URL(entry.url.slice(1), site);
  for (const { location, value, path, image } of entry.refs) {
    if (path?.startsWith('figures/') && !image) {
      errors.push(location + ' · 图片缺少 !，请改为 ![说明](./' + path + ')。');
    } else if (path?.startsWith('files/') && image) {
      errors.push(location + ' · 附件请去掉 !，改为 [下载](./' + path + ')。');
    }
    if (path || !entry.url || value.startsWith('#')) continue;
    if (!URL.canParse(value, base)) {
      errors.push(location + ' · 地址格式有误，请检查链接。');
      continue;
    }
    const url = new URL(value, base);
    if (url.origin !== site.origin) continue;
    // 绝对网址可指向同域的其他项目。站内相对路径必须仍在本次部署范围内。
    if (url.pathname === site.pathname.slice(0, -1)) url.pathname += '/';
    if (!url.pathname.startsWith(site.pathname)) {
      if (!/^(?:https?:)?\/\//i.test(value)) errors.push(location + ' · 链接不在当前部署路径 ' + site.pathname + ' 内。');
      continue;
    }
    const pathname = url.pathname.slice(site.pathname.length - 1);
    if (image && !value.startsWith('/') && !/^https?:/i.test(value)) {
      errors.push(location + ' · 请把配图放入该条目的 figures/，用 ./figures/文件名 引用。');
      continue;
    }
    const page = pathname.replace(/\/index\.html$/, '/');
    const route = page.startsWith('/downloads/') ? page : page.replace(/\/?$/, '/');
    if (route === '/' && prior.has('/' + url.hash) && !routes.has('/' + url.hash)) {
      errors.push(location + ' · 旧的首页入口 ' + url.hash + ' 已移除，请核对小节名称。');
    }
    if (routes.has(route) || page === '/404.html') continue;
    let file;
    try { file = decodeURIComponent(pathname).replaceAll('\\', '/'); } catch { /* 统一报告无效目标 */ }
    if (file && !file.includes('\0') && !file.split('/').includes('..') &&
        statSync(join(root, 'public', file), { throwIfNoEntry: false })?.isFile()) continue;
    const hint = page.startsWith('/research/') ? '旧项目地址请改为 /work/ 下的有效网址。'
      : image ? '请检查 public/ 中的图片或改用 ./figures/。' : '请改为有效网址，或确认目标条目的来源和 draft。';
    errors.push(location + ' · ' + url.pathname + ' 没有公开目标。' + hint);
  }
}

/** 在脚本内保留完整快照，仅输出可供作者据以修改的文件名和提示。 */
export function review(root, { base = 'origin/main', initial = false, override, siteBase = process.env.SITE_BASE ?? '/' } = {}) {
  const previous = baseline(root, initial ? null : base);
  const report = {
    base: previous ? previous.ref + ' · ' + previous.commit.slice(0, 8) : '首次发布（无基线）',
    sources: {}, added: [], updated: [], removed: [], drafts: [], excluded: [],
    errors: [], warnings: [], retired: [], settings: [], unchanged: 0,
  };
  const current = workspace(root, previous, report.errors, override);
  const before = inventory(previous);
  const after = inventory(current, report);
  const { warnings, errors } = report;
  if (override) warnings.push('SITE_CONTENT=' + override + ' 临时覆盖了来源。请取消该变量后复查将提交的设置。');
  for (const [name, label] of Object.entries(sections)) {
    const mode = report.sources[name] = library(current.sources[name]);
    if (previous && !previous.legacy && previous.sources[name] !== current.sources[name]) {
      report.settings.push('content/settings/sources.md · ' + label + ' ' + library(previous.sources[name]) + ' → ' + mode);
    }
    if (mode === 'demo') warnings.push('content/settings/sources.md · ' + label + ' 仍展示演示内容。准备好后将 ' + name + ' 改为 real。');
  }
  const share = current.settings.share;
  if (share.origin === 'https://example.org') {
    warnings.push('content/settings/share.md · origin 仍为占位域名，首次上线前请换成你的正式 HTTPS 域名。');
  }
  const prefix = siteBase.trim().replace(/^\/+|\/+$/g, '');
  const site = new URL(prefix ? '/' + prefix + '/' : '/', share.origin);
  const images = new Set([share, share.home, share.work, share.blog].map(s => s?.image).filter(s => s?.startsWith('./figures/')));
  for (const image of images) {
    const path = 'content/settings/' + image.slice(2).normalize();
    const id = current.asset(path);
    if (!id) warnings.push('找不到分享图 ' + path + '，将使用三界主画。');
    if (previous && id !== previous.asset(path)) report.settings.push(path + ' · 分享图已变化');
  }
  if (previous) {
    for (const key of Object.keys(current.settings)) {
      const keys = new Set([...Object.keys(current.settings[key]), ...Object.keys(previous.settings[key] ?? {})]);
      const fields = [...keys].filter(k =>
        JSON.stringify(current.settings[key][k]) !== JSON.stringify(previous.settings[key]?.[k]));
      if (fields.length) report.settings.push('content/settings/' + key + '.md · ' + fields.join('、'));
    }
  }
  if (current.tracked && [...current.tracked].some(path => path.startsWith('drafts/'))) {
    errors.push('drafts/ 已有文件进入 Git 跟踪。请保留本地副本，将草稿移出暂存与跟踪范围，再核对提交历史。');
  }
  if (current.tracked && [...current.tracked].some(path => path.startsWith('.site-trash.local/'))) {
    errors.push('回收站已有文件进入 Git 跟踪。请保留本地副本，先检查暂存范围与提交历史。');
  }
  const examples = Map.groupBy(current.entries.filter(e => e.file.startsWith('examples/')), e => e.type);
  const identity = exampleIdentity(examples);
  for (const [key, entry] of after.entries) {
    const { file, type, media } = entry;
    const old = before.entries.get(key);
    if (!old) report.added.push(row(entry));
    else if (entry.signature !== old.signature) {
      const notes = [];
      if (old.file !== file) notes.push('来源改变');
      if (old.url !== entry.url) notes.push('原网址 ' + old.url);
      if (JSON.stringify(old.media) !== JSON.stringify(media)) notes.push('图片或附件有变化');
      report.updated.push(row(entry, notes.join(' · ') || '内容有变化'));
    } else report.unchanged++;
    if (file.startsWith('content/')) {
      for (const message of exampleWarnings({ ...entry, examples: examples.get(type), identity })) warnings.push(file + ' · ' + message);
    }
    const used = new Set(media.map(([path]) => path));
    for (const path of entry.assets) {
      if (!used.has(path)) warnings.push(file + ' · ' + path + ' 未被引用。若要展示请补上链接，否则请确认该文件适合进入公开仓库。');
    }
    if (current.tracked) {
      for (const path of [file, ...[...used].map(name => posix.dirname(file) + '/' + name)]) {
        if (!current.tracked.has(path)) warnings.push(path + ' 尚未纳入 Git，提交时请一并选中。');
      }
    }
    checkLinks(root, entry, after.routes, before.routes, errors, site);
  }
  for (const [key, old] of before.entries) {
    if (after.entries.has(key)) continue;
    const match = report.added.filter(item => item.title === old.data.title && item.file.split('/')[1] === old.file.split('/')[1]);
    const hint = match.length === 1 && old.url !== match[0].url ? '同名新条目 ' + match[0].url + '，请核对是否改名' : '请核对删除、草稿状态和栏目来源';
    report.removed.push(row(old, hint));
  }
  report.retired = [...before.routes].filter(url => !after.routes.has(url)).sort();
  return report;
}
