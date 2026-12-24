/** 用同一篇隔离样文验证两个栏目的真实阅读操作。只读测试附件，不执行文中的代码。 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const blog = '/blog/near-duplicates/';
const work = '/work/near-duplicates/';
const narrow = { viewport: { width: 390, height: 844 } };
const fixture = new URL('../fixtures/reading/near-duplicates/', import.meta.url);

/** 页内链接须命中可见目标，不能仅改变地址栏。 */
async function follow(page, link) {
  const id = decodeURIComponent((await link.getAttribute('href')).slice(1));
  await link.click();
  await page.waitForFunction(expected => {
    const target = document.querySelector(':target');
    const rect = target?.getBoundingClientRect();
    return target?.id === expected && rect.top >= -1 && rect.top < innerHeight;
  }, id);
}

/** 验证键盘实际滚动的是局部容器，包括缩放前已滚到中间的图片。 */
async function pan(page, region) {
  const before = await region.evaluate(el => el.scrollLeft);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(x => document.activeElement.scrollLeft > x, before);
  assert.ok(await region.evaluate(el => el === document.activeElement && el.scrollLeft > 0));
}

async function imageViewer(page) {
  const source = page.locator('.figure-zoom');
  const image = page.locator('.viewer-canvas img');
  const scale = page.locator('.viewer-scale');
  await source.scrollIntoViewIfNeeded();
  await source.locator('img').evaluate(img => img.decode());
  const y = await page.evaluate(() => scrollY);
  await source.click();
  await image.evaluate(img => img.decode());
  const caption = await page.locator('.article-figure figcaption').innerText();
  assert.ok(caption.trim());
  assert.equal(await page.locator('.image-viewer figcaption').innerText(), caption);
  const width = () => image.evaluate(img => img.getBoundingClientRect().width);
  const fit = await width();
  await scale.click();
  assert.ok(Math.abs(await width() - fit * 2.5) < 1, '放大按钮应显示 2.5 倍大图');
  await pan(page, page.locator('.viewer-canvas'));
  await scale.click();
  assert.equal(await width(), fit);
  await image.click();
  assert.ok(Math.abs(await width() - fit * 2.5) < 1, '点图也应放大');
  await page.keyboard.press('Escape');
  await page.locator('.image-viewer').waitFor({ state: 'hidden' });
  await page.locator('.figure-zoom:focus').waitFor();
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) < 2, '关闭图片应恢复阅读位置');
  await source.click();
  assert.equal(await scale.getAttribute('aria-pressed'), 'false');
  await page.locator('.viewer-close').click();
  await page.locator('.figure-zoom:focus').waitFor();
}

