# 接手指南

本文件适用于整个仓库。网站由 Astro 静态生成，正式域名由 [分享设置](content/settings/share.md) 指定。日常写作、页面结构、美术与发布分层维护。启用随附的 Pages 工作流后，推送到 `main` 会触发公开部署。

## 阅读顺序

1. 先读本文件和 [README.md](README.md)，了解目前面向作者的操作和公开范围。检查所在目录是否为独立 Git 仓库，再用 `git status --short` 确认作者改动。新模板不附历史，未初始化时不要在上层仓库执行保存或发布。
2. 先查[当前验收记录](docs/acceptance.md)与[开发计划](docs/roadmap.md)。每个阶段作为一个整体开发和验收。小项按依赖推进，复用测试，完成整个阶段再请作者验收。新增、删除和修复保留本地 Git 记录。作者确认并要求继续后再进入下一阶段，公开发布单独授权。
3. 读 [docs/architecture.md](docs/architecture.md) 的目录与依赖表，确定要改的最小层。根据下表选读相关指南和源码，按从左到右的顺序。
4. 查看同类组件、模板或测试，再修改。若变更作者操作或目录约定，同步更新文档、模板与相应检查。
5. 按下方验收方法核对。交接时写清已改内容、实测结果、尚未验证的环境以及有没有发布。

