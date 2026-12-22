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

## 首页和履历

当前示例中的 Rowan Lin、学校和履历均为虚构。替换个人资料时，先改[首页简介](../content/about/index.md)，再改[成果](../content/about/sections/achievements/index.md)和[经历](../content/about/sections/experience/index.md)。首页直接展示简介和各小节。

### 简介与联系方式

`title` 是姓名，`role` 是身份或单位，`description` 是网页摘要。正文按空行分段，直接显示在 Home。要折叠长介绍，在正文里另写一行 `---`，前后各留一个空行。第一条分隔线之后的内容通过 **More about me** 展开。分隔线前后都支持 Markdown 链接、图片和附件。删掉这条分隔线可显示全文。首页简介没有草稿开关。

在文件顶部两行 `---` 之间填写联系方式。下面沿用虚构示例。

```yaml
sample: true
contacts:
  email: rowan.lin@example.org
  github: rowan-lin-demo
  kaggle: rowanlindemo
  scholar: DEMO_ONLY
```

- `sample: true` 或省略该字段时，联系按钮只显示示例值。再次点击或按 Esc 收起。示例模式会给首页、CV 和履历详情加上 `noindex`，请求搜索引擎跳过这些页面。**这些值仍会公开**，CV 也会列出填写的邮箱。
- `email` 填完整邮箱，`github` 和 `kaggle` 填用户名，`scholar` 填 Google Scholar 个人网址中 `user=` 后、下一个 `&` 前的标识。删除不用的字段即可隐藏入口。
- 换好自己的资料后，显式写 `sample: false` 启用真实链接。研究和博客示例需要分别替换或撤下。

### 成果、经历和 CV

成果和经历的文件头保留 `format: records` 与 `placement: card`。正文用纯文本，每项占一行，按 **年份或时段、名称、简述、可选的完整说明** 排列。分隔符是两边有空格的 ` | `。前三列均需填写，不写长说明时也删掉最后一个分隔符。

```markdown
- **2026** | Desk Hours | Library question dataset | Released paired questions and evidence annotations
- **2023–present** | Ternwick University | PhD student, Language and Reading Lab
```

Home 按原文顺序展示全部记录。示例中有八项成果和六段经历，可直接增删行。保留 `experience` 目录名，每行就会对应时间轴上的一个叶节。**View CV** 打开 `/about/`，可用浏览器打印或另存为 PDF。履历使用第四列的长说明，缺省时沿用第三列。

### 新增首页小节

复制[小节模板](../templates/section/index.md)到 `content/about/sections/awards/index.md`。填写 `title`，用 `emblem` 选择插画 `branch`、`bloom` 或 `butterfly`。小节按 `order` 从小到大排列，默认 0。完成后设 `draft: false`。

| 想要的展示方式 | 文件头设置 |
| --- | --- |
| 仅在首页展示图文 | 保留模板中的 `placement: section` 和 `format: markdown` |
| 首页展示图文，同时加入 CV 和生成 `/about/awards/` 详情页 | 改用 `placement: card`，保留 `format: markdown` |
| 按年份逐行列出奖项，并在 CV 展示完整说明 | 使用 `placement: card` 和 `format: records`，按上面的三列或四列格式填写 |

省略 `format` 时默认使用 Markdown。改用 `records` 时，请把模板正文和注释全部换成记录行。

想在经历之外增加一张时间线图，可在新小节的 `figures/` 上传图片，在正文写 `![经历时间线](./figures/timeline.png)`。

## 研究与博客

每篇只需一个 `index.md`。发布后列表自动增加一张卡片，点击标题或卡片空白处进入详情。目录名用小写英文、数字和单个连字符，如 `vision-2026`。标题可改，改目录名会改变网址。

| 类型 | 文件 | 必填 | 可选 |
| --- | --- | --- | --- |
| [研究模板](../templates/research/index.md) | `content/research/<目录名>/index.md` | `title`、`description` | `date`、`links`、`tags`、`emblem`、`draft` |
| [博客模板](../templates/blog/index.md) | `content/blog/<目录名>/index.md` | `title`、`date` | `description`、`tags`、`emblem`、`draft` |

