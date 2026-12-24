/** 预览选项只作用于当前进程，绝不写回 sources.md 或条目的 draft 字段。 */
import { parseArgs } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';

export function previewOptions(args) {
  const { values } = parseArgs({ args, options: {
    demo: { type: 'boolean' }, real: { type: 'boolean' }, drafts: { type: 'boolean' }, port: { type: 'string' },
  } });
  if (values.demo && values.real) throw new Error('--demo 和 --real 只能选一个。');
  const port = values.port ?? (values.drafts ? '4322' : '4321');
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) throw new Error('请使用 1 至 65535 的端口号。');
  return { port: Number(port), source: values.demo ? 'demo' : values.real ? 'real' : undefined, drafts: !!values.drafts };
}

export async function preview(args) {
  const { source, port, drafts } = previewOptions(args);
  if (source) process.env.SITE_CONTENT = source;
  else delete process.env.SITE_CONTENT;
  if (drafts) process.env.LOCAL_DRAFT_PREVIEW = '1';
  else delete process.env.LOCAL_DRAFT_PREVIEW;
  const { dev } = await import('astro');
  const instance = await dev({ server: { host: '127.0.0.1', port }, devToolbar: { enabled: false }, logLevel: 'warn' });
  const prefix = (process.env.SITE_BASE ?? '').replace(/^\/+|\/+$/g, '');
  const url = 'http://127.0.0.1:' + instance.address.port + '/' + (prefix ? prefix + '/' : '');
  // 首次建立缓存时 Astro 可能重启一次。等本地服务能完整响应，再向作者显示实际地址。
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
      await response.arrayBuffer();
      if (!response.ok) console.warn('首页响应 ' + response.status + '，请查看预览中的错误提示。');
      break;
    } catch (error) {
      if (attempt >= 20 || error.name === 'TimeoutError') {
        await instance.stop();
        throw new Error('本机预览未能启动。' + error.message);
      }
      await delay(150);
    }
  }
  console.log('分享预览 · ' + url + 'share-preview/');
  console.log('本机预览 · ' + (source ?? '当前设置') + (drafts ? ' + 草稿' : '') + ' · ' + url + ' · Ctrl+C 停止');
}
