/**
 * 单独启动只监听回环地址的开发服务。仅本进程请求草稿模式，不能通过这个入口构建或上传。
 * 用法：npm run dev:drafts [-- --port 4322]
 */
import { parseArgs } from 'node:util';
import { dev } from 'astro';

const { values } = parseArgs({ options: { port: { type: 'string', default: '4322' } } });
if (!/^[1-9]\d{0,4}$/.test(values.port) || Number(values.port) > 65535) {
  throw new Error('请指定有效端口，例如 npm run dev:drafts -- --port 4322。');
}

process.env.LOCAL_DRAFT_PREVIEW = '1';
const instance = await dev({
  server: { host: '127.0.0.1', port: Number(values.port) },
  devToolbar: { enabled: false },
});
console.log('本机草稿预览 · http://127.0.0.1:' + instance.address.port + '/ · 不更改发布状态。按 Ctrl+C 停止。');