- 日期写作 `"YYYY-MM-DD"`，从新到旧排列，同日按目录名排列。没有日期的研究放在末尾。未来日期也会立即发布。
- 研究、博客和首页小节省略 `draft` 时默认发布。草稿用 `draft: true`，完成后改为 `false`。删除整个条目目录也会让旧网址失效。
- **源码和提交历史公开可见。** 草稿只从网站隐藏，未公开论文、私人简历和凭据请勿提交。

### 选择卡片插画

在文件头加入 `emblem: laptop` 等指定值。省略时由目录名决定，新增其他条目不会改变已有插图。

| 页面 | 可用值 |
| --- | --- |
| Research | `laptop` 笔记本电脑、`chip` 分层芯片、`arm` 机械臂 |
| Blog | `quill` 羽毛笔、`hourglass` 沙漏、`book` 魔法书 |

### 研究资源

研究项目不用填写 `kind`。把下面的 `links` 放在文件头，可按需要调整名称和顺序，或删除整个字段。卡片和详情共用这些链接，资源可独立打开。仅支持 HTTP 或 HTTPS 地址。

```yaml
links:
  - label: GitHub
    url: "https://github.com/search?q=noisy+labels&type=repositories"
  - label: Hugging Face
    url: "https://huggingface.co/datasets?search=noisy%20labels"
  - label: arXiv
    url: "https://arxiv.org/search/?query=noisy+labels&searchtype=all"
  - label: Kaggle
    url: "https://www.kaggle.com/datasets?search=noisy%20labels"
```

上面的地址会打开公共检索结果。发布真实研究时，请换成项目仓库、数据集或论文的实际地址。要提供本地论文 PDF，可以放入该项目的 `files/` 并在正文引用。

## 插图和附件

简介、普通首页小节、研究与博客中的路径都相对当前这份 `index.md`。要另附一份简历 PDF，把文件放入 `content/about/files/cv.pdf`，在简介中写 `[下载简历](./files/cv.pdf)`。这份下载文件与 **View CV** 自动生成的网页履历分开维护。

- **配图**优先用 PNG、JPEG 或 WebP。用 `![说明文字](./figures/文件名.png)` 显示，大小写须和文件一致。不要写电脑的绝对路径。
- **下载**用 `[文字](./files/文件名.pdf)`。文件直接放在这个条目的 `files/` 下，不嵌套目录。中文名可用。文件名含空格时写 `[下载](<./files/论文 2026.pdf>)` 或将空格写作 `%20`。
- 支持 PDF、Word、PowerPoint、Excel、CSV、纯文本、RTF、OpenDocument、BibTeX、TeX 和 ZIP。文档以附件形式提供，网站正文仍用 Markdown 编写。网页只生成已发布内容实际引用的附件。公开仓库的可见性与网页是否展示相互独立。

## 用命令生成目录

在仓库根目录运行 `npm run new` 可查看帮助。下面的命令自动创建 `index.md`、`figures/` 和 `files/`，遇到同名目录会安全退出。

```sh
npm run new -- blog first-note --title "第一篇笔记" --date 2026-12-21
npm run new -- research my-paper --title "论文题目"
npm run new -- section awards --title "奖项"
```

不传标题时使用目录名。研究和博客不传日期时使用电脑的本地日期。Git 不跟踪空目录，添加第一份图片或附件后目录才随文件提交。

## 页面没有更新时

1. 先看 [Actions](https://github.com/zhang-weiye/zhang-weiye.github.io/actions/workflows/pages.yml)。若失败，点开失败步骤，先查报错指向的文件名和行号。上一版通常仍可访问。
2. 确认提交已到 `main`，文件叫 `index.md`，目录层次正确。模板生成的草稿要将 `draft` 改为布尔值 `false`。若首页记录报错，逐行核对列数和竖线两边的空格。若联系方式只显示样例值，检查 `sample`。
3. 图片或附件不显示时，核对目录位置、扩展名、大小写、空格写法和文件是否一同提交。构建通过后强制刷新一次浏览器。
