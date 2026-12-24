# 从原站维护两份模板

仅模板维护者需要这页。日常更新个人主页请看[上手指南](quickstart.md)与[维护手册](maintenance.md)。原站照片、履历、域名和旧站回退地址不随模板分发。两个版本都能在没有原仓库的情况下独立使用。

## 生成可核验的目录

先确认本地分支和提交，检查 `git status --short`。发布工具读取当前已提交的版本，正在编辑的文件不会被带出。在原仓库用 Node.js 24 安装锁定依赖。以下命令不上传、不打标签、不生成压缩包。将示例目录名替换成一个尚不存在的同级目录。

```sh
npm ci
node --test tools/template/prepare.test.mjs
node tools/template/prepare.mjs ../review-7
node tools/template/prepare.mjs --check ../review-7
```

| 目录 | 启动内容 | 使用场景 |
| --- | --- | --- |
| `blank/` | 三栏都从 `content/` 读取。简介和列表留空，未放入示例人物或示例库 | 从零建一个个人站点 |
| `demo/` | 三栏先从 `examples/` 读取。虚构简介、三份小节、三个项目、三篇文章，配窗边阅读插画 | 对照卡片、动效、排版和文件写法。可将三栏逐项改为 real |

两个版本的正式内容区完全独立。三界画作、排版、九种写作模板、维护命令、浏览器用例和 Pages 工作流保持一致。均使用 `https://example.org` 占位且默认不收录。分享预览跟随选中的来源，演示版会使用插画。使用者准备公开时自行更改域名、收录开关和内容。原站继续使用自己的设置与生活照。

## 哪些文件可进入模板

- [公共文件清单](../tools/template/files.txt)逐项指定源码、主题素材、脚本、测试、文档和配置。不要递归打包原站。新增必要文件时先检查内容，再逐项登记。`tests/fixtures/` 是隔离测试数据，里面的 `portrait.png` 是几何色块。
- [默认内容与设置](../tools/template/defaults/)独立维护，不读取原站 `content/`。默认简介、设置、空目录与验收记录都从这里和固定目录表生成。若增加字段，同步调整默认值、校验和文档。
- [演示校验表](../tools/template/examples.sha256)只允许十份经审核的 Markdown。修改示例后先检查是否含真实姓名、照片、账号或新附件，再更新对应摘要并提交。请勿批量放行整个示例库。插画来自[独立矢量源](../tools/template/reading-window.svg)，导出时转成 PNG 并改写演示简介的配图和替代文字。作者原照片、两份未启用的列表介绍和其他素材不在读取清单。
- [生成工具](../tools/template/prepare.mjs)只读本地 Git 普通文件对象。它拒绝已知私密路径和原件指纹，检查常见凭据特征、原站标识与示例状态。`--check` 将目录与重新生成的每份文件逐字节对照，额外路径、链接或缺失文件都会失败。显示的 SHA-256 是排序后文件摘要清单的指纹。更换平台或图像编码器后要重新比对插画。自动检查不能判断任意自由文本和图片是否经过授权，仍要人工审阅新增项。

## 从候选到正式版

1. 保留一份未打开的候选目录。把两份源码复制到各自独立的临时目录，包含隐藏文件。在副本内运行 `npm ci`、`npm run preflight -- --initial` 和 `npm run verify`。开发、测试与静态预览产生的目录只留在副本中。
2. 另取空白副本，用[上手指南](quickstart.md)写入三条样文。按[测试与回退](testing.md)保存版本、模拟发布、创建反向提交并重建。确认无真实远端写入、正文只改内容目录、回退后原页面和下载地址恢复。原站在干净提交上单独执行 `npm run site -- publish --dry-run`。
3. 在[验收记录](acceptance.md)记下 Git 版本、清单指纹、验证结果和局限。**作者确认通过 7.0 后**，再为核准版本建立本地标签、分别生成保留隐藏文件的归档。将两份归档重新解压到空目录，运行同一份 `--check` 复核，另记归档文件自身的 SHA-256。生成归档、推送代码与上线分别决定。

## 原站专用入口与迁移记录

[个人主页](https://zhang-weiye.github.io/) · [个人仓库](https://github.com/zhang-weiye/zhang-weiye.github.io) · [部署记录](https://github.com/zhang-weiye/zhang-weiye.github.io/actions/workflows/pages.yml) · [履历页](https://zhang-weiye.github.io/about/)

下列分支来自旧站迁移记录，本次离线演练未查询其远端状态。

**退回迁移前的旧站**。旧源码保留在 [archive/al-folio-source-5d87688](https://github.com/zhang-weiye/zhang-weiye.github.io/tree/archive/al-folio-source-5d87688)，旧发布内容保留在 [archive/al-folio-pages-dd6ff15](https://github.com/zhang-weiye/zhang-weiye.github.io/tree/archive/al-folio-pages-dd6ff15)。原 `gh-pages` 分支保留作为快速回退。确需回退时先暂停新版 Pages 工作流，确认该分支指向旧发布版本，再在 Pages 设置选择从 `gh-pages` 的根目录发布。恢复新版时将来源改回 GitHub Actions，启用工作流并在 `main` 上手动运行。
