/** Blog 的 RSS 摘要订阅。文章标题与摘要优先于单独设计的分享卡片文案。 */
import type { APIRoute } from 'astro';
import { absolute, getSharePages, shareSettings } from '../lib/sharing';

/** 去掉 XML 1.0 不允许的字符，同时保护文本节点和属性值。 */
function xml(value: string) {
  return value.replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

export const GET: APIRoute = async () => {
  const pages = await getSharePages();
  const posts = pages.filter(page => page.section === 'blog' && page.kind === 'detail' && page.indexable);
  posts.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0) || a.url.localeCompare(b.url, 'en'));
  const items = posts.map(post => {
    const url = xml(post.url);
    return `    <item>
      <title>${xml(post.entryTitle ?? post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${xml(post.entryDescription ?? post.description)}</description>
      ${post.date ? `<pubDate>${post.date.toUTCString()}</pubDate>` : ''}
    </item>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(shareSettings.title)}</title>
    <link>${xml(absolute('blog/'))}</link>
    <description>${xml(shareSettings.description)}</description>
    <atom:link href="${xml(absolute('rss.xml'))}" rel="self" type="application/rss+xml"/>
${items.join('\n')}
  </channel>
</rss>
`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
