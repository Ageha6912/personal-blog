import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, page, exists, resolveUrl, srcsetUrls, cssText, jsText, postSlugs, stage } from './helpers/site.mjs';

const HOME = 'index.html';
const LIST = 'posts/index.html';
const ABOUT = 'about/index.html';
const PALETTE = ['gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'];
const toml = () => readFileSync(join(ROOT, 'hugo.toml'), 'utf8');
const flat = () => cssText().replace(/\s+/g, '');

// 章节导航一直被 CSS 隐藏、访客看不到，已按决定整体删除
test('首页不再有章节导航', () => {
  assert.equal(page(HOME).querySelector('.line-sidebar'), null);
});

test('首屏：公告胶囊指向最新文章，下面是头像、大标题、副标题和两个胶囊按钮', stage(6), () => {
  const hero = page(HOME).querySelector('.home-hero');
  assert.ok(hero, '缺少 .home-hero');
  const pill = hero.querySelector('a.announce');
  assert.ok(pill, '缺少公告胶囊');
  const latest = page(LIST).querySelector('.post-card .post-card__title a');
  assert.equal(resolveUrl(HOME, pill.getAttribute('href')).file, resolveUrl(LIST, latest.getAttribute('href')).file, '公告胶囊没有指向最新文章');
  assert.ok(pill.text.includes(latest.text.trim()), '公告胶囊里没有最新文章标题');
  assert.ok(hero.querySelector('.home-hero__avatar img'), '缺少头像');
  const heroTitle = toml().match(/heroTitle\s*=\s*"([^"]*)"/)?.[1];
  const author = toml().match(/author\s*=\s*"([^"]+)"/)[1];
  assert.ok(hero.querySelector('h1.home-hero__title')?.text.includes(heroTitle || author), '大标题不对');
  assert.ok(hero.querySelector('.home-hero__subtitle')?.text.trim(), '缺少副标题');
  const btns = hero.querySelectorAll('.home-hero__links a.btn');
  assert.equal(btns.length, 2);
  assert.ok(btns[0].classList.contains('btn-primary'), '第一个按钮应为黑底主按钮');
});

test('首屏大标题：居中、clamp(2.6rem, 6vw, 4rem)、字间距收紧', stage(6), () => {
  const css = flat();
  assert.match(css, /\.home-hero\{[^}]*text-align:center/);
  assert.match(css, /\.home-hero__title\{[^}]*font-size:clamp\(2\.6rem,6vw,4rem\)/);
  assert.match(css, /\.home-hero__title\{[^}]*letter-spacing:-/);
});

for (const [rel, count] of [[HOME, 4], [LIST, postSlugs().length]]) {
  test(`${rel}：文章卡片是画廊视图（封面 + 标题），封面底色取第一个标签的颜色`, stage(6), () => {
    const cards = page(rel).querySelectorAll('.post-card');
    assert.equal(cards.length, count);
    const problems = [];
    cards.forEach((card, i) => {
      const cover = card.querySelector('.post-card__cover');
      if (!cover) {
        problems.push(`#${i} 缺少封面`);
        return;
      }
      if (!cover.querySelector('img') && !cover.querySelector('.post-card__icon')?.text.trim()) problems.push(`#${i} 封面既没有图也没有 emoji`);
      const color = cover.getAttribute('data-color');
      if (!PALETTE.includes(color)) problems.push(`#${i} 封面颜色无效：${color}`);
      const tag = card.querySelector('.post-card__tag');
      if (tag && tag.getAttribute('data-color') !== color) problems.push(`#${i} 封面颜色和第一个标签不一致`);
      if (!card.querySelector('.post-card__title a')) problems.push(`#${i} 缺少标题链接`);
    });
    assert.deepEqual(problems, []);
  });
}

test('每篇文章都设置了 icon（卡片封面上的 emoji）', stage(6), () => {
  const dir = join(ROOT, 'content', 'posts');
  const missing = readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .filter((f) => !/^icon:\s*"[^"]+"/m.test(readFileSync(join(dir, f), 'utf8')));
  assert.deepEqual(missing, []);
});

