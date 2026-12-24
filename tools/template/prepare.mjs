/** 从固定 Git 快照生成两个独立的源码目录。不会读取工作区的内容、草稿或回收站。 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const root = resolve(import.meta.dirname, '../..');
const git = (args, input) => execFileSync('git', args, {
  cwd: root, input, maxBuffer: 64 * 1024 ** 2,
  env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0' },
});
const sha = data => createHash('sha256').update(data).digest('hex');
const photo = '7ccf8e0d5bf6e626bb1f27d6d38b16396f3e769d27ef6a43aaa3d95d3fab2b2c';
const tool = 'tools/template/';
const preset = tool + 'defaults/';
const empty = ['about/figures', 'about/files', 'about/sections', 'blocks/blog', 'blocks/work', 'research', 'blog', 'settings/figures'];
const defaults = ['site', 'home', 'work', 'blog', 'share', 'sources', 'about', 'acceptance', 'roadmap'];
const excluded = /(?:^|\/)(?:\.git|\.env(?:\..*)?|\.npmrc|\.astro|\.DS_Store|node_modules|dist|drafts|\.site-trash\.local|coverage|\.cache|id_rsa|id_ed25519)(?:\/|$)|\.(?:log|pem|key|p12|local|zip|tar|gz)$/i;
const privateText = /zhang-weiye|\/Users\/vye|birthday cake|restaurant window|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|npm_)[a-zA-Z0-9_]{20,}|https?:\/\/[^\s/@]+:[^\s/@]+@|:_authToken\s*=/i;
const fictional = /rowan[-. ]?lin|ternwick|brindleford|alderwick|fieldglass/i;

/** 仅接受普通文件，不跟随符号链接，也不允许借路径跳出目标目录。 */
export function validate(name, bytes, edition) {
  if (!name || name.split('/').some(part => ['', '.', '..'].includes(part)) ||
      /[\\:\0\r\n]/.test(name) || excluded.test(name) ||
      (edition === 'blank' && name.startsWith('examples/'))) throw Error('禁止导出路径 ' + name);
  if (sha(bytes) === photo) throw Error('个人照片不能进入模板 ' + name);
  const text = name + '\n' + (bytes.includes(0) ? '' : bytes.toString());
  if (privateText.test(text) || (edition === 'blank' && fictional.test(text))) throw Error('需人工复核 ' + name);
  if (/^(content|examples)\/.*\.md$/.test(name) && /^draft:\s*true\s*$/m.test(text)) throw Error('发现未发布条目 ' + name);
}

/** 只从提交读取清单点名的对象，二进制按 Git 报告的字节数切分。 */
function blobs(tree, paths) {
  const ids = paths.map(name => {
    const entry = tree.get(name);
    if (!entry || entry.mode !== '100644') throw Error('缺少普通文件 ' + name);
    return entry.id;
  });
  const data = git(['cat-file', '--batch'], ids.join('\n') + '\n');
  let cursor = 0;
  return new Map(paths.map((name, i) => {
    const end = data.indexOf(10, cursor);
    const [id, type, size] = data.toString('ascii', cursor, end).split(' ');
    if (type !== 'blob' || id !== ids[i] || !/^\d+$/.test(size)) throw Error('无法读取 ' + name);
    cursor = end + 1 + Number(size) + 1;
    return [name, data.subarray(end + 1, cursor - 1)];
  }));
}

