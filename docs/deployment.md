# 开发、发布与回退

只在电脑上使用时，按[上手指南](quickstart.md)即可。第一次上线，从[空模板](#从空模板开始)开始。已经有仓库时，直接看[日常发布](#发布)和[故障与回退](#故障与回退)。

## 从空模板开始

以下以新的 GitHub 个人主页仓库为例。**已有远端历史时请先[取得工作副本](#网页编辑与其他工作副本)**，跳过初始化。不要在别的 Git 仓库里再建一层。

### 准备公开内容

1. 安装 Node.js 24 和 Git。在含 `package.json` 的目录运行 `npm ci`。按[写作手册](writing.md)填好资料，移除练习内容。检查[来源设置](../content/settings/sources.md)的三栏都是 `real`。空模板不含 `examples/`。
2. 在[分享设置](../content/settings/share.md)把 `origin` 设为自己的正式域名，例如 `https://YOUR-USERNAME.github.io`，请替换用户名。同步修改全站和各栏的标题、简介与封面。空模板中的 `https://example.org` 仅供占位。需要收录和 Blog RSS 时，把顶层 `index: false` 改为 `index: true`。
3. 依次运行 `npm run site -- preview` 和 `npm run preflight -- --initial --html`，其中预览完成后按 `Ctrl+C` 停止再运行下一条。检查[分享预览](sharing.md)、页面内容和[首次清单](#发布前清单)。初次清单没有旧站基线，所有可见条目都列为新增。

### 只保存到本机

解压后的目录没有 Git 历史。以下操作只需在全新目录执行一次。先确认隐藏文件和 `.github/workflows/pages.yml` 都在。如果 Git 提示缺少作者信息，请在本仓库设置希望在提交记录中显示的姓名和邮箱。

```sh
git init -b main
git add -- .editorconfig .gitattributes .github .gitignore .node-version AGENTS.md README.md astro.config.mjs content docs licenses package-lock.json package.json public scripts src templates tests tsconfig.json
git status --short
git diff --cached --stat
```

若特意保留了演示资料，另用 `git add -- examples` 并重新核对。检查清单中所有源码、插图和附件，确认未含私人资料。`draft: true` 只隐藏网页，Git 中的文件和历史仍可公开。确认后运行 `git commit -m "建立个人主页"`。

### 离线预演

按[测试说明](maintenance.md#预览与测试)准备 Chrome 或 Chromium，运行 `npm run site -- publish --dry-run`。该命令在本机检查内容范围、执行完整测试并构建，不需要远端或 GitHub 登录。通过后可用 `npm run preview` 查看静态站。只想演练的读者到此即可停止。

### 第一次正式发布

1. 在 GitHub 新建一个空仓库，仓库名用自己的 `YOUR-USERNAME.github.io`。不要让 GitHub 预先生成 README、许可文件或忽略规则。确保仓库允许 Actions 运行。在 **Settings → Pages → Build and deployment** 选择 **GitHub Actions**。如果空仓库还没有这个选项，可在首次推送后完成设置，再到 **Actions** 重新运行对应的工作流。
2. 安装 GitHub CLI，使用 `gh auth login` 登录并为 Git 配置访问，再运行 `gh auth status`。从仓库页面复制 HTTPS 地址，用实际地址替换下方示例。以下命令只配置和检查本地远端地址。

```sh
git remote add origin https://github.com/YOUR-USERNAME/YOUR-USERNAME.github.io.git
git remote -v
npm run site -- status
```

3. **以下操作会上传仓库并发布网页。** 确认目标与内容无误后，运行 `npm run site -- publish`。该命令会再次检查，推送本地 `main`，再核对该版本的部署结果。完成后从仓库的 **Settings → Pages** 打开网址，检查首页、详情和下载。若推送已成功但部署未完成，请先查[故障与回退](#故障与回退)。

以上配置适用于根路径主页。若要部署在 `/仓库名/`，需同时为本地构建和 [Pages 工作流](../.github/workflows/pages.yml) 的构建环境设置 `SITE_BASE=/仓库名`，`origin` 仍只写域名。参见 [GitHub Pages 自定义工作流说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。

## 本地检查

1. 安装 Node.js 24，进入仓库根目录，执行 `npm ci`。完整验收还需要[准备 Chrome 或 Chromium](maintenance.md#预览与测试)。
2. 用 `npm run site -- preview` 核对可公开内容，试读草稿时用 [`npm run site -- preview --drafts`](writing.md#在本机试读草稿)。只有后者显示本机草稿和所选栏目中的未发布条目。两种预览都只需在本机打开。发布检查以第 4 步的静态版本为准。
3. 先看下方[发布前清单](#发布前清单)。修正问题后运行 `npm run verify` 或 `npm run site -- test all`，包括类型检查、Node 测试、生产构建和隔离站浏览器回归。项目还未添加研究、博客或首页小节时，Astro 可能提示集合为空，这是允许的初始状态。
4. `npm run preview` 查看正式构建。对照新内容检查标题、排序、正文图片、文件下载和返回链接。独立打开并刷新详情地址。若在后台启动，可用 `npx --no-install astro preview stop` 停止。
5. 若部署在子路径，在 macOS 或 Linux 使用 `SITE_BASE=/preview npm run build` 检查。部署在根路径时不设该变量。完成后重新执行 `npm run build` 恢复根路径版本。

`npm test` 只跑 Node 测试，在临时目录创建文章、项目与小节，覆盖草稿过滤、中文标题、本地图片、下载附件、重命名、同名保护与路径限制。测试不会把示例发布到正式站。`npm run build` 在同级临时目录生成网页、复制字体许可、检查入口和站内资源，全部通过后才替换 `dist/`。直接运行 `astro build` 不包含产物检查与回退。遇到错误先处理日志中最早的具体文件与行号。

## 发布前清单

在项目根目录运行 `npm run preflight -- --html`，打开终端最后给出的本机文件，可在浏览器中阅读或打印。再次运行会更新 `.astro/preflight.html`。这份报告包含稿件标题和路径，只用于本机核对，默认不提交，也不会进入网站。若终端显示本次对照未完成，请先修正文件或基线再运行，先前保存的清单可能已过期。

| 命令 | 适用情况 |
| --- | --- |
| `npm run preflight` | 仅在终端查看。默认用本机保存的 `origin/main` 对照当前工作区，不联网 |
| `npm run preflight -- --base HEAD --html` | 只看从最近一次本地提交到现在的变化。也可以把 `HEAD` 换成已知的上次发布提交号或标签 |
| `npm run preflight -- --initial --html` | 第一次发布、下载 ZIP 或没有历史记录。把所有当前可见条目列为新增，无法判断更新、撤下与旧网址 |
| `npm run --silent preflight -- --json` | 在终端输出结构化清单，便于本地工具读取。不要把输出自动提交到公开仓库 |

**先看基线和三栏来源。** 报告显示本机掌握的提交号，不查询线上状态。若公开站点已变化，请指定实际发布的本地提交。检查前取消 `SITE_CONTENT` 临时覆盖。清单比较当前磁盘文件，包括未提交、未暂存的修改。核对 `git diff --cached` 和待提交文件，防止遗漏只放在电脑上的图片或附件。

**核对四组内容。** 新增、更新和撤下按条目归属和目录名判定。替换同名配图或下载文件也会算更新。若原来公开的文章改为草稿，会同时列入撤下和仍为草稿。未选中的正式内容和隐藏的附加区块单列。清单只列 `content/`、`examples/` 里的草稿，不读取 `drafts/` 中的私人文件。若 Git 已跟踪该目录中的文件，清单会报错。请先备份，再核对暂存和提交历史。

**按优先级处理提示。**

- **必须修复**包括缺图、缺附件、无法访问的站内目标等。按文件名、行号或字段修正，重新运行。命令在有错误时返回 1。无法识别文件头或来源时停止对照，防止将读取失败误报为撤下。
- **将失效的网址**含撤回的详情页、下载、目录改名和减少的分页。想保留旧链接时恢复原目录名。确认撤下时同步改掉引用，清单不会自动添加重定向。
- **请核对**包括尚在展示的演示栏目、疑似样例文字、检索页链接、未引用或未加入 Git 的素材。保留演示是允许的。清单只识别已知示例和常见占位写法，真实资料需自行核对。

清单只比较内容、来源和已有设置，不评估样式和脚本改动，不联网验证外部链接，也不代替完整构建。正式推送和发布命令会重新运行完整验证。若绕开这些命令手动推送，请先自行运行 `npm run verify`。

## 演示版与正式版

默认预览和发布都按[来源设置](../content/settings/sources.md)读取。切换某一栏时将它设为 `real` 并提交设置文件。仅更新正式内容目录不会改变仍在显示 demo 的栏目。

带有 `examples/` 的版本可临时比较两套内容，分别执行 `npm run site -- preview --demo` 和 `npm run site -- preview --real`，按终端给出的地址访问。修改设置后重启。临时选项不改写设置文件。运行 `status`、模拟或正式上传前，清除临时设置的 `SITE_CONTENT`、`SITE_BASE` 和 `LOCAL_DRAFT_PREVIEW` 环境变量，确保本地验收和远端使用同一份选择。全空的正式版可能有空集合提醒，仍应正常生成三个主入口和 404。如果将演示目录提交到公开仓库，读者也能查看其中的源文件。

本机 `drafts/` 由 Git 默认忽略，正式构建不会读取该目录。正式与演示目录中的草稿仍会检查格式。即使误把草稿预览变量传给构建，构建也会在读取图片前排除草稿。撤回条目后要重新构建和部署，旧网站和公开提交历史不会因本地改动自动消失。

## 发布

[Pages 工作流](../.github/workflows/pages.yml) 在拉取请求中只做检查，推送至 `main` 或在主分支手动运行时才会发布。构建成功后只上传 `dist/`。源码中的草稿、开发脚本与测试文件仍然在公开 Git 仓库里，敏感资料不要提交。

### 在本机保存和发布

先用 `npm run site -- status` 核对分支、版本、变更和公开范围。以下示例只保存一篇博客。改过栏目来源时，将 `content/settings/sources.md` 追加到保存命令末尾。

```sh
npm run site -- save "新增第一篇笔记" -- content/blog/first-note
npm run site -- publish --dry-run
```

`--dry-run` 离线对照本机保存的 `origin/main`，展示差异，运行完整检查后停止。本机没有该基线时，维护命令会列出首次公开的全部范围。模拟也接受开发分支或尚未保存的改动。模拟不需要登录 GitHub，不能确认远端最新状态，也不会让下一次上传跳过检查。

| 目的 | 实际操作 |
| --- | --- |
| 上传开发分支 | 在非 `main` 分支运行 `npm run site -- push`，只上传到 `origin` 的同名分支。可先运行 `npm run site -- push --dry-run` |
| 更新公开网站 | 确认要发布的改动已进入本地 `main`。安装 GitHub CLI，用 `gh auth status` 确认已登录，必要时先运行 `gh auth login`。运行 `npm run site -- publish`，推送到 `origin/main` 后核对部署 |
| 复查部署 | 看到已推送但无法确认部署结果时，运行 `npm run site -- review-deploy <提交号>`，只查询该次提交，无需再次推送 |

真实上传要求工作区干净，`origin` 只有一个推送地址。使用 `publish` 时，该地址要指向 GitHub。上传前重新验证待传版本，失败时停止。若检查期间改动文件或切换了分支、提交或远端，请核对和保存后重试。部署核对针对 `main` 上同一提交的 `pages.yml` 运行和 `deploy` 作业。推送成功后仍可能部署失败，请查看仓库 **Actions** 里的对应提交，核对 `build`、`deploy` 和公开网址。

### 网页编辑与其他工作副本

- 直接使用 Git 推送或在 GitHub 网页提交会绕过本机维护命令，文件先到远端。建议网页编辑时新建分支并发起合并请求，等待检查通过再合入 `main`。合入后会触发正式部署。
- 已有远端仓库时，在该仓库的 **Code** 按钮下复制 HTTPS 地址，用 `git clone 仓库地址` 获取保留历史的工作副本。只复制需要修改的内容与设置，保留原历史。不要把 ZIP 最外层目录再嵌套进仓库。

## 故障与回退

| 现象 | 先检查 |
| --- | --- |
| 构建失败 | 日志中的 YAML 格式、日期、必填字段、文件名大小写和缺失的图片或文档 |
| 文章未显示 | 对应栏目是否为 `real`，是否已合并至主分支，是否误留 `draft: true`，目录下是否是 `index.md` |
| 本地正常，线上资源缺失 | 发布的是 `dist/`，站内 URL 是否使用部署前缀，文件名大小写是否完全相同 |
| 发布失败 | 仓库 **Actions** 中的 [Pages 工作流](../.github/workflows/pages.yml) 记录、Pages 来源、`github-pages` 环境授权和部署分支。修正后重新运行 |
| 切换后出现重影 | 检查画板节点是否被重复插入、主画是否被其他动画叠加、最后一帧是否与静止样式相符 |

**日常回退**　只撤下一篇时用 `npm run site -- unpublish blog first-note`。撤销一次错误提交时，在干净工作区用 `npm run site -- rollback <提交号>` 生成本地反向提交。它不会上传或改写远端历史。若遇到冲突，先用 `git status` 核对。需取消这次反向提交时可用 `git revert --abort`。检查通过后按上方流程另行发布。

**在本地演练一次回退**　先确认工作区干净。对 `content/` 中已纳入 Git 的练习文章做一处小改动，用[保存命令](maintenance.md#保存与发布)单独提交，记下它的提交号。运行 `npm run site -- rollback 提交号`，再运行 `git diff HEAD~2 HEAD`。在这两次提交之间没有其他变更时，输出应为空。用 `git log -2 --oneline` 可看到原改动与反向提交。这段演练不需要推送。
