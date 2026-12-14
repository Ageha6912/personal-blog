import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, page, exists, resolveUrl, srcsetUrls, cssText, jsText, stage } from './helpers/site.mjs';

const HOME = 'index.html';
const toml = () => readFileSync(join(ROOT, 'hugo.toml'), 'utf8');
const coverImg = () => page(HOME).querySelector('.page-cover img');

// 章节导航一直被 CSS 隐藏、访客看不到，已按决定整体删除
test('首页不再有章节导航', () => {
  assert.equal(page(HOME).querySelector('.line-sidebar'), null);
});

test('首页旧的居中英雄区已移除（模板和样式）', stage(4), () => {
  assert.equal(page(HOME).querySelector('.hero'), null);
  assert.doesNotMatch(cssText(), /\.hero[\w-]*\{/);
});

test('封面图输出 800 / 1440 两个宽度的 WebP，带 srcset、sizes 和宽高，且不懒加载', stage(4), () => {
  const img = coverImg();
  assert.ok(img, '缺少 .page-cover img');
  const candidates = (img.getAttribute('srcset') || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const c of candidates) assert.match(c, /\.webp\s+\d+w$/);
  assert.deepEqual(candidates.map((c) => Number(c.match(/(\d+)w$/)?.[1])), [800, 1440]);
  const missing = [img.getAttribute('src'), ...srcsetUrls(img.getAttribute('srcset'))]
    .filter((u) => !exists(resolveUrl(HOME, u).file));
  assert.deepEqual(missing, [], '封面图文件不存在');
  assert.match(img.getAttribute('src') || '', /\.webp$/);
  assert.ok(img.getAttribute('sizes'), '缺少 sizes');
  assert.ok(Number(img.getAttribute('width')) > 0 && Number(img.getAttribute('height')) > 0, '缺少宽高');
  assert.notEqual(img.getAttribute('loading'), 'lazy', '首屏封面不应懒加载');
});

test('封面裁切位置来自 coverPosition（默认 center 40%）', stage(4), () => {
  const expected = toml().match(/coverPosition\s*=\s*"([^"]+)"/)?.[1] ?? 'center 40%';
  const style = coverImg()?.getAttribute('style') || '';
  assert.ok(style.replace(/\s+/g, ' ').includes(`object-position: ${expected}`), `style 为：${style}`);
});

test('封面高度：电脑 280px、手机 160px；深色模式下调暗', stage(4), () => {
  const css = cssText();
  const flat = css.replace(/\s+/g, '');
  assert.match(flat, /\.page-cover\{height:280px/);
  assert.match(flat, /@media\(max-width:640px\)\{[^@]*\.page-cover\{height:160px/);
  assert.match(css, /html\.dark \.page-cover img\{[^}]*filter:brightness\(/);
});

test('头像作为页面图标紧跟封面，下方有名字、简介和社交链接', stage(4), () => {
  const root = page(HOME);
  assert.ok(root.querySelector('.page-cover + .home-head .page-icon img'), '页面图标没有紧跟在封面后');
  const author = toml().match(/author\s*=\s*"([^"]+)"/)[1];
  assert.ok(root.querySelector('.home-head h1')?.text.includes(author), '标题里没有作者名');
  assert.ok(root.querySelector('.home-head__bio')?.text.trim(), '缺少简介');
  assert.ok(root.querySelectorAll('.home-head__links a').length >= 1, '缺少社交链接');
});

test('首页骨架屏与新布局对应（封面 + 页面图标），文字行占位可见', stage(4), () => {
  const js = jsText();
  assert.ok(js.includes('skeleton__cover') && js.includes('skeleton__icon'), '骨架屏缺少封面或页面图标占位');
  assert.ok(!js.includes('skeleton__hero'), '骨架屏仍是旧的英雄区');
  assert.doesNotMatch(js, /class="skeleton__line/, '文字行占位缺少 sk 类，看不见');
});
