/** 已通过内容校验的资源。省略 label 时，按作者填写的 URL 识别来源。 */
type WorkLink = { url: string; label?: string };
type ResourceCopy = { searchHint: string; externalLink: string };

const platforms = new Map([
  ['github.com', 'GitHub'],
  ['huggingface.co', 'Hugging Face'],
  ['arxiv.org', 'arXiv'],
  ['kaggle.com', 'Kaggle'],
]);

/**
 * 列表和详情共用的资源展示信息。仅识别准确域名，避免把外站路径当作平台标志。
 * 检索提示只用于相应平台的搜索页，项目直达链接保留作者定义的文字。
 */
export function describeWorkResource({ label, url }: WorkLink, copy: ResourceCopy) {
  const { hostname, pathname, searchParams } = new URL(url);
  const host = hostname.replace(/^www\./, '');
  const name = label?.trim() || platforms.get(host) || host || copy.externalLink;
  const path = pathname.replace(/\/$/, '');
  const query =
    host === 'github.com' && path === '/search' ? searchParams.get('q') :
    host === 'arxiv.org' && (path === '/search' || path.startsWith('/search/')) ? searchParams.get('query') :
    (host === 'huggingface.co' || host === 'kaggle.com') && path === '/datasets' ? searchParams.get('search') :
    null;
  const hint = query ? copy.searchHint.replace(/\{(label|query)\}/g, (_, key) => key === 'label' ? name : query) : undefined;
  return { label: name, url, host, hint };
}
