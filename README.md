# Three Worlds, One Universe

一个用 Markdown 维护的个人主页。Home 写简介与履历，Work 列项目和资源，Blog 放文章。更换内容、调整区块顺序或修改分享封面，都可以直接编辑文件。

## 第一次使用

在含 `package.json` 的目录打开终端，使用 Node.js 24 运行以下命令。首次安装需要联网。打开终端显示的本机地址，按 `Ctrl+C` 停止。

```sh
npm ci
npm run site -- preview
```

**先看[来源设置](content/settings/sources.md)。** 空模板的三栏都设为 `real`，开始时仅显示空白提示，直接在 `content/` 写作即可。带演示内容的版本可用 `demo` 读取 `examples/`。三栏各自独立，改好一栏就把那一栏设为 `real` 并重启预览。留空的正式栏目不会补入示例。

| 现在想做什么 | 从这里开始 |
| --- | --- |
| 第一次试用，不连接 GitHub | [一页上手指南](docs/quickstart.md) · 新增一条经历、一个带链接项目、一篇有图有公式的文章 |
| 改资料或发文章 | [写作与上传](docs/writing.md) · [Markdown 速查](docs/markdown.md) · [完整样文](tests/fixtures/reading/near-duplicates/index.md) |
| 导入旧稿、撤下、恢复或改名 | [日常维护](docs/maintenance.md) · `npm run site -- help` |
| 准备第一次上线 | [设置域名与分享封面](docs/sharing.md) · [从 ZIP 到 GitHub Pages](docs/deployment.md#从空模板开始) |

## 从哪里改

首次写作可以从[写作与文件上传](docs/writing.md)选择模板。每项内容一份文件夹，只需编辑其中的 `index.md` 和同级 `figures/`、`files/`。已有条目改标题时保留原文件夹名，分享出去的网址就不会变。

| 想更新的内容 | 编辑位置 | 写法 |
| --- | --- | --- |
| 姓名、身份、简介和联系方式 | [首页简介](content/about/index.md) | 正文直接显示在 Home。正文中用前后留空行的 `---` 分出 **More about me** 的内容 |
| 首页个人照（可选） | [简介图片目录](content/about/figures/) · [填写示例](docs/writing.md#首页个人照与正文配图) | 上传图片后在简介文件头加入 `portrait: ./figures/portrait.jpg`，自动识别 4∶5 生活照，支持 `portraitAlt` 描述场景，点击查看完整原图。省略照片则不占位置 |
| 论文、项目、奖项 | [成果模板](templates/records/) | 复制到 [首页小节目录](content/about/sections/) 并改名为 `achievements`，之后每行一项，可另写 CV 长说明 |
| 教育与工作经历 | [经历模板](templates/experience/) | 复制到首页小节目录并改名为 `experience`，按文件顺序生成藤蔓时间轴 |
| 电影、游戏、足球和 F1 | [兴趣模板](templates/interests/) | 复制到首页小节目录，每个兴趣写一段 `note`。首页只留入口，完整内容在同一张子页，不进入 CV |
| 首页新增一节 | [小节模板](templates/section/) | 复制到首页小节目录后改名。用 Markdown 写图文，设 `placement: card` 可将本节加入 CV 并生成详情页 |
| 新增 Work 项目 | [项目目录](content/research/) · [模板](templates/research/index.md) | 填写标题和摘要，可选 `laptop`、`chip` 或 `arm` 插画，用 `links` 添加项目资源 |
| 修改导航名、返回文案、阅读按钮、展开按钮、空列表 | [公共设置](content/settings/site.md) · [Home](content/settings/home.md) · [Work](content/settings/work.md) · [Blog](content/settings/blog.md) | 改 `label` 可同步栏目名和返回提示，保留原网址。公共设置中的 `reading` 管目录、复制、放大等文案 |
| 修改分享标题、介绍、封面和搜索收录 | [分享设置](content/settings/share.md) · [填写与预览](docs/sharing.md) | `image: portrait` 跟随生活照，`default` 使用三幅主画。单篇在 `index.md` 中写 `share:` |
| 重新排列区块、调整分页 | [页面设置](content/settings/) | 改 `blocks` 的顺序，Work 和 Blog 用 `pageSize` 设置每页容量，默认 12 条 |
| 在列表上下添加图文 | [Work 区块](content/blocks/work/) · [Blog 区块](content/blocks/blog/) | 复制 [block](templates/block/) 到对应目录，改名后填写正文和显示位置 |
| 新博客 | [博客目录](content/blog/) · [模板](templates/blog/index.md) | 填写标题、日期和正文，图片放 `figures/`，下载资料放 `files/` |

保留首页简介的 `sample: false` 可启用真实联系方式。个人资料或已发布小节就绪后，在预览网址后加 `/about/` 可浏览并打印履历。[联系方式与履历示例](docs/writing.md#首页和履历)

## 写作和发布分开进行

1. 运行 `npm run site -- new blog first-note --title "第一篇笔记"`，编辑 `drafts/blog/first-note/index.md`。用 `npm run site -- preview --real --drafts` 试读。`drafts/` 默认留在本机，需自行备份。
2. 停止预览，运行 `npm run site -- promote blog first-note --confirm first-note`。整篇文章连同素材移至 `content/blog/first-note/`。确认 `blog: real` 后用 `npm run site -- preview` 查看读者将看到的内容。
3. 首次运行 `npm run preflight -- --initial --html`，已有 `origin/main` 时运行 `npm run preflight -- --html`，打开[发布前清单](docs/deployment.md#发布前清单)。核对标题、素材、来源和将失效的网址。
4. 在有 Git 历史的项目中，按[保存与发布](docs/maintenance.md#保存与发布)保存选定路径，再运行 `npm run site -- publish --dry-run` 离线预演。正式推送至 `main` 会触发 [Pages 工作流](.github/workflows/pages.yml)。**公开仓库的源码和历史也会公开**，包含已撤下条目和未引用的素材。

## 维护项目

- [测试与浏览器准备](docs/testing.md) · [部署与回退](docs/deployment.md) · [搜索与订阅](docs/sharing.md#搜索收录与订阅)
- 编程智能体请先读 [AGENTS.md](AGENTS.md)。开发者可接着看[目录与分层](docs/architecture.md)、[图像与字体](docs/assets.md)和[性能测量](docs/performance.md)。
- 网站基于 Astro 生成静态 HTML。字体来源和许可见 [licenses/fonts](licenses/fonts/SOURCES.md)。
