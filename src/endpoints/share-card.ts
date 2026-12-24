/** 只输出清单实际使用的 JPEG，不按访问者传来的文件路径读取原图。 */
import type { APIRoute } from 'astro';
import { shareCards } from '../lib/sharing';

export const GET: APIRoute = async ({ params }) => {
  const bytes = (await shareCards()).get(params.id ?? '');
  return bytes ? new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/jpeg' } })
    : new Response(null, { status: 404 });
};
