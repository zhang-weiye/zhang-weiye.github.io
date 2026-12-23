/** 所有发布集成测试使用同一份隔离的项目和固定设置，无需改动作者内容或生成目录。 */
import { cpSync, readdirSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

/** 只拷贝构建所需源码。固定的测试内容与任何用户资料相互隔离。 */
export function project(t) {
  const dir = mkdtempSync(join(tmpdir(), 'three-worlds-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const file of ['astro.config.mjs', 'package.json', 'tsconfig.json', 'src', 'public', 'licenses', 'scripts', 'templates']) {
    cpSync(join(root, file), join(dir, file), { recursive: true });
  }
  // 使用固定英文设置，作者改名、调换区块、修改每页条数时不会使断言失效。
  cpSync(join(root, 'tests/fixtures/settings'), join(dir, 'content/settings'), { recursive: true });
  for (const page of ['work', 'blog']) mkdirSync(join(dir, 'content/blocks', page), { recursive: true });
  // Astro 的内置组件要在此站点根目录内编译。其余依赖只读复用，缓存彼此隔离。
  const modules = join(root, 'node_modules');
  mkdirSync(join(dir, 'node_modules'));
  for (const name of readdirSync(modules)) {
    if (name.startsWith('.')) continue;
    const src = join(modules, name), dest = join(dir, 'node_modules', name);
    if (name === 'astro') cpSync(src, dest, { recursive: true });
    else symlinkSync(src, dest, 'junction');
  }
  return dir;
}
