// 测试公共工具：读取 scripts/build-for-test.mjs 构建到 .test-build/site 的站点
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, resolve, relative, sep, posix } from 'node:path';
import { parse } from 'node-html-parser';

export const ROOT = resolve(import.meta.dirname, '..', '..');
export const SITE = join(ROOT, '.test-build', 'site');

// 已完成的阶段。未完成阶段的测试以 todo 运行：照常执行并显示结果，但失败不影响退出码。
// 每完成一个阶段就把阶段号加进来，对应测试随即转为正式断言。
const DONE = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
export const stage = (n) => (DONE.has(n) ? {} : { todo: `阶段 ${n} 完成后转正` });

export const buildLog = () =>
  JSON.parse(readFileSync(join(ROOT, '.test-build', 'build.json'), 'utf8'));

// 列出站点内某类文件（相对 SITE 的 posix 路径）
export function walk(ext = '.html', dir = SITE) {
  const out = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(ext, p));
    else if (ent.name.endsWith(ext)) out.push(relative(SITE, p).split(sep).join('/'));
  }
  return out.sort();
}

export const exists = (rel) => {
  const p = join(SITE, rel);
  return existsSync(p) && statSync(p).isFile();
};
export const read = (rel) => readFileSync(join(SITE, rel), 'utf8');

const pages = new Map();
export function page(rel) {
  if (!pages.has(rel)) pages.set(rel, parse(read(rel)));
  return pages.get(rel);
}

export const postSlugs = () =>
  readdirSync(join(ROOT, 'content', 'posts'))
    .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
    .map((f) => f.slice(0, -3));

export const cssText = () => walk('.css').filter((f) => f.includes('bundle')).map(read).join('\n');
export const jsText = () => walk('.js').filter((f) => f.includes('bundle')).map(read).join('\n');

// 协议开头（http:、mailto:、data: 等）或 // 开头的地址都算外部地址，不检查
export const isExternal = (url) => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url);

// 把页面里的站内地址解析为站点内的文件路径（相对 SITE 的 posix 路径）和锚点
export function resolveUrl(fromRel, url) {
  const hashAt = url.indexOf('#');
  const pathPart = (hashAt === -1 ? url : url.slice(0, hashAt)).split('?')[0];
  const hash = hashAt === -1 ? '' : decodeURIComponent(url.slice(hashAt + 1));
  const clean = decodeURIComponent(pathPart);
  let file;
  if (clean === '') file = fromRel;
  else if (clean.startsWith('/')) file = clean.slice(1);
  else file = posix.normalize(posix.join(posix.dirname(fromRel), clean));
  if (file === '' || file === '.' || file.endsWith('/')) file = posix.join(file, 'index.html');
  else if (existsSync(join(SITE, file)) && statSync(join(SITE, file)).isDirectory()) {
    file = posix.join(file, 'index.html');
  }
  return { file, hash };
}

export const srcsetUrls = (srcset) =>
  (srcset || '').split(',').map((s) => s.trim().split(/\s+/)[0]).filter(Boolean);
