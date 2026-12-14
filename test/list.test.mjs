import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { ROOT, page, jsText, stage } from './helpers/site.mjs';

const LIST = 'posts/index.html';
const postsDir = join(ROOT, 'content', 'posts');
const fmTags = (text) => [...(text.match(/^tags:\s*\[([^\]]*)\]/m)?.[1] || '').matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const allTags = () => readdirSync(postsDir).filter((f) => f.endsWith('.md')).map((f) => fmTags(readFileSync(join(postsDir, f), 'utf8')));
const index = () => JSON.parse(page(LIST).querySelector('#postsIndex').rawText);

// 直接加载源文件里的纯函数，用真实的搜索索引测筛选规则
function loadFilter() {
  const ctx = { window: {} };
  runInNewContext(readFileSync(join(ROOT, 'assets', 'js', 'post-filter.js'), 'utf8'), ctx);
  return ctx.window.PostFilter;
}
const titlesOf = (q, tag) => index().filter((p) => loadFilter().match(p, q, tag)).map((p) => p.title);

test('标签筛选：「全部」在前且默认选中，之后每个标签一个胶囊，篇数正确', stage(8), () => {
  const chips = page(LIST).querySelectorAll('#tagFilter .tag-filter__chip');
  assert.ok(chips.length >= 2, '没有标签筛选');
  const [all, ...rest] = chips;
  assert.equal(all.getAttribute('data-tag'), '');
  assert.equal(all.getAttribute('aria-pressed'), 'true');
  assert.ok(all.classList.contains('is-active'));
  const per = allTags();
  assert.equal(Number(all.querySelector('.tag-filter__count').text), per.length);
  // 标签按文章时间倒序、首次出现的先后排列（与列表页卡片顺序一致）
  const expected = [...new Set(index().flatMap((p) => p.tags || []))];
  assert.deepEqual(rest.map((c) => c.getAttribute('data-tag')), expected);
  for (const c of rest) {
    const tag = c.getAttribute('data-tag');
    assert.equal(c.getAttribute('aria-pressed'), 'false', `${tag} 不应默认选中`);
    assert.equal(Number(c.querySelector('.tag-filter__count').text), per.filter((t) => t.includes(tag)).length, `${tag} 篇数不对`);
  }
});

test('筛选胶囊的颜色和卡片上同名标签一致', stage(8), () => {
  const root = page(LIST);
  const cardColor = new Map(root.querySelectorAll('.post-card .post-card__tag').map((t) => [t.text.trim(), t.getAttribute('data-color')]));
  const bad = root.querySelectorAll('#tagFilter [data-tag]:not([data-tag=""])')
    .filter((c) => c.getAttribute('data-color') !== cardColor.get(c.getAttribute('data-tag')))
    .map((c) => c.getAttribute('data-tag'));
  assert.deepEqual(bad, []);
});

test('卡片的 data-index 与搜索索引一一对应（筛选靠它找卡片）', stage(8), () => {
  const cards = page(LIST).querySelectorAll('#postsGrid .post-card');
  const idx = index();
  assert.equal(cards.length, idx.length);
  assert.deepEqual(cards.map((c) => idx[Number(c.getAttribute('data-index'))]?.title), cards.map((c) => c.querySelector('.post-card__title a').text.trim()));
});

test('筛选规则：只选标签、只搜关键词、两者叠加、都不选时全部显示', stage(8), () => {
  const total = index().length;
  assert.equal(titlesOf('', '').length, total);
  const fe = titlesOf('', '前端开发');
  assert.equal(fe.length, allTags().filter((t) => t.includes('前端开发')).length);
  assert.ok(fe.length > 0 && fe.length < total);
  assert.deepEqual(titlesOf('GRID', ''), titlesOf('grid', ''), '关键词应不区分大小写');
  assert.equal(titlesOf('grid', '').length, 1);
  assert.equal(titlesOf('grid', '前端开发').length, 1);
  assert.equal(titlesOf('grid', '大数据').length, 0, '标签和关键词应同时生效');
  assert.equal(titlesOf('  ', '').length, total, '空白关键词等于没搜');
  assert.equal(titlesOf('', '不存在的标签').length, 0);
});

test('列表页脚本：标签筛选与搜索叠加，选中状态写入 aria-pressed 和地址栏', stage(8), () => {
  const js = jsText();
  assert.deepEqual(['PostFilter', 'tagFilter', 'aria-pressed', 'replaceState', 'searchParams'].filter((h) => !js.includes(h)), []);
});

test('列表页说明与实际快捷键一致（按 /，不是 Ctrl+K）', stage(8), () => {
  const sub = page(LIST).querySelector('.page-subtitle').text;
  assert.doesNotMatch(sub, /Ctrl\+K/i);
  assert.match(sub, /按 \//);
});

test('列表页骨架屏带筛选胶囊占位', stage(8), () => {
  assert.ok(jsText().includes('skeleton__chip'));
});
