/** 只读目标文档的 head。正文、插画、表单和脚本都不会挂入当前页面。 */
function missingStyles(html: string, page: URL) {
  const end = html.search(/<\/head\s*>/i);
  if (end < 0) return [];
  const { head } = new DOMParser().parseFromString(html.slice(0, end), 'text/html');
  const active = new Set(Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"]'), link => link.href));
  const urls = new Set<string>();
  for (const link of head.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"][href]')) {
    const url = new URL(link.getAttribute('href')!, page);
    if (url.origin === page.origin && !active.has(url.href)) urls.add(url.href);
  }
  return [...urls];
}

/**
 * 预取站内主页面和它独有的样式。仅保留正在预取的请求和短期去重时间，
 * 正式路由仍由 Astro 读取，内容是否可复用由浏览器的 HTTP 缓存规则决定。
 */
export function createPageWarmer(available: () => boolean) {
  const active = new Map<string, AbortController>();
  const prepared = new Map<string, number>();

  async function prepare(href: string) {
    if (!href || !available()) return;
    const page = new URL(href, location.href);
    if (page.origin !== location.origin || page.href === location.href ||
        active.has(page.href) || (prepared.get(page.href) ?? 0) > Date.now()) return;
    const controller = new AbortController();
    const options = { mode: 'same-origin', redirect: 'error', priority: 'low', signal: controller.signal } as const;
    active.set(page.href, controller);
    try {
      const response = await fetch(page.href, options);
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return;
      const html = await response.text();
      // 可能已点到别处或转入后台，此时不再启动第二批请求。
      if (!available() || controller.signal.aborted) return;
      const styles = missingStyles(html, page);
      await Promise.all(styles.map(async url => {
        const style = await fetch(url, options);
        if (!style.ok) throw new Error('Stylesheet unavailable');
        await style.arrayBuffer();
      }));
      if (!controller.signal.aborted) prepared.set(page.href, Date.now() + 60_000);
    } catch {
      // 网络失败或中止不写入去重表，下次有访问意图时允许立即重试。
    } finally {
      if (active.get(page.href) === controller) active.delete(page.href);
    }
  }

  function cancel() {
    for (const controller of active.values()) controller.abort();
    active.clear();
  }
  return { prepare, cancel };
}
