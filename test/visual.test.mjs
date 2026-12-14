import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walk, page, cssText, stage } from './helpers/site.mjs';

const flatCss = () => cssText().replace(/\s+/g, '');
// 压缩后的 CSS 里逐条取出「选择器 { 声明 }」（@media 内层规则同样能取到）
const rules = () => [...flatCss().matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel, body }));

const PALETTE = ['gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'];

test('theme-color 区分浅色和深色', stage(2), () => {
  const problems = [];
  for (const rel of walk()) {
    const medias = page(rel)
      .querySelectorAll('meta[name="theme-color"]')
      .map((m) => m.getAttribute('media') || '');
    if (!medias.some((m) => m.includes('light')) || !medias.some((m) => m.includes('dark'))) {
      problems.push(rel);
    }
  }
  assert.deepEqual(problems, []);
});

test('圆角规格：卡片和输入框 6px，按钮和标签 4px', stage(2), () => {
  const css = flatCss();
  assert.match(css, /--radius:6px/);
  assert.match(css, /--radius-sm:4px/);
});

test('强调色使用 Notion 蓝（浅色 #2383e2，深色 #529cca），并用于键盘焦点框', stage(2), () => {
  const css = flatCss();
  assert.match(css, /--link:#2383e2/i);
  assert.match(css, /--link:#529cca/i);
  assert.match(css, /:focus-visible\{[^}]*var\(--link\)/);
});

test('骨架屏不再写死圆角，与真实页面一致', stage(2), () => {
  const bad = [];
  for (const { sel, body } of rules()) {
    if (!/\.skeleton|\.sk(?![\w-])/.test(sel)) continue;
    const m = body.match(/border-radius:([^;]+)/);
    if (m && !/^(var\(|50%|0$)/.test(m[1])) bad.push(`${sel} → ${m[1]}`);
  }
  assert.deepEqual(bad, []);
});

test('卡片悬停时不上浮、不加投影', stage(2), () => {
  const bad = rules()
    .filter(({ sel, body }) => /(card|thanks-link)[^,]*:hover/.test(sel) && /transform|box-shadow/.test(body))
    .filter(({ sel }) => !/__arrow/.test(sel))
    .map(({ sel }) => sel);
  assert.deepEqual(bad, []);
});

test('标签使用固定的 Notion 色板，同名标签颜色一致，且不带 # 前缀', stage(2), () => {
  const seen = new Map();
  const problems = [];
  for (const rel of walk()) {
    for (const tag of page(rel).querySelectorAll('.post-card__tag')) {
      const text = tag.text.trim();
      const color = tag.getAttribute('data-color');
      if (text.startsWith('#')) problems.push(`${rel}：${text} 带 # 前缀`);
      if (!PALETTE.includes(color)) problems.push(`${rel}：${text} 的颜色无效（${color}）`);
      else if (seen.has(text) && seen.get(text) !== color) problems.push(`${rel}：${text} 颜色不一致`);
      else seen.set(text, color);
    }
  }
  assert.ok(seen.size > 0 || problems.length > 0, '页面上没有找到标签');
  assert.deepEqual(problems, []);
});

test('页面和区块标题里的 emoji 包在 aria-hidden 的 .title-icon 里', stage(2), () => {
  const problems = [];
  for (const rel of walk()) {
    for (const el of page(rel).querySelectorAll('.page-title, .section-title')) {
      const t = el.text.trim();
      if (!/^\p{Extended_Pictographic}/u.test(t)) continue;
      const icon = el.querySelector('.title-icon');
      if (!icon || !t.startsWith(icon.text.trim()) || icon.getAttribute('aria-hidden') !== 'true') {
        problems.push(`${rel}：${t.slice(0, 12)}`);
      }
    }
  }
  assert.deepEqual(problems, []);
});
