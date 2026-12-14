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

test('强调色使用 Notion 蓝（浅色 #2383e2，深色 #529cca）', stage(2), () => {
  const css = flatCss();
  assert.match(css, /--link:#2383e2/i);
  assert.match(css, /--link:#529cca/i);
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
    .filter(({ sel, body }) => /card[^,]*:hover/.test(sel) && /transform|box-shadow/.test(body))
    .map(({ sel }) => sel);
  assert.deepEqual(bad, []);
});

test('标签使用固定的 Notion 色板，同名标签颜色一致', stage(2), () => {
  const seen = new Map();
  const problems = [];
  for (const rel of walk()) {
    for (const tag of page(rel).querySelectorAll('.post-card__tag')) {
      const name = tag.text.trim().replace(/^#/, '');
      const color = tag.getAttribute('data-color');
      if (!PALETTE.includes(color)) problems.push(`${rel}：${name} 的颜色无效（${color}）`);
      else if (seen.has(name) && seen.get(name) !== color) problems.push(`${rel}：${name} 颜色不一致`);
      else seen.set(name, color);
    }
  }
  assert.ok(seen.size > 0 || problems.length > 0, '页面上没有找到标签');
  assert.deepEqual(problems, []);
});
