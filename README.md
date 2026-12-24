# Three Worlds, One Universe

[Home](https://zhang-weiye.github.io/) · [Work](https://zhang-weiye.github.io/work/) · [Blog](https://zhang-weiye.github.io/blog/)

在 `content/` 里编辑 Markdown，就能更新个人资料、首页小节、Work 项目和博客文章。提交到 `main` 后，GitHub Actions 自动检查、构建并部署到 GitHub Pages。[查看最近一次发布](https://github.com/zhang-weiye/zhang-weiye.github.io/actions/workflows/pages.yml)

**当前版本使用示例内容。** Rowan Lin、学校、履历和成果均为虚构。Work 和 Blog 各有三篇示例。示例联系方式只展示样例值，研究资源会打开外部检索页。示例模式会要求搜索引擎跳过 Home 和 CV，访客仍可直接打开。

## 从哪里改

首次写作可以从[写作与文件上传](docs/writing.md)选择模板。每项内容一份文件夹，只需编辑其中的 `index.md` 和同级 `figures/`、`files/`。已有条目改标题时保留原文件夹名，分享出去的网址就不会变。

| 想更新的内容 | 编辑位置 | 写法 |
| --- | --- | --- |
| 姓名、身份、简介和联系方式 | [首页简介](content/about/index.md) · [在 GitHub 编辑](https://github.com/zhang-weiye/zhang-weiye.github.io/edit/main/content/about/index.md) | 正文直接显示在 Home。正文中用前后留空行的 `---` 分出 **More about me** 的内容 |
| 首页个人照（可选） | [简介图片目录](content/about/figures/) · [填写示例](docs/writing.md#首页个人照与正文配图) | 上传图片后在简介文件头加入 `portrait: ./figures/portrait.jpg`，自动识别 4∶5 生活照，支持 `portraitAlt` 描述场景，点击查看完整原图。省略照片则不占位置 |
| 论文、项目、奖项 | [Achievements](content/about/sections/achievements/index.md) | 每行一项，可另写 CV 长说明 |
| 教育与工作经历 | [Experience](content/about/sections/experience/index.md) | 每行一段，按文件顺序生成藤蔓时间轴 |
| 电影、游戏、足球和 F1 | [Interests](content/about/sections/interests/index.md) | 每个兴趣改一段 `note`。首页只留入口，完整内容在同一张子页，不进入 CV |
| 首页新增一节 | [小节模板](templates/section/index.md) | 用 Markdown 写图文，设 `placement: card` 可将本节加入 CV 并生成详情页 |
| 新增 Work 项目 | [项目目录](content/research/) · [模板](templates/research/index.md) | 填写标题和摘要，可选 `laptop`、`chip` 或 `arm` 插画，用 `links` 添加项目资源 |
| 修改导航名、返回文案、展开按钮、空列表 | [公共设置](content/settings/site.md) · [Home](content/settings/home.md) · [Work](content/settings/work.md) · [Blog](content/settings/blog.md) | 改 `label` 可同步栏目名和返回提示，保留原网址 |
| 重新排列区块、调整分页 | [页面设置](content/settings/) | 改 `blocks` 的顺序，Work 和 Blog 用 `pageSize` 设置每页容量，默认 12 条 |
| 在列表上下添加图文 | [Work 说明](content/blocks/work/overview/index.md) · [Blog 说明](content/blocks/blog/overview/index.md) | 替换示例后解除草稿，或复制 [block](templates/block/) 另建一项 |
| 新博客 | [博客目录](content/blog/) · [模板](templates/blog/index.md) | 填写标题、日期和正文，图片放 `figures/`，下载资料放 `files/` |

**换成自己的资料**　先替换简介、`contacts`、成果和经历，替换或隐藏示例兴趣后，再将简介里的 `sample` 改为 `false`，启用真实的邮件和个人主页链接。[查看联系方式与履历的填写示例](docs/writing.md#首页和履历)

**展开简介与打印履历**　点击 **More about me** 后，补充内容接在简介后面，末段下方的 **Show less** 和 **Interests →** 同排，发光藤蔓在下一行。首页不再显示 **View CV**。可直接打开 [`/about/`](https://zhang-weiye.github.io/about/) 打印履历或另存为 PDF。

## 三步添加 Work 项目

1. 将 [研究模板文件夹](templates/research/) 复制到 [`content/research/`](content/research/)，把副本命名为 `my-project`。在副本里编辑 `index.md`，按需新建 `figures/` 放图、`files/` 放附件。
2. 填写 `title` 和 `description`，在第二条 `---` 下写正文。要让卡片和详情都显示 GitHub 图标，把以下内容放进两条 `---` 之间，换成实际地址。`status` 是可选进度，`contribution` 只在详情页说明个人分工。

   ```yaml
   links:
     - url: "https://github.com/your-name/my-project"
     - url: "https://huggingface.co/datasets/your-name/your-dataset"
       label: Dataset
   ```

3. 确认 `draft: false` 后提交整个 `my-project/`。发布后 Work 会增加卡片，详情地址为 `/work/my-project/`。**未完成时写 `draft: true`。** 除简介和设置外，所有条目都要明确填写草稿状态。漏写、字段拼错、重复或引用的素材缺失时构建会停止，上一版网站继续可用。

每个 `url` 生成一个资源入口。图标和默认名称按域名识别，`label` 可改显示文字。普通 Markdown 链接只在正文显示。[多个平台的写法](docs/writing.md#研究资源) · [整夹上传示例](docs/writing.md#新增-work-项目)

## 新增博客与撤下示例

**发一篇新博客**　在[博客目录](content/blog/)选择 **Add file → Create new file**，文件名填 `my-first-post/index.md`。复制模板，替换示例字段和正文。确认配图与附件已放入对应目录，将 `draft` 改为 `false` 后提交。发布成功后，列表会出现新卡片，文章地址为 `/blog/my-first-post/`。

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
npm run new -- work my-paper --title "论文题目"
npm run new -- records awards --title "获奖经历"
npm run new -- experience teaching --title "教学经历"
npm run new -- page travel --title "旅行"
```

[更多类型与命令](docs/writing.md#用命令生成目录) · [区块和分页](docs/writing.md#页面文字和区块)

本地预览也遵守草稿开关。要查看初稿，先在本地改为 `draft: false`，预览结束后按需改回，尚未公开的材料不要推送。

## 维护项目

- **编程智能体**从 [AGENTS.md](AGENTS.md) 起步。里面列出阅读顺序、修改边界和验证方法。
- **开发者**先看 [目录与分层](docs/architecture.md)，调整主题时再看 [图像与字体](docs/assets.md)。
- **性能测量**见 [桌面性能对照](docs/performance.md)，包括双向预加载、长列表和测量限制。
- **发布维护**见 [部署、检查与回退](docs/deployment.md)。`npm run verify` 执行类型检查、自动化测试和生产构建。`npm run preview` 在本地查看构建结果。

网站基于 Astro 生成静态 HTML。字体许可与来源保存在 [licenses/fonts](licenses/fonts/SOURCES.md)。