/** check 为每个用例提供已打开目标地址的独立 Playwright 页面。 */
export async function reading({ check }) {
  for (const [name, path, list] of [['Blog', blog, '/blog/'], ['Work', work, '/work/']]) {
    await check(name + ' 目录定位、刷新与返回列表', path, async page => {
      const links = page.locator('.article-toc a');
      await page.locator('.article-toc details[open] a[aria-current]').waitFor();
      assert.equal(await links.count(), await page.locator('.article-body :is(h2,h3)').count());
      const chapter = links.nth(3);
      await follow(page, chapter);
      await page.locator('.article-toc a[aria-current="location"][href="' + await chapter.getAttribute('href') + '"]').waitFor();
      const hash = new URL(page.url()).hash;
      await page.reload();
      await page.waitForFunction(() => document.querySelector(':target')?.getBoundingClientRect().top < innerHeight);
      assert.equal(new URL(page.url()).hash, hash);
      await page.locator('.reading-back').click();
      await page.waitForURL(list);
    });
    await check(name + ' 图注、缩放、键盘平移与关闭后返回原处', path, imageViewer, path === blog ? narrow : {});
  }

  await check('行内公式、独立公式、脚注和文献往返', blog, async page => {
    assert.equal(await page.locator('.article-body p .katex').count(), 2);
    assert.equal(await page.locator('.equation .katex-display math').count(), 3);
    assert.equal(await page.locator('.equation-number').innerText(), '(1)');
    await follow(page, page.locator('.equation-ref').first());
    assert.equal(await page.locator('.equation:target').count(), 1);
    for (const [from, back] of [['[data-footnote-ref]', '[data-footnote-backref]'], ['.citation', '.citation-backref']]) {
      const links = page.locator(from);
      assert.ok(await links.count());
      for (const link of await links.all()) {
        await follow(page, link);
        await follow(page, page.locator(':target ' + back + '[href="#' + await link.getAttribute('id') + '"]'));
      }
    }
  });

  await check('复制原始代码、静态结果和手动复制回退', blog, async page => {
    const md = (await readFile(new URL('index.md', fixture), 'utf8')).replaceAll('\r\n', '\n');
    const blocks = [...md.matchAll(/^```python\n([\s\S]*?)\n```$/gm)].map(match => match[1]);
    assert.equal(await page.locator('.code-output code').textContent(), md.match(/^```output\n([\s\S]*?)\n```$/m)[1]);
    // 覆盖当前页面的接口，成功及拒绝两条分支都不访问系统剪贴板。
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        async writeText(text) { window.copiedCode = text; },
      } });
    });
    const buttons = page.locator('.code-copy');
    assert.equal(await buttons.count(), blocks.length);
    for (const [i, source] of blocks.entries()) {
      await buttons.nth(i).click();
      assert.equal(await page.evaluate(() => window.copiedCode), source);
    }
    await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('denied'); }; });
    await buttons.first().click();
    assert.equal(await page.evaluate(() => String(getSelection())), blocks[0]);
  });

  await check('窄屏目录收放、宽表格和长代码局部横移', work, async page => {
    await page.locator('.code-copy').first().waitFor();
    const details = page.locator('.article-toc details');
    assert.equal(await details.evaluate(el => el.open), false);
    await details.locator('summary').click();
    await follow(page, details.locator('a').nth(3));
    assert.equal(await details.evaluate(el => el.open), false);
    for (const region of [page.locator('.table-scroll'), page.locator('.code-block pre').last()]) {
      await region.focus();
      await pan(page, region);
    }
    const align = await page.locator('tbody tr:first-child td').evaluateAll(cells => cells.map(td => getComputedStyle(td).textAlign));
    assert.deepEqual([align[0], align[1], align.at(-1)], ['right', 'left', 'center']);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  }, narrow);

  await check('附件下载和原文件一致', work, async page => {
    const ready = page.waitForEvent('download');
    await page.locator('.article-download[download]').click();
    const download = await ready;
    assert.equal(download.suggestedFilename(), 'ranking.csv');
    assert.deepEqual(await readFile(await download.path()), await readFile(new URL('files/ranking.csv', fixture)));
  });

  await check('关闭脚本后仍可阅读、跳转和打开原图', blog, async page => {
    await page.locator('.article-toc summary').click();
    await follow(page, page.locator('.article-toc a').nth(3));
    assert.equal(await page.locator('.code-copy:visible').count(), 0);
    for (const selector of ['.code-block pre', '.code-output', '.equation .katex', '.table-scroll', '.article-download']) {
      assert.ok(await page.locator(selector).first().isVisible(), selector);
    }
    const link = page.locator('.figure-zoom');
    const url = await link.evaluate(el => el.href);
    await link.click();
    await page.waitForURL(url);
  }, { ...narrow, javaScriptEnabled: false });

  await check('短文不显示空控件、不请求公式资源', '/blog/short/', async page => {
    assert.ok((await page.locator('.article-body').innerText()).trim());
    assert.equal(await page.locator('.article-toc, .image-viewer, .code-copy, .katex').count(), 0);
    assert.deepEqual(await page.evaluate(() => performance.getEntriesByType('resource')
      .map(entry => entry.name).filter(url => url.includes('/assets/tex/'))), []);
  });
}
