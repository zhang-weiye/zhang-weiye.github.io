/** 用长标题与四个独立资源检查手机卡片。触摸由浏览器派发，链接目的站点不会收到请求。 */
import assert from 'node:assert/strict';

const phone = { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true };
const sizes = [[320, 568], [375, 667], [390, 844], [430, 932], [667, 375], [844, 390]];
const cardOn = (page, section) => page.locator('.entry-list > li').filter({
  has: page.locator('.entry-title a[href="/' + section + '/controls/"]'),
});

/** 检查可见尺寸和插画位置，长标题不能在装置与箭头间被挤成一条窄栏。 */
async function checkLayout(page, section) {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const card = cardOn(page, section);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const layout = await card.evaluate(el => {
      const box = selector => el.querySelector(selector).getBoundingClientRect();
      const art = box('.entry-emblem');
      const title = box('.entry-title');
      const copy = box('.entry-copy');
      const text = document.createRange();
      text.selectNodeContents(el.querySelector('.entry-meta'));
      const meta = text.getBoundingClientRect();
      const arrow = box('.entry-arrow');
      const rect = el.getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && rect.left >= 0 && rect.right <= innerWidth &&
        title.bottom <= copy.top && arrow.right <= rect.right && arrow.left >= meta.right - 1 &&
        (rect.width > 560 || (art.bottom <= title.top && title.width >= copy.width - 1));
    });
    assert.ok(layout, section + ' 在 ' + width + '×' + height + ' 的标题、插图与箭头应各有空间');
  }
}

export async function mobileCards({ check }) {
  await check('手机横竖屏长标题保持行宽，插画与箭头不遮挡内容', '/blog/', async page => {
    await checkLayout(page, 'blog');
    await page.goto('/work/');
    await checkLayout(page, 'work');
  }, phone);

  await check('手机轻触项目资源的单元格边缘只选中对应外链，正文仍可打开详情', '/work/', async page => {
    const card = cardOn(page, 'work');
    const resources = card.locator('.entry-links');
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await resources.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const hits = await page.evaluateHandle(() => {
      const hosts = [];
      document.addEventListener('click', event => {
        const link = event.target.closest('.entry-link');
        if (link) {
          event.preventDefault();
          hosts.push(link.hostname);
        }
      }, true);
      return hosts;
    });
    const links = resources.locator('a');
    // 卡片进入可视区时也会有颜色过渡。两次采样都等到颜色稳定。
    const colors = () => links.evaluateAll(async list => {
      await Promise.all(list.flatMap(link => link.getAnimations().map(animation => animation.finished)));
      return list.map(link => getComputedStyle(link).color);
    });
    const initial = await colors();
    for (const cell of await resources.locator('li').all()) {
      const { x, y, width, height } = await cell.boundingBox();
      assert.ok(width >= 44 && height >= 44);
      await page.touchscreen.tap(x + width - 5, y + height / 2);
    }
    assert.deepEqual(await hits.jsonValue(), ['github.com', 'huggingface.co', 'arxiv.org', 'www.kaggle.com']);
    // Chrome 会短暂保留触屏 :active 状态，等到这次按压结束后再检查悬停色。
    await page.waitForFunction(() => !document.querySelector('.entry-link:active'));
    assert.deepEqual(await colors(), initial, '松手后不残留鼠标悬停色');
    assert.equal(await card.getAttribute('data-entry-opening'), null);
    const copy = await card.locator('.entry-copy').boundingBox();
    await page.touchscreen.tap(copy.x + copy.width / 2, copy.y + copy.height / 2);
    await page.waitForURL('/work/controls/');
  }, phone);
}