| 任务 | 优先阅读 |
| --- | --- |
| 日常维护命令、版本与上传 | [维护手册](docs/maintenance.md) → [命令分层](docs/architecture.md#维护命令与测试) → `scripts/site.mjs` → `scripts/site/` 的 `entries`、`preview` 或 `release` → `tests/site-*.test.mjs` |
| 运行与扩展测试 | [测试指南](docs/testing.md) → [测试分组](docs/maintenance.md#预览与测试) → `scripts/site/checks.mjs` → `tests/browser/fixture.mjs`、`run.mjs` → `interaction.mjs`、`reading.mjs`、`performance.mjs` |
| 发布前清单与一页上手指南 | [快速开始](docs/quickstart.md) → [清单说明](docs/deployment.md#发布前清单) → `scripts/preflight.mjs` → `scripts/preflight/{snapshot,review,examples,html}.mjs` → `src/integrations/content-check.mjs` → `tests/preflight*.test.mjs` |
| 切换或修改演示、正式内容来源 | [来源设置](content/settings/sources.md) → `src/lib/content-sources.ts`、`astro.config.mjs` → `src/content.config.ts`、`src/integrations/content-check.mjs`、`src/integrations/attachments.mjs` → `tests/content-sources.test.mjs` |
| 新建、试读与隔离本机草稿 | [草稿指南](docs/writing.md#在本机试读草稿) → `scripts/new-entry.mjs`、`scripts/preview-drafts.mjs` → `src/integrations/draft-mode.mjs`、`content-check.mjs` → `src/content.config.ts`、`src/lib/draft-preview.ts`、`src/lib/content.ts` → `DraftPreview`、`DraftLabel` → `tests/draft-preview.test.mjs` |
| 写入或调整文章、研究、经历 | [写作手册](docs/writing.md) → `templates/<类型>/index.md` → 目标 `content/` 目录 |
| Work 和 Blog 的 Markdown 阅读 | [写作速查](docs/markdown.md) → [长文分层](docs/architecture.md#markdown-长文从写作到阅读) → `src/integrations/article-markdown.mjs`、`src/lib/article*.mjs` → `ArticleBody.astro`、`article.css`、`article-reader.ts` → [完整样文](tests/fixtures/reading/near-duplicates/index.md) |
| Home 简介与履历 | [写作手册](docs/writing.md) → `src/content.config.ts` → `src/lib/content.ts`、`src/lib/profile.ts` → `src/pages/index.astro`、`src/pages/about/` → `ProfileBiography`、`ProfileContacts`、`ProfilePortrait`、`profile-portrait.ts`、`ProfileSection`、`ExperienceTimeline` → `tests/publishing.test.mjs` |
| 分享文案、图片、网址和收录 | [作者指南](docs/sharing.md) → [分享分层](docs/architecture.md#分享与收录) → `content/settings/share.md` → `src/lib/{share-settings,sharing,share-images}.ts` → `SiteLayout.astro`、`src/preview/`、`src/pages/` 的索引与 `src/endpoints/` 的分享图路由 → `tests/sharing.test.mjs`、`tests/site-index.test.mjs` |
| 栏目名、按钮、区块排序 | `content/settings/*.md` → `src/lib/settings.ts` → `src/lib/site.ts` → `src/layouts/CollectionLayout.astro` → `tests/authoring.test.mjs` |
| 新字段、分类、分页、排序 | `src/lib/content-schemas.ts` → `src/integrations/content-check.mjs` → `src/content.config.ts` → `src/lib/content.ts` → `src/pages/` 的列表与详情 → 对应组件 → `tests/publishing.test.mjs` |
| 图片与文档下载 | [写作手册](docs/writing.md) → `astro.config.mjs` → `src/integrations/attachments.mjs` → `src/pages/downloads/[...file].ts` → `tests/attachments.test.mjs` |
| 新页面或首页新模块 | `src/lib/site.ts` → `src/layouts/` → 目标路由 → `src/components/` → 对应样式 |
| 修改美术、裁切和字体 | [docs/assets.md](docs/assets.md) → `world-art.ts` → `HeroFrame.astro` → `foundation.css` → `visual.css` 或 `entries.css`、`reading.css` |
| 手机首屏、阅读与返回 | [手机布局与触控](docs/architecture.md#手机布局与触控) → `foundation.css`、`visual.css`、`navigation.css` → `profile*.css`、`entries.css`、`research-card.css` 或 `article.css`、`article-reader.ts` → `entry-activation.ts`、`entry-return.ts`、`ReadingLayout.astro` → `tests/browser/` 的 `mobile-scene`、`mobile-cards`、`reading`、`return-position` |
| 卡片布局与动效 | `docs/architecture.md` → `ProfileSection.astro`、`ResearchCard.astro`、`BlogEntry.astro` → `EntryTitle.astro`、`CardArt.astro`、`CardInlay.astro` → `src/assets/marks/` → `entries.css`、`profile-botany.css`、`research-card.css`、`card-motion.css`、`nature-motion.css`、`instrument-motion.css`、`relic-motion.css` → `entry-activation.css` 与 `entry-activation.ts` |
| 右侧主画的悬停与点击 | `docs/assets.md` → `site.ts` → `HeroFrame.astro` → `WorldPortal.astro` → `visual.css`、`portal.css` → `world-portal.ts`、`world-navigation.ts` |
| 修改导航或转场 | [分层与时序](docs/architecture.md) → `SiteLayout.astro` → `WorldMark.astro` → `navigation.css` → `HeroFrame.astro` → `world-navigation.ts` → `world-paint.ts`、`world-prefetch.ts`、`world-resolution.ts` → `world-timing.ts` → `world-motion.ts` → `world-transition.css` |
| 修改构建或发布 | [部署与回退](docs/deployment.md) → `package.json` → `astro.config.mjs` → `scripts/build.mjs` → `scripts/verify-build.mjs` → `.github/workflows/pages.yml` |

## 修改边界

- Work 和 Blog 的正文只接受各条目内的 `index.md`。配图、附件各归同级 `figures/`、`files/`。不增加 HTML 或 Notebook 导入，不执行作者代码。保持扩展语法仅在这两类详情生效，阅读文案从 `content/settings/site.md` 的 `reading` 读取。
- 正式资料只写 `content/`，演示资料只写 `examples/`。先看 `content/settings/sources.md`，三个栏目分别选用 demo 或 real，列表附加图文与栏目同源。不要复制或合并两套记录。保持已发布的目录名稳定。不要补写未经作者提供的履历、成果或引用。公开仓库中的草稿也可被访问。
- 本机 `drafts/` 和 `.site-trash.local/` 不纳入版本管理。不要在常规检查、提交、打包或测试中读入作者的本机草稿。用独立临时副本生成测试数据。只允许回环地址上的专用开发服务显示草稿。保留 `draft: true` 和原来的栏目来源，不能靠改成公开状态来预览。
- 字段定义集中在 `src/lib/content-schemas.ts` 中，过滤与排序集中在查询层。正式构建还要在集合加载前排除草稿，避免 Astro 收集草稿图片。列表、详情和下载都使用同一组可见条目。完整演示版随附 Work 和 Blog 各三篇示例。空白版没有 `examples/`，禁止为通过测试而引入演示人物。正文配图使用 `figures/`，下载使用 `files/`。
- 页面只做路由与编排，组件接收明确的类型化参数。站内地址使用 `sitePath()` 或等价的部署前缀逻辑。公共模块和非显然的函数、属性接口补 JSDoc，说明输入、输出、行为约束或副作用。
- Home 的简介和联系方式直接展示。只有 `sample: false` 才使用真实资料链接。演示简介及履历均为虚构示例，保留标注和个人页的 noindex，真实资料由作者提供。
- 记录类型由 `display: list | timeline` 决定，不能新增按目录名判断的特例。普通小节使用 Markdown，`format: records` 按行解析。`placement: section` 只进入首页正文，`card` 同时进入首页、CV 和独立详情，`page` 只在简介末尾保留入口，内容仅在独立子页显示。详情地址沿用原目录名。示例和正式资料都不要写死在组件中。
- 调整预热或分页前先读 [性能对照](docs/performance.md)。根路径构建后可运行 `node tests/browser/measure.mjs` 单独采样。在相同网络和内容规模下比较首开、反向、改选以及每次最长帧间隔。内存压力、切换标签与真机唤醒分开记录。发布前的 `test performance` 只判断功能和资源约束，不按本机毫秒数放行。
- 修改底纹编码先看 `src/lib/world-art.ts` 和 `src/integrations/world-images.mjs`，核对原尺寸、遮罩和主画悬停，其他图片必须走默认编码。首页缩略图地址由 `src/lib/portrait.ts` 统一生成，`HeroFrame.astro` 只向另两处场景提供被选中的 Home 来源的缩略图提示。核对无图、隐藏简介、正式或演示来源、子路径、原图按需加载。首次访客路径和返回焦点见 `tests/browser/visitors.mjs`。
- 三页导航顺序、主画裁切和主题字体是现有设计约定。首页与详情页通过普通网址互通。保留键盘焦点、减少动效、无脚本导航、后退恢复和响应式阅读。
- 三个入口只有一个常驻的 `.hero-artboard`，内部使用同一个 `.hero-rotor` 和 `.hero-art`。替换 `.hero-scene` 时不得复制或搬移主画。对齐依据是实际彩绘主环。任何新动画均要检查重影、归位跳动和文字遮挡。
- 除简介和六个设置文件外，内容都要显式声明 `draft`。不允许把无效或漏填状态恢复为默认公开。模板、手册中的可复制示例和 `tests/authoring.test.mjs` 保持同步。测试用 `tests/fixtures/settings/` 保留稳定的英文场景，作者正常修改 `content/settings/` 不应导致测试报错。
- 卡片和详情共用 `work-resource.ts`。在 `content/blocks/{work,blog}/` 添加图文无需改组件。分页后的详情回链来自完整列表中的索引。分页样本至少验证末页不足一页、跨页返回、隐藏区块及其下载、站点前缀。
- `npm run build` 在临时目录完成构建和检查后替换 `dist/`。不能把未完成的临时产物传给 Pages。用一次无效草稿和一个缺失站内目标测试两类失败时的回退。
- `dist/`、`.astro/`、`node_modules/` 是生成物。不要手改或纳入版本库。依赖变更同步更新锁文件。不要上传私钥、访问令牌、私密草稿、缓存、截图或测试数据。
- 本地保存用 `npm run site -- save "说明" -- <路径...>`。上传分支与公开发布各需本次任务的明确授权。模拟可用 `push --dry-run` 或 `publish --dry-run`，不会授权或跳过真实上传前检查。实际上传要在干净工作区执行，核对分支、提交号及公开范围。改动后须重新验证，不能强制推送或覆盖他人提交。部署结果不明确时先用 `npm run site -- review-deploy <提交号>` 复查。

## 验收

维护命令、回收站、Git 操作和发布失败路径使用临时仓库与测试远端验证。不要移动作者的文件或为测试触发真实部署。新增 `tests/*.test.mjs` 须在 `scripts/site/checks.mjs` 的 `groups` 中登记一次。浏览器组使用隔离站和固定样文，新增用例通过共享 `check` 创建独立上下文。等待页面状态或可见元素，避免固定延时。

修改分享或收录时，用独立副本覆盖正式、演示、混合来源、空栏、草稿、分页及子路径。核对 `/share-preview/` 的文案、图片、来源、正式网址与收录原因，正式构建不能含预览页。检查真实页不会引用演示照片，撤下后不残留分享衍生图。页头、站点地图和 RSS 应遵守相同的收录限制。只报告本站生成结果，外部平台的抓取和缓存另行验证。

修改 Markdown 阅读时，用临时副本分别验证短文和[长文样例](tests/fixtures/reading/near-duplicates/index.md)，覆盖 Blog 与 Work。检查目录开关与定位、代码复制与静态结果、宽表格、图注与放大后焦点、附件、公式编号、脚注和文献往返。验证错误引用有明确提示，无公式的页面不请求 KaTeX 资源。样文和测试附件留在 `tests/fixtures/`，不加入正式或演示内容。

涉及发布范围时先运行 `npm run preflight`。对照的是本机保存的 `origin/main` 和当前工作区。看不到准确基线时说明限制，禁止悄悄改用 HEAD 或把未比较说成没有改动。`--initial` 只适合明确查看首次发布的完整列表。普通核验不读取私人草稿区，Git 跟踪情况只读索引。不要提交 `.astro/preflight.html` 或带作者资料的清单。完整测试与上传授权仍分别处理。

修改来源时，在同一工作区从演示切到空白、在临时副本仅新增一个正式 Work 项目，再切回演示。检查无示例照片、旧详情、同名附件串用或其他两栏变动。运行 `node --test tests/content-sources.test.mjs`。当桌面测试需要示例而当前来源已改为正式时，可用 `SITE_CONTENT=demo npm run dev` 临时覆盖，不能为测试修改作者设置。

使用 `.node-version` 指定的 Node 版本。首次或锁文件变化后执行 `npm ci`。按[维护手册](docs/maintenance.md#预览与测试)配置 Chrome 或 Chromium。开发中用 `npm run site -- test <分组>` 做针对性验证。阶段交付前执行 `npm run verify`，与 `npm run site -- test all` 等价，`npm test` 只跑 Node 测试。构建使用临时测试内容验证有条目时的行为，正式站点允许空列表。修改正文后确认新内容确实在预期页面出现，且没有误发草稿。

涉及草稿、素材和路由时，运行 `node --test tests/new-entry.test.mjs tests/draft-preview.test.mjs`。覆盖草稿预览切回普通预览、重新构建后撤回条目、同名冲突、附件与配图。检查正式产物中的文件名、原图、页面摘要及静态下载，不能只看列表。核对 `git check-ignore drafts/blog/probe/index.md`，不必创建该文件。

改动视觉或交互时，再打开 `npm run preview` 显示的地址。至少检查 1440 × 900 和 390 × 844、三个入口的六个切换方向、连续改选、键盘焦点和减少动效。详情页要能直接进入和刷新。涉及路径时用 `SITE_BASE=/preview npm run build` 复测，并恢复普通构建。具体故障定位见 [部署指南](docs/deployment.md)。

Work 和 Blog 的标题链接应覆盖整张卡。悬停和键盘聚焦主链接时，标题与箭头变金，插画按主题响应。分别用鼠标和键盘核对 GitHub、论文和代码等独立链接只点亮自身。用慢加载的外链验证快速改选时不会跳回详情。确认导航滑块、固定色条及键盘焦点行为一致。

Work、Blog 单列排版。桌面左侧只放装置，标题、状态与日期共享标题行，窄栏可换行。分别核对笔记本开盖、芯片分层、机械臂夹取。研究资源链接在列表与详情一致。博客道具保持独立动效。两页箭头在桌面右侧居中，手机右上。

检查首页简介的展开与收起及联系按钮。展开时，补充正文紧接简介，Show less 与 Interests 同排位于末段下方，藤蔓独占下一行。没有补充内容时应隐藏展开控件。确认 Home 无 View CV 入口，Interests 在展开和收起时都能打开，返回时恢复原来位置。兴趣详情不进入首页正文或履历。直接打开 `/about/` 可打印并能通过 Back to Home 返回。核对短说明、CV 长说明、每行经历的叶节、普通 Markdown 附件和草稿过滤。首页各组记录由 `src/scripts/profile-records.ts` 共用一个活动行。运行 `tests/profile-records.test.mjs`，核对上滚、下滚都能依次到达首尾行，任一时刻最多一行点亮。鼠标滑过行或标题不得改选，花朵和蝴蝶只随当前小节舒展。另检查展开简介、切页返回和减少动效。可选个人照只在首页简介显示，检查 4∶5 生活照、方图、无图及窄栏，正文首行不绕图。桌面简介居首时照片居左，悬停或键盘聚焦无框照片时，叶影、肩线、姓名下的藤蔓和新芽应依次响应。从 Work 经导航、从 Blog 经主画返回 Home，检查转场期间照片与叶影是否完整，模拟缩略图延迟时原页应保持可读。核对减少动效、打开原图、Esc 关闭与焦点恢复。圆框选项保持静态。直达与刷新小节详情也要可用。

大标题使用普通光标，悬停时保持静止。检查 `portal.css`、`heading-motion.css`、`scene-light.css` 的联动。悬停主画时仅标题、左饰、分隔线、底纹和光影响应，卡片独立，圆内不显示去向提示。右侧圆的点击区只覆盖彩绘主环，手机正文滚到圆上方时优先响应正文。点圆切换后保持鼠标不动，确认新画静止，再稍微移动鼠标检查预览。点击卡片后立即改选、后退或撤销时，不能有旧页面补跳。

调整选源后检查 1440×900 的 1× 和 2×、390×844 的 2× 和 3×，确认同一档位首屏和预热不会重复下载两套主画，转动中跨档等归位后再换。分别通过顶栏和主画进入同一目标页，核对快速与完整两套节奏。改选应加快剩余动作，保持圆心、画面和文字连续。转场回归时清空缓存，分别延迟首屏主画、目标底纹或主画、目标 HTML，再测试首次点击、连续改选与切到其他标签页后返回。确认没有先收成黑幕等待，也没有用整页跳转跳过转动。窄屏从末条进入详情，分别核对浏览器后退、页内返回与直达详情的行为。临时示例只放在独立测试副本。
