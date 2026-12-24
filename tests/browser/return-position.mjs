/** 触摸、旋转、分页与历史回退共用同一套正式导航，不替换组件或伪造浏览记录。 */
import assert from 'node:assert/strict';

const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const landscape = { width: 844, height: 390 };

async function openTail(page, section) {
  const detail = '/' + section + '/tail/';
  const link = page.locator('.entry-title a[href="' + detail + '"]');
  const y = await link.evaluate(async a => {
    await document.fonts.ready;
    a.scrollIntoView({ block: 'center', behavior: 'instant' });
    return scrollY;
  });
  assert.ok(y > 100, '列表必须足够长，能区分回到顶部和回到原卡片');
  await link.tap();
  await page.waitForURL(detail);
  assert.equal(await page.locator('.reading-back').getAttribute('href'), '/' + section + '/page/2/');
  return y;
}

/** 允许 1px 的小数舍入差。旋转后只要求原入口仍在导航下方看得见。 */
async function restored(page, path, selector, y) {
  await page.waitForURL(path);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.waitForFunction(({ selector, y }) => {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    const header = document.querySelector('.site-header').getBoundingClientRect();
    return rect && rect.bottom > header.bottom && rect.top < innerHeight &&
      (y == null || Math.abs(scrollY - y) <= 1);
  }, { selector, y });
}

export async function returnPosition({ check }) {
  await check('手机第二页末条经目录跳转、刷新和页尾返回原卡片', '/blog/page/2/', async page => {
    const y = await openTail(page, 'blog');
    const toc = page.locator('.article-toc');
    await toc.locator('summary').tap();
    await toc.locator('a').nth(3).tap();
    await page.waitForFunction(() => !!document.querySelector(':target'));
    await page.reload();
    await page.locator('.reading-end-link').tap();
    await restored(page, '/blog/page/2/', '.entry-title a[href="/blog/tail/"]', y);
  }, phone);

  await check('减少动效下系统后退、前进和旋转后从项目返回', '/work/page/2/', async page => {
    const y = await openTail(page, 'work');
    await page.goBack();
    const tail = '.entry-title a[href="/work/tail/"]';
    await restored(page, '/work/page/2/', tail, y);
    await page.goForward();
    await page.waitForURL('/work/tail/');
    await page.setViewportSize(landscape);
    await page.locator('.reading-back').tap();
    await restored(page, '/work/page/2/', tail);
  }, { ...phone, reducedMotion: 'reduce' });

  await check('展开长简介进入兴趣页，横屏后退时入口可见且简介仍展开', '/', async page => {
    // 只在这个独立上下文中模拟长简介，包括浏览器未命中往返缓存、重新解析 HTML 的场景。
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
      const copy = document.querySelector('#profile-bio .bio-copy p');
      if (copy) copy.textContent = (copy.textContent + ' ').repeat(120);
    }));
    await page.reload();
    await page.locator('#profile-bio summary').tap();
    const interests = '.bio-page[href="/about/interests/"]';
    await page.locator(interests).tap();
    await page.waitForURL('/about/interests/');
    await page.setViewportSize(landscape);
    await page.goBack();
    await restored(page, '/', interests);
    assert.ok(await page.locator('#profile-bio[open]').count());
  }, phone);

  await check('无 Navigation API 时仅一次站内返回接收位置，直达详情仍走原链接', '/blog/page/2/', async page => {
    await page.addInitScript(() => { delete window.navigation; });
    await page.reload();
    assert.equal(await page.evaluate(() => typeof window.navigation), 'undefined');
    const y = await openTail(page, 'blog');
    await page.locator('.reading-end-link').tap();
    await restored(page, '/blog/page/2/', '.entry-title a[href="/blog/tail/"]', y);
    await page.goto('/blog/tail/');
    await page.locator('.reading-back').tap();
    await page.waitForURL('/blog/page/2/');
    assert.equal(await page.evaluate(() => scrollY), 0);
  }, { ...phone, reducedMotion: 'reduce' });
}
