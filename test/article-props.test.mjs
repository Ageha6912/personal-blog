import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT, page, postSlugs, cssText, stage } from './helpers/site.mjs';

const src = (slug) => readFileSync(join(ROOT, 'content', 'posts', `${slug}.md`), 'utf8');
const fmVal = (text, key) => text.match(new RegExp(`^${key}:\\s*"?([^"\\r\\n]+)"?`, 'm'))?.[1]?.trim();
const fmTags = (text) => [...(text.match(/^tags:\s*\[([^\]]*)\]/m)?.[1] || '').matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const gitDate = (slug) =>
  execFileSync('git', ['log', '-1', '--format=%as', '--', `content/posts/${slug}.md`], { cwd: ROOT, encoding: 'utf8' }).trim();
const days = (a, b) => Math.abs(new Date(a) - new Date(b)) / 86400000;

// 属性栏：[名称, dd 节点]
const props = (rel) =>
  page(rel)
    .querySelectorAll('.post-head__title + dl.post-props .post-prop')
    .map((row) => {
      const dt = row.querySelector('dt');
      const icon = dt.querySelector('.post-prop__icon')?.text ?? '';
      return [dt.text.replace(icon, '').trim(), row.querySelector('dd')];
    });

for (const slug of postSlugs()) {
  const rel = `posts/${slug}/index.html`;

  test(`${slug}：标题下方是 Notion 属性栏（发布日期、标签、阅读时长）`, stage(7), () => {
    const rows = props(rel);
    const labels = rows.map(([l]) => l);
    assert.deepEqual(labels.slice(0, 3), ['发布日期', '标签', '阅读时长']);
    assert.ok(labels.length === 3 || (labels.length === 4 && labels[3] === '最后更新'), `属性为：${labels.join('、')}`);
    const text = src(slug);
    assert.equal(rows[0][1].querySelector('time')?.getAttribute('datetime'), fmVal(text, 'date'));
    assert.deepEqual(rows[1][1].querySelectorAll('.post-card__tag').map((t) => t.text.trim()), fmTags(text));
    assert.equal(page(rel).querySelector('.post-head__meta'), null, '旧的元信息行还在');
  });

  test(`${slug}：阅读时长显示为「约 N 分钟」`, stage(7), () => {
    const dd = props(rel).find(([l]) => l === '阅读时长')?.[1];
    const n = Number(dd?.getAttribute('data-minutes'));
    assert.ok(Number.isInteger(n) && n >= 1 && n <= 10, `阅读时长为：${n}`);
    assert.equal(dd.text.trim(), `约 ${n} 分钟`);
  });

  test(`${slug}：「最后更新」来自 git，与发布日期相同时不显示`, stage(7), () => {
    const pub = fmVal(src(slug), 'date');
    const lastmod = fmVal(src(slug), 'lastmod') || gitDate(slug);
    const dd = props(rel).find(([l]) => l === '最后更新')?.[1];
    if (days(lastmod, pub) < 1) {
      assert.equal(dd, undefined, '更新日期与发布日期相同却显示了「最后更新」');
      return;
    }
    assert.ok(dd, '缺少「最后更新」');
    const shown = dd.querySelector('time')?.getAttribute('datetime');
    assert.ok(days(shown, lastmod) <= 1, `显示 ${shown}，应为 ${lastmod}`);
    assert.ok(new Date(shown) >= new Date(pub), '更新日期早于发布日期');
  });

  test(`${slug}：summary 显示为正文开头的 💡 提示块，颜色同第一个标签`, stage(7), () => {
    const root = page(rel);
    const first = root.querySelector('.prose').childNodes.find((n) => n.nodeType === 1);
    assert.ok(first?.classList.contains('callout--summary'), '正文第一个元素不是 summary 提示块');
    assert.equal(first.querySelector('.callout__icon')?.text.trim(), '💡');
    assert.equal(first.querySelector('.callout__body')?.text.trim(), fmVal(src(slug), 'summary'));
    assert.equal(first.getAttribute('data-color'), root.querySelector('.post-props .post-card__tag')?.getAttribute('data-color'));
    assert.equal(root.querySelector('.post-head__summary'), null, '标题下方仍有旧的摘要段落');
  });
}

// 现有文章都不到 500 字，开不开 hasCJKLanguage 都是 1 分钟；是否真正按中文字数估算，由 shortcode.test.mjs 里的长文 fixture 验证
test('front matter 里的 lastmod 不早于发布日期', stage(7), () => {
  const bad = postSlugs().filter((s) => {
    const lm = fmVal(src(s), 'lastmod');
    return lm && new Date(lm) < new Date(fmVal(src(s), 'date'));
  });
  assert.deepEqual(bad, []);
});

test('配置了 hasCJKLanguage（中文按字数估算阅读时长）', stage(7), () => {
  assert.match(readFileSync(join(ROOT, 'hugo.toml'), 'utf8'), /^hasCJKLanguage\s*=\s*true/m);
});

test('打开 enableGitInfo，CI 拉取完整 git 历史', stage(7), () => {
  const toml = readFileSync(join(ROOT, 'hugo.toml'), 'utf8');
  assert.match(toml, /^enableGitInfo\s*=\s*true/m);
  assert.match(toml, /lastmod\s*=\s*\["lastmod",\s*":git"/);
  assert.match(readFileSync(join(ROOT, '.github', 'workflows', 'deploy.yml'), 'utf8'), /fetch-depth:\s*0/);
});

test('提示块样式：Notion 底色，九种颜色都有', stage(7), () => {
  const css = cssText().replace(/\s+/g, '');
  assert.match(css, /\.callout\{[^}]*--callout-bg:/);
  for (const c of ['brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red']) {
    assert.match(css, new RegExp(`\\.callout\\[data-color="?${c}"?\\]`));
  }
});
