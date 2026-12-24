# 目录与分层

页面读取经过校验和筛选的内容，交由布局和组件渲染。视觉和动效依赖稳定的页面结构。文章、研究与个人简介可以单独更新。

## 找到改动位置

| 目录或文件 | 职责 | 约定 |
| --- | --- | --- |
| `examples/` | 独立的演示内容 | 仅演示版随附。与正式资料目录同构，不放第二套设置。空白版三栏均用 real |
| `content/about/` | 简介、联系方式和首页小节 | `placement` 控制是否纳入履历，`format` 区分普通 Markdown 和按行填写的记录 |
| `content/settings/` | 全站与各页的文字和布局设置 | sources 决定内容来源，site、home、work、blog 决定文字与布局。share 控制卡片与收录，figures 放共享封面。显示名与 URL、主题标识分开 |
| `content/blocks/` | 列表的可选图文 | work、blog 下分别放首尾介绍、公告或资料，草稿及隐藏组不生成下载 |
| `content/research/`、`content/blog/` | 研究与文章 | 每个 `<slug>/index.md` 同时驱动列表和详情 |
| 条目下的 `figures/`、`files/` | 图片与下载材料 | 路径以各自的 Markdown 为起点。空目录中的 `.gitkeep` 用于保留入口 |
| `drafts/` | 本机草稿区，首次新建时生成 | 路径与 `content/` 中的条目相同，不含设置和唯一简介。Git 默认忽略，专用预览按需读取 |
| `.site-trash.local/` | 本机回收站 | 保存删除的本地条目，不作为网站来源，也不进入 Git 或部署产物 |
| `templates/` | 九份作者模板 | 唯一简介只作填写参考，其他模板由网页复制与创建命令共用，默认草稿 |
| `src/content.config.ts` | 文件发现与字段校验 | 目录名生成条目标识，字段规则复用 `lib/content-schemas.ts` |
| `src/lib/` | 公共配置、查询与地址 | `settings.ts` 校验六份设置，`content-sources.ts` 把三栏来源映射为固定根目录，`site.ts` 组合文案、网址和主题，`work-resource.ts` 按域名识别资源，`content.ts` 处理公开范围、排序、日期，`paths.ts` 统一部署前缀，`world-art.ts` 生成网页用图和地址表，`emblems.ts` 定义卡片插图选项和默认选择 |
| `src/pages/` | 首页、404 和内容路由 | `index.astro` 组织 Home，`about/[...slug].astro` 生成 CV 和小节详情。`blog/`、`work/` 的 `index.astro` 管列表第一页，`page/[page].astro` 生成后续页，`[slug].astro` 生成详情。`downloads/` 生成下载地址 |
| `src/layouts/` | 全站文档和阅读框架 | `SiteLayout` 管导航、页面信息和主题。`CollectionLayout` 编排可选图文和分页，`ReadingLayout` 管返回链接、标题、元数据及正文列 |
| `src/components/` | 可复用展示 | `WorldMark` 绘制导航徽记，`CardArt` 放入插画，`EntryTitle` 提供详情链接和主题箭头，`CardInlay` 绘制可进入详情的卡片边缘，`HeroFrame` 放主画与场景，`ProfileBiography`、`ProfileSection`、`ResearchCard`、`BlogEntry` 渲染各页内容 |
| `src/styles/` | 视觉系统 | `foundation` 管色彩、字体和布局变量，`visual` 管首屏，`navigation` 管导航，`heading-motion` 管标题联动，`portal` 管主画交互，`entries` 管单列列表及研究与博客的卡片排版，`profile` 管个人资料，`research-card` 与 `research-resources` 管研究项目与链接，`card-motion` 管卡片共用反馈，`nature-motion`、`instrument-motion` 和 `relic-motion` 管各主题插画，`entry-activation` 管点击确认，`reading` 管阅读，`world-transition` 管转场层次 |
| `src/scripts/` | 浏览器行为 | `world-navigation` 负责路由、改选和取消，`world-paint` 调度预热与解码，`world-prefetch` 预取页面和样式，`world-resolution` 选择主画尺寸，`world-timing` 定义节奏和空间轨迹，`world-motion` 执行转场，`world-portal` 负责点击主画时的反馈，`entry-activation` 负责进入详情前的确认动作 |
| `src/integrations/` | Astro 构建扩展 | `content-check.mjs` 在构建前检查目录、字段和素材，`attachments.mjs` 识别正文实际引用的附件，生成下载清单。开发环境沿用同样的下载路径。`article-markdown.mjs`、`math-assets.mjs` 负责[长文语法与公式资源](#markdown-长文从写作到阅读) |
| `src/assets/fonts/`、`licenses/fonts/` | 字体源文件、来源和授权 | 字体由 Astro 打包，许可随构建复制 |
| `src/assets/artwork/` | 绘画原件 | 三张 WebP 主画和三张 PNG 纹理，构建时由 Astro 导出用于网页的版本 |
| `src/assets/nav/`、`panels/`、`marks/` | 轻量 SVG | 导航笔触和卡片底板由 CSS 引用。条目插图和首页枝叶作为局部 SVG 嵌入 |
| `src/endpoints/` | 分享图路由 | 开发服务按当前图片清单返回横图，构建时仅输出实际使用的版本 |
| `src/preview/` | 只在开发服务注册的[分享预览](sharing.md) | `SharePreview.astro` 显示本机横图、正式网址和收录原因，`share-preview.css` 只服务这个页面 |
| `public/assets/` | 静态装饰和光影 | SVG 左饰与分隔线、光影和分隔线样式。这里的文件会原样公开 |
| `scripts/` | 本地与持续集成工具 | `new-entry.mjs` 创建条目，`preview-drafts.mjs` 在本机预览草稿，`preflight.mjs` 核对发布范围，`build.mjs` 先在临时目录生成待验收版本，`verify-build.mjs` 归档字体许可并核对生成结果 |
| `scripts/site.mjs`、`scripts/site/` | [统一维护入口](maintenance.md) | 分发内容操作、预览、测试、本地保存、远端上传和发布复查 |
| `scripts/preflight/` | 仅供本机的清单模块 | `snapshot.mjs` 读取内容与 Git 快照，`review.mjs` 计算变化及失效地址，`examples.mjs` 按模板和随附的演示资料识别示例，`html.mjs` 输出可打印的离线报告 |
| `tests/` | 自动化回归 | [测试指南](testing.md)涵盖创建命令、模板与手册、附件、预热、子路径与回退。project.mjs 隔离集成测试，fixtures/settings 固定文案基线 |
| `tests/browser/` | 浏览器回归 | `fixture.mjs` 生成隔离站，`run.mjs` 启动浏览器。交互、阅读、性能各有独立用例 |
| `docs/` | 作者和维护手册 | 内容格式、架构、视觉约定、部署和回退 |
| `.github/workflows/` | GitHub Actions | 检查改动，主分支产物通过 Pages 发布 |
| 根目录配置 | 工具与版本 | `.node-version`、`package.json` 和锁文件固定环境，`astro.config.mjs` 配置构建，`tsconfig.json` 开启严格检查，`.editorconfig` 约定格式 |
| 生成目录 | 本地缓存与产物 | `node_modules/` 安装依赖，`.astro/` 保存构建类型，`dist/` 为可部署网站，均忽略提交 |

## 维护命令与测试

`npm run site -- …` 进入 `scripts/site.mjs`。作者操作见[维护手册](maintenance.md)。增加参数时同步修改帮助和对应的 `tests/site-*.test.mjs`。

- `scripts/site/entries.mjs` 处理本机草稿、正式条目和本机回收站。新建复用模板和 `new-entry.mjs` 的目录规则。`entries-files.mjs` 核对文件边界、复制素材、改写草稿字段并移动整个条目。演示、唯一简介和全站设置不由条目命令改写。
- `scripts/site/preview.mjs` 组合来源、草稿和端口选项，只在回环地址启动。静态产物仍由 `npm run preview` 查看。
- `scripts/site/checks.mjs` 编排内容、构建、交互、阅读、性能五组。每份 `tests/*.test.mjs` 都须在 `groups` 中登记且只登记一次。`npm run verify` 与 `npm run site -- test all` 共用完整检查。`tests/browser/fixture.mjs` 在临时副本中放入固定设置、合成生活照、长短样文及附件。`run.mjs` 为各用例分别创建浏览器上下文。`interaction.mjs` 测三入口和返回，`reading.mjs` 测正文，`performance.mjs` 检查资源请求。
- `scripts/site/release.mjs` 负责本地保存、状态、回退、推送和部署核对。模拟对照本机 `origin/main` 并复用检查流程，真实推送须重新检查，禁止用旧的通过记录放行新改动。上传开发分支不发布。`publish` 限本地 `main` 到 `origin/main`。复查按同一提交的 Pages 工作流和部署作业判断结果。

## 一栏只读取一个来源

`content/settings/sources.md` 的 home、work、blog 三项均为必填，分别选择 demo 或 real。Home 的简介、照片和小节共用一个来源。Work 的项目与列表区块共用一个来源，Blog 同理。来源与条目的 `draft`、简介的 `sample` 是三个独立概念。前者选目录，`draft` 决定是否生成条目，`sample` 控制虚构身份说明、个人页搜索标记和联系按钮。

`astro.config.mjs` 读取选项并按三个来源的组合隔离 Astro 缓存。临时环境变量 `SITE_CONTENT` 可以仅为本次命令统一选择 demo 或 real。设置文件始终要合法。选项通过 Vite 注入内容集合，构建时只枚举所选来源的 Markdown。两套目录都做格式校验，不把另一套内容拼入查询结果。开发中更改来源后重启预览。

| 栏目 | demo | real | 公开地址 |
| --- | --- | --- | --- |
| Home | `examples/about/` | `content/about/` | `/`、有资料时的 `/about/` 及所属小节 |
| Work | `examples/research/`、`examples/blocks/work/` | `content/research/`、`content/blocks/work/` | `/work/` |
| Blog | `examples/blog/`、`examples/blocks/blog/` | `content/blog/`、`content/blocks/blog/` | `/blog/` |

两套同名条目可以有不同正文和附件。下载 URL 省略物理根目录，磁盘读取保留构建选中条目的真实路径。正式版没有个人资料时，保留标题和可编辑的空白提示，不加载示例照片，不显示正文侧边藤蔓，也不生成空履历。没有条目的列表仍有入口。下文中的写作路径均以 real 为例。

## 草稿如何进出预览

1. `npm run site -- new` 与旧入口 `npm run draft` 在 `drafts/` 下创建本机草稿，旧入口 `npm run new` 在 `content/` 下创建正式目录内的草稿。两类都写入 `draft: true`，不改来源或已有文件。
2. `scripts/site/preview.mjs` 的 `--drafts` 选项和旧入口 `preview-drafts.mjs` 都只在本次进程中启用草稿模式并启动本机开发服务。`src/integrations/draft-mode.mjs` 核对开发命令、开关和回环地址。普通构建强制关闭该模式。预览独立使用内容缓存。
3. `content-check.mjs` 在专用预览时才检查本机草稿区，拒绝发布状态错误、符号链接和与当前来源同名的条目。`src/content.config.ts` 按栏目加载原有来源和本机条目。文件夹名仍决定网址，不能通过同名草稿覆盖原条目。
4. `src/lib/draft-preview.ts` 提供 `visibleEntry`，供小节、列表、附加区块、详情和下载路由共用。`SiteLayout` 加入本机提示、标题前缀和 `noindex`。`DraftLabel` 只标记当前是草稿的条目。两类提示均不产生公开脚本或样式。
5. 正式构建时，预检查按物理目录记录草稿入口。集合加载器先排除这些路径，再解析 Markdown 及其图片，避免正文未展示却打包了配图原件。`tests/draft-preview.test.mjs` 用临时站点检查首次构建、发布、撤回和预览模式切换。

## 发布清单的边界

`scripts/preflight.mjs` 只调用本地工具。默认基线解析为 `refs/remotes/origin/main`。从 Git 树中批量读取历史 Markdown，旧版未提供 `sources.md` 时读取原来的 `content/`。工作区与基线按相同的 `inspectEntry`、字段规则和设置解析。正文与实际引用的素材共同决定变化，切换到同内容的另一套目录不会制造重复条目。附件只比对内容标识，不解压或执行历史文件。

`review.mjs` 按公开路由区分小节、独立页、列表附加图文和下载。增加新路由或更改可见性时同步检查 `inventory`、`address` 和 `checkLinks`。浏览器不加载这些模块。示例警告只用于人工复核。报告使用纯文本转义，不读取本机草稿正文，不能进入部署产物。

在临时 Git 仓库运行的 `tests/preflight.test.mjs` 验证旧版切换、改名、草稿、只换图、链接、首次发布和隔离。模板提示与识别规则由 `tests/preflight-examples.test.mjs` 单独验证。编写和发布前的操作见[清单说明](deployment.md#发布前清单)。

## 一篇文章怎样成为网页

1. 作者把 Markdown 放入 `content/blog/<slug>/index.md`。配置文件校验日期和标题，目录名决定网址。
2. `listBlog()` 过滤草稿后按日期排序。列表把每条内容交给 `BlogEntry`，详情路由用同一查询生成 `/blog/<slug>/`。Work 从 `content/research/` 读取 Markdown，列表网址为 `/work/`，详情网址为 `/work/<slug>/`。
3. Astro 原生处理本地配图。附件扩展只登记正文链接里属于本条目 `files/` 的文档，下载路由从已发布集合中读取清单，输出到 `/downloads/<内容相对目录>/<文件名>`。新增格式时同步修改扩展里的白名单、测试和写作指南。
4. `getAboutPage()` 筛选并排序公开小节。首页的 `ProfileBiography` 在 Astro 完成 Markdown 和附件渲染后，按第一条水平线分为正文和展开部分。原生 `details` 的 `summary` 和独立子页链接共用操作行，藤蔓占据它们下方的整行。展开后 `profile.css` 将补充正文排在操作行前面。无补充内容时不渲染折叠控件。`ProfileContacts` 依据 `sample` 选择演示按钮或真实链接。
5. `ProfileSection` 直接渲染普通 Markdown。`format: records` 使用 `src/lib/profile.ts` 解析行记录，由 `ProfileRecords` 展示。`display: timeline` 调用 `ExperienceTimeline`，每行配一个叶节，SVG 标识包含条目名，允许同页多条时间线。省略时仅兼容旧 experience 目录。
6. Home 不显示 View CV 入口。`/about/` 仍可直接访问，使用姓名、身份、邮箱和所有 `placement: card` 的公开小节生成可打印履历。这些小节还生成 `/about/<slug>/`，使用完整说明。普通 `placement: section` 只出现在首页。
7. `placement: page` 只在简介末尾显示链接。完整内容和可选的 `topics` 由 `ProfileSection`、`InterestList` 和 `InterestMark` 在子页生成。`getAboutPage()` 的 `chapters`、`pages`、`cv` 各管自己的展示范围，`sections` 保留全部非草稿小节供下载路由使用。
8. 主画、列表与卡片动效只由 `HeroFrame` 引入。场景光影样式只在三个入口和列表分页加载。阅读页的资源链接使用独立的 `research-resources.css`，验证拆分时须同时检查项目卡和详情中的链接悬停、独立点击和键盘焦点。

## Markdown 长文从写作到阅读

Work 和 Blog 的详情共用一套正文处理。首次修改时可对照[写作速查](markdown.md)与[完整样文](../tests/fixtures/reading/near-duplicates/index.md)。样文只在测试副本中进入内容集合。

1. **内容与检查**　每条只有一个 `index.md`，`figures/` 放配图，`files/` 放下载。`src/lib/content-schemas.ts` 定义可选的 `toc` 和 `references`，`src/integrations/content-check.mjs` 在构建前检查。HTML 和 Notebook 没有独立导入路径。
2. **Markdown 解析**　`src/integrations/article-markdown.mjs` 按文件路径选择处理器，仅为正式、演示或草稿中的 Blog 文章与 Work 项目启用数学语法、代码原文保留、`output` 结果块和独立配图图注。沿用 Astro 的标题、配图与高亮处理以及共用附件规则。首页与列表附加区块走普通 Markdown。
3. **静态正文**　`src/lib/article.mjs` 组织正文处理，`src/lib/article-math.mjs` 在构建时排版公式并处理编号与跳转，`src/lib/article-references.mjs` 处理文献和脚注。`src/integrations/math-assets.mjs` 提供本地 KaTeX 样式和 WOFF2 字体。只有含公式的页面加载公式资源，浏览器无需运行排版引擎。
4. **页面和交互**　`ReadingLayout` 保留返回入口、主标题和元数据。`src/components/ArticleBody.astro` 组织目录与正文，`src/styles/article.css` 处理阅读排版及局部横向滚动，`src/scripts/article-reader.ts` 处理代码复制与配图放大。按钮和辅助文案取自 `content/settings/site.md` 的 `reading`。构建和浏览器都不执行作者展示的代码。

## 分享与收录

1. `src/lib/share-settings.ts` 定义 `content/settings/share.md` 和各篇 `share` 的字段。`settings.ts` 与 `content-schemas.ts` 分别校验。作者操作见[分享指南](sharing.md)。
2. `src/lib/sharing.ts` 从当前来源的可见条目、分页和首页信息生成页面清单。规范网址统一使用正式域名和 `sitePath`。页面头部、预览、站点地图与订阅共用这份清单，不能各自放宽收录限制。
3. `src/lib/share-images.ts` 从声明图片的 Markdown 所在目录解析素材，按焦点生成横图。`src/endpoints/share-card.ts` 只返回清单里已有的图片，开发时同名换图后刷新即可。`src/endpoints/static-cards.ts` 负责枚举构建时要输出的衍生图。默认主画和图标见[素材说明](assets.md#分享图与站点图标)。
4. `astro.config.mjs` 只在开发模式注入 `/share-preview/`。生产端点 `sitemap.xml.ts` 列出可收录网址，`rss.xml.ts` 仅列可收录的 Blog 详情，`robots.txt.ts` 指向站点地图并允许爬虫读取页面收录指令。

## 设置、区块与分页

`src/lib/settings.ts` 和 `src/lib/content-schemas.ts` 校验两类不同输入。设置文件只允许文件头，包含公开文字和已有区块的组合。普通内容允许 Markdown 正文。预检查和展示共用字段规则，严格拒绝未知键，草稿也检查格式。浏览器脚本只导入主题类型，文案与 YAML 解析器留在构建端。

`getAboutPage()` 把首页小节分为正文、独立入口和履历。`WorkList` 与 `BlogList` 用同一套排序结果切片，`CollectionLayout` 只在第一页渲染 `listBlocks()` 返回的图文。下载端点复用相同过滤。隐藏整组是布局选项，撤销已发布的条目必须改其 `draft`。

`pageSize` 默认为 12。第一页沿用栏目网址，`additionalPages()` 只生成额外的 `page/2/` 等路径。详情路由在生成路径时把已排序索引传给 `getEntryListPath()`，因此从第 N 页开新标签、刷新或禁用脚本仍可返回第 N 页。列表间普通翻页不启动轮盘。主画和跨主题导航仍能从分页进入其他世界。

## 扩展时保持兼容

- **经历、奖项与发表**优先使用首页小节。新展示形式在 `ProfileSection` 中分派，普通 Markdown 保留原生图片和附件处理。
- **研究分类**可利用 `kind` 和 `tags`。先在查询层基于已发布结果分组，再由列表页添加筛选界面。不要改动已有详情的 slug。
- **新增区块类型**先定义数据字段和可选值，再在内容查询层过滤、布局层分派、展示组件内实现。用已有区块可表达的内容无需新增组件。
- **新入口**集中改 `site.navigation`，同时检查布局、主题类型、导航尺寸、动效角度与测试。当前视觉与旋转逻辑针对三个入口，普通子页面可直接复用阅读布局。
- **新字段**尽量使用可选值或提供兼容默认值。同步修改字段定义、查询、模板、组件、测试与作者手册。避免让内容作者在 Markdown 里写样式或脚本。

## 导航和卡片

导航的每个链接都保留原生地址。指针和键盘预览只移动一块背景，`aria-current` 决定固定色条的位置，等待路由时用 `data-destination` 显示选择。主题笔触跟随当前页面，叶片、反应堆和法阵标识目的地。不要给导航另加逐帧脚本或独立的选中状态。

Work 和 Blog 使用 `.entry-list` 单列排版。首页使用可直接阅读的简介和小节。

| 页面 | 列表与卡片组件 | 内容和插画位置 | 详情箭头 |
| --- | --- | --- | --- |
| Home | `.profile`、`ProfileSection.astro` | 简介、成果和时间轴 | 简介原位展开，末行的 Interests 链接进入独立子页 |
| Work | `.research-grid`、`ResearchCard.astro` | 桌面左侧为装置，日期和状态跟随标题，窄栏自动换行 | 桌面右侧居中，手机右上 |
| Blog | `.blog-list`、`BlogEntry.astro` | 插画在左上 | 桌面右侧居中，手机右上 |

卡片的外层保持静止，标题链接通过伪元素覆盖整块区域。研究的附加链接放在更高的点击层，避免嵌套链接。新增装饰图时先更新 `src/lib/emblems.ts`，再在 `src/assets/marks/` 添加 SVG，文件名与字段值保持一致，同步修改写作手册。

### 卡片的短动作

`src/components/CardArt.astro` 只在构建时读取仓库内置的 SVG。每张卡用唯一的目录名为内部引用加前缀，保证同一页多幅重复插图都能独立绘制。不要把用户上传的文件或 Markdown 字符串传给 `set:html`。换插图时保留对应的分组类名，或同步更新样式和测试。

`card-motion.css` 用 `--lit` 表示详情主链接的悬停、键盘焦点和按下反馈，在允许动画时才将该状态交给 `--engaged`。首页树枝与各片叶子错开启动，研究插图由 `instrument-motion.css` 控制笔记本开盖、芯片分层和机械臂夹取，博客印记与页边笔迹配合 `relic-motion.css` 中的道具动作。移出时从当前进度反向恢复，转场期间停用卡片的悬停响应。没有每卡脚本、定时器和常驻动画。

保持装饰层 `pointer-events: none`。移动端保留普通点击，不模拟悬停。新增卡片时根据实际链接选择反馈方式。

- Work 和 Blog 的详情入口共用 `EntryTitle.astro` 和 `CardInlay.astro`。悬停或键盘聚焦主链接时，卡片标题和箭头变金，描边与插画按主题响应。箭头和插画不增加焦点或点击层。不要把标题或链接设为定位祖先，以免缩小整卡命中范围。
- Home 下方的普通小节只展示正文和插画，没有整块跳转或相应的箭头、金色标题及额外焦点。
- `.entry-link` 在主链接之外独立响应，GitHub、论文或代码的焦点与点击只作用于该链接。`prepareEntry()` 仅在确认动作期间监听同一标签页的资料改选，防止慢加载的站外链接被旧详情覆盖。

首页排版在 `profile.css`。藤蔓与插画反馈在 `profile-botany.css` 和 `nature-motion.css`，时间轴在 `experience-timeline.css`。首页展开与返回状态、联系按钮、触摸及滚动由 `profile-state`、`profile-contacts`、`profile-touch` 和 `profile-records` 处理。首页各组记录只跟随阅读位置。尺寸变化后缓存行中心与简表叶片坐标，滚动时每帧至多二分查找一次。阅读基准线位于视口高度的 58%，靠近页末时逐步补偿最后几行无法滚到基准线的距离。所有记录共用一个 `data-lit` 活动行，所属标题的插画跟随该行所在小节，悬停和触屏标题观察器都不介入选行。一个页面共用一组事件和一个尺寸观察器，换页时释放。时间线保留叶节，简表只移动一枚小叶与柔光，完整履历不启用行特效。

可选 `portrait` 由 `content-schemas.ts` 和构建前检查核对路径，`src/content.config.ts` 的本地图片加载器提供图片元数据，首页简介用 `ProfilePortrait.astro` 按视口和像素密度选择 240、432 或 576 像素宽的 WebP 缩略图，尺寸上限为原始宽度。可选的 `portraitAlt` 描述场景。竖图优先用 4∶5 构图，圆框选项具有更高优先级。默认展示无框缩略图，`PortraitLight.astro` 和 `portrait-light.css` 负责边缘笔触与姓名枝叶的联动。`portraitFrame` 可改用静态圆框并设置留白，`profile-portrait.css` 控制底色、边框与弹窗。`world-navigation.ts` 在三个入口预先注册 `profile-portrait.ts`，换入 Home 后通过事件委托打开原生弹窗，首次打开才加载原图。简介居首且桌面阅读栏足够宽时，`profile.css` 让照片位于姓名左侧，标题和联系方式共用相同缩进。窄栏或简介排在其他区块后时，照片与联系方式并排，正文始终占满阅读栏。

进入详情时，`prepareEntry()` 只对卡片主链接增加 185 ms 确认动作。Work 卡片锁合，Blog 印记展开。随后由浏览器按原链接加载详情。改选或离开页面时撤销待执行的动作。附加链接、修饰键点击、减少动态效果和无脚本访问均保留原先的导航行为。

## 手机布局与触控

- `foundation.css` 在主变量之后统一指定导航高度、主环圆心和半径、标题可用宽度。`visual.css` 安排正文，`WorldPortal` 复用主环坐标。不要在另一个样式文件中用同优先级的变量重新定位主画，构建后的加载顺序可能不同。宽度小于 701px 时通常上下排列。宽度 540 至 960px 且高度不超过 500px 时左右排列。旋转时只裁去导航条外的滑块余量，不能隐藏整页的横向溢出。
- 卡片以正文栏的实际宽度选择布局。窄栏按插画与日期、标题、摘要、资源的顺序阅读。主链接覆盖卡片，独立外链置于上层。触屏保留按下反馈，鼠标悬停效果须有能够悬停的精确指针。照片和插图查看器用独立的关闭区域。
- 文章目录保留原生 `details`。`article-reader.ts` 初始化后，手机目录才固定在阅读区顶部，随滚动显示当前章节。代码、公式和宽表在各自区域横滑。文章插图放大后可平移，转屏后关闭会重新定位到原图。
- `entry-activation.ts` 在确定即将进入详情后记录原入口。`entry-return.ts` 优先保留浏览器恢复的滚动位置。旋转后入口完全离开视口时才将其移回屏内。不支持 Navigation API 时，只有本标签页的列表与详情路径、同源来路、明确的返回点击都吻合，才接收一次位置记录。存储受限或来路不明时使用普通链接。
- `tests/browser/mobile-scene.mjs` 和 `mobile-cards.mjs` 检查横竖屏、命中区域和资源入口。`reading.mjs` 检查长文及看图，`return-position.mjs` 检查第二页、历史前进后退、旋转和降级。分页、长文和资源样例仅放在隔离构建。浏览器触控模拟与真机实测分别记录。

## 主画和转场契约

`src/lib/portrait.ts` 统一生成照片宽度、`sizes` 和 `srcset`。Work 与 Blog 只在 Home 显示简介且有照片时带上缩略图候选地址与边饰类型。打开它们不会下载 Home 的照片。真正选中 Home 时，`startPortrait` 与页面、样式和画作并行准备一张缩略图和边饰。`preparePortrait` 核对新文档，若部署时照片已换或旧页面缺少提示，则按新文档重新选图。失败时仍可进入首页。原图仅在主动打开时加载。

照片在桌面跨越姓名与正文两层。转场收拢和展开时，`world-motion.ts` 的 `sceneInsets` 将同一块可见舞台换算为两层各自的裁切范围，让照片和左侧叶影从第一帧起保持完整。滚动后只保留导航下方至视口底部的内容。照片在正常文档流内时沿用各层原有裁切。

`HeroFrame` 把常驻主画与可替换场景分开。路由先准备目标页面与图片，趁主画停在右侧时更新导航和场景。转动只发生在同一画板上，中点切换同一图片的图源和校准值。主环边光与阴影随圆移动，归位后不再改变主画的位置。

`WorldPortal` 在可替换场景内放置真实链接，与 `.hero-rotor` 共享主环的位置和尺寸。地址取自 `site.navigation` 的下一项，最后一项回首页。辅助名称包含目的地，画面不展示提示框。活动光迹按彩绘主环的 750 × 750 坐标描绘。更换原画时同时校准这些光迹。窄屏让标题与正文接收各自范围内的输入，主画在阅读区下方时不可穿透点击。

`portal.css` 以 `--awake` 同步主画、标题、左饰和背景。这个状态不会传给卡片。`heading-motion.css` 控制标题字面、分隔线和左饰。`scene-light.css` 将环境光放在正文和画板后方，以同一张纹理的明度遮罩提亮原笔触。离开或切页后这些光影随背景退出。

三个主题的详情页共享 `ReadingLayout.astro`。布局只渲染一次主标题，无日期和标签时隐藏整行元信息。导航随正文滚动，主题绘画不进入正文。阅读栏和纯色配色见[素材与字体](assets.md)。

页首 `.reading-back` 和页末 `.reading-end-link` 使用同一个原生返回地址。只有当上一条浏览记录确实是该列表时，普通点击才恢复上一页的滚动位置。直达、另开标签和修饰键点击保留浏览器默认行为。页末链接放在正文外，只有正文超出首屏才显示。`ResizeObserver` 在字体或图片改变正文高度时重算，另在窗口变化时检查可用高度。无脚本时两处链接均可用。打印会隐藏导航、返回链接和装饰。

点击主画时，205 ms 的点按反馈与资源准备并行，两者就绪后进入完整转场。顶栏和浏览器历史切换走快速节奏。键盘激活链接与点击同一链接的节奏一致。收拢时光迹淡出，旋转期间隐藏主画链接。抵达后，指针留在原位不会预览下一个世界。首次移动后恢复悬停。系统开启减少动态效果时跳过两套转场。

| 动作 | 顶栏导航 | 点击主画 |
| --- | ---: | ---: |
| 收拢旧内容 | 200 ms | 320 ms |
| 移入中央 | 190 ms | 300 ms |
| 圆心固定，加速转动并换画 | 250 ms | 380 ms |
| 回到右侧 | 200 ms | 320 ms |
| 文字和背景色同步展开 | 360 ms | 580 ms |
| 五段合计 | 1,200 ms | 1,900 ms |

上表不计资源加载、主画点按反馈、页面交换和浏览器调度。两种节奏共用 `src/scripts/world-timing.ts` 中的转轴轨迹。沿导航顺序循环时顺时针转 120°，反向逆时针。完整行程有 24° 持续转动，另 96° 集中在中央。在中央旋转段的中点换画。主画归位时光影与底纹立即出现，背景从实测主环边缘扩展，与文字使用同一时长、缓动和播放速率。调整时长后运行 `tests/world-timing.test.mjs`，再实测两种入口和改选。

### 资源与连续操作

- `prepareDestination` 只在确定导航目标后让步。另一栏纯空闲预热刚开始不超过 100 ms、仍有未完图片时才清除相应离屏请求。已加载图片、明确指向过的栏目和有较多传输进度的旧请求保留。旧解码完成时先比对缓存对象，再更新状态。重新选择相同完整网址只回到顶部，已有行程、分页、锚点变化和组合键保留正常导航。
- Work 场景刚交换时仍不可见，`world-transition.css` 暂缓卡片设备与边线的 SVG 排版。到主画换图时恢复，文字和链接始终在文档内。减少动效、直接访问和无脚本页面直接显示完整卡片。
- 固定顶栏下的正文链接给键盘滚动留出上边距。键盘打开内容后回到列表时，仅当浏览器丢失焦点、读者还没有另选入口，才恢复原卡片焦点。检查方式见 `tests/browser/visitors.mjs`。

- `world-art.ts` 定义 1344 与 960 两档主画及共用媒体条件。`HeroFrame` 的 `picture` 负责首次访问和无脚本选图。`world-resolution.ts` 把选定地址交给唯一的 `img` 再移除首屏 `source`，避免覆盖转动中的换画。`world-paint.ts` 和实际画板共用同一份当前地址表。窗口跨档时等待当前行程结束，再淘汰旧档缓存。纹理和遮罩始终同址。
- 首屏完成后利用空闲时间先准备主环下一站的图像，完成后预取它的页面和缺失样式，并安排反向图像。其余页面等到悬停或键盘聚焦时准备。三个主页面的顶栏与圆形入口由本站接管预取，避免与 Astro 默认预取叠加。详情页沿用原有机制。`world-prefetch.ts` 仅解析同源目标的文档头，复用浏览器缓存，不挂载目标组件或样式。成功后 60 秒内不重复预取该地址。
- 切回前台时下一次空闲仅复核已缓存的下一站主画，30 秒内避免重复唤醒。真实点击始终并行获取页面并复核当前主画与目标图层，就绪后才开始收拢。等待期间导航先标亮，原内容保持可读。后台、离线、省流、3G 或更慢、减少动效时跳过主动预热。主画失败时仍允许正常访问目标页。
- 收拢期间改选以最后一次为准，若新目标仍在加载，原内容会展开。重选当前页可撤回收拢。提交到交换页面之间的点击先排队，DOM 交换后再由新导航接收。在转动或展开期间改选，先让本轮加速归位并展开，再从顶栏进入新一轮。旋转时约用 100 ms 提速，完整转场最多加速到 1.75 倍，快速转场最多到 1.4 倍，连续点击不叠乘。改选仍遵守每帧 50 ms 的推进上限。
- 标签页隐藏时暂停动画，回到前台继续。轮盘每帧最多推进 50 ms，以限制长帧造成的跳位。开启减少动态效果时跳过轮盘。
- 详情页保留标准返回链接。浏览器能确认同一标签页里的上一项是同源的对应列表时，普通点击沿历史记录返回，交给浏览器还原滚动位置。直达、来源不明、组合键和无脚本访问都保留链接本身的行为。
