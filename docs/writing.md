# 写作与文件上传

只维护 `content/` 就能更新首页、研究和博客。模板保存在 [templates](../templates/) 中，复制到自己的条目后再改。直接修改模板只会影响以后创建的草稿。

## 不装软件，直接用 GitHub

### 修改现有内容

打开 [首页简介](../content/about/index.md) 或需要修改的 `index.md`，点击铅笔图标。保留文件顶部两行 `---` 之间的字段定义，在第二条横线下编辑正文。选 **Commit changes** 并提交到 `main`。若改动走分支，在合并到 `main` 后才会上线。

### 新增一篇带图和 PDF 的博客

以文章目录 `first-note` 为例。以下两种方法任选其一。

1. **整夹上传**。在电脑上按下图建好 `first-note` 文件夹。到 [博客目录](../content/blog/) 选择 **Add file → Upload files**，把整个 `first-note` 文件夹拖入，确认预览里保留了目录层次。
2. **全程网页编辑**。到 [博客目录](../content/blog/) 选择 **Add file → Create new file**，输入 `first-note/index.md`。粘贴 [博客模板](../templates/blog/index.md) 的原文，保留 `draft: true` 后提交。进入新建的 `first-note/`，用 **Upload files** 拖入装有文件的 `figures` 和 `files` 文件夹。若已先上传图片，直接在同级新建 `index.md` 即可。

```text
content/blog/first-note/
├── index.md
├── figures/
│   └── overview.png
└── files/
    └── notes.pdf
```

编辑这篇文章的 `index.md`，完成后可使用下面的格式。没有图片、附件或摘要时删去相应行即可。

```markdown
---
title: "阅读笔记：一个问题的两种提法"
date: "2026-12-21"
description: "比较两种提问方式如何影响实验。"
tags: [reading, experiments]
draft: false
---

这里写开头。标题和日期由页面自动显示。

## 观察

![实验步骤示意图](./figures/overview.png)

[下载完整笔记（PDF）](./files/notes.pdf)
```