/** 固定公共文件、空白设置和单独审核过的演示文章。原站 content/ 及示例配图从不进入读取列表。 */
export async function editions() {
  const commit = git(['rev-parse', 'HEAD']).toString().trim();
  const tree = new Map(git(['ls-tree', '-rz', commit]).toString().split('\0').filter(Boolean).map(line => {
    const [info, name] = line.split('\t');
    const [mode, , id] = info.split(' ');
    return [name, { mode, id }];
  }));
  const list = name => git(['show', commit + ':' + tool + name]).toString().trim().split('\n');
  const common = list('files.txt');
  if (common.some(name => /^(?:tools|examples|content|drafts)\//.test(name) || excluded.test(name))) throw Error('公共清单不能收录作者资料或打包工具。');
  const examples = list('examples.sha256').map(line => {
    const [hash, name] = line.split('  ');
    if (!/^examples\/(?:about|research|blog)\/(?:[a-z0-9-]+\/)*index\.md$/.test(name)) throw Error('示例路径无效');
    return { name, hash };
  });
  const art = tool + 'reading-window.svg';
  const files = blobs(tree, [...common, ...defaults.map(key => preset + key + '.md'), ...examples.map(x => x.name), art]);
  const blank = new Map(common.map(name => [name, files.get(name)]));
  for (const key of defaults) {
    const name = key === 'about' ? 'content/about/index' : ['acceptance', 'roadmap'].includes(key) ? 'docs/' + key : 'content/settings/' + key;
    blank.set(name + '.md', files.get(preset + key + '.md'));
  }
  for (const dir of empty) blank.set('content/' + dir + '/.gitkeep', Buffer.alloc(0));
  const demo = new Map(blank);
  const sources = 'content/settings/sources.md';
  demo.set(sources, Buffer.from(blank.get(sources).toString().replace(/: real$/gm, ': demo')));
  const share = 'content/settings/share.md';
  demo.set(share, Buffer.from(blank.get(share).toString().replace('\nwork:', '\nhome:\n  image: portrait\n  focusY: 42\nwork:')));
  for (const { name, hash } of examples) {
    let data = files.get(name);
    if (sha(data) !== hash) throw Error('示例已变更，请人工复核 ' + name);
    if (name === 'examples/about/index.md') data = Buffer.from(data.toString()
      .replace(/^portrait: .*$/m, 'portrait: ./figures/reading-window.png')
      .replace(/^portraitAlt: .*$/m, 'portraitAlt: An open book by a window overlooking a forest at sunset.'));
    demo.set(name, data);
    for (const folder of ['figures', 'files']) demo.set(dirname(name) + '/' + folder + '/.gitkeep', Buffer.alloc(0));
  }
  for (const folder of ['blocks/blog', 'blocks/work']) demo.set('examples/' + folder + '/.gitkeep', Buffer.alloc(0));
  demo.set('examples/about/figures/reading-window.png', await sharp(files.get(art)).png().toBuffer());
  for (const [edition, entries] of Object.entries({ blank, demo })) {
    for (const [name, bytes] of entries) validate(name, bytes, edition);
  }
  return { commit, blank, demo };
}

/** 逐目录比对，额外文件、空目录、链接和任意字节变化都会失败。 */
export function inspect(folder, entries) {
  const expected = new Set(entries.keys());
  for (const path of entries.keys()) {
    for (let dir = dirname(path); dir !== '.'; dir = dirname(dir)) expected.add(dir);
  }
  function visit(path) {
    if (!lstatSync(path).isDirectory()) throw Error('目录无效 ' + path);
    for (const file of readdirSync(path, { withFileTypes: true })) {
      const location = join(path, file.name);
      const name = relative(folder, location).split(sep).join('/');
      if (!expected.delete(name)) throw Error('多余路径 ' + name);
      if (file.isDirectory() && !entries.has(name)) visit(location);
      else if (!file.isFile() || lstatSync(location).nlink !== 1 || !entries.get(name)?.equals(readFileSync(location))) {
        throw Error('文件不符 ' + name);
      }
    }
  }
  visit(folder);
  if (expected.size) throw Error('缺少路径 ' + [...expected][0]);
}

/** 输出到全新目录，或以 --check 只读复核此前导出的候选。不会覆盖、归档、打标签或上传。 */
async function run(args) {
  const check = args[0] === '--check';
  if (check) args.shift();
  if (args.length !== 1) throw Error('用法 node tools/template/prepare.mjs [--check] 仓库外的目录');
  const folder = resolve(args[0]);
  const target = join(realpathSync(dirname(folder)), relative(dirname(folder), folder));
  if (target === root || target.startsWith(root + sep)) throw Error('请选择源仓库外的独立目录。');
  const { commit, blank, demo } = await editions();
  if (!check) mkdirSync(folder);
  if (!lstatSync(folder).isDirectory() || (check && readdirSync(folder).sort().join(',') !== 'blank,demo')) throw Error('候选根目录不符');
  for (const [name, entries] of Object.entries({ blank, demo })) {
    const path = join(folder, name);
    if (!check) for (const [file, bytes] of entries) {
      mkdirSync(dirname(join(path, file)), { recursive: true });
      writeFileSync(join(path, file), bytes, { flag: 'wx' });
    }
    inspect(path, entries);
    const manifest = [...entries].map(([file, bytes]) => sha(bytes) + '  ' + file).sort().join('\n');
    console.log([commit.slice(0, 10), name, entries.size + ' files', 'SHA256', sha(manifest)].join(' · '));
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  run(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
