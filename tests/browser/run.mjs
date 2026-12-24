/** 全部浏览器用例共用一次静态构建和浏览器进程。每项都有独立的会话、缓存与临时下载区。 */
import { chromium } from 'playwright-core';
import { fixture } from './fixture.mjs';
import { interaction } from './interaction.mjs';
import { reading } from './reading.mjs';
import { performance } from './performance.mjs';

const suites = { interaction, reading, performance };

/** 可指定本机程序，默认依次尝试 Playwright 的 Chromium 和系统 Chrome。 */
export async function launch() {
  const settings = {
    headless: true,
    args: ['--force-effective-connection-type=4G', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  };
  const paths = process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : [{}, { channel: 'chrome' }];
  const errors = [];
  for (const options of paths) {
    try { return await chromium.launch({ ...settings, ...options }); }
    catch (error) { errors.push(error.message.split('\n')[0]); }
  }
  throw new Error('无法启动测试浏览器。请设置 CHROME_PATH，或运行 npx playwright-core install chromium --only-shell。\n' + errors.join('\n'));
}

/** 仅启动被选中的浏览器组。失败记录用例、起点、实际页面和视口，随后回收进程与站点。 */
export async function browserChecks(groups) {
  const selected = groups.filter(key => Object.hasOwn(suites, key));
  if (!selected.length) return 0;
  const browser = await launch();
  let site;
  let count = 0;
  try {
    site = await fixture();
    for (const group of selected) {
      async function check(name, path, run, options = {}) {
        const context = await browser.newContext({ baseURL: site.baseURL, viewport: { width: 1440, height: 900 }, ...options });
        try {
          const page = await context.newPage();
          page.setDefaultTimeout(12000);
          const issues = new Set();
          page.on('pageerror', error => issues.add(error.message));
          page.on('response', res => {
            const url = new URL(res.url());
            if (res.status() >= 400 && url.pathname !== '/favicon.ico') issues.add(res.status() + ' ' + url.pathname);
          });
          try {
            await page.goto(path);
            await run(page);
            if (issues.size) throw new Error([...issues].join('\n'));
          } catch (error) {
            const { width, height } = page.viewportSize();
            throw new Error([group, name, width + '×' + height, path + ' → ' + new URL(page.url()).pathname].join(' · ') +
              '\n' + error.message + '\n单独复测  npm run site -- test ' + group, { cause: error });
          }
          console.log('  ✓ ' + name);
          count++;
        } finally { await context.close(); }
      }
      console.log('\n浏览器 · ' + group);
      await suites[group]({ check });
    }
    return count;
  } finally {
    try { await browser.close(); }
    finally { await site?.close(); }
  }
}
