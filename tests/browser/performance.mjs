/** 只检查浏览器选图和实际传输，不用某台机器的毫秒数判定体验。 */
import assert from 'node:assert/strict';

/** 同一张图可被 img 和 CSS 遮罩引用。缓存命中的 transferSize 为 0，不算重复下载。 */
const downloads = page => page.evaluate(() => performance.getEntriesByType('resource')
  .filter(entry => entry.transferSize > 0).map(entry => entry.name));

/** 候选地址来自本次构建的画板，避免把资源哈希或部署前缀写进测试。 */
async function artwork(page, compact) {
  return page.locator('.hero-artboard').evaluate((board, small) => {
    const url = path => new URL(path, location.href).href;
    const full = JSON.parse(board.dataset.worldArt);
    const light = JSON.parse(board.dataset.worldCompact);
    const selected = {}, candidates = [];
    for (const [key, [art, texture, ornament]] of Object.entries(full)) {
      selected[key] = [url(small ? light[key] : art), url(texture), url(ornament)];
      candidates.push(url(art), url(light[key]), url(texture), url(ornament));
    }
    return { selected, layers: Object.values(selected).flat().sort(), candidates };
  }, compact);
}

/** 一张缩略图先行，原件在读者主动打开时加载。 */
async function portrait(page) {
  const link = page.locator('.profile-portrait');
  const { original, shown, sizes } = await link.evaluate(anchor => {
    const img = anchor.querySelector('img');
    const sizes = img.srcset.split(',').map(item => new URL(item.trim().split(/\s+/)[0], location.href).href);
    return { original: anchor.href, shown: img.currentSrc, sizes };
  });
  const before = await downloads(page);
  assert.deepEqual(before.filter(url => sizes.includes(url)), [shown]);
  assert.ok(!before.includes(original), '点开前不下载原图');
  await link.click();
  await page.locator('#portrait-viewer[open] img').evaluate(img => img.decode());
  assert.equal((await downloads(page)).filter(url => url === original).length, 1);
}

/** 入口按画板档位检查，阅读页独立验证不加载三套绘画。 */
export async function performance({ check }) {
  await check('重选当前栏目只回页首，保留展开的简介和同一主画', '/', async page => {
    const bio = page.locator('#profile-bio');
    await bio.locator('summary').click();
    const result = await page.evaluate(async () => {
      const hero = document.querySelector('.hero-art');
      let actions = 0;
      document.addEventListener('astro:before-preparation', () => actions++);
      scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      const before = scrollY;
      document.querySelector('.site-nav [aria-current]').click();
      await new Promise(resolve => requestAnimationFrame(resolve));
      return { before, y: scrollY, actions, same: hero === document.querySelector('.hero-art') };
    });
    assert.ok(result.before > 0 && result.y === 0 && result.same && !result.actions);
    assert.equal(await bio.getAttribute('open'), '');
  }, { viewport: { width: 390, height: 640 } });

  await check('回 Home 时缩略图与页面并行，慢响应前保留原页，首次显示时照片完整', '/work/', async page => {
    const hint = await page.locator('.hero-scene').evaluate(scene => JSON.parse(scene.dataset.homeThumbnail));
    const urls = hint.srcset.split(',').map(part => new URL(part.trim().split(' ')[0], page.url()).href);
    assert.ok(!(await downloads(page)).some(url => urls.includes(url)));
    const gate = Promise.withResolvers();
    const held = Promise.withResolvers();
    await page.route('/', async route => {
      held.resolve();
      await gate.promise;
      await route.continue();
    });
    const image = page.waitForRequest(req => urls.includes(req.url()));
    try {
      await page.locator('.site-nav [data-nav-world="nature"]').evaluate(link => link.click());
      await Promise.all([held.promise, image]);
      assert.equal(await page.locator('body').getAttribute('data-crossing'), null);
      assert.ok(await page.locator('.research-card').first().isVisible());
      assert.equal(await page.locator('.site-nav [data-destination]').getAttribute('href'), '/');
    } finally { gate.resolve(); }
    // Playwright 的路由拦截会关闭 HTTP 缓存。单次实际下载由独立的非拦截用例核对。
    await page.waitForFunction(() => document.querySelector('.hero-artboard')?.dataset.paint === 'nature');
    const photo = page.locator('.portrait-window img');
    assert.ok(await photo.evaluate(img => img.complete && img.naturalWidth > 0));
    assert.equal(await photo.evaluate(img => img.currentSrc), (await image).url());
  });

  for (const dpr of [1, 2]) {
    await check('桌面 ' + dpr + '× 首屏与预热共用一档主画' + (dpr === 1 ? '，切页不重复下载' : '，原照按需加载'), '/', async page => {
      const { selected, layers, candidates } = await artwork(page, dpr === 1);
      const work = page.locator('.site-nav [data-nav-world="technology"]');
      const next = await work.evaluate(link => link.href);
      const reverse = await page.locator('.site-nav [data-nav-world="magic"]').evaluate(link => link.href);
      assert.equal(await page.locator('.hero-art').evaluate(img => img.currentSrc), selected.nature[0]);
      // 等待实际的空闲预热结束，首轮只预取下一站 HTML，反向只准备绘画。
      await page.waitForFunction(urls => urls.every(url => performance.getEntriesByName(url).length), [...layers, next]);
      const warm = await downloads(page);
      assert.deepEqual(warm.filter(url => candidates.includes(url)).sort(), layers);
      assert.equal(warm.filter(url => url === next).length, 1);
      assert.ok(!warm.includes(reverse), '未指向反向入口时不预取其页面');
      if (dpr === 2) return portrait(page);

      await work.click();
      await page.waitForFunction(() => document.querySelector('.hero-artboard')?.dataset.paint === 'technology' &&
        !document.body.dataset.crossing && document.querySelector('.hero-art').complete);
      assert.equal(await page.locator('.hero-art').evaluate(img => img.currentSrc), selected.technology[0]);
      const landed = await downloads(page);
      assert.deepEqual(landed.filter(url => candidates.includes(url)).sort(), layers);
    }, { deviceScaleFactor: dpr });
  }

  await check('窄屏 3× 减少动效时只加载本页主画', '/work/', async page => {
    const { selected, candidates } = await artwork(page, false);
    await page.evaluate(() => new Promise(resolve => requestIdleCallback(() => resolve())));
    const seen = (await downloads(page)).filter(url => candidates.includes(url));
    assert.deepEqual(seen.sort(), selected.technology.sort(), '只应传输 Work 的主画、底纹和左饰');
  }, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, reducedMotion: 'reduce' });

  await check('Work 短文和 Blog 长文不下载主画，仅公式页加载排版资源', '/work/short/', async page => {
    for (const math of [false, true]) {
      if (math) await page.goto('/blog/near-duplicates/');
      await page.evaluate(async () => { await document.fonts.ready; });
      assert.equal(await page.locator('.article-reader').count(), 1);
      const paths = (await downloads(page)).map(url => new URL(url).pathname);
      assert.deepEqual(paths.filter(path => /-(normalized|texture|left-ornament)\.|three-worlds-lighting\.css/.test(path)), []);
      const tex = paths.filter(path => path.includes('/assets/tex/'));
      if (!math) assert.deepEqual(tex, []);
      else {
        assert.equal(tex.filter(path => path.endsWith('/katex.css')).length, 1);
        assert.ok(tex.some(path => path.endsWith('.woff2')), '公式应使用本地字体');
        assert.equal(new Set(tex).size, tex.length, '公式样式和各字体只下载一次');
      }
    }
  });
}
