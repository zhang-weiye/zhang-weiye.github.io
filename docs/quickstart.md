# 一页上手指南

第一次使用时，安装 Node.js 24，在仓库根目录打开终端，运行 `npm ci`。以下命令都在这里执行。运行 `npm run site -- help` 查看帮助，已有 Markdown 可按[维护手册](maintenance.md#新建与编辑)直接导入。

## 1. 选一个栏目动笔

| 想更新什么 | 从哪里开始 |
| --- | --- |
| Blog 文章 | `npm run site -- new blog first-note --title "第一篇笔记"` |
| Work 项目 | `npm run site -- new work my-project --title "项目名称"` |
| Home 简介、照片和联系方式 | 直接编辑[首页简介](../content/about/index.md)，保留 `sample: false`。新增[成果或经历](writing.md#首页和履历)放在 `content/about/sections/` |

以 Blog 为例，打开 `drafts/blog/first-note/index.md`，核对标题和日期，在第二个 `---` 下方写正文。保留 `draft: true`。配图放同级 `figures/`，下载附件放 `files/`。[查看插图和附件写法](writing.md#插图和附件)

Blog 和 Work 都只用 Markdown 写正文。需要目录、图注、代码、公式或文献时，直接对照[写作速查](markdown.md)。

## 2. 在本机试读

运行 `npm run site -- preview --drafts`，打开终端显示的网址。点进标有 **Draft** 的文章，检查正文、图片和下载。按 `Ctrl+C` 停止预览。

如果 Home 还在展示示例，可改用 `npm run site -- preview --real --drafts` 临时查看三栏正式内容和草稿。

**仅自己可看的材料请留在本机。** `drafts/` 默认不进入 Git，请另行备份。文件一旦推送到公开仓库，即使网页隐藏了草稿，其他人仍可查看源码和历史。

## 3. 选定要公开的内容

先运行 `npm run site -- promote blog first-note` 看转正影响。确认后运行 `npm run site -- promote blog first-note --confirm first-note`。整份条目会移到 `content/blog/first-note/` 并设为 `draft: false`。Work 用 `npm run site -- promote work my-project --confirm my-project`，首页简介无需转正。这一步只改本机文件。

在[来源设置](../content/settings/sources.md)中只将准备好的栏目改为 `real`。例如 `blog: real` 会用你的文章替换整栏演示，Home 和 Work 保持原样。修改已有文章时保留原目录名，网址就不会变。

## 4. 核对清单，再发布

运行 `npm run site -- preview`，打开终端给出的[分享预览](sharing.md)。查看标题、简介、封面裁切和搜索收录。需要调整时改[分享设置](../content/settings/share.md)，或在单篇文件头加 `share:`。

1. 运行 `npm run preflight -- --html`，打开终端显示的[本机清单](deployment.md#发布前清单)。核对新增、更新、撤下和草稿。留意示例残留、旧网址变化、缺图及附件提示。按提示修正后重新检查。
2. [准备 Chrome 或 Chromium](maintenance.md#预览与测试)，运行 `npm run site -- test`。通过后用 `npm run preview` 查看静态网站。
3. 用 `npm run site -- status` 看变更。按[保存与发布](maintenance.md#保存与发布)仅保存选定路径，再用 `npm run site -- publish --dry-run` 离线预演。实际发布必须从本地 `main` 推送，远端检查通过才会部署。

只看终端可用 `npm run preflight`。清单对比当前工作区与本机保存的 `origin/main`，不会联网或发布。可用 `--base <提交号>` 换参照版本。首次发布或无历史时用 `npm run preflight -- --initial --html`。
