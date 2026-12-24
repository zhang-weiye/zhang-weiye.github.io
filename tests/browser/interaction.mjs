/** 在独立站点验证三个入口、首页资料与详情返回。正文控件由阅读用例单独覆盖。 */
import assert from 'node:assert/strict';
import { mobileScene } from './mobile-scene.mjs';
import { mobileCards } from './mobile-cards.mjs';
import { returnPosition } from './return-position.mjs';
import { visitors } from './visitors.mjs';

const narrow = { viewport: { width: 390, height: 844 } };
const worlds = { '/': 'nature', '/work/': 'technology', '/blog/': 'magic' };
const nav = (page, path) => page.locator(`.site-nav a[href="${path}"]`);

/** 地址先于转动结束更新。待画面、导航和正文都归位，再接受下一次普通点击。 */
async function settled(page, path) {
  await page.waitForURL(path);
  await page.waitForFunction(world => {
    const art = document.querySelector('.hero-art');
    return document.body.dataset.world === world && !document.body.dataset.crossing &&
      !document.querySelector('.site-nav[aria-busy="true"]') &&
      document.querySelector('.hero-artboard')?.dataset.paint === world && art?.complete && art.naturalWidth > 0;
  }, worlds[path]);
  assert.equal(await page.locator('.site-nav [aria-current="page"]').getAttribute('href'), path);
  assert.equal(await page.locator('.hero-art').count(), 1);
}

/** 捕捉瞬间重复挂载和动效状态变化。普通转场必须始终复用同一张主画。 */
async function observeTransitions(page) {
  return page.evaluateHandle(() => {
    const original = document.querySelector('.hero-art');
    const state = { changed: false, animated: false };
    const observer = new MutationObserver(records => {
      if (records.some(r => r.attributeName === 'data-crossing')) state.animated = true;
      const art = document.querySelectorAll('.hero-art');
      if (art.length !== 1 || art[0] !== original) state.changed = true;
    });
    observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-crossing'] });
    return () => { observer.disconnect(); return state; };
  });
}

/** 实际点击摘要所在区域，再用键盘打开同一张卡，分别验证两种返回方式。 */
async function roundTrip(page, path) {
  const detail = path + 'near-duplicates/';
  const title = page.locator(`.entry-title a[href="${detail}"]`);
  const card = page.locator('.research-card, .blog-entry').filter({ has: title });
  for (const keyboard of [false, true]) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const y = await title.evaluate(link => {
      link.scrollIntoView({ block: 'center', behavior: 'instant' });
      return scrollY;
    });
    const text = await title.innerText();
    if (keyboard) await title.press('Enter');
    else {
      const copy = await card.locator('.entry-copy').boundingBox();
      assert.ok(copy, '卡片应显示摘要以供整卡点击');
      await page.mouse.click(copy.x + copy.width / 2, copy.y + copy.height / 2);
    }
    await page.waitForURL(detail);
    assert.equal(await page.locator('h1').innerText(), text);
    assert.equal(await page.locator('.reading-back').getAttribute('href'), path);
    if (keyboard) await page.goBack();
    else await page.locator('.reading-back').click();
    await settled(page, path);
    await page.waitForFunction(y => Math.abs(scrollY - y) <= 1, y);
    assert.ok(await title.evaluate(link => {
      const rect = link.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < innerHeight;
    }), '返回后原卡片应在视口内');
  }
}

/** 缩略图和原图都应保持测试生活照的 4∶5 比例，弹窗还需完整落在视口内。 */
async function portraitAndBio(page) {
  const portrait = page.locator('.profile-portrait');
  const viewer = page.locator('#portrait-viewer');
  const image = viewer.locator('img');
  assert.equal(await image.count(), 0);
  await portrait.click();
  await viewer.waitFor();
  for (const photo of [portrait.locator('img'), image]) {
    const ratio = await photo.evaluate(async img => {
      await img.decode();
      return [img.naturalWidth / img.naturalHeight, img.offsetWidth / img.offsetHeight];
    });
    assert.ok(ratio.every(r => Math.abs(r - 0.8) < 0.01), '生活照应按 4∶5 完整显示');
  }
  assert.equal(await image.getAttribute('src'), await portrait.evaluate(a => a.href));
  assert.ok(await image.evaluate(img => {
    const r = img.getBoundingClientRect();
    return r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
  }));
  await page.keyboard.press('Escape');
  await viewer.waitFor({ state: 'hidden' });
  assert.ok(await portrait.evaluate(link => link === document.activeElement));
  await portrait.press('Enter');
  await viewer.getByRole('button').click();
  await viewer.waitFor({ state: 'hidden' });

  const summary = page.locator('#profile-bio summary');
  const extra = page.locator('#profile-bio .bio-copy');
  const interests = page.locator('.bio-page[href="/about/interests/"]');
  assert.ok(await extra.isHidden());
  await summary.click();
  await extra.waitFor();
  assert.ok(await summary.locator('.open-label').isVisible());
  const [copy, button, link, line] = await Promise.all(
    [extra, summary, interests, page.locator('.bio-actions .vine-line')].map(el => el.boundingBox()));
  assert.ok(copy.y + copy.height <= button.y + 1 && Math.abs(button.y - link.y) <= 1 && button.y < line.y,
    '补充正文应在收起按钮上方，按钮与 Interests 同排，藤蔓在下方');
  await interests.click();
  await page.waitForURL('/about/interests/');
  await page.locator('.reading-back').click();
  await settled(page, '/');
  await extra.waitFor();
  await summary.press('Enter');
  await extra.waitFor({ state: 'hidden' });
  assert.ok(await summary.locator('.closed-label').isVisible());
}

/** 由共享执行器提供全新的 Playwright 页面、固定内容及错误收集。 */
export async function interaction({ check }) {
  for (const reduced of [false, true]) {
    await check(reduced ? '窄屏减少动效时六向直达' : '桌面六向转场与主画入口', '/', async page => {
      const watch = await observeTransitions(page);
      for (const path of ['/work/', '/blog/', '/', '/blog/', '/work/', '/']) {
        const keyboard = path === '/blog/';
        if (keyboard) await nav(page, path).press('Enter');
        else await nav(page, path).click();
        await settled(page, path);
        if (keyboard && !reduced) await page.locator('.site-nav [aria-current="page"]:focus').waitFor();
      }
      if (!reduced) {
        await page.locator('.world-portal').click();
        await settled(page, '/work/');
      }
      const state = await watch.evaluate(stop => stop());
      assert.equal(state.animated, !reduced);
      if (!reduced) assert.equal(state.changed, false);
    }, reduced ? { ...narrow, reducedMotion: 'reduce' } : {});
  }

  await check('窄屏转动中改选后只留最后目标和同一主画', '/', async page => {
    const watch = await observeTransitions(page);
    await nav(page, '/work/').click();
    await page.locator('body[data-crossing]').waitFor({ state: 'attached' });
    await nav(page, '/blog/').click();
    await settled(page, '/blog/');
    assert.deepEqual(await watch.evaluate(stop => stop()), { changed: false, animated: true });
  }, narrow);

  for (const [size, options] of [['桌面', {}], ['窄屏', narrow]]) {
    await check(size + '生活照、简介与兴趣页往返', '/', portraitAndBio, options);
    for (const [label, path] of [['Work', '/work/'], ['Blog', '/blog/']]) {
      await check(size + ' ' + label + ' 卡片点击、键盘打开与两种返回', path, page => roundTrip(page, path), options);
    }
  }
  await mobileScene({ check, settled });
  await mobileCards({ check });
  await returnPosition({ check });
  await visitors({ check });
}