test('画廊卡片样式：200px 封面、5px 圆角、Notion 描边环阴影', stage(6), () => {
  const css = flat();
  assert.match(css, /--radius-card:5px/);
  assert.match(css, /\.post-card\{[^}]*border-radius:var\(--radius-card\)/);
  assert.match(css, /\.post-card\{[^}]*box-shadow:var\(--card-ring\)/);
  assert.match(css, /\.post-card__cover\{[^}]*height:200px/);
});

test('技能栈是网格卡片：每项都有图标、名称和说明', stage(6), () => {
  const total = (readFileSync(join(ROOT, 'data', 'tech.toml'), 'utf8').match(/^\[\[tech\]\]/gm) || []).length;
  const cards = page(HOME).querySelectorAll('.tech-grid .tech-card');
  assert.equal(cards.length, total);
  const bad = cards
    .filter((c) => !c.querySelector('.tech-card__icon')?.text.trim() || !c.querySelector('.tech-card__name')?.text.trim() || !c.querySelector('.tech-card__desc')?.text.trim())
    .map((c) => c.text.trim().slice(0, 20));
  assert.deepEqual(bad, []);
});

test('首页最底部是 CTA：写信 + 订阅 RSS', stage(6), () => {
  const home = page(HOME).querySelector('.home');
  const last = home.childNodes.filter((n) => n.nodeType === 1).pop();
  assert.ok(last?.classList.contains('home-cta'), '最后一个区块不是 CTA');
  assert.ok(last.querySelector('a[href^="mailto:"]'), '缺少写信按钮');
  assert.ok(last.querySelectorAll('a').some((a) => /index\.xml$/.test(a.getAttribute('href') || '')), '缺少 RSS 按钮');
});

test('横幅封面移到关于页：800 / 1440 两个宽度的 WebP，带 srcset、sizes、宽高，不懒加载', stage(6), () => {
  assert.equal(page(HOME).querySelector('.page-cover'), null, '首页不应再有横幅封面');
  const img = page(ABOUT).querySelector('.page-cover img');
  assert.ok(img, '关于页缺少 .page-cover img');
  const candidates = (img.getAttribute('srcset') || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const c of candidates) assert.match(c, /\.webp\s+\d+w$/);
  assert.deepEqual(candidates.map((c) => Number(c.match(/(\d+)w$/)?.[1])), [800, 1440]);
  const missing = [img.getAttribute('src'), ...srcsetUrls(img.getAttribute('srcset'))]
    .filter((u) => !exists(resolveUrl(ABOUT, u).file));
  assert.deepEqual(missing, [], '封面图文件不存在');
  assert.match(img.getAttribute('src') || '', /\.webp$/);
  assert.ok(img.getAttribute('sizes'), '缺少 sizes');
  assert.ok(Number(img.getAttribute('width')) > 0 && Number(img.getAttribute('height')) > 0, '缺少宽高');
  assert.notEqual(img.getAttribute('loading'), 'lazy', '首屏封面不应懒加载');
  const expected = toml().match(/coverPosition\s*=\s*"([^"]+)"/)?.[1] ?? 'center 40%';
  const style = img.getAttribute('style') || '';
  assert.ok(style.replace(/\s+/g, ' ').includes(`object-position: ${expected}`), `style 为：${style}`);
});

test('封面高度：电脑 280px、手机 160px；深色调暗；关于页卡片压在封面下沿', stage(6), () => {
  const css = cssText();
  const f = css.replace(/\s+/g, '');
  assert.match(f, /\.page-cover\{height:280px/);
  assert.match(f, /@media\(max-width:640px\)\{[^@]*\.page-cover\{height:160px/);
  assert.match(css, /html\.dark \.page-cover img\{[^}]*filter:brightness\(/);
  assert.match(f, /\.page-cover\+\.surface\{[^}]*margin-top:-/);
  assert.ok(page(ABOUT).querySelector('.page-cover + .surface'), '关于页卡片没有紧跟封面');
});

test('骨架屏：首页为居中首屏 + 画廊 + 技能网格，列表页为画廊，关于页带封面', stage(6), () => {
  const js = jsText();
  for (const c of ['skeleton__intro', 'skeleton__pill', 'skeleton__gallery', 'skeleton__tiles', 'skeleton__cover']) {
    assert.ok(js.includes(c), `骨架屏缺少 ${c}`);
  }
  assert.doesNotMatch(js, /class="skeleton__line/, '文字行占位缺少 sk 类，看不见');
});
