# 测试与回退

第一次在模板目录里运行 `npm ci`，使用 Node.js 24。新副本还没有 Git 历史时也可以写作、预览和完整测试。需要保存、上传或回退时先按[部署说明](deployment.md)建立独立仓库。

## 平时修改后

1. 用 `npm run site -- preview` 查看当前选中的三栏。改正文时可对照[一页练习](quickstart.md)，核对新条目的链接、配图和附件，完成后按 Ctrl+C。
2. 首次发布用 `npm run preflight -- --initial` 列出全部范围，已有本地远端基线时用 `npm run preflight` 比较变化。查看将新增、隐藏或移除的地址，以及示例文字、未跟踪素材等提示。清单不能代替人工核对个人资料与公开范围。
3. 运行 `npm run verify`。看到“所选检查全部通过”后，`dist/` 才是本轮可用的静态站。只想排查某一组时查[分组命令](maintenance.md#预览与测试)。只跑 `npm test` 不会验证浏览器和正式构建。
4. 用 `npm run preview` 浏览正式构建。检查 Home、Work、Blog，进入详情后返回，再直接刷新同一地址。确认开发专用的分享预览和本机草稿没有出现。如果使用子路径，另跑 `SITE_BASE=/preview npm run build`，在对应路径检查，最后用 `npm run build` 恢复根路径产物。

## 五组检查怎么看

项目预览默认关闭 Astro 后台版本查询，避免首次试读时写入设置触发服务重启。正文和配图仍支持保存后刷新。排查预览问题时确认终端已显示本机地址。更新依赖时单独核对版本和锁文件，再做一次完整检查。

| 失败位置 | 首先检查 |
| --- | --- |
| 内容 | 报错中的 Markdown 路径、字段、相对路径和大小写。检查来源和 `draft`，不要把私人草稿复制进正式目录排错 |
| 构建 | 首条类型或链接错误。正式构建在临时目录检查完才替换旧站，失败后留下的 `dist/` 可能是上一版 |
| 交互 | 报错中的起点、视口和用例。检查键盘焦点、返回滚动位置、转场和减少动效 |
| 阅读 | 用[长文样例](../tests/fixtures/reading/near-duplicates/index.md)核对目录、公式、图片、代码与下载 |
| 性能 | 对照[采样说明](performance.md)，先看是否重复下载或解码。浏览器模拟不代表所有真机的帧率 |

浏览器检查使用独立的固定内容，不会把你的照片和文章拿去做样本。电脑已安装 Chrome 时通常无需另外设置。若提示无法启动，运行 `npx --no-install playwright-core install chromium --only-shell`，或把 `CHROME_PATH` 设为浏览器可执行文件的完整路径。测试需要允许本机回环连接。更换系统、设备或网络后，仍应人工检查实际体验。

维护者新增 `tests/*.test.mjs` 时在 `scripts/site/checks.mjs` 登记一次。浏览器用例放在 `tests/browser/`，通过现有的 `check` 创建新上下文。隔离测试使用 `tests/fixtures/`，不依赖演示目录。各模块入口见[接手指南](../AGENTS.md)。

## 发布与回退演练

在自己的 Git 仓库中先保存一份可工作的基线，再用[练习](quickstart.md)添加三条临时内容并另存一次提交。运行 `npm run site -- publish --dry-run`，检查目标、变动清单与完整测试。它不会上传，也无法验证远端权限或部署状态。

在**独立练习副本**里运行 `git log -2 --oneline`，确认最新提交仅包含练习内容。执行 `npm run site -- rollback <练习提交号>`，再运行 `npm run build`。确认三条内容及其衍生资源消失，`git diff <基线提交号> HEAD --` 无差异，历史里保留了新增和回退两次记录。检查 `git status --short` 是否为空。真实站点回退前请读[维护手册](maintenance.md#回退)，本机回退不会改变线上版本。
