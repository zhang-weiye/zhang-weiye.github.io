# 目录与分层

页面读取经过校验和筛选的内容，交由布局和组件渲染。视觉和动效依赖稳定的页面结构。文章、研究与个人简介可以单独更新。

## 找到改动位置

| 目录或文件 | 职责 | 约定 |
| --- | --- | --- |
| `content/about/` | 简介、联系方式和首页小节 | `placement` 控制是否纳入履历，`format` 区分普通 Markdown 和按行填写的记录 |
| `content/research/`、`content/blog/` | 研究与文章 | 每个 `<slug>/index.md` 同时驱动列表和详情 |
| 条目下的 `figures/`、`files/` | 图片与下载材料 | 路径以各自的 Markdown 为起点。空目录中的 `.gitkeep` 用于保留入口 |
| `templates/` | 博客、研究和首页小节模板 | 网页复制与创建命令共用，默认草稿 |
| `src/content.config.ts` | 文件发现与字段校验 | 目录名生成条目标识，必填字段在这里定义 |
| `src/lib/` | 公共配置、查询与地址 | `site.ts` 定义导航与主题标识，`content.ts` 处理公开范围、排序、日期，`paths.ts` 统一部署前缀，`world-art.ts` 生成网页用图和地址表，`emblems.ts` 定义卡片插图选项和默认选择 |
| `src/pages/` | 首页、404 和内容路由 | `index.astro` 组织 Home，`about/[...slug].astro` 生成 CV 和小节详情。`blog/`、`research/` 的 `index.astro` 管列表，`[slug].astro` 生成详情。`downloads/` 生成下载地址 |
| `src/layouts/` | 全站文档和阅读框架 | `SiteLayout` 管导航、页面信息和主题。`ReadingLayout` 管返回链接、标题、元数据及正文列 |
| `src/components/` | 可复用展示 | `WorldMark` 绘制导航徽记，`CardArt` 放入插画，`EntryTitle` 提供详情链接和主题箭头，`CardInlay` 绘制可进入详情的卡片边缘，`HeroFrame` 放主画与场景，`ProfileBiography`、`ProfileSection`、`ResearchCard`、`BlogEntry` 渲染各页内容 |
| `src/styles/` | 视觉系统 | `foundation` 管色彩、字体和布局变量，`visual` 管首屏，`navigation` 管导航，`heading-motion` 管标题联动，`portal` 管主画交互，`entries` 管单列列表及研究与博客的卡片排版，`profile` 管个人资料，`research-card` 与 `research-resources` 管研究项目与链接，`card-motion` 管卡片共用反馈，`nature-motion`、`instrument-motion` 和 `relic-motion` 管各主题插画，`entry-activation` 管点击确认，`reading` 管阅读，`world-transition` 管转场层次 |
| `src/scripts/` | 浏览器行为 | `world-navigation` 负责路由、改选和取消，`world-paint` 负责图片预取和解码，`world-timing` 定义节奏和空间轨迹，`world-motion` 执行转场，`world-portal` 负责点击主画时的反馈，`entry-activation` 负责进入详情前的确认动作 |
| `src/integrations/` | Astro 构建扩展 | 识别正文实际引用的附件，生成下载清单。开发环境沿用同样的下载路径 |
| `src/assets/fonts/`、`licenses/fonts/` | 字体源文件、来源和授权 | 字体由 Astro 打包，许可随构建复制 |
| `src/assets/artwork/` | 绘画原件 | 三张 WebP 主画和三张 PNG 纹理，构建时由 Astro 导出用于网页的版本 |
| `src/assets/nav/`、`panels/`、`marks/` | 轻量 SVG | 导航笔触和卡片底板由 CSS 引用。条目插图和首页枝叶作为局部 SVG 嵌入 |
| `public/assets/` | 静态装饰和光影 | SVG 左饰与分隔线、光影和分隔线样式。这里的文件会原样公开 |
| `scripts/` | 本地与持续集成工具 | `new-entry.mjs` 创建草稿，`verify-build.mjs` 归档字体许可并核对生成结果 |
| `tests/` | 自动化回归 | 创建命令、附件边界、使用临时文章的子路径构建与修改测试 |
| `docs/` | 作者和维护手册 | 内容格式、架构、视觉约定、部署和回退 |
| `.github/workflows/` | GitHub Actions | 检查改动，主分支产物通过 Pages 发布 |
| 根目录配置 | 工具与版本 | `.node-version`、`package.json` 和锁文件固定环境，`astro.config.mjs` 配置构建，`tsconfig.json` 开启严格检查，`.editorconfig` 约定格式 |
| 生成目录 | 本地缓存与产物 | `node_modules/` 安装依赖，`.astro/` 保存构建类型，`dist/` 为可部署网站，均忽略提交 |

