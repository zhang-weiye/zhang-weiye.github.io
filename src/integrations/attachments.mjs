/** 只把正文中实际引用的本地文档交给下载路由，图片继续由 Astro 原生处理。 */
import { join, relative, sep } from 'node:path';
import { openAsBlob } from 'node:fs';
import { realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { localDraftPreview } from './draft-mode.mjs';

const extensions = /\.(pdf|docx?|pptx?|xlsx?|csv|txt|rtf|odt|ods|odp|bib|tex|zip)$/i;

/**
 * 解析条目自己的 files/ 链接。普通链接返回 null，路径越界或文件类型错误则阻止构建。
 * @param {string} href Markdown 渲染出的链接，文件名可能带百分号编码。
 * @returns {{ name: string, suffix: string } | null} 文件名及原有查询串或页码锚点。
 */
export function parseAttachment(href) {
  const match = /^(?:\.\/)?files\/([^?#]*)(.*)$/.exec(href);
  if (!match) return null;
  let name;
  try {
    name = decodeURIComponent(match[1]);
  } catch {
    throw new Error(`附件名称的 URL 编码无效：${href}`);
  }
  if (!/^[\p{L}\p{N}_()-][\p{L}\p{M}\p{N} _.()-]*$/u.test(name) || !extensions.test(name)) {
    throw new Error(`附件路径或格式无效：${href}。请直接放在当前条目的 files/ 下，例如 ./files/paper.pdf。`);
  }
  return { name, suffix: match[2] };
}

/** 从已选条目的实际路径分离内容来源与公开目录。磁盘读取始终保留来源，不能跨库回退。 */
function entryLocation(entryPath) {
  const match = /^(content|examples|drafts)\/([a-z0-9-]+(?:\/[a-z0-9-]+)*)\/index\.md$/.exec(entryPath.split(sep).join('/'));
  if (!match) throw new Error(`附件目录无效：${entryPath}`);
  return { source: match[1], folder: match[2] };
}

/** 去掉来源前缀，切换示例与正式内容时保持相同的下载网址。 */
export function entryDirectory(entryPath) {
  return entryLocation(entryPath).folder;
}

/**
 * 在 Markdown 解析时记录每个条目的公开下载清单。清单跟随内容缓存，
 * 增量构建仍可取得未变化的条目，代码块或注释中的示例不会被当成链接。
 * @returns {import('astro').AstroIntegration}
 */
export function attachments() {
  let localPreview = false;
  let siteBase = '';
  return {
    name: 'three-worlds-attachments',
    hooks: {
      'astro:config:setup'({ config, command }) {
        localPreview = localDraftPreview(command, config.server.host);
        siteBase = config.base.replace(/\/$/, '');
        const root = fileURLToPath(config.root);
        const { processor } = config.markdown;
        if (processor.name !== 'satteri') throw new Error('附件插件需要 Astro 默认的 Sätteri 处理器。');
        processor.options.hastPlugins.push(({ fileURL, data }) => {
          const files = [];
          data.astro.frontmatter.linkedFiles = files;
          return {
            name: 'entry-files',
            element: {
              filter: ['a'],
              visit(node, ctx) {
                const link = parseAttachment(node.properties?.href);
                if (!link) return;
                const folder = entryDirectory(relative(root, fileURLToPath(fileURL)));
                if (!files.includes(link.name)) files.push(link.name);
                ctx.setProperty(node, 'href', `${siteBase}/downloads/${folder}/${encodeURIComponent(link.name)}${link.suffix}`);
              },
            },
          };
        });
      },
      'astro:server:setup'({ server }) {
        // Vite 开发服务器默认可直接访问项目下的文件。只允许经过下载路由读取附件。
        server.middlewares.use((req, res, next) => {
          let url, path;
          try {
            url = new URL(req.url, 'http://localhost');
            path = decodeURIComponent(url.pathname).replaceAll('\\', '/');
          } catch {
            res.statusCode = 400;
            return res.end();
          }
          // 草稿源文件不提供直连。仅专用预览可解析草稿插图，附件仍走已登记的下载地址。
          const localPath = siteBase && path.startsWith(siteBase + '/') ? path.slice(siteBase.length) : path;
          const localFile = /^\/(?:@fs\/.*\/)?drafts(?:\/|$)/i.test(localPath);
          if (/(?:^|\/)\.site-trash\.local(?:\/|$)/i.test(path) ||
              (localFile && (!localPreview || !/\/figures\/[^/]+$/i.test(localPath))) ||
              /\/(?:content|examples|drafts)\/.+\/files(?:\/|$)/i.test(path)) {
            res.statusCode = 404;
            return res.end();
          }
          // Astro 的动态路由按 trailingSlash: always 匹配，静态文件仍使用正常扩展名。
          if (/\/downloads\/.*\.[a-z0-9]+$/i.test(path)) req.url = url.pathname + '/' + url.search;
          next();
        });
      },
    },
  };
}

/**
 * 每次读取时检查文件实际路径，阻止符号链接把其他目录的内容带入站点。
 * @param {URL} root Astro 项目根目录。
 * @param {string} entryPath 内容条目文件相对路径。
 * @param {string} name 已登记的单层文件名。
 * @returns {Promise<Blob>} 本地开发或静态构建使用的文件。
 */
export async function openAttachment(root, entryPath, name) {
  const { source, folder } = entryLocation(entryPath);
  if (parseAttachment(`./files/${name}`)?.name !== name) throw new Error(`无效的附件名：${name}`);
  const file = join(await realpath(root), source, folder, 'files', name);
  const actual = await realpath(file).catch(() => null);
  if (!actual || actual.normalize() !== file.normalize()) {
    throw new Error(`请检查 ${source}/${folder}/files/${name} 是否存在，附件目录和文件不能使用符号链接。`);
  }
  const type = /\.pdf$/i.test(name) ? 'application/pdf' : 'application/octet-stream';
  return openAsBlob(file, { type });
}
