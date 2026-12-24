/** 使用实际布局和点击命中结果核对手机上的画、正文与操控区，不依赖桌面鼠标悬停。 */
import assert from 'node:assert/strict';

const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const sizes = [[320, 568], [375, 667], [390, 844], [430, 932], [568, 320], [667, 375], [844, 390], [932, 430]];

/** 始终在可见的彩绘主环内部取点，避开屏幕边沿的系统手势。 */
function measure() {
  const box = selector => document.querySelector(selector).getBoundingClientRect();
  const rim = box('.hero-rotor');
  const target = box('.world-portal');
  const header = box('.site-header');
  const heading = box('.hero-heading');
  const content = box('.page-content');
  const x = (rim.left + innerWidth) / 2;
  const y = rim.top + rim.height / 2;
  const nav = [...document.querySelectorAll('.site-nav a')];
  const contacts = [...document.querySelectorAll('.profile-contacts a')];
  const usable = el => {
    const r = el.getBoundingClientRect();
    return r.height >= 44 && r.width >= 44 && r.left >= 0 && r.right <= innerWidth + .1;
  };
  return {
    x, y, width: rim.width, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    inside: rim.top >= header.bottom && rim.bottom <= innerHeight && rim.left > heading.right,
    aligned: ['left', 'top', 'width', 'height'].every(key => Math.abs(rim[key] - target[key]) < 1),
    reachable: !!document.elementFromPoint(x, y)?.closest('.world-portal'),
    content: content.top >= rim.bottom || content.right < rim.left,
    links: nav.length === 3 && nav.every(el => usable(el) && el.querySelector('.nav-label').scrollWidth <= el.querySelector('.nav-label').clientWidth + 1) &&
      contacts.every(usable),
  };
}

export async function mobileScene({ check, settled }) {
  await check('三栏在八种手机尺寸中共用主环位置，标题与导航不挡触控区', '/', async page => {
    const positions = new Map();
    for (const path of ['/', '/work/', '/blog/']) {
      if (path !== '/') await page.goto(path);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const m = await page.evaluate(measure);
        const id = width + '×' + height;
        assert.ok(m.inside && m.aligned && m.reachable && m.content && m.links && !m.overflow,
          path + ' ' + id + ' · ' + JSON.stringify(m));
        if (positions.has(id)) assert.deepEqual([m.x, m.y, m.width], positions.get(id), path + ' · ' + id);
        else positions.set(id, [m.x, m.y, m.width]);
      }
    }
  }, phone);

  await check('点主画可转场，滚到同一位置时只能点到正文，横放可关闭生活照', '/', async page => {
    const { x, y } = await page.evaluate(measure);
    await page.touchscreen.tap(x, y);
    await settled(page, '/work/');
    const covered = await page.evaluate(({ x, y }) => {
      const card = document.querySelector('.research-card');
      const r = card.getBoundingClientRect();
      scrollTo({ top: r.top + r.height / 2 - y, behavior: 'instant' });
      return !!document.elementFromPoint(x, y)?.closest('.research-card');
    }, { x, y });
    assert.ok(covered, '卡片经过主画时必须在触控区上方');
    await page.locator('.site-nav a[href="/"]').tap();
    await settled(page, '/');
    await page.locator('.profile-portrait').tap();
    const viewer = page.locator('#portrait-viewer');
    await viewer.locator('img').evaluate(img => img.decode());
    await page.setViewportSize({ width: 568, height: 320 });
    const image = await viewer.locator('img').boundingBox();
    const close = await viewer.getByRole('button').boundingBox();
    assert.ok(image.y >= 0 && image.y + image.height <= 320 && image.x + image.width <= close.x);
    assert.ok(close.x + close.width <= 568 && close.height >= 44 && close.y >= 0);
    await viewer.getByRole('button').tap();
    await viewer.waitFor({ state: 'hidden' });
    assert.ok(await page.locator('.profile-portrait').evaluate(el => document.activeElement === el));
  }, phone);
}