## 一篇文章怎样成为网页

1. 作者把 Markdown 放入 `content/blog/<slug>/index.md`。配置文件校验日期和标题，目录名决定网址。
2. `listBlog()` 过滤草稿后按日期排序。列表把每条内容交给 `BlogEntry`，详情路由用同一查询生成 `/blog/<slug>/`。研究页采用相同方式。
3. Astro 原生处理本地配图。附件扩展只登记正文链接里属于本条目 `files/` 的文档，下载路由从已发布集合中读取清单，输出到 `/downloads/<内容相对目录>/<文件名>`。新增格式时同步修改扩展里的白名单、测试和写作指南。
4. `getAboutPage()` 筛选并排序公开小节。首页的 `ProfileBiography` 在 Astro 完成 Markdown 和附件渲染后，按第一条水平线分为正文和展开部分。`ProfileContacts` 依据 `sample` 选择演示按钮或真实链接。
5. `ProfileSection` 直接渲染普通 Markdown。`format: records` 使用 `src/lib/profile.ts` 解析行记录，由 `ProfileRecords` 展示。首页的 `experience` 使用 `ExperienceTimeline`，每段经历配一个叶节。
6. `/about/` 使用姓名、身份和所有 `placement: card` 的公开小节生成可打印履历。这些小节还生成 `/about/<slug>/`，使用完整说明。普通 `placement: section` 只出现在首页。

## 扩展时保持兼容

- **经历、奖项与发表**优先使用首页小节。新展示形式在 `ProfileSection` 中分派，普通 Markdown 保留原生图片和附件处理。
- **研究分类**可利用 `kind` 和 `tags`。先在查询层基于已发布结果分组，再由列表页添加筛选界面。不要改动已有详情的 slug。
- **博客分页**从 `listBlog()` 的稳定排序结果切片。详情和附件仍使用全集，继续保留 `/blog/` 第一页和已分享的文章网址。
- **新入口**集中改 `site.navigation`，同时检查布局、主题类型、导航尺寸、动效角度与测试。当前视觉与旋转逻辑针对三个入口，普通子页面可直接复用阅读布局。
- **新字段**尽量使用可选值或提供兼容默认值。同步修改字段定义、查询、模板、组件、测试与作者手册。避免让内容作者在 Markdown 里写样式或脚本。

## 导航和卡片

导航的每个链接都保留原生地址。指针和键盘预览只移动一块背景，`aria-current` 决定固定色条的位置，等待路由时用 `data-destination` 显示选择。主题笔触跟随当前页面，叶片、反应堆和法阵标识目的地。不要给导航另加逐帧脚本或独立的选中状态。

Research 和 Blog 使用 `.entry-list` 单列排版。首页使用可直接阅读的简介和小节。

| 页面 | 列表与卡片组件 | 内容和插画位置 | 详情箭头 |
| --- | --- | --- | --- |
| Home | `.profile`、`ProfileSection.astro` | 简介、成果和时间轴 | 简介下方的 View CV |
| Research | `.research-grid`、`ResearchCard.astro` | 装置与日期在桌面左侧，手机顶部 | 桌面右侧居中，手机右上 |
| Blog | `.blog-list`、`BlogEntry.astro` | 插画在左上 | 桌面右侧居中，手机右上 |

卡片的外层保持静止，标题链接通过伪元素覆盖整块区域。研究的附加链接放在更高的点击层，避免嵌套链接。新增装饰图时先更新 `src/lib/emblems.ts`，再在 `src/assets/marks/` 添加 SVG，文件名与字段值保持一致，同步修改写作手册。

### 卡片的短动作

`src/components/CardArt.astro` 只在构建时读取仓库内置的 SVG。每张卡用唯一的目录名为内部引用加前缀，保证同一页多幅重复插图都能独立绘制。不要把用户上传的文件或 Markdown 字符串传给 `set:html`。换插图时保留对应的分组类名，或同步更新样式和测试。

