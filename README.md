# Three Worlds, One Universe

[Weiye Zhang 的个人主页](https://zhang-weiye.github.io/) · [Research](https://zhang-weiye.github.io/research/) · [Blog](https://zhang-weiye.github.io/blog/)

个人介绍、研究与博客都用 Markdown 维护。每篇内容有独立目录，图片、附件和正文放在一起。提交到 `main` 后，GitHub Actions 自动检查、构建并更新主页。

## 只想更新内容

| 想做什么 | 编辑位置 | 可复制的起点 |
| --- | --- | --- |
| 修改首页简介或放简历 | [content/about/index.md](content/about/index.md) | [直接编辑简介](https://github.com/zhang-weiye/zhang-weiye.github.io/edit/main/content/about/index.md) |
| 修改首页的两张短卡 | [Achievements](content/about/sections/achievements/index.md) 与 [Experience](content/about/sections/experience/index.md) | 编辑各自的 Markdown 正文 |
| 加经历、发表或奖项 | [content/about/sections/](content/about/sections/) | [首页小节模板](templates/section/index.md) |
| 加论文或项目 | [content/research/](content/research/) | [研究模板](templates/research/index.md) |
| 写博客 | [content/blog/](content/blog/) | [博客模板](templates/blog/index.md) |

Research 和 Blog 各有三篇公开示例，用于展示卡片、插图与详情页。想撤下某一篇时，将对应目录中 `index.md` 顶部的 `draft` 改为 `true`，提交后它会从网站移除。

Home 的 Introduction 放个人介绍与联系方式。Achievements 和 Experience 目前只有类别提示，分别预留给代表成果、奖项，以及教育与工作经历。短卡适合写一两条重点，较长的经历或清单可另加首页小节。

**发一篇新博客** — 在 [博客目录](content/blog/) 中选 **Add file → Create new file**，文件名填 `my-first-post/index.md`。复制博客模板，改标题、日期和正文。配图放在这篇文章旁边的 `figures/`，下载材料放在 `files/`。准备好后把 `draft: true` 改为 `draft: false`，提交到 `main`。新文章会出现在列表和 `/blog/my-first-post/`。

**这是公开仓库。** 草稿开关只控制网站展示，提交到仓库的文字、图片与附件仍可被别人看到。未公开论文、私人简历和密钥请留在本地。

[完整写作指南](docs/writing.md) 介绍网页上传、图片引用、PDF、首页排序和撤下文章。[查看最近一次发布](https://github.com/zhang-weiye/zhang-weiye.github.io/actions/workflows/pages.yml) 可以确认网站是否更新成功。

## 在电脑上预览

使用 Node.js 24 和 npm，在项目根目录运行以下命令。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。另开一个终端，可以按需选择下列任意一条命令，生成包含正文、图片目录和附件目录的草稿。

```sh
npm run new -- blog my-first-post --title "第一篇文章"
npm run new -- research my-paper --title "论文题目"
npm run new -- section awards --title "获奖经历"
```

本地预览也遵守草稿开关。要查看初稿，先在本地改为 `draft: false`，预览结束后按需改回，尚未公开的材料不要推送。

## 维护项目

- **编程智能体**从 [AGENTS.md](AGENTS.md) 起步。里面列出阅读顺序、修改边界和验证方法。
- **开发者**先看 [目录与分层](docs/architecture.md)，调整主题时再看 [图像与字体](docs/assets.md)。
- **发布维护**见 [部署、检查与回退](docs/deployment.md)。`npm run verify` 执行类型检查、自动化测试和生产构建。`npm run preview` 在本地查看构建结果。

网站基于 Astro 生成静态 HTML。字体许可与来源保存在 [licenses/fonts](licenses/fonts/SOURCES.md)。
