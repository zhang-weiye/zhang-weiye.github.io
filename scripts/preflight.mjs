/** 发布前的本地内容对照。不联网、不写 Git、不构建。仅 --html 会把清单写到已忽略的本机目录。 */
import { lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { review } from './preflight/review.mjs';
import { renderHtml } from './preflight/html.mjs';

const root = resolve(import.meta.dirname, '..');
const help = `npm run preflight [-- --base <本地提交> | --initial] [--html | --json]
默认比较本机 origin/main 与当前工作区，包含尚未提交的修改。不会读取 drafts/ 内的材料。
--base     指定其他本地提交，如 HEAD 或版本标签
--initial  不使用基线，把当前可见的条目列为首次发布
--html     另存本机清单 .astro/preflight.html，供浏览或打印
--json     仅输出结构化清单。自动化可用 npm run --silent preflight -- --json
有错误时退出码为 1。提示和旧网址需要人工核对。完整构建仍请运行 npm run verify。`;

function print(report) {
  console.log('\n发布前清单 · ' + report.base + ' → 当前工作区');
  console.log('Home ' + report.sources.home + '   Work ' + report.sources.work + '   Blog ' + report.sources.blog);
  for (const [key, label] of [['added', '新增公开'], ['updated', '更新'], ['removed', '撤下'], ['drafts', '仍为草稿'], ['excluded', '未纳入展示']]) {
    console.log('\n' + label + '  ' + report[key].length);
    for (const item of report[key]) console.log('  ' + [item.title, item.url, item.file, item.note].filter(Boolean).join(' · '));
  }
  console.log('\n保持不变  ' + report.unchanged);
  for (const [key, label] of [['settings', '设置变动'], ['errors', '必须修复'], ['retired', '将失效的网址，请核对原目录名和引用'], ['warnings', '请核对']]) {
    if (!report[key].length) continue;
    console.log('\n' + label + '  ' + report[key].length);
    for (const line of report[key]) console.log('  ' + line);
  }
  console.log('\n本机清单不读取 drafts/，不会上传。公开仓库中的草稿源码仍可访问。');
  console.log(report.errors.length ? '检查未通过，请修正后重新运行。' : '未发现阻止生成的内容错误。核对提示后请运行 npm run verify。');
}

/** 同盘替换，避免清单写到站点的 public/ 或 dist/。 */
function save(report) {
  const folder = join(root, '.astro');
  mkdirSync(folder, { recursive: true });
  if (!lstatSync(folder).isDirectory()) throw new Error('.astro 必须为普通目录，请检查缓存位置。');
  const temporary = mkdtempSync(join(folder, 'report-'));
  const target = join(folder, 'preflight.html');
  try {
    writeFileSync(join(temporary, 'report.html'), renderHtml(report), { mode: 0o600 });
    renameSync(join(temporary, 'report.html'), target);
    console.log('本机清单  ' + pathToFileURL(target));
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

try {
  const { values } = parseArgs({ options: {
    help: { type: 'boolean', short: 'h' }, base: { type: 'string' }, initial: { type: 'boolean' },
    html: { type: 'boolean' }, json: { type: 'boolean' },
  } });
  if (values.help) console.log(help);
  else {
    if (values.initial && values.base !== undefined) throw new Error('--base 和 --initial 只能选一个。');
    if (values.base !== undefined && !values.base.trim()) throw new Error('--base 需要一个有效的本地提交。');
    if (values.html && values.json) throw new Error('--html 和 --json 只能选一个。');
    const report = review(root, { ...values, override: process.env.SITE_CONTENT });
    if (values.json) console.log(JSON.stringify(report, null, 2));
    else print(report);
    if (values.html) save(report);
    if (report.errors.length) process.exitCode = 1;
  }
} catch (error) {
  console.error('未完成本次对照，旧清单不适用。' + error.message);
  process.exitCode = 1;
}