`card-motion.css` 用 `--lit` 表示详情主链接的悬停、键盘焦点和按下反馈，在允许动画时才将该状态交给 `--engaged`。首页树枝与各片叶子错开启动，研究插图由 `instrument-motion.css` 控制笔记本开盖、芯片分层和机械臂夹取，博客印记与页边笔迹配合 `relic-motion.css` 中的道具动作。移出时从当前进度反向恢复，转场期间停用卡片的悬停响应。没有每卡脚本、定时器和常驻动画。

保持装饰层 `pointer-events: none`。移动端保留普通点击，不模拟悬停。新增卡片时根据实际链接选择反馈方式。

- Home、Research 和 Blog 的详情入口共用 `EntryTitle.astro` 和 `CardInlay.astro`。悬停或键盘聚焦主链接时，卡片标题和箭头变金，描边与插画按主题响应。箭头和插画不增加焦点或点击层。不要把标题或链接设为定位祖先，以免缩小整卡命中范围。
- Home 下方的普通小节只展示正文和插画，没有整块跳转或相应的箭头、金色标题及额外焦点。
- `.entry-link` 在主链接之外独立响应，GitHub、论文或代码的焦点与点击只作用于该链接。`prepareEntry()` 仅在确认动作期间监听同一标签页的资料改选，防止慢加载的站外链接被旧详情覆盖。

首页排版在 `profile.css`。藤蔓与插画反馈在 `profile-botany.css` 和 `nature-motion.css`，时间轴在 `experience-timeline.css`。首页展开与返回状态、联系按钮、触摸及滚动由 `profile-state`、`profile-contacts`、`profile-touch` 和 `experience-timeline` 处理。

进入详情时，`prepareEntry()` 只对卡片主链接增加 185 ms 确认动作。首页叶梢点亮，研究卡片锁合，博客印记展开。随后由浏览器按原链接加载详情。改选或离开页面时撤销待执行的动作。附加链接、修饰键点击、减少动态效果和无脚本访问均保留原先的导航行为。

## 主画和转场契约

`HeroFrame` 把常驻主画与可替换场景分开。路由先准备目标页面与图片，趁主画停在右侧时更新导航和场景。转动只发生在同一画板上，中点切换同一图片的图源和校准值。主环边光与阴影随圆移动，归位后不再改变主画的位置。

`WorldPortal` 在可替换场景内放置真实链接，与 `.hero-rotor` 共享主环的位置和尺寸。地址取自 `site.navigation` 的下一项，最后一项回首页。辅助名称包含目的地，画面不展示提示框。活动光迹按彩绘主环的 750 × 750 坐标描绘。更换原画时同时校准这些光迹。窄屏让标题与正文接收各自范围内的输入，主画在阅读区下方时不可穿透点击。

`portal.css` 以 `--awake` 同步主画、标题、左饰和背景。这个状态不会传给卡片。`heading-motion.css` 控制标题字面、分隔线和左饰。`scene-light.css` 将环境光放在正文和画板后方，以同一张纹理的明度遮罩提亮原笔触。离开或切页后这些光影随背景退出。三个主题的详情页只用一份阅读布局。Home 的页头只渲染标题，卡面插画、描边及摘要不进入正文。详情页的 `.reading-back` 复用导航的 `--world-brush`，沿用原生链接与历史返回。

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

- 主画板携带 `data-world-art`，每个主题依次提供主画、纹理、左饰。首屏加载后在空闲时间逐组准备其他主题，省流、极慢网络和减少动态效果模式不主动预热。点击时并行获取页面和图片，在当前主画与目标图层就绪后才收拢。等待期间导航先标亮，原内容保持可读。主画加载失败时仍允许正常访问目标页。
- 收拢期间改选以最后一次为准，若新目标仍在加载，原内容会展开。重选当前页可撤回收拢。提交到交换页面之间的点击先排队，DOM 交换后再由新导航接收。在转动或展开期间改选，先让本轮加速归位并展开，再从顶栏进入新一轮。旋转时约用 100 ms 提速，完整转场最多加速到 1.75 倍，快速转场最多到 1.4 倍，连续点击不叠乘。改选仍遵守每帧 50 ms 的推进上限。
- 标签页隐藏时暂停动画，回到前台继续。轮盘每帧最多推进 50 ms，以限制长帧造成的跳位。开启减少动态效果时跳过轮盘。
- 详情页保留标准返回链接。浏览器能确认同一标签页里的上一项是同源的对应列表时，普通点击沿历史记录返回，交给浏览器还原滚动位置。直达、来源不明、组合键和无脚本访问都保留链接本身的行为。
