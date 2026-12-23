/**
 * 在同一磁盘的独立目录中构建并检查，全部通过后才替换 dist。
 * 如果换入失败，优先恢复上次成功的版本。直接运行 astro build 不经过此保护。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const stage = mkdtempSync(join(root, '.build-'));
const next = join(stage, 'next');
const last = join(stage, 'last');
const dist = join(root, 'dist');
const run = (...args) => execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit' });

try {
  run('node_modules/astro/bin/astro.mjs', 'build', '--outDir', next);
  run('scripts/verify-build.mjs', next);
  if (existsSync(dist)) renameSync(dist, last);
  try {
    renameSync(next, dist);
  } catch (error) {
    if (existsSync(last)) renameSync(last, dist);
    throw error;
  }
  rmSync(last, { recursive: true, force: true });
} catch (error) {
  if (!error.status) console.error(error.message);
  process.exitCode = 1;
} finally {
  if (existsSync(last)) console.error('上一版网站仍保留在', last);
  else rmSync(stage, { recursive: true, force: true });
}
