# 网站维护手册

第一次使用请先读[一页上手指南](quickstart.md)。在仓库根目录安装依赖后，运行 `npm run site -- help` 查看帮助。仅写稿、预览和生成[首次清单](deployment.md#发布前清单)时无需 Git。下文的 `first-note` 是条目文件夹名，换成自己的短名。可用小写英文字母和数字，单词之间用单个连字符。

| 我想做什么 | 从哪里开始 | 会改变什么 |
| --- | --- | --- |
| 写新稿或导入旧稿 | [新建与编辑](#新建与编辑) | `drafts/`，留在本机 |
| 预览分享封面和收录状态 | [分享卡片与搜索收录](sharing.md) | `npm run site -- preview` 提供本机 `/share-preview/` |
| 试读或检查 | [预览与测试](#预览与测试) | 本机预览、测试和构建产物 |
| 转正、撤下、恢复或改名 | [管理条目](#管理条目) | 本地文件，发布后才影响网站 |
| 保存版本、上传或更新主页 | [保存与发布](#保存与发布) | `save` 只存本机，`push` 上传分支，`publish` 更新公开主页 |
| 撤销一次提交 | [回退](#回退) | 增加本地反向提交，保留历史 |

## 新建与编辑

```sh
npm run site -- new blog first-note --title "第一篇笔记" --date 2026-12-24
npm run site -- edit blog first-note
npm run site -- preview --real --drafts
```

编辑 `drafts/blog/first-note/index.md`，图片放同级 `figures/`，下载材料放 `files/`。按 [Markdown 速查](markdown.md)写正文。在终端给出的本机地址查看，结束时按 `Ctrl+C`。标题可以随时改，保留文件夹名就能保留网址。

- **已有 Markdown** 可直接用 `npm run site -- import blog ./notes/search.md --slug search-notes`。导入会复制文稿和同目录的 `figures/`、`files/`，请先检查两个目录里有没有无关材料。素材直接放在这两个目录中，不嵌套文件夹，不使用文件链接。原件不动。省略 `--slug` 时，`index.md` 取父目录名，其他文件取不含扩展名的文件名。纯正文会补模板，已有文件头的稿件导入后也按草稿处理。检查标题、日期和必填字段再试读。
- **找文件** 用 `npm run site -- list` 查看本机草稿、正式条目和回收站。加类型可缩小范围，如 `npm run site -- list work`。新建、导入和改名都要避开同栏已有的个人条目，包括回收站。演示库可以保留同名示例，试读这样的本机稿时用 `npm run site -- preview --real --drafts`。
- **指定编辑器** 用 `npm run site -- edit blog first-note --editor code`。可将 `code` 换为已安装的编辑器可执行文件，不要附带启动参数。省略时按 `VISUAL`、`EDITOR`、系统默认程序的顺序选第一个已设置的程序。若打开失败，可直接编辑 `index.md`。

| 类型 | 正式目录 | 使用说明 |
| --- | --- | --- |
| `blog`、`work` | `content/blog/`、`content/research/` | 文章和项目。`work` 也接受 `research`。新建时可省略 `--title` 和 `--date` |
| `section`、`records`、`experience`、`page`、`interests` | `content/about/sections/` | 普通小节、成果、经历、独立页、兴趣。共用目录，名字不能冲突 |
| `work-block`、`blog-block` | `content/blocks/work/`、`content/blocks/blog/` | 列表前后的附加图文 |

本机稿把表中的 `content/` 换成 `drafts/`。[首页简介](../content/about/index.md)和[栏目设置](../content/settings/)直接编辑。现有的 `npm run draft -- …` 仍在本机建稿。注意旧命令 `npm run new -- …` 直接写入 `content/`，新入口 `npm run site -- new …` 写入 `drafts/`。

## 预览与测试

想对照修改前后的转场速度时，先运行 `npm run build`，再运行 `node tests/browser/measure.mjs`。使用根路径构建，输出 12 组本机数据。只想检查功能可用 `npm run site -- test performance`。阅读和操作路径分别用 `npm run site -- test reading` 与 `npm run site -- test interaction`。计时不作为发布门槛。见[读懂转场数据](performance.md#615-复测方法)。

- `npm run site -- preview` 按[栏目来源](../content/settings/sources.md)显示可公开条目。`--real` 临时查看三栏正式内容，带 `examples/` 的版本还可用 `--demo` 看演示。都不改设置。
- `npm run site -- preview --real --drafts --port 4322` 同时试读正式目录中的草稿和本机稿件。`--drafts` 和 `--port` 都可单独使用。预览仅监听 `127.0.0.1`，普通预览默认端口 4321，草稿预览默认 4322。以终端输出的地址为准。
- `npm run preview` 查看最近一次成功构建的静态网站。它不会随编辑自动更新。若以后台模式启动，运行 `npx --no-install astro preview stop` 关闭。

运行 `npm run site -- test` 做完整检查，等同于 `npm run site -- test all` 和 `npm run verify`。只排查一项时，用表中命令一次选一组。`npm test` 只跑 Node 测试。

| 命令 | 检查重点 |
| --- | --- |
| `npm run site -- test content` | 当前内容、素材、来源、维护命令和发布清单 |
| `npm run site -- test build` | 类型检查、模板与草稿隔离、分享与索引、发布保护、构建和站内链接 |
| `npm run site -- test interaction` | 三个入口、减少动效、照片和详情返回 |
| `npm run site -- test reading` | 长文目录、代码复制、图片、公式和引用 |
| `npm run site -- test performance` | 主画选源、预取和重复下载。实际流畅度仍需在目标设备上查看 |

交互、阅读、性能三组和完整检查都要启动浏览器。它们使用临时站点和固定样文，不读取本机 `drafts/`。需要 Chrome 或 Chromium。找不到时，可设置环境变量 `CHROME_PATH` 为浏览器可执行文件的完整路径，或在仓库根目录运行 `npx playwright-core install chromium --only-shell` 安装测试所需的无界面浏览器。

## 管理条目

以下各行是独立操作，任选需要的一行。**转正只改本地文件。** 不会自动切换来源、保存到 Git 或上传。新栏目第一次上线还要在[来源设置](../content/settings/sources.md)中把对应栏改成 `real`。

| 操作 | 命令 | 结果 |
| --- | --- | --- |
| 转正 | `npm run site -- promote blog first-note --confirm first-note` | 整个条目移入 `content/blog/` 并设为 `draft: false` |
| 撤下 | `npm run site -- unpublish blog first-note` | 正式目录内改为 `draft: true`，保留文件 |
| 改网址 | `npm run site -- rename blog first-note search-notes --confirm first-note` | 改文件夹名。原链接可能失效，请同步检查文内链接和附件 |
| 移到回收站 | `npm run site -- delete blog first-note` | 条目移到本机 `.site-trash.local/`，可恢复 |
| 恢复 | `npm run site -- restore blog first-note` | 回收站条目放回原位置，或恢复已撤下的条目。若会重新公开，再加 `--confirm first-note` |

改名、转正和重新公开前，可先省略 `--confirm` 阅读影响。确认参数填原名称。**永久删除仅对回收站里的条目有效**，命令为 `npm run site -- delete blog first-note --permanent --confirm first-note`。操作前单独备份。本机草稿和回收站都不由 Git 备份。

## 保存与发布

在带 Git 历史的仓库中操作。全新 ZIP 先按[首次保存指南](deployment.md#从空模板开始)初始化。已有远端仓库时先[取得工作副本](deployment.md#网页编辑与其他工作副本)。以下示例中的 `--` 用来分隔说明和路径，不能省略。

1. `npm run site -- status` 查看变更和公开范围。需要逐条核对内容与旧网址时，用 `npm run preflight -- --html` 生成并打开[发布前清单](deployment.md#发布前清单)。
2. `npm run site -- save "新增第一篇笔记" -- content/blog/first-note content/settings/sources.md` 只将指定路径保存为本地 Git 提交。若未改来源设置，省略最后一个路径。检查提交中包含了文章引用的图片和附件。改过全站分享卡片时，把 `content/settings/share.md` 和对应的 `content/settings/figures/` 里的新图也列入保存路径。改名时同时列出旧目录和新目录。
3. 先模拟并查看差异和完整检查结果。模拟允许有未保存的改动，也可在开发分支预演正式发布。实际上传时按当前分支选对应命令。

| 当前分支 | 只做本地模拟 | 实际上传 |
| --- | --- | --- |
| 开发分支 | `npm run site -- push --dry-run` | `npm run site -- push` 将当前分支推到 `origin` 的同名分支，不部署主页 |
| 本地 `main` | `npm run site -- publish --dry-run` | `npm run site -- publish` 推到 `origin/main`，并核对 GitHub Actions 部署 |

模拟离线对照本机的 `origin/main`。没有该基线时会列出首次公开范围。模拟无需登录 GitHub，不上传文件。实际上传要求工作区干净，并会重新验证待上传的版本。检查后若改动文件，先保存新版本再重测。未建立 `origin/main` 时，单独生成清单请用 `npm run preflight -- --initial --html`。

正式发布前请安装 GitHub CLI 并用 `gh auth status` 确认已登录。若已推送但部署结果暂时未知，运行 `npm run site -- review-deploy <提交号>` 复查该次部署，无需重复推送。开发分支的成果要进入主站，需先合入 `main`。[发布、网页编辑和故障处理](deployment.md#发布)

**公开仓库的分支、文件和历史都可能被他人看到**，包括 `draft: true` 的条目。请勿提交私人材料。网页上撤下内容不会清除 Git 历史。

## 回退

只想撤下一篇时优先用 `unpublish`。需要撤销整次提交时，先用 `git log --oneline` 查看记录，在干净工作区运行 `npm run site -- rollback <提交号>`，将 `<提交号>` 换为完整或唯一的短提交号。目标提交应在当前分支历史中。命令会生成一笔本地反向提交。检查结果后，按上面的流程另行上传。

新条目的两个素材目录各有一个空的 `.gitkeep`。保存时选中整个条目目录，换电脑和回退时才能一起还原目录结构。撤回旧条目时，命令只尝试移除这次被撤回正文所在的空素材目录和空条目目录。已有文件和目录链接会保留。回退后按[测试与回退指南](testing.md#发布与回退演练)检查页面和附件。
