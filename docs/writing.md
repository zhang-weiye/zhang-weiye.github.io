# 写作与文件上传

第一次操作可先读[一页上手指南](quickstart.md)。需要导入旧稿、改名、撤下、删除或恢复时，按[维护手册](maintenance.md)操作。写完后运行 `npm run preflight -- --html`，通过[发布前清单](deployment.md#发布前清单)核对可见内容和有变化的旧链接。

在 `content/` 里编辑个人简介、首页小节、Work 项目和博客文章。模板保存在 [templates](../templates/) 中，复制到自己的条目后再改。直接修改模板只会影响以后创建的草稿。

Blog 和 Work 都只用 Markdown 写正文。目录、代码复制与静态结果、表格、公式、图注、脚注和文献的写法见 [Markdown 写作速查](markdown.md)。也可以直接查看[带配图和附件的完整样文](../tests/fixtures/reading/near-duplicates/index.md)。

## 选择各栏的内容来源

**第一次发布某一栏时，先写内容，再切换来源。** 打开 [content/settings/sources.md](../content/settings/sources.md)。默认三栏都是 `demo`，读取 `examples/`。把准备好的栏目改为 `real`，它就会读取 `content/`。例如只发布自己的 Work，保留首页和博客演示，可写成下面这样。

```yaml
---
home: demo
work: real
blog: demo
---
```

每栏独立选择，空白处不会混入另一套内容。首页照片、小节、兴趣页和履历跟随 `home`，列表前后的图文跟随 `work` 或 `blog`。页面文案和布局始终使用 `content/settings/`。切回 `demo` 即可恢复该栏演示，无需移动或删除文件。

**本地预览**　手动改完来源后，请停止并重新运行 `npm run site -- preview`。也可以用以下任一命令临时覆盖三栏，只对这次预览有效，不会改写设置。

```sh
npm run site -- preview --real
npm run site -- preview --demo
```

临时切换仍遵守 `draft`。线上发布使用提交到 `main` 的设置。两套目录都在公开仓库里，构建时也会检查两套内容的格式与素材引用。

## 在本机试读草稿

第一次使用前，按[本地检查](deployment.md#本地检查)安装依赖。进入仓库根目录，运行下面两行。

```sh
npm run site -- new blog first-note --title "第一篇笔记"
npm run site -- preview --drafts
```

1. **写作。** 打开 `drafts/blog/first-note/index.md`，保留文件头里的 `draft: true`，把示例文字换成正文。把图片放入同级 `figures/`，下载文件放入 `files/`。例如写 `![插图](./figures/diagram.png)` 和 `[下载笔记](./files/notes.pdf)`，两个文件要先放好。
2. **试读。** 访问终端打印的本机地址，默认是 [127.0.0.1:4322](http://127.0.0.1:4322/blog/)。顶部有 **Local draft preview**，草稿条目标有 **Draft**。可点开详情、查看原图与下载附件。保存后刷新即可复查。按 `Ctrl+C` 停止。需要指定端口时用 `npm run site -- preview --drafts --port 4323`。
3. **准备公开。** 停止预览，检查整个目录的内容都适合公开。用 `npm run site -- promote blog first-note` 查看影响，确认后加 `--confirm first-note` 重跑。也可手动将整个 `first-note/` 从 `drafts/blog/` 移至 `content/blog/` 并改为 `draft: false`。两种方式都需要在[来源设置](../content/settings/sources.md)中选 `blog: real`。运行 `npm run verify` 和 `npm run preview` 核对公开效果。最后按[发布指南](deployment.md#发布)提交选定的文件。

| 用途 | 读取哪些内容 |
| --- | --- |
| `npm run site -- preview` | 当前各栏所选来源中允许公开的内容 |
| `npm run site -- preview --drafts` | 同样的来源，加上其中的草稿和本机 `drafts/` 里的条目 |
| `npm run site -- preview --real --drafts` | 临时使用三栏正式内容，包含正式目录里尚未发布的条目和本机草稿 |
| `npm run build` 后运行 `npm run preview` | 只显示构建出的静态网站。草稿页、配图和附件均不生成 |

**其他栏目也用同样的方法。** [新建命令](#用命令生成目录)里的类型也适用于 `npm run site -- new`。Work 项目在 `drafts/research/`，Home 小节在 `drafts/about/sections/`，列表图文在 `drafts/blocks/work/` 或 `drafts/blocks/blog/`。转入正式目录时只把最外层的 `drafts/` 换成 `content/`。唯一的首页简介和全站设置直接编辑原文件，不能单独标为草稿。

**遇到同名提示时**，给本机草稿换一个英文短名，保留已发布条目的网址。新建和导入时，也要避开同目录中的演示和回收站条目名。预览中的分页、排序和区块开关仍遵守各栏设置。

**保管文件。** 本机草稿默认不进 Git，也不会由 Git 备份。请单独备份，不要强制提交、放进 `public/` 或对外分享开发服务。`content/` 与 `examples/` 中的文件一旦推送到公开仓库，源码和历史就可能被访问，包括标记为草稿的内容。撤下网页无法清除历史副本。

## 先选模板

| 想做什么 | 复制哪个文件夹 | 副本放到哪里 |
| --- | --- | --- |
| 改姓名、简介、联系方式 | [introduction](../templates/introduction/index.md) | 对照填写现有的 `content/about/index.md`，不要替换整个 about 文件夹 |
| 增加一条成果或经历 | [records](../templates/records/) 或 [experience](../templates/experience/) | 第一次复制到 `content/about/sections/` 并命名为 `achievements` 或 `experience`，以后在对应的 `index.md` 加一行 |
| 新增整组记录、图文小节、独立页面或兴趣页 | [records](../templates/records/)、[experience](../templates/experience/)、[section](../templates/section/)、[page](../templates/page/)、[interests](../templates/interests/) | `content/about/sections/<英文短名>/` |
| 新增项目、论文 | [research](../templates/research/) | `content/research/<英文短名>/`，显示在 Work |
| 新增文章 | [blog](../templates/blog/) | `content/blog/<英文短名>/` |
| 在 Work 或 Blog 列表上方或下方写一段文字 | [block](../templates/block/) | `content/blocks/work/<英文短名>/` 或 `content/blocks/blog/<英文短名>/` |
| 改内容来源、分享卡片、栏目名、按钮、列表顺序和分页 | [六个设置文件](../content/settings/) | 直接修改对应文件，见[页面文字和区块](#页面文字和区块) |

**一项内容一个文件夹。** 名字只用小写英文字母、数字和单个连字符，例如 `my-project`。每个文件夹只有一份 `index.md`，图片与下载分别放在同级的 `figures/`、`files/`。两个条目可以有同名文件。引用的素材必须与正文同时或提前提交。正文写在第二条 `---` 之后。

**先用草稿。** 除主页简介和设置外，每份内容都要写 `draft: true` 或 `draft: false`，不可加引号。前者不生成公开条目，后者在该栏选用这套内容时参与发布。漏写、拼错、重复字段和找不到的本地素材都会阻止构建。公开仓库的源码和历史仍可访问，私密材料不要上传。

## 不装软件，直接用 GitHub

### 修改现有内容

打开 [首页简介](../content/about/index.md) 或需要修改的 `index.md`，点击铅笔图标。保留文件顶部两行 `---` 之间的字段定义，在第二条横线下编辑正文。选 **Commit changes** 时可新建分支，发起合并请求，等检查通过再合入 `main`。网页提交会直接上传文件，无法执行本机模拟和上传前检查。详情见[发布说明](deployment.md#发布)。

### 新增 Work 项目

1. 在电脑上复制 [`templates/research/`](../templates/research/) 文件夹，把副本改名为 `my-project`。保留其中的 `index.md`，把配图放入已有的 `figures/`，附件放入 `files/`。空白的 `.gitkeep` 只为保留目录，可忽略。
2. 编辑 `index.md`，复制下方示例并替换标题、摘要、网址和正文。草稿阶段保留 `draft: true`。模板中的 `kind` 可省略，当前页面不显示它。
3. 到 [`content/research/`](../content/research/) 选择 **Add file → Upload files**，拖入整个 `my-project/`。确认文件名为 `my-project/index.md`。准备发布时将 `draft` 改为 `false`，确认 [`work: real`](../content/settings/sources.md)，提交到 `main`。发布成功后查看 Work 卡片和 `/work/my-project/` 详情页。

```text
content/research/my-project/
├── index.md
├── figures/
│   └── overview.png
└── files/
    └── report.pdf
```

```markdown
---
title: "项目标题"
description: "分别检索标题和段落，找回只记得半句话的笔记。"
status: "Prototype"
contribution: "我实现了索引，并整理了用于比较两种搜索方式的样本。"
draft: true
links:
  - url: "https://github.com/your-name/my-project"
  - url: "https://huggingface.co/datasets/your-name/demo"
    label: Dataset
---

这里写项目详情。

![项目概览](./figures/overview.png)

[下载报告](./files/report.pdf)
```

没有图片、附件或代码仓库时，删掉对应的引用或整段 `links`。卡片与详情共用文件头里的资源链接，图标按网址自动选择。[查看多个平台的写法](#研究资源)

本例中的地址和分工仅为格式示范。需要两个 GitHub 仓库时，重复添加 `- url` 并分别给出 `label`，例如 Code 和 Demo。不要重复写 `links:`。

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

最后确认 `draft: false` 和 [`blog: real`](../content/settings/sources.md)，提交到 `main`。查看 [发布记录](https://github.com/zhang-weiye/zhang-weiye.github.io/actions/workflows/pages.yml)，等检查和发布都通过后打开 [Blog](https://zhang-weiye.github.io/blog/)。新文章地址是 `/blog/first-note/`。

## 首页和履历

正式[首页简介](../content/about/index.md)初始只有 `title: About me` 和 `sample: false` 两个有效字段，正文留空。把标题改为姓名，按需添加身份、简介、照片、联系方式和小节。启用 [`home: real`](../content/settings/sources.md) 后，若尚无正文、身份、照片、联系方式或已发布小节，首页显示空白提示，不生成 CV。虚构的 Rowan Lin 资料和示例生活照保存在 `examples/about/`。

### 简介与联系方式

`title` 是姓名，`role` 是身份或单位，`description` 是网页摘要。正文按空行分段，直接显示在 Home。要折叠长介绍，在正文里另写一行 `---`，前后各留一个空行。点击 **More about me** 即可在简介下方展开第一条分隔线后的内容，点击 **Show less** 收起。若已发布兴趣页，**Interests** 入口与展开或收起按钮同排。分隔线前后都支持 Markdown 链接、图片和附件。删掉这条分隔线可显示全文。首页简介没有草稿开关。

在文件顶部两行 `---` 之间加上 `contacts`，将下面的示例替换成自己的信息。正式简介已写好 `sample: false`，不必重复添加。

```yaml
contacts:
  email: rowan.lin@example.org
  github: rowan-lin-demo
  kaggle: rowanlindemo
  scholar: DEMO_ONLY
```

- `sample: true` 或省略该字段时，联系按钮只显示示例值。再次点击或按 Esc 收起。示例模式会给首页、CV 和履历详情加上 `noindex`，请求搜索引擎跳过这些页面。**这些值仍会公开**，CV 也会列出填写的邮箱。
- `email` 填完整邮箱，`github` 和 `kaggle` 填用户名，`scholar` 填 Google Scholar 个人网址中 `user=` 后、下一个 `&` 前的标识。删除不用的字段即可隐藏入口。
- `sample: false` 启用真实链接。它不切换首页来源，也不影响 Work 或 Blog。若从 [introduction](../templates/introduction/index.md) 复制字段，注意该模板使用 `sample: true`。

### 首页个人照与正文配图

Home 的分享卡片默认用当前来源的生活照另裁一张横图。只调整分享图时，改 [`share.md` 的 `home` 设置](sharing.md#改全站或一个栏目)，无需换掉首页照片。

如需个人照，把一张照片放在 `content/about/figures/`。在 [首页简介](../content/about/index.md) 开头两行 `---` 之间填写文件名，并按需添加图片说明。

```yaml
portrait: ./figures/portrait.jpg
portraitAlt: "在窗边捧着生日蛋糕"
```

首页支持 JPG、JPEG、PNG 和 WebP。`portraitAlt` 是供屏幕阅读器使用的照片说明，省略时使用姓名。若想沿用示例中的生活照，把 `examples/about/figures/portrait.png` 复制到 `content/about/figures/`，并写 `portrait: ./figures/portrait.png`。只切换内容来源不会复制照片。

竖幅生活照推荐 4∶5，人物和主体放在画面内侧，四角稍留背景。高度超过宽度 1.08 倍时自动使用竖幅布局，其他竖幅比例的缩略图会有少量裁切。方形近照保留方形笔触。悬停或键盘聚焦会点亮边缘、藤蔓与姓名旁的新芽，减少动效时保持静止。点击照片或按 Enter 打开完整原图，按 Esc、点关闭按钮或点图外空白返回。发布后原文件也能被下载，请先移除不希望公开的定位等信息。

如需静态圆框，可在 `portrait` 下一行加入以下设置。

```yaml
portraitFrame: { width: 67, background: "#cecbbe" }
```

`width` 是照片宽度占圆框直径的百分比，填 1 到 100 的整数。照片底部对齐圆框下缘，数字越小，上方和两侧的留白越多。`background` 是贴近照片背景的六位颜色值，保留引号。将 `width` 设为 100 可铺满圆框。删除 `portraitFrame` 行即可恢复无框原图。两种设置都不会修改原图。

当简介排在首页第一节时，桌面上照片位于姓名左侧，身份和联系方式与姓名左对齐。窄栏或简介排在其他小节后时，照片位于联系方式左侧。正文始终按整栏显示。删除 `portrait` 和可选的 `portraitAlt`、`portraitFrame` 行即可恢复无图布局，履历和兴趣页不使用这张照片。

**风景、项目图或活动照片**可以直接放在简介正文里。例如把 `![实验室合照](./figures/lab.jpg)` 放在正文分隔线之后的第一段下方，展开介绍后才展示。图片内容不要与私人地址、证件或未公开资料混在一起。

### 成果、经历和 CV

首次添加时，将[成果模板](../templates/records/)和[经历模板](../templates/experience/)按需复制到 `content/about/sections/`，分别命名为 `achievements`、`experience`。编辑各自的 `index.md`，保留 `format: records` 与 `placement: card`，完成后设 `draft: false`。

正文每项占一行，按 **年份或时段、名称、简述、可选的完整说明** 排列。分隔符是两边有空格的 ` | `。前三列均需填写，不写长说明时也删掉最后一个分隔符。

```markdown
- **2026** | Desk Hours | Library question dataset | Released paired questions and evidence annotations
- **2023–present** | Ternwick University | PhD student, Language and Reading Lab
```

Home 按原文顺序展示全部记录。成果与经历只随页面滚动点亮当前行，鼠标在行间移动不会改选。花朵和蝴蝶随当前小节展开。用 `display: timeline` 为每行生成一个时间轴叶节，用 `display: list` 生成紧凑简表。两种展示只适用于 `format: records`。旧的 `experience` 目录省略 display 时仍会生成时间线。履历使用第四列的长说明，缺省时沿用第三列。

**打印履历**　有个人资料或已发布小节后，直接访问 [`/about/`](https://zhang-weiye.github.io/about/) 即可打印或另存为 PDF。本地预览时，在本地站点地址后加 `/about/`。首页没有 CV 按钮，知道地址的人仍可访问此页。

### 编辑个人兴趣

将 [interests 模板](../templates/interests/) 复制到 `content/about/sections/interests/`。在该目录的 `index.md` 中用 `title` 设置首页入口的名字，按需增删兴趣、替换示例偏好，完成后设 `draft: false`。所有兴趣共用 `/about/interests/` 页面，不加入首页正文或 CV。

在文件头已有的 `topics:` 下面复制一项，改文字即可。列表按书写顺序显示。每条 `- title` 前有两个空格，`icon`、`note` 前有四个空格，段落各行前有六个空格。不要重复添加 `topics:`。

```yaml
  - title: Movies
    icon: film
    note: >-
      这里可以写一段完整的观影偏好。
      接着写一部具体的电影，以及自己喜欢它的原因。
```

`note` 是纯文本，`>-` 允许把一段话分行填写。图标可选 `film`、`gamepad`、`football`、`racing`、`leaf`，省略时使用叶片。若需额外的图文、链接或附件，可在文件头结束后的正文使用普通 Markdown。保持 `placement: page`，省略 `format` 或使用 `format: markdown`。

### 新增首页小节

复制[小节模板](../templates/section/index.md)到 `content/about/sections/awards/index.md`。填写 `title`，用 `emblem` 选择插画 `branch`、`bloom` 或 `butterfly`。小节按 `order` 从小到大排列，默认 0。完成后设 `draft: false`。

| 想要的展示方式 | 文件头设置 |
| --- | --- |
| 首页只放一个文字入口，正文只进独立子页，排除在 CV 外 | 设 `placement: page`，入口名取自 `title`。例如 `interests` 目录对应 `/about/interests/` |
| 仅在首页展示图文 | 保留模板中的 `placement: section` 和 `format: markdown` |
| 首页展示图文，同时加入 CV 和生成 `/about/awards/` 详情页 | 改用 `placement: card`，保留 `format: markdown` |
| 按年份逐行列出奖项，并在 CV 展示完整说明 | 使用 `placement: card` 和 `format: records`，按上面的三列或四列格式填写 |

省略 `format` 时默认使用 Markdown。改用 `records` 时，请把模板正文和注释全部换成记录行。

想在经历之外增加一张时间线图，可在新小节的 `figures/` 上传图片，在正文写 `![经历时间线](./figures/timeline.png)`。

## 页面文字和区块

改 [work.md](../content/settings/work.md) 的 `label: Work` 为 `label: Projects`，导航、主标题、浏览器标题、返回链接和读屏提示会一起更新。地址仍是 `/work/`。建议导航使用短名称，过长时窄屏会省略末尾。Home 的大标题是简介里的姓名。保留设置文件中所有原有字段，每个文件只有两行 `---` 之间的设置。

| 设置文件 | 能改什么 |
| --- | --- |
| [sources.md](../content/settings/sources.md) | 为 Home、Work、Blog 分别[选择演示或正式内容](#选择各栏的内容来源) |
| [share.md](../content/settings/share.md) | 正式域名、链接分享标题、简介、封面和搜索收录。[单篇覆盖与裁切预览](sharing.md) |
| [site.md](../content/settings/site.md) | 站点名、语言、日期地区、跳转与返回、分页按钮、404。`reading` 设置目录、复制、图片放大和引用等阅读文案。中文可用 `language: zh-CN` 和 `dateLocale: zh-CN` |
| [home.md](../content/settings/home.md) | 导航名、空白提示、展开收起、示例和联系按钮、履历及辅助标签。用 `showRole` 和 `showContacts` 控制首页身份与联系方式 |
| [work.md](../content/settings/work.md) | 栏目名、空列表提示、贡献标题、资源标题与检索提示、区块顺序及每页数量 |
| [blog.md](../content/settings/blog.md) | 栏目名、空列表提示、区块顺序及每页数量 |

改译文时保留原有的 `{page}`、`{name}`、`{title}`、`{label}`、`{query}` 或 `{value}`。它们会自动替换成栏目、姓名、小节、链接、检索词或联系方式。带冒号的整句用双引号包起来。

- Home 默认 `blocks: [intro, sections]`。调换顺序可先列小节。移除 `intro` 也会隐藏联系方式和独立页入口。每个小节用 `order` 控制顺序，用 `draft` 控制发布。
- Work 和 Blog 默认 `blocks: [before, entries, after]`。三组依次是前置图文、卡片列表、后置图文。可以重排或省略，至少保留一组，每组最多一次。只想暂时隐藏前置图文，就写 `blocks: [entries, after]`。
- 将 [block 模板](../templates/block/) 复制到 `content/blocks/work/` 或 `content/blocks/blog/`，把副本命名为 `overview` 等短名。填写 `title` 和正文，设 `draft: false`。用 `placement: before` 或 `after` 分组，组内按 `order` 升序，同序按文件夹名排列。附加图文只出现在第一页，可放图片、链接和下载。示例草稿保留在 `examples/blocks/`。
- 默认 `pageSize: 12`，可填 1 到 100 的整数。超过容量才显示翻页。第 2 页的地址是 `/work/page/2/` 或 `/blog/page/2/`。详情页的返回链接指向该条目所在的分页。
- **隐藏展示区不等同于撤回发布。** 删除 `entries` 或 `sections` 只影响列表，已发布的详情、履历或附件仍可访问。撤下内容应在该条目的文件头写 `draft: true`。首页和设置始终生效。全新的交互类型需先由开发者增加组件。

## 研究与博客

每篇只需一个 `index.md`。发布后列表自动增加一张卡片，点击标题或卡片空白处进入详情。目录名用小写英文、数字和单个连字符，如 `vision-2026`。标题可改，改目录名会改变网址。

| 类型 | 文件 | 必填 | 可选 |
| --- | --- | --- | --- |
| [研究模板](../templates/research/index.md) | `content/research/<目录名>/index.md` | `title`、`description`、`draft` | `date`、`status`、`contribution`、`links`、`tags`、`emblem`、`kind`、`toc`、`references`、`share` |
| [博客模板](../templates/blog/index.md) | `content/blog/<目录名>/index.md` | `title`、`date`、`draft` | `description`、`tags`、`emblem`、`toc`、`references`、`share` |

Work 栏目使用 `/work/`，每个项目的网址为 `/work/<目录名>/`。写作目录仍为 `content/research/`。

- `title` 已生成主标题。正文从 `##` 开始。默认在二级标题满 4 个时显示目录，可用 `toc: true` 或 `toc: false` 手动控制。`references` 用来登记[正文引用的文献](markdown.md#脚注和文献)。
- 默认沿用单篇的标题与摘要。需要单独的分享文字、图片或收录设置时，在文件头加入 [`share:`](sharing.md#只改一篇)。
- 日期写作 `"YYYY-MM-DD"`，从新到旧排列，同日按目录名排列。没有日期的研究放在末尾。未来日期也会立即发布。
- Work 用 `description` 在卡片写一句话说明贡献。`status` 随日期展示，按实际进度填写，未填不显示。`contribution` 只在详情开头说明个人分工。论文题录、方法、证据和局限可用正文小标题组织。`tags` 在详情显示，`kind` 预留分类。
- 草稿用 `draft: true`，完成后改为 `false`。删除整个条目目录也会让旧网址失效。
- **源码和提交历史公开可见。** 草稿只从网站隐藏，未公开论文、私人简历和凭据请勿提交。

### 选择卡片插画

在文件头加入 `emblem: laptop` 等指定值。省略时由目录名决定，新增其他条目不会改变已有插图。

| 页面 | 可用值 |
| --- | --- |
| Work | `laptop` 笔记本电脑、`chip` 分层芯片、`arm` 机械臂 |
| Blog | `quill` 羽毛笔、`hourglass` 沙漏、`book` 魔法书 |

### 研究资源

在文件头写一组 `links` 就能在 Work 卡片和详情中生成带图标的资源链接。每个链接必须写 `url`，`label` 可省略，按填写顺序显示。仅支持 HTTP 或 HTTPS 地址。

- `label` 控制显示文字，省略时自动用平台名或域名。`url` 的域名决定图标，支持 GitHub、Hugging Face、arXiv 和 Kaggle，其他域名使用通用外链图标。无需特殊符号。
- 普通 Markdown 链接如 `[代码](https://github.com/your-name/my-project)` 只在正文出现。若卡片上缺少按钮，先检查文件头是否把 `links` 误写为 `link`。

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

简介、普通首页小节、研究与博客中的路径都相对当前这份 `index.md`。要另附一份简历 PDF，把文件放入 `content/about/files/cv.pdf`，在简介中写 `[下载简历](./files/cv.pdf)`。这份下载文件与 `/about/` 自动生成的网页履历分开维护。

- **配图**优先用 PNG、JPEG 或 WebP。用 `![说明文字](./figures/文件名.png)` 显示，大小写须和文件一致。本地配图请放进当前条目的 `figures/`，不要用 `../` 跨到其他条目或引用电脑的绝对路径。
- **图注**在 Blog 和 Work 中可写成 `![替代文字](./figures/plot.png "图 1 · 得分对比")`。图片单独成段，读者可以点击放大。
- **下载**用 `[文字](./files/文件名.pdf)`。文件直接放在这个条目的 `files/` 下，不嵌套目录。中文名可用。文件名含空格时写 `[下载](<./files/论文 2026.pdf>)` 或将空格写作 `%20`。
- 支持 PDF、Word、PowerPoint、Excel、CSV、纯文本、RTF、OpenDocument、BibTeX、TeX 和 ZIP。文档以附件形式提供，网站正文仍用 Markdown 编写。网页只生成已发布内容实际引用的附件。公开仓库的可见性与网页是否展示相互独立。

## 用命令生成目录

优先使用 `npm run site -- new` 在 `drafts/` 创建本机稿。创建结果包含 `index.md`、`figures/` 和 `files/`，默认 `draft: true`。目标目录已存在时退出，不覆盖文件，不改变栏目来源。已有文稿可[直接导入](maintenance.md#新建与编辑)。旧命令 `npm run draft -- …` 同样新建本机稿，`npm run new -- …` 直接写入 `content/`。

```sh
npm run site -- new blog first-note --title "第一篇笔记" --date 2026-12-21
npm run site -- new work my-paper --title "论文题目"
npm run site -- new records honors --title "奖项"
npm run site -- new experience teaching --title "教学经历"
npm run site -- new section talks --title "报告"
npm run site -- new page travel --title "旅行"
npm run site -- new interests hobbies --title "兴趣"
npm run site -- new work-block directions --title "研究方向"
npm run site -- new blog-block topics --title "写在前面"
```

`research` 仍可作为 `work` 的别名。主页简介只有一个，请直接编辑现有文件。不传标题时使用目录名。研究和博客不传日期时使用电脑的本地日期。Git 不跟踪空目录，添加第一份图片或附件后目录才随文件提交。

## 页面没有更新时

1. 仍看到演示内容时，检查 [sources.md](../content/settings/sources.md) 里对应的栏目是否为 `real`。本地预览先停掉临时覆盖命令，重新运行 `npm run site -- preview`。
2. 确认提交已到 `main`，查看 [Actions](https://github.com/zhang-weiye/zhang-weiye.github.io/actions/workflows/pages.yml)。若失败，先查报错指向的文件和行号。上一版通常仍可访问。
3. 检查条目是否叫 `index.md`、目录层次是否正确、草稿是否已设 `draft: false`。若首页记录报错，逐行核对列数和竖线两边的空格。若联系方式只显示样例值，检查 `sample`。
4. 图片或附件不显示时，核对目录位置、扩展名、大小写、空格写法和文件是否一同提交。构建通过后强制刷新一次浏览器。
