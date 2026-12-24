/** 五组检查的唯一目录。每份 Node 测试必须恰好登记一次，完整运行复用同一个浏览器站点。 */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateContent } from '../../src/integrations/content-check.mjs';
import { contentSources } from '../../src/lib/content-sources.ts';

export const groups = {
  content: ['内容', ['attachments', 'content-check', 'content-sources', 'new-entry', 'preflight', 'preflight-examples', 'site-entries', 'work-resource']],
  build: ['构建', ['authoring', 'draft-preview', 'publishing', 'sharing', 'site-index', 'site-checks', 'site-release']],
  interaction: ['页面交互', ['profile-records', 'world-motion', 'world-paint', 'world-timing']],
  reading: ['Markdown 阅读', ['article-references', 'markdown-reading', 'math-assets']],
  performance: ['性能', ['world-prefetch', 'world-resolution']],
};

/** 检查登记与实际文件的一致性，避免后续新增的回归用例被完整测试漏掉。 */
export function testPlan(root, selection) {
  if (selection !== 'all' && !Object.hasOwn(groups, selection)) {
    throw new Error('未知测试组。可选 all、' + Object.keys(groups).join('、') + '。');
  }
  const files = readdirSync(join(root, 'tests')).filter(name => name.endsWith('.test.mjs'));
  const names = Object.values(groups).flatMap(([, suite]) => suite.map(name => name + '.test.mjs'));
  const mismatch = [...new Set([...files, ...names])].filter(name =>
    !files.includes(name) || names.filter(item => item === name).length !== 1);
  if (mismatch.length) throw new Error('请在 scripts/site/checks.mjs 中逐一登记测试组，每份文件仅出现一次。\n' + mismatch.join('\n'));
  return selection === 'all' ? Object.keys(groups) : [selection];
}

/** 将源码诊断对应到栏目和访问路径。未启用内容或草稿只提示所属位置。 */
export function pageHint(message) {
  const path = message.match(/(?:content|examples)\/(blog|research|about|blocks|settings)\/([^/\s：]+)/)?.slice(1);
  if (!path) return message;
  const [section, name] = path;
  const target = section === 'about' ? 'Home · /' : section === 'settings' ? '站点设置' :
    section === 'blocks' ? '/' + name + '/' :
    '/' + (section === 'research' ? 'work' : 'blog') + '/' + (name === 'index.md' ? '' : name + '/');
  return '对应页面或栏目 ' + target + '\n' + message;
}

export function checkContent(root, override = process.env.SITE_CONTENT) {
  try {
    const sources = contentSources(readFileSync(join(root, 'content/settings/sources.md'), 'utf8'), override);
    validateContent(root, sources);
  } catch (error) {
    throw new Error('内容检查未通过 · ' + pageHint(error.message));
  }
}

/** 不把长日志重复写到终端。子进程异常退出时保留具体用例、路径和堆栈。 */
function step(root, name, args) {
  const result = spawnSync(process.execPath, args, {
    cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: '1', ASTRO_TELEMETRY_DISABLED: '1' },
  });
  if (result.error) throw result.error;
  const details = (result.stdout + '\n' + result.stderr).trim();
  if (result.status !== 0) throw new Error(name + '未通过\n' + details);
  return details;
}

export async function checks(root, selection = 'all') {
  const included = testPlan(root, selection);
  const build = included.includes('build');
  const files = included.flatMap(key => groups[key][1].map(name => 'tests/' + name + '.test.mjs'));
  console.log('本次检查 · ' + included.map(key => groups[key][0]).join('、'));
  if (included.includes('content') || build) checkContent(root);
  if (build) {
    step(root, '类型检查', ['node_modules/astro/bin/astro.mjs', 'check']);
    console.log('✓ 类型检查通过');
  }
  console.log('运行 ' + files.length + ' 份自动化测试…');
  const output = step(root, '自动化测试', ['--test', '--test-reporter=spec', ...files]);
  const count = output.match(/(?:^|\n)ℹ pass (\d+)/)?.[1];
  console.log('✓ ' + (count ? count + ' 项' : '') + '自动化测试通过');
  if (included.some(key => !['content', 'build'].includes(key))) {
    const { browserChecks } = await import('../../tests/browser/run.mjs');
    const total = await browserChecks(included);
    console.log('✓ ' + total + ' 项浏览器检查通过');
  }
  if (build) {
    const log = step(root, '构建与站内链接检查', ['scripts/build.mjs']);
    console.log('✓ ' + (log.split('\n').find(line => line.includes('已检查 ')) ?? '构建与站内链接检查通过'));
  }
  console.log('所选检查全部通过。');
}
