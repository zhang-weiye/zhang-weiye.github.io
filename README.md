# Three Worlds, One Universe

[Home](https://zhang-weiye.github.io/) · [Research](https://zhang-weiye.github.io/research/) · [Blog](https://zhang-weiye.github.io/blog/)

在 `content/` 里编辑 Markdown，就能更新主页、研究和博客。提交到 `main` 后，GitHub Actions 自动检查、构建并部署到 GitHub Pages。[查看最近一次发布](https://github.com/zhang-weiye/zhang-weiye.github.io/actions/workflows/pages.yml)

**当前公开的是示例内容。** Rowan Lin、学校、履历和成果均为虚构。Research 和 Blog 各有三篇示例。示例联系方式只展示样例值，研究资源会打开外部检索页。示例模式会要求搜索引擎跳过 Home 和 CV，访客仍可直接打开。

## 从哪里改

| 想更新的内容 | 编辑位置 | 写法 |
| --- | --- | --- |
| 姓名、身份、简介和联系方式 | [首页简介](content/about/index.md) · [在 GitHub 编辑](https://github.com/zhang-weiye/zhang-weiye.github.io/edit/main/content/about/index.md) | 正文直接显示在 Home。正文中用前后留空行的 `---` 分出 **More about me** 的内容 |
| 论文、项目、奖项 | [Achievements](content/about/sections/achievements/index.md) | 每行一项，可另写 CV 长说明 |
| 教育与工作经历 | [Experience](content/about/sections/experience/index.md) | 每行一段，按文件顺序生成藤蔓时间轴 |
| 首页新增一节 | [小节模板](templates/section/index.md) | 用 Markdown 写图文，设 `placement: card` 可将本节加入 CV 并生成详情页 |
| 新研究 | [研究目录](content/research/) · [模板](templates/research/index.md) | 填写标题和摘要，可选 `laptop`、`chip` 或 `arm` 插画，用 `links` 添加项目资源 |
| 新博客 | [博客目录](content/blog/) · [模板](templates/blog/index.md) | 填写标题、日期和正文，图片放 `figures/`，下载资料放 `files/` |

**换成自己的资料**　先替换简介、`contacts`、成果和经历，再将简介里的 `sample` 改为 `false`，启用真实的邮件和个人主页链接。**View CV** 会从同一份资料生成[可打印履历](https://zhang-weiye.github.io/about/)。[查看联系方式与履历的填写示例](docs/writing.md#首页和履历)

**发一篇新博客**　在[博客目录](content/blog/)选择 **Add file → Create new file**，文件名填 `my-first-post/index.md`。复制模板，替换示例字段和正文。确认配图与附件已放入对应目录，将 `draft` 改为 `false` 后提交。发布成功后，列表会出现新卡片，文章地址为 `/blog/my-first-post/`。研究项目同样按目录添加。

**撤下示例**　将对应研究、博客或履历小节的 `draft` 改为 `true` 并提交。公开仓库的文件和历史仍可见，私人材料和密钥请留在本地。[完整写作与上传指南](docs/writing.md)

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
