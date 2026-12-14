import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, page, srcsetUrls, stage } from './helpers/site.mjs';

const HOME = 'index.html';

test('首页左侧章节导航的每一项都指向真实区块', stage(4), () => {
  const root = page(HOME);
  const targets = root.querySelectorAll('.line-sidebar__item[data-target]').map((i) => i.getAttribute('data-target'));
  assert.ok(targets.length > 0, '没有找到章节导航');
  assert.deepEqual(targets.filter((id) => !root.getElementById(id)), []);
});

// 首页每个主要区块都要出现在导航里且顺序一致；导航里额外的项（如指向页脚的「联系」）由上一条测试保证目标存在
test('首页章节导航覆盖所有主要区块，顺序一致', stage(4), () => {
  const root = page(HOME);
  const targets = root.querySelectorAll('.line-sidebar__item[data-target]').map((i) => i.getAttribute('data-target'));
  const sections = root.querySelectorAll('.home > section[id]').map((s) => s.getAttribute('id'));
  assert.deepEqual(targets.filter((id) => sections.includes(id)), sections);
});

test('封面图输出多尺寸 WebP，带 srcset、sizes 和宽高', stage(4), () => {
  const img = page(HOME).querySelector('.page-cover img');
  assert.ok(img, '缺少 .page-cover img');
  const candidates = (img.getAttribute('srcset') || '').split(',').map((s) => s.trim()).filter(Boolean);
  assert.ok(candidates.length >= 2, 'srcset 少于 2 个尺寸');
  for (const c of candidates) assert.match(c, /\.webp\s+\d+w$/);
  assert.equal(srcsetUrls(img.getAttribute('srcset')).length, candidates.length);
  assert.match(img.getAttribute('src') || '', /\.webp$/);
  assert.ok(img.getAttribute('sizes'), '缺少 sizes');
  assert.ok(Number(img.getAttribute('width')) > 0 && Number(img.getAttribute('height')) > 0, '缺少宽高');
});

test('封面裁切位置来自 coverPosition（默认 center 40%）', stage(4), () => {
  const toml = readFileSync(join(ROOT, 'hugo.toml'), 'utf8');
  const expected = toml.match(/coverPosition\s*=\s*"([^"]+)"/)?.[1] ?? 'center 40%';
  const style = page(HOME).querySelector('.page-cover img')?.getAttribute('style') || '';
  assert.ok(style.replace(/\s+/g, ' ').includes(`object-position: ${expected}`), `style 为：${style}`);
});

test('头像作为页面图标，下方有名字、简介和社交链接', stage(4), () => {
  const root = page(HOME);
  assert.ok(root.querySelector('.page-icon img'), '缺少 .page-icon img');
  const toml = readFileSync(join(ROOT, 'hugo.toml'), 'utf8');
  const author = toml.match(/author\s*=\s*"([^"]+)"/)[1];
  assert.ok(root.querySelector('.home-head h1')?.text.includes(author), '标题里没有作者名');
  assert.ok(root.querySelector('.home-head__bio')?.text.trim(), '缺少简介');
  assert.ok(root.querySelectorAll('.home-head__links a').length >= 1, '缺少社交链接');
});
