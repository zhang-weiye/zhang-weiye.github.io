/** 作者统一入口。参数以数组传入，避免在命令解释器中拼接标题、地址和文件名。 */
import { resolve } from 'node:path';
import { entries, entryHelp } from './site/entries.mjs';

const root = resolve(import.meta.dirname, '..');
const [command = 'help', ...args] = process.argv.slice(2);
const help = entryHelp + `

预览与检查
  preview [--demo | --real] [--drafts] [--port 4322]   仅在本机试读
  test [all|content|build|interaction|reading|performance]   默认完整检查
  status                           对照本地 Git 变动和公开清单，不联网

保存和发布
  save "提交说明" -- 文件或目录...  只提交指定路径到本地 Git
  rollback 提交号                    在本地反向提交，不改远端历史
  push --dry-run                    离线预演分支上传
  publish --dry-run                 离线预演主页发布
  push                              上传非 main 分支到 origin 同名分支
  publish                           推送 main 并核对 GitHub Pages 部署
  review-deploy 提交号               仅查询指定提交的部署状态

完整说明见 docs/maintenance.md。push 和 publish 会把 Git 历史传到远端，只有 publish 更新主页。`;

try {
  if (['-h', '--help', 'help'].includes(command) || args[0] === '--help') console.log(help);
  else if (command === 'preview') await (await import('./site/preview.mjs')).preview(args);
  else if (command === 'test') {
    if (args.length > 1) throw new Error('一次选择一个测试组，或用 test all 运行全部。');
    await (await import('./site/checks.mjs')).checks(root, args[0]);
  } else if (['status', 'save', 'rollback', 'push', 'publish', 'review-deploy'].includes(command)) {
    await (await import('./site/release.mjs')).release(root, command, args);
  } else entries(root, command, args);
} catch (error) {
  console.error('未完成 · ' + error.message);
  process.exitCode = 1;
}
