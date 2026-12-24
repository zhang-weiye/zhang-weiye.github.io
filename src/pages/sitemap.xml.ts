/** 只列出允许收录的规范网址。没有可收录的页面时返回空集合，不借用演示网址。 */
import type { APIRoute } from 'astro';
import { getSharePages } from '../lib/sharing';

export const GET: APIRoute = async () => {
  const pages = await getSharePages();
  const urls = new Set(pages.filter(page => page.indexable).map(page => page.url));
  const entries = [...urls].sort().map(url => {
    const loc = url.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return `  <url><loc>${loc}</loc></url>`;
  });
  return new Response([
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n'), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
