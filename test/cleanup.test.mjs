import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Script } from 'node:vm';
import { ROOT, walk, page, read, jsText, cssText, stage } from './helpers/site.mjs';

const htmlPages = walk();

test('不再加载 three.js、gsap、lenis 或任何外部 CDN 脚本', stage(1), () => {
  const hits = [];
  for (const rel of htmlPages) {
    for (const s of page(rel).querySelectorAll('script[src]')) {
      const src = s.getAttribute('src');
      if (/three|gsap|lenis/i.test(src) || /^(?:https?:)?\/\//i.test(src)) hits.push(`${rel}: ${src}`);
    }
  }
  assert.deepEqual(hits, []);
});

test('JS 打包里不再引用已删除的库', stage(1), () => {
  assert.doesNotMatch(jsText(), /__lenis|\bLenis\b|\bgsap\b|\bTHREE\b/);
});

test('页面和脚本里不再有阅读量', stage(1), () => {
  assert.deepEqual(htmlPages.filter((rel) => read(rel).includes('次阅读')), []);
  assert.ok(!jsText().includes('view-count-'), 'JS 里仍有阅读量的 localStorage 逻辑');
});

test('已停用特效的 DOM 已移除', stage(1), () => {
  const ids = ['particleBg', 'warpText', 'warpSandbox', 'warpGradientScheme', 'cardNav', 'backTopRocket', 'postViews'];
  const selectors = ['.post-card__num', '.post-card__bar', '.back-top__ring', '.post-views'];
  const hits = [];
  for (const rel of htmlPages) {
    const root = page(rel);
    for (const id of ids) if (root.getElementById(id)) hits.push(`${rel}: #${id}`);
    for (const sel of selectors) if (root.querySelector(sel)) hits.push(`${rel}: ${sel}`);
  }
  assert.deepEqual(hits, []);
});

test('CSS 里不再有已停用特效的样式', stage(1), () => {
  const css = cssText();
  const words = ['warp', 'particle', 'lenis', 'border-glow', 'rocket', 'specular', 'card-nav', 'typing-cursor',
    'hero-typed', 'post-views', 'post-card__num', 'post-card__bar', 'back-top__ring'];
  assert.deepEqual(words.filter((w) => css.includes(w)), []);
});

test('JS 打包已压缩，且语法有效', stage(1), () => {
  const js = jsText();
  assert.ok(js.length > 0, '没有找到 JS 打包文件');
  assert.ok(!js.includes('====='), 'JS 打包里仍有注释横幅，说明没有压缩');
  assert.doesNotThrow(() => new Script(js), 'JS 打包有语法错误');
});

test('保留的功能仍在打包里：路由、骨架屏、主题、搜索、导航、回到顶部、时光轴', stage(1), () => {
  const js = jsText();
  const hooks = ['skeletonBody', 'data-nav', 'vueuse-color-scheme', 'searchInput', 'postsIndex',
    'mobile-menu-button', 'line-sidebar__item', 'backTop', 'data-timeline-node'];
  assert.deepEqual(hooks.filter((h) => !js.includes(h)), []);
});

test('首页标题是真正的 h1，并包含作者名', stage(1), () => {
  const author = readFileSync(join(ROOT, 'hugo.toml'), 'utf8').match(/author\s*=\s*"([^"]+)"/)[1];
  const h1s = page('index.html').querySelectorAll('h1');
  assert.equal(h1s.length, 1, `首页有 ${h1s.length} 个 h1`);
  assert.ok(h1s[0].text.includes(author), `h1 为：${h1s[0].text}`);
});

test('仓库里已删除 legacy/ 和 .tmp-verify/', stage(1), () => {
  assert.equal(existsSync(join(ROOT, 'legacy')), false, 'legacy/ 仍存在');
  assert.equal(existsSync(join(ROOT, '.tmp-verify')), false, '.tmp-verify/ 仍存在');
});

test('README 描述的是当前的 Hugo 站点', stage(1), () => {
  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  assert.match(readme, /Hugo/);
  assert.match(readme, /npm test/);
  assert.doesNotMatch(readme, /单 HTML 文件/);
});
