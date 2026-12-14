import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walk, page, exists, resolveUrl, cssText, jsText, stage } from './helpers/site.mjs';

const flatCss = () => cssText().replace(/\s+/g, '');
const cssFile = () => walk('.css').find((f) => f.includes('bundle'));

test('Inter 自托管：400/500/600 三个字重，woff2 + font-display: swap + 拉丁 unicode-range', stage(5), () => {
  // Hugo 压缩 CSS 时会把字体名转成小写、把 U+0000-00FF 简写成 U+??，两种写法都要认
  const faces = [...flatCss().matchAll(/@font-face\{([^}]*)\}/g)].map((m) => m[1]).filter((b) => /font-family:"?inter"?/i.test(b));
  assert.deepEqual(faces.map((b) => Number(b.match(/font-weight:(\d+)/)?.[1])).sort(), [400, 500, 600]);
  for (const b of faces) {
    assert.match(b, /font-display:swap/);
    assert.match(b, /\.woff2/);
    assert.match(b, /unicode-range:U\+(?:0000-00FF|\?\?)[,;]?/i);
  }
  assert.ok(exists('fonts/LICENSE.txt'), '缺少字体授权文件');
});

test('CSS 里引用的字体等文件都能找到（相对 CSS 文件解析）', stage(5), () => {
  const from = cssFile();
  const urls = [...cssText().matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]).filter((u) => !/^(data:|https?:|#)/.test(u));
  assert.ok(urls.length >= 3, 'CSS 里没有字体地址');
  assert.deepEqual(urls.filter((u) => !exists(resolveUrl(from, u).file)), []);
});

test('正文字体以 Inter 开头，中文回落到系统字体', stage(5), () => {
  const body = flatCss().match(/(?:^|\})body\{([^}]*)\}/)?.[1] || '';
  assert.match(body, /font-family:"?inter"?,/i);
  assert.match(body, /pingfang|microsoftyahei/i);
});

test('暖白底 #fdfdfc、Notion 正文色 #37352f、边框 #e9e9e7、900px 版心', stage(5), () => {
  const css = flatCss();
  assert.match(css, /--bg:#fdfdfc/i);
  assert.match(css, /--text:#37352f/i);
  assert.match(css, /--border:#e9e9e7/i);
  assert.match(css, /--layout-width:900px/);
  assert.match(css, /\.section-wrap\{width:min\(var\(--layout-width\)/);
  assert.doesNotMatch(css, /1100px/);
});

// 回归：阶段 4 删旧样式时误删了 .skeleton__btn，骨架屏按钮占位不可见
test('骨架屏用到的每个 skeleton__* 类都有对应样式', () => {
  const css = cssText();
  const used = [...new Set([...jsText().matchAll(/skeleton__[\w-]+/g)].map((m) => m[0]))];
  assert.ok(used.length > 5, '没有在脚本里找到骨架屏结构');
  const missing = used.filter((c) => !new RegExp(`\\.${c}(?![\\w-])`).test(css));
  assert.deepEqual(missing, []);
});

test('Inter 不覆盖通用标点，中文引号、破折号、省略号仍用系统字体', stage(5), () => {
  const ranges = [...flatCss().matchAll(/@font-face\{[^}]*font-family:"?inter"?[^}]*unicode-range:([^;}]+)/gi)].map((m) => m[1]);
  assert.ok(ranges.length === 3, '没有找到 Inter 的 unicode-range');
  for (const r of ranges) assert.doesNotMatch(r, /U\+2000-206F/i);
});

test('按钮是胶囊形', stage(5), () => {
  const css = flatCss();
  assert.match(css, /--radius-pill:999px/);
  assert.match(css, /\.btn\{[^}]*border-radius:var\(--radius-pill\)/);
});

test('浅色 theme-color 跟随暖白底，且预加载了常用字重', stage(5), () => {
  const root = page('index.html');
  const light = root.querySelector('meta[name="theme-color"][media*="light"]');
  assert.equal(light?.getAttribute('content'), '#fdfdfc');
  const preloads = root.querySelectorAll('link[rel="preload"][as="font"]');
  assert.ok(preloads.length >= 1, '没有预加载字体');
  for (const l of preloads) assert.ok(l.hasAttribute('crossorigin'), '字体预加载缺少 crossorigin');
});
