# 目录与分层

页面读取经过校验和筛选的内容，交由布局和组件渲染。视觉和动效依赖稳定的页面结构。文章、研究与个人简介可以单独更新。

## 找到改动位置

| 目录或文件 | 职责 | 约定 |
| --- | --- | --- |
| `content/about/` | 简介与首页小节 | `index.md` 是简介。`sections/<slug>/index.md` 是独立小节 |
| `content/research/`、`content/blog/` | 研究与文章 | 每个 `<slug>/index.md` 同时驱动列表和详情 |
| 条目下的 `figures/`、`files/` | 图片与下载材料 | 路径以各自的 Markdown 为起点。空目录中的 `.gitkeep` 用于保留入口 |
| `templates/` | 博客、研究和首页小节模板 | 网页复制与创建命令共用，默认草稿 |
| `src/content.config.ts` | 文件发现与字段校验 | 目录名生成条目标识，必填字段在这里定义 |
| `src/lib/` | 公共配置、查询与地址 | `site.ts` 定义导航与主题标识，`content.ts` 处理公开范围、排序、日期，`paths.ts` 统一部署前缀 |
| `src/pages/` | 首页、404 和内容路由 | `blog/`、`research/` 的 `index.astro` 管列表，`[slug].astro` 生成详情。`downloads/` 生成下载地址 |
| `src/layouts/` | 全站文档和阅读框架 | `SiteLayout` 管导航、页面信息和主题。`ReadingLayout` 管返回链接、标题、元数据及正文列 |
| `src/components/` | 可复用展示 | `HeroFrame` 放主画与场景，`AboutSections`、`ResearchCard`、`BlogEntry` 渲染各页内容 |
| `src/styles/` | 视觉系统 | `foundation` 管色彩、字体、布局变量，`visual` 管导航与首屏，`entries` 管列表，`reading` 管阅读，`world-transition` 管转场层次 |
| `src/scripts/` | 浏览器行为 | `world-navigation` 负责路由、预解码和取消，`world-motion` 负责时间、几何和各段运动 |
| `src/integrations/` | Astro 构建扩展 | 识别正文实际引用的附件，生成下载清单。开发环境沿用同样的下载路径 |
| `src/assets/fonts/`、`licenses/fonts/` | 字体源文件、来源和授权 | 字体由 Astro 打包，许可随构建复制 |
| `public/assets/` | 已验收的站点美术 | 三张 WebP 主画、三张纹理、SVG 左饰与分隔线、光影和分隔线样式。这里的文件会原样公开 |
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
4. 首页简介直接公开，`getAboutPage()` 对其余小节过滤草稿并排序。没有小节时不渲染额外的阅读区。

## 扩展时保持兼容

- **经历、奖项与发表**优先使用首页小节。需要时间线时给小节增设可选字段，在 `AboutSections` 中选择新的展示组件，旧 Markdown 仍走普通正文。
- **研究分类**可利用 `kind` 和 `tags`。先在查询层基于已发布结果分组，再由列表页添加筛选界面。不要改动已有详情的 slug。
- **博客分页**从 `listBlog()` 的稳定排序结果切片。详情和附件仍使用全集，继续保留 `/blog/` 第一页和已分享的文章网址。
- **新入口**集中改 `site.navigation`，同时检查布局、主题类型、导航尺寸、动效角度与测试。当前视觉与旋转逻辑针对三个入口，普通子页面可直接复用阅读布局。
- **新字段**尽量使用可选值或提供兼容默认值。同步修改字段定义、查询、模板、组件、测试与作者手册。避免让内容作者在 Markdown 里写样式或脚本。

## 主画和转场契约

`HeroFrame` 把常驻主画与可替换场景分开。路由先准备目标页面与图片，趁主画停在右侧时更新导航和场景。转动只发生在同一画板上，中点切换同一图片的图源和校准值。主环边光与阴影随圆移动，归位后不再改变主画的位置。

| 动作 | 参数 | 时长 |
| --- | --- | ---: |
| 收拢旧内容 | `gatherTime` | 320 ms |
| 移入中央 | `pullTime` | 300 ms |
| 圆心固定，加速转动并换画 | `shiftTime` | 380 ms |
| 回到右侧 | `returnTime` | 320 ms |
| 文字和背景色同步展开 | `revealTime` | 580 ms |

五段合计 1.9 秒，另有资源准备时间。沿导航顺序循环时顺时针转 120°，反向逆时针。主画归位时光影与底纹立即出现，背景从实测主环的边缘扩展。完整行程有 24° 持续转动，另 96° 集中在中央。参数在 `src/scripts/world-motion.ts` 顶部。

收拢时改选会改变目的地，转动时改选等当前展开后出发，重选当前页会取消排队的切换。开启减少动态效果时跳过自定义转场。详情页沿用普通链接。
