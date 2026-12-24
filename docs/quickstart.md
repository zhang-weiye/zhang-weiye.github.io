# 一页上手指南

用一条经历、一个带 GitHub 链接的项目和一篇有图有公式的文章，走一遍本地写作流程。这些步骤不需要 Git 仓库或 GitHub 账号，不会上传文件。练习请使用空模板的副本，已有同名条目时不要覆盖。

## 1. 在哪里写

安装 Node.js 24。解压后在含有 `package.json` 的目录打开终端，运行 `npm ci`。以下命令都在这里执行。

检查[来源设置](../content/settings/sources.md)。空模板的三栏都选 `real`，从 `content/` 读取。带 `examples/` 的演示版可先用 `npm run site -- preview` 浏览示例，按 `Ctrl+C` 停止。练习时将三栏都切到 `real`，只替换一栏时只改那一行。

```sh
npm run site -- new experience experience --title "Experience"
npm run site -- new work first-project --title "检索实验"
npm run site -- new blog first-note --title "排序笔记"
```

每条命令都生成一个目录。打开其中的 `index.md`，开头两条 `---` 之间是文件头，之后是正文。以下三份都先保留 `draft: true`。

## 2. 填入三份内容

**Home**　把 `drafts/about/sections/experience/index.md` 的示例正文替换成下面一行。以后每多一段经历，就在同一文件增添一行。姓名、简介和照片直接改[首页简介](../content/about/index.md)。

```markdown
- 2026 | 读书小组 | 组织者 | 每月主持一次论文讨论
```

**Work**　在 `drafts/research/first-project/index.md` 中，用以下三行替换原来的 `description:` 一行。`links` 与 `title` 左对齐。示例借用 Astro 仓库演示 GitHub 按钮，写自己的项目时换成相应地址。正文可填“对比改写前后的检索结果，记录前四名的变化。”

```yaml
description: "比较两种检索方法的排序表现。"
links:
  - url: "https://github.com/withastro/astro"
```

**Blog**　把[练习插图](../tests/fixtures/reading/near-duplicates/figures/ranking.svg)复制到 `drafts/blog/first-note/figures/`，文件名保留 `ranking.svg`。也可以在项目根目录执行下面的复制命令。

```sh
cp tests/fixtures/reading/near-duplicates/figures/ranking.svg drafts/blog/first-note/figures/
```

将 `drafts/blog/first-note/index.md` 的正文替换为以下内容。

```markdown
## 排序结果

![四条候选片段在改写前后的得分](./figures/ranking.svg "图 1　检索结果")

对非负得分做平方变换，排序保持不变。

$$
s(x)=x^2
$$
```

## 3. 先看草稿，再看读者会看到的版本

运行 `npm run site -- preview --real --drafts`，打开终端显示的本机地址。检查 Home 时间轴、Work 的 GitHub 按钮，以及 Blog 详情中的图注、点击放大和公式。按 `Ctrl+C` 停止。

下面三条命令将练习目录从 `drafts/` 移到 `content/`，同时设为 `draft: false`。想先看影响，可以先省略 `--confirm` 和后面的名称。转正只改变本机文件。

```sh
npm run site -- promote experience experience --confirm experience
npm run site -- promote work first-project --confirm first-project
npm run site -- promote blog first-note --confirm first-note
```

首次使用或没有历史时，依次运行以下命令。打开第一条命令给出的本机清单，再查看静态站的 `/`、`/work/first-project/` 与 `/blog/first-note/`。确认草稿标记已消失，详情能返回列表。预览结束按 `Ctrl+C`。若静态预览在后台运行，执行 `npx --no-install astro preview stop`。

```sh
npm run preflight -- --initial --html
npm run build
npm run preview
```

## 4. 换成自己的内容

练习到这里就可以结束。开始写自己的站点时，另解压一份空模板，或替换练习文字、图片和链接。`drafts/` 留在本机，需自行备份。`content/` 内的文件随公开仓库上传后，他人能查看源码和历史，包括已撤下的文章和未引用的素材。

- [写作与上传](writing.md) · [Markdown 速查](markdown.md) · [导入已有文稿](maintenance.md#新建与编辑)
- [设置正式域名、封面和收录](sharing.md) · [从 ZIP 开始首次发布](deployment.md#从空模板开始) · [日常保存与发布](maintenance.md#保存与发布)
