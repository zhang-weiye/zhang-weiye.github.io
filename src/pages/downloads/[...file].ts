/** 附件端点只使用当前模式可见条目的文件清单，不将请求路径拼接为磁盘路径。 */
import { root } from 'astro:config/server';
import type { APIRoute } from 'astro';
import { entryDirectory, openAttachment } from '../../integrations/attachments.mjs';
import { getAboutPage, listBlog, listResearch, listBlocks } from '../../lib/content';

/** 与页面共用可见性规则，草稿和未引用的文件不会进入构建结果。 */
export async function getStaticPaths() {
  const [{ intro, sections }, research, blog, workBlocks, blogBlocks] = await Promise.all([
    getAboutPage(), listResearch(), listBlog(), listBlocks('work'), listBlocks('blog'),
  ]);
  return [intro, ...sections, ...research, ...blog, ...workBlocks, ...blogBlocks].flatMap(entry => {
    const { filePath } = entry;
    const meta = entry.rendered?.metadata?.frontmatter as { linkedFiles?: string[] } | undefined;
    if (!filePath || !meta?.linkedFiles?.length) return [];
    const folder = entryDirectory(filePath);
    return meta.linkedFiles.map(name => ({
      params: { file: `${folder}/${name}` },
      props: { filePath, name },
    }));
  });
}

/** 只读取 getStaticPaths 核准的文档，开发预览与构建共用同一实现。 */
export const GET: APIRoute<{ filePath: string; name: string }> = async ({ props }) =>
  new Response(await openAttachment(root, props.filePath, props.name));
