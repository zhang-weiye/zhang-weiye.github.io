/** 爬虫须能访问页面才能读到 noindex。这里不另设与页面收录策略冲突的路径黑名单。 */
import type { APIRoute } from 'astro';
import { absolute } from '../lib/sharing';

export const GET: APIRoute = () =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${absolute('sitemap.xml')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
