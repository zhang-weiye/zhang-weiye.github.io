/**
 * 仅专用开发进程可以显示本机草稿。集合加载器和附件服务共享此判断。
 * 构建与静态预览即便继承了环境变量，也始终按公开范围处理。
 */
export function localDraftPreview(command, host) {
  if (command !== 'dev' || process.env.LOCAL_DRAFT_PREVIEW !== '1') return false;
  if (host !== '127.0.0.1') throw new Error('草稿预览仅允许在本机使用，请运行 npm run dev:drafts。');
  return true;
}
