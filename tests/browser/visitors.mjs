/** 以首次访客的操作顺序验证真实 Tab 路径，不借助脚本把焦点直接送到目标。 */
import assert from 'node:assert/strict';

/** 为固定的测试资料设置步数上限，避免不可达的入口导致无限循环。 */
async function tabTo(page, selector) {
  for (let i = 0; i < 32; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(s => document.activeElement?.matches(s), selector)) return;
  }
  assert.fail('Tab 无法到达 ' + selector);
}

/** 检查实际按键和鼠标命中的链接。拦截默认动作，邮件客户端和外部服务不会被打开。 */
async function checkLinks(page, selector, destinations) {
  const links = page.locator(selector);
  const hits = await page.evaluateHandle(s => {
    const events = [];
    document.addEventListener('click', event => {
      const a = event.target.closest('a');
      if (!a || (a.protocol !== 'mailto:' && a.origin === location.origin)) return;
      event.preventDefault();
      if (a.matches(s)) events.push(a.href);
    }, true);
    return events;
  }, selector);
  assert.deepEqual(await links.evaluateAll(list => list.map(a => a.href)), destinations);
  await tabTo(page, selector);
  for (const [index, link] of (await links.all()).entries()) {
    if (index) await page.keyboard.press('Tab');
    assert.ok(await link.evaluate(a => a.matches(':focus-visible') && getComputedStyle(a).outlineStyle !== 'none' &&
      a.innerText.trim() && a.getBoundingClientRect().bottom > document.querySelector('.site-header').getBoundingClientRect().bottom),
    '链接在键盘定位时需要可见文字与焦点标记');
    await page.keyboard.press('Enter');
  }
  for (const link of await links.all()) await link.click();
  assert.deepEqual(await hits.jsonValue(), [...destinations, ...destinations]);
}

export async function visitors({ check }) {
  await check('按 Tab 或用鼠标找到邮箱与三个个人资料入口', '/', async page => {
    await checkLinks(page, '.profile-contacts a', [
      'mailto:writer@example.org', 'https://github.com/example', 'https://www.kaggle.com/example',
      'https://scholar.google.com/citations?user=example',
    ]);
  });

  await check('项目资源可用键盘和鼠标单独选择，卡片与详情指向一致', '/work/', async page => {
    const urls = ['https://github.com/example/project', 'https://huggingface.co/example/project',
      'https://arxiv.org/abs/1234.12345', 'https://www.kaggle.com/datasets/example/project'];
    await checkLinks(page, '.entry-links .entry-link', urls);
    assert.equal(await page.locator('[data-entry-opening]').count(), 0);
    await page.locator('.entry-title a[href="/work/controls/"]').click();
    await page.waitForURL('/work/controls/');
    assert.deepEqual(await page.locator('.reading-links a').evaluateAll(list => list.map(a => a.href)), urls);
  });

  await check('从后面的项目反向定位资源时焦点不被固定导航遮挡', '/work/', async page => {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await tabTo(page, '.entry-title a[href="/work/example-2/"]');
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Shift+Tab');
      assert.ok(await page.evaluate(() => {
        const a = document.activeElement;
        const box = a.getBoundingClientRect();
        const header = document.querySelector('.site-header').getBoundingClientRect();
        return a.matches('.entry-title a, .entry-link') && box.bottom > header.bottom && box.top < innerHeight;
      }), 'Shift+Tab 应能看见上一个资源或标题');
    }
  }, { viewport: { width: 1024, height: 640 } });

  await check('用键盘读完技术长文，返回后可从原卡片继续浏览', '/blog/', async page => {
    const entry = '.entry-title a[href="/blog/near-duplicates/"]';
    await tabTo(page, entry);
    await page.keyboard.press('Enter');
    await page.waitForURL('/blog/near-duplicates/');
    const broken = await page.locator('a[href^="#"]').evaluateAll(links =>
      links.filter(a => !document.getElementById(decodeURIComponent(a.hash.slice(1)))).map(a => a.hash));
    assert.deepEqual(broken, [], '目录、公式、脚注和引用必须指向有效锚点');
    await tabTo(page, '.article-toc a[href="#用-python-复算"]');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector(':target')?.id === '用-python-复算');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.code-copy:focus-visible').count(), 1);
    await tabTo(page, '.reading-end-link');
    await page.keyboard.press('Enter');
    await page.waitForURL('/blog/');
    await page.waitForFunction(s => document.activeElement?.matches(s), entry + ':focus-visible');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.entry-title a[href="/blog/short/"]:focus-visible').count(), 1);
  });
}
