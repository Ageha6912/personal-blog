import { test } from 'node:test';
import assert from 'node:assert/strict';
import { page, postSlugs, cssText, stage } from './helpers/site.mjs';

const flat = () => cssText().replace(/\s+/g, '');
// 取出 @media (min-width:1440px) { ... } 的内层规则
const wideBlock = () => flat().match(/@media\(min-width:1440px\)\{((?:[^{}]*\{[^{}]*\})*)\}/)?.[1] || '';
const bodyHas = (rel, cls) => page(rel).querySelector('body')?.classList.contains(cls);

test('宽屏（≥1440px）时首页、列表页版心加宽到 1200px，卡片 4 列', stage(9), () => {
  assert.match(flat(), /--layout-wide:1200px/);
  const wide = wideBlock();
  assert.ok(wide, '没有 ≥1440px 的媒体查询');
  assert.match(wide, /body\.is-home,body\.is-list\{--layout-width:var\(--layout-wide\)/);
  assert.match(wide, /\.home-posts-grid,\.posts-grid\{grid-template-columns:repeat\(4,/);
});

test('只有首页、列表页加宽，文章页和关于页不受影响', stage(9), () => {
  assert.ok(bodyHas('index.html', 'is-home'), '首页 body 缺少 is-home');
  assert.ok(bodyHas('posts/index.html', 'is-list'), '列表页 body 缺少 is-list');
  for (const rel of ['about/index.html', `posts/${postSlugs()[0]}/index.html`]) {
    assert.ok(!bodyHas(rel, 'is-home') && !bodyHas(rel, 'is-list'), `${rel} 不应加宽`);
  }
  assert.doesNotMatch(wideBlock(), /single-page|content-width/, '宽屏规则不应改动文章正文宽度');
  assert.match(flat(), /--content-width:720px/);
});

test('首页最近文章输出 4 篇，3 列布局时只显示前 3 篇', stage(9), () => {
  assert.equal(page('index.html').querySelectorAll('.home-posts-grid .post-card').length, 4);
  const css = flat();
  assert.match(css, /1439\.98px\)\{\.home-posts-grid>\.post-card:nth-child\(n\+4\)\{display:none/);
});

test('首屏背景：铺满视口宽度的点阵 + 暖色光晕，向下渐隐，深色模式另有一套颜色', stage(9), () => {
  const css = flat();
  const before = css.match(/\.home-hero::before\{([^}]*)\}/)?.[1] || '';
  assert.ok(before, '缺少 .home-hero::before');
  assert.match(before, /width:100vw/);
  assert.equal((before.match(/radial-gradient\(/g) || []).length, 2, '应有光晕和点阵两层');
  assert.match(before, /mask-image:linear-gradient\(/);
  assert.match(css, /\.home\{overflow-x:clip/, '100vw 背景需要裁掉横向溢出');
  assert.equal((css.match(/--hero-dot:/g) || []).length, 2, '浅色、深色各一套点阵颜色');
  assert.equal((css.match(/--hero-glow:/g) || []).length, 2, '浅色、深色各一套光晕颜色');
});