最后确认 `draft: false`，提交到 `main`。查看 [发布记录](https://github.com/zhang-weiye/zhang-weiye.github.io/actions/workflows/pages.yml)，等检查和发布都通过后打开 [Blog](https://zhang-weiye.github.io/blog/)。新文章地址是 `/blog/first-note/`。

## 各类内容怎么填

| 类型 | 文件 | 必填字段 | 选填字段与顺序 |
| --- | --- | --- | --- |
| 个人介绍 | `content/about/index.md` | `title` | `description` 为网页摘要，`emblem` 选择插画。简介直接公开，不使用草稿开关 |
| [首页卡片和小节](../templates/section/index.md) | `content/about/sections/<目录名>/index.md` | `title` | `placement` 选择位置，`emblem` 选择插画，`order` 数字越小越靠前，默认 0。可用 `draft` |
| [研究](../templates/research/index.md) | `content/research/<目录名>/index.md` | `title`、`kind`、`description` | `date`、`links`、`tags`、`emblem`、`draft`。有日期的从新到旧，无日期的在末尾 |
| [博客](../templates/blog/index.md) | `content/blog/<目录名>/index.md` | `title`、`date` | `description`、`tags`、`emblem`、`draft`。日期从新到旧 |

- 目录名用小写英文字母、数字和单个连字符，例如 `vision-2026`。中文标题可以直接写。改标题不改网址，改目录名会改变已分享的地址。排序相同时按目录名排列。
- 日期建议加英文双引号，格式为 `"YYYY-MM-DD"`。日期只参与排序，未来日期也会立即发布。标题含冒号、井号时请用英文引号包住整个标题。
- 每条内容都以 `index.md` 为入口。博客与研究的正文生成各自的详情页。首页小节依次显示在简介下方，适合放经历、发表、奖项、图表或材料清单。
- 博客、研究与首页小节省略 `draft` 时默认发布。模板刻意将它设为 `true`。想暂时撤下内容就改回 `true`。删除条目时一并处理对应文件夹，旧网址随之失效。
- **公开仓库可查看源码和提交历史。** 草稿不出现在网页上，但源码和附件仍然公开。切勿上传私人材料、未经许可的文章或凭据。

### 修改 Home 的三张卡

- [Introduction](../content/about/index.md) 的 `title` 是整页的大标题。第一张宽卡的标题用 Markdown 二级标题书写，正文可以放 GitHub、个人简历或邮箱链接。
- [Achievements](../content/about/sections/achievements/index.md) 和 [Experience](../content/about/sections/experience/index.md) 分别维护代表成果与经历。用真实条目替换正文中的类别提示，保留文件顶部的 `placement: card` 即可。可用普通 Markdown 链接指向对应的研究详情。
- 新增短卡时复制[小节模板](../templates/section/index.md)，设 `placement: card`。不写该字段或写 `placement: section` 会在首屏下方生成适合长文的小节。两个区域各按 `order` 升序排列，简介始终最先显示。卡片单独接受悬停，只有正文链接可以打开其他页面。

### 选择卡片的插图

每个已发布的研究项目或博客条目会自动生成一张卡片。未指定插图时按目录名称从对应的三张插图中选取。不同条目可能使用同一张图。新增文章、改标题或调整日期不会改变旧条目的配图。

需要指定插图时，在 Markdown 顶部的两行 `---` 之间加入一行，例如 `emblem: book`。删除这一行即可恢复自动选择。

| 页面 | 可用值 |
| --- | --- |
| Home | `branch` 枝叶，`bloom` 野花，`butterfly` 蝴蝶。省略时使用枝叶 |
| Research | `stack` 数据层、`satellite` 深空探测卫星、`arm` 精密机械臂 |
| Blog | `quill` 羽毛笔、`hourglass` 沙漏、`book` 魔法书 |

旧研究条目中的 `lens` 会自动显示为卫星，`prism` 会显示为机械臂。原文件无需修改。

Research 和 Blog 的整张卡片都可进入详情，研究项目附带的论文或代码链接仍可独立打开。

### 研究的外部链接

在研究条目的顶部字段里加入下列结构。用真实链接替换示例，支持多个 HTTP 或 HTTPS 链接。论文 PDF 也可以直接放进该条目的 `files/`，在正文引用。

```yaml
kind: "Paper"
links:
  - label: "Code"
    url: "https://github.com/your-name/your-project"
  - label: "Paper"
    url: "https://example.org/paper"
```

### 简历、插图与下载资料

所有路径都相对当前这份 `index.md`。例如首页简历放在 `content/about/files/cv.pdf`，在简介中写 `[下载简历](./files/cv.pdf)`。经历图可以放在 `content/about/sections/experience/figures/timeline.png`，小节中写 `![经历时间线](./figures/timeline.png)`。

- **配图**优先用 PNG、JPEG 或 WebP。用 `![说明文字](./figures/文件名.png)` 显示，大小写须和文件一致。不要写电脑的绝对路径。
- **下载**用 `[文字](./files/文件名.pdf)`。文件直接放在这个条目的 `files/` 下，不嵌套目录。中文名可用。文件名含空格时写 `[下载](<./files/论文 2026.pdf>)` 或将空格写作 `%20`。
- 支持 PDF、Word、PowerPoint、Excel、CSV、纯文本、RTF、OpenDocument、BibTeX、TeX 和 ZIP。文档以附件形式提供，网站正文仍用 Markdown 编写。网页只生成已发布内容实际引用的附件。公开仓库的可见性与网页是否展示相互独立。

## 用命令生成目录

在仓库根目录运行 `npm run new` 可查看帮助。下面的命令自动创建 `index.md`、`figures/` 和 `files/`，遇到同名目录会安全退出。

```sh
npm run new -- blog first-note --title "第一篇笔记" --date 2026-12-21
npm run new -- research my-paper --title "论文题目"
npm run new -- section experience --title "经历"
```

不传标题时使用目录名。研究和博客不传日期时使用电脑的本地日期。Git 不跟踪空目录，添加第一份图片或附件后目录才随文件提交。

## 页面没有更新时

1. 先看 [Actions](https://github.com/zhang-weiye/zhang-weiye.github.io/actions/workflows/pages.yml)。若失败，点开失败步骤，先查报错指向的文件名和行号。上一版通常仍可访问。
2. 确认提交已到 `main`，文件叫 `index.md`，目录只多一层，`draft` 是布尔值 `false`。检查日期、英文冒号后的空格和缩进。
3. 图片或附件不显示时，核对目录位置、扩展名、大小写、空格写法和文件是否一同提交。构建通过后强制刷新一次浏览器。
