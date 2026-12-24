# Three Worlds, One Universe

[Home](https://zhang-weiye.github.io/) · [Work](https://zhang-weiye.github.io/work/) · [Blog](https://zhang-weiye.github.io/blog/)

在 [content/](content/) 里用 Markdown 写个人资料、项目和文章。推送到 `main` 后，GitHub Actions 自动检查、构建并部署到 GitHub Pages。[查看最近一次发布](https://github.com/zhang-weiye/zhang-weiye.github.io/actions/workflows/pages.yml)

## 第一次使用

**[一页上手指南](docs/quickstart.md)**　从试写第一篇博客到核对公开范围，也可以从 Home 或 Work 单独开始。

**[网站维护手册](docs/maintenance.md)**　运行 `npm run site -- help`。从导入 Markdown、撤下与恢复，到分组测试、保存版本和更新主页，都从这里开始。

**[Markdown 写作速查](docs/markdown.md)**　Blog 和 Work 都用 `index.md` 写正文。参照[完整样文](tests/fixtures/reading/near-duplicates/index.md)添加目录、代码和结果、公式、图表、脚注和文献。样文只用于测试，不会出现在公开列表。

**默认三栏都展示演示内容。** [examples/](examples/) 保存示例简介、生活照、履历、兴趣、Work 和 Blog 各三篇示例及列表附加区块。Rowan Lin、学校、履历和成果均为虚构。

1. 先在 `content/` 填写准备好的栏目。Home 从[首页简介](content/about/index.md)开始，其他条目从[模板](templates/)复制，写好后将 `draft` 改为 `false`。
2. 打开 [sources.md](content/settings/sources.md)，把对应的 `home`、`work` 或 `blog` 从 `demo` 改为 `real`。例如仅改 `work: real`，首页和博客仍展示示例。每栏只读一套内容，正式栏留空时也不会补入示例。
3. 在本机先[核对发布清单](docs/deployment.md#发布前清单)，运行 `npm run verify` 通过后再提交内容和设置。改完来源后重启预览。以后更新同一栏只需改内容。[切换与临时预览](docs/writing.md#选择各栏的内容来源)

## 从哪里改

首次写作可以从[写作与文件上传](docs/writing.md)选择模板。每项内容一份文件夹，只需编辑其中的 `index.md` 和同级 `figures/`、`files/`。已有条目改标题时保留原文件夹名，分享出去的网址就不会变。

| 想更新的内容 | 编辑位置 | 写法 |
| --- | --- | --- |
| 姓名、身份、简介和联系方式 | [首页简介](content/about/index.md) · [在 GitHub 编辑](https://github.com/zhang-weiye/zhang-weiye.github.io/edit/main/content/about/index.md) | 正文直接显示在 Home。正文中用前后留空行的 `---` 分出 **More about me** 的内容 |
| 首页个人照（可选） | [简介图片目录](content/about/figures/) · [填写示例](docs/writing.md#首页个人照与正文配图) | 上传图片后在简介文件头加入 `portrait: ./figures/portrait.jpg`，自动识别 4∶5 生活照，支持 `portraitAlt` 描述场景，点击查看完整原图。省略照片则不占位置 |
| 论文、项目、奖项 | [成果模板](templates/records/) | 复制到 [首页小节目录](content/about/sections/) 并改名为 `achievements`，之后每行一项，可另写 CV 长说明 |
| 教育与工作经历 | [经历模板](templates/experience/) | 复制到首页小节目录并改名为 `experience`，按文件顺序生成藤蔓时间轴 |
| 电影、游戏、足球和 F1 | [兴趣模板](templates/interests/) | 复制到首页小节目录，每个兴趣写一段 `note`。首页只留入口，完整内容在同一张子页，不进入 CV |
| 首页新增一节 | [小节模板](templates/section/) | 复制到首页小节目录后改名。用 Markdown 写图文，设 `placement: card` 可将本节加入 CV 并生成详情页 |
| 新增 Work 项目 | [项目目录](content/research/) · [模板](templates/research/index.md) | 填写标题和摘要，可选 `laptop`、`chip` 或 `arm` 插画，用 `links` 添加项目资源 |
| 修改导航名、返回文案、阅读按钮、展开按钮、空列表 | [公共设置](content/settings/site.md) · [Home](content/settings/home.md) · [Work](content/settings/work.md) · [Blog](content/settings/blog.md) | 改 `label` 可同步栏目名和返回提示，保留原网址。公共设置中的 `reading` 管目录、复制、放大等文案 |
| 修改分享标题、介绍、封面和搜索收录 | [分享设置](content/settings/share.md) · [填写与预览](docs/sharing.md) | Home 默认跟随生活照，Work 和 Blog 使用三幅主画。单篇在 `index.md` 中写 `share:` |
| 重新排列区块、调整分页 | [页面设置](content/settings/) | 改 `blocks` 的顺序，Work 和 Blog 用 `pageSize` 设置每页容量，默认 12 条 |
| 在列表上下添加图文 | [Work 区块](content/blocks/work/) · [Blog 区块](content/blocks/blog/) | 复制 [block](templates/block/) 到对应目录，改名后填写正文和显示位置 |
| 新博客 | [博客目录](content/blog/) · [模板](templates/blog/index.md) | 填写标题、日期和正文，图片放 `figures/`，下载资料放 `files/` |

**个人资料**　正式简介初始标题为 About me，正文为空。保留 `sample: false` 可启用真实联系方式。这个字段不切换内容来源。正式首页想沿用示例生活照时，先将[照片](examples/about/figures/portrait.png)复制到 `content/about/figures/`，再填写 `portrait: ./figures/portrait.png`。[联系方式与履历示例](docs/writing.md#首页和履历)

**打印履历**　正式首页尚未填写资料、也没有已发布小节时，不生成 CV。填写资料或发布小节后，可打开 [`/about/`](https://zhang-weiye.github.io/about/) 打印或另存为 PDF。

## 三步添加 Work 项目

1. 将 [研究模板文件夹](templates/research/) 复制到 [`content/research/`](content/research/)，把副本命名为 `my-project`。在副本里编辑 `index.md`，按需新建 `figures/` 放图、`files/` 放附件。
2. 填写 `title` 和 `description`，在第二条 `---` 下写正文。要让卡片和详情都显示 GitHub 图标，把以下内容放进两条 `---` 之间，换成实际地址。`status` 是可选进度，`contribution` 只在详情页说明个人分工。

   ```yaml
   links:
     - url: "https://github.com/your-name/my-project"
     - url: "https://huggingface.co/datasets/your-name/your-dataset"
       label: Dataset
   ```

3. 确认 [`work: real`](content/settings/sources.md) 和 `draft: false` 后提交整个 `my-project/` 及改过的设置。发布后 Work 会增加卡片，详情地址为 `/work/my-project/`。**未完成时写 `draft: true`。** 除简介和设置外，所有条目都要明确填写草稿状态。漏写、字段拼错、重复或引用的素材缺失时构建会停止，上一版网站继续可用。

每个 `url` 生成一个资源入口。图标和默认名称按域名识别，`label` 可改显示文字。普通 Markdown 链接只在正文显示。[多个平台的写法](docs/writing.md#研究资源) · [整夹上传示例](docs/writing.md#新增-work-项目)

## 新增博客与撤下示例

**发一篇新博客**　在[博客目录](content/blog/)选择 **Add file → Create new file**，文件名填 `my-first-post/index.md`。复制[模板](templates/blog/index.md)，替换示例字段和正文。确认配图与附件已放入对应目录，设好 [`blog: real`](content/settings/sources.md) 和 `draft: false` 后提交。发布成功后，列表会出现新卡片，文章地址为 `/blog/my-first-post/`。

**撤下示例**　把对应栏目改为 `real` 即可，保留 `examples/` 方便随时切回。撤下一篇正式条目用 `draft: true`。公开仓库的文件和历史仍可见，私人材料和密钥请留在本地。[完整写作与上传指南](docs/writing.md)

## 在电脑上预览

使用 Node.js 24 和 npm，在项目根目录运行以下命令。

```sh
npm ci
npm run site -- preview
```

打开终端显示的本机地址。另一个[分享预览](docs/sharing.md#先看一张卡片)链接可检查横图裁切和搜索收录，预览页仅在本机开发时提供。附加 `--real` 可临时查看全部正式内容，`--demo` 查看全部演示。按 `Ctrl+C` 停止，重新运行 `npm run site -- preview` 即按各栏设置预览。

### 先在本机写一篇草稿

```sh
npm run site -- new blog first-note --title "第一篇笔记"
npm run site -- preview --drafts
```

编辑 `drafts/blog/first-note/index.md`，保留 `draft: true`。访问终端给出的本机地址，页面顶部会显示 **Local draft preview**，草稿旁有 **Draft**。图片、附件与正文放在同一个条目文件夹中。`drafts/` 默认由 Git 忽略，普通预览和正式构建都跳过它。请自行保留本地备份。

想写项目，把第一条命令中的 `blog` 换成 `work`。想查看已写在 `content/` 中的草稿，确保对应栏目选用 `real`，或临时运行 `npm run site -- preview --real --drafts`。[写作、试读和转入正式目录](docs/writing.md#在本机试读草稿)

### 直接在正式目录新建

原有的 `npm run new` 命令在 `content/` 中创建条目，默认保留 `draft: true`。新入口 `npm run site -- new` 只在本机 `drafts/` 中创建。**提交到公开仓库后，源文件和素材仍然可见。**

```sh
npm run new -- blog my-first-post --title "第一篇文章"
npm run new -- work my-paper --title "论文题目"
npm run new -- records awards --title "获奖经历"
npm run new -- experience teaching --title "教学经历"
npm run new -- page travel --title "旅行"
```

[更多类型与命令](docs/writing.md#用命令生成目录) · [区块和分页](docs/writing.md#页面文字和区块)

`npm run dev` 只显示已启用的公开条目。`npm run dev:drafts` 额外显示所选来源中的草稿和本机草稿。两种预览都不会更改文件里的发布状态。

## 公开前快速核对

```sh
npm run preflight -- --html
```

打开终端给出的本机清单，可以看到新增、更新、撤下、草稿和可能失效的旧网址。清单会提示遗漏的图片、附件和演示资料。只看终端时用 `npm run preflight`。首次使用且没有可比较的本地历史时，加 `--initial`。

清单默认对比本机的 `origin/main` 和当前工作区，包括尚未提交的编辑。它不会联网、推送或改动文章。核对将提交的文件后，统一上传或发布命令会自动执行完整检查。若手动使用 Git，推送前请运行 `npm run verify`。[如何读懂和处理提示](docs/deployment.md#发布前清单)

## 维护项目

- **日常更新**见[保存与发布](docs/maintenance.md#保存与发布)。`npm run site -- status` 查看公开范围，`save` 保存指定路径到本地 Git，`push` 上传开发分支，`publish` 从 `main` 发布。先用 `npm run site -- publish --dry-run` 离线预演。
- **编程智能体**从 [AGENTS.md](AGENTS.md) 起步。里面列出阅读顺序、修改边界和验证方法。
- **开发者**先看 [目录与分层](docs/architecture.md)，调整主题时再看 [图像与字体](docs/assets.md)。
- **性能测量**见 [桌面性能对照](docs/performance.md)，包括双向预加载、长列表和测量限制。
- **搜索与订阅**见[站点地图、收录规则和 Blog RSS](docs/sharing.md#搜索收录与订阅)。演示条目和本机草稿不进入正式索引。
- **发布维护**见 [部署、检查与回退](docs/deployment.md)。`npm run verify` 包含类型检查、Node 测试、生产构建和浏览器回归。请先[准备 Chrome 或 Chromium](docs/maintenance.md#预览与测试)。`npm run preview` 在本地查看构建结果。

网站基于 Astro 生成静态 HTML。字体许可与来源保存在 [licenses/fonts](licenses/fonts/SOURCES.md)。
