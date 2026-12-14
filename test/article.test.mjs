import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, page, postSlugs, cssText, jsText, stage } from './helpers/site.mjs';

const headingsOf = (root) => root.querySelectorAll('.prose h2, .prose h3');
// 锚点链接可能被模板转成百分号编码，统一解码后再和 id 比较
const frag = (href) => decodeURIComponent((href || '').replace(/^#/, ''));
const flatCss = () => cssText().replace(/\s+/g, '');
const headingText = (h) => h.text.replace(/#\s*$/, '').trim();

for (const slug of postSlugs()) {
  const rel = `posts/${slug}/index.html`;

  test(`${slug}：小标题是真正的标题，而不是单独成段的加粗文字`, stage(3), () => {
    const root = page(rel);
    const boldParas = root
      .querySelectorAll('.prose p')
      .filter((p) => /^<strong>[^<]*<\/strong>$/.test(p.innerHTML.trim()))
      .map((p) => p.text.trim());
    assert.deepEqual(boldParas, []);
    assert.ok(root.querySelectorAll('.prose h2').length > 0, '正文里没有 h2');
  });

  test(`${slug}：每个标题都有 id 和锚点链接`, stage(3), () => {
    const problems = [];
    for (const h of headingsOf(page(rel))) {
      const id = h.getAttribute('id');
      if (!id) {
        problems.push(`缺少 id：${h.text.trim()}`);
        continue;
      }
      const a = h.querySelector('a.heading-anchor');
      if (!a || frag(a.getAttribute('href')) !== id) problems.push(`缺少锚点链接：#${id}`);
    }
    assert.deepEqual(problems, []);
  });

  test(`${slug}：目录仅在标题不少于 3 个时生成，且条目指向真实标题`, stage(3), () => {
    const root = page(rel);
    const heads = headingsOf(root);
    const ids = heads.map((h) => h.getAttribute('id'));
    const toc = root.querySelector('nav.toc');
    if (ids.length < 3) {
      assert.equal(toc, null, '标题少于 3 个却生成了目录');
      return;
    }
    assert.ok(toc, '标题不少于 3 个却没有目录');
    const links = toc.querySelectorAll('a[href^="#"]');
    assert.deepEqual(links.map((a) => frag(a.getAttribute('href'))), ids);
    // 目录文字不能带上标题后的锚点 #
    assert.deepEqual(links.map((a) => a.text.trim()), heads.map(headingText));
  });
}

test('源文件里没有单独成段的加粗小标题（请用 ## / ###）', stage(3), () => {
  const dir = join(ROOT, 'content', 'posts');
  const bad = readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .filter((f) => /^\*\*[^*\r\n]+\*\*[ \t]*\r?$/m.test(readFileSync(join(dir, f), 'utf8')));
  assert.deepEqual(bad, []);
});

test('搜索索引的正文不含标题锚点的 #', stage(3), () => {
  const raw = page('posts/index.html').querySelector('#postsIndex')?.rawText || '[]';
  const bodies = JSON.parse(raw).map((p) => p.body);
  assert.ok(bodies.length > 0, '搜索索引为空');
  const titles = postSlugs().flatMap((s) => headingsOf(page(`posts/${s}/index.html`)).map(headingText));
  const hits = titles.filter((t) => bodies.some((b) => b.includes(`${t}#`)));
  assert.deepEqual(hits, []);
});

test('正文栏收窄到阅读宽度，目录只在宽屏（≥1280px）显示', stage(3), () => {
  const css = flatCss();
  assert.match(css, /\.single-page\.post-body[^{]*\{width:min\(var\(--content-width\)/);
  assert.match(css, /\.toc\{display:none/);
  assert.match(css, /@media\(min-width:1280px\)\{\.toc\{display:block/);
});

test('文章页脚本已打包：标题锚点复制、目录高亮', stage(3), () => {
  const js = jsText();
  assert.deepEqual(['heading-anchor', 'nav.toc', 'is-active', 'clipboard'].filter((h) => !js.includes(h)), []);
});

test('代码高亮按 class 输出，浅色和深色各一套', stage(3), () => {
  const toml = readFileSync(join(ROOT, 'hugo.toml'), 'utf8');
  assert.match(toml, /noClasses\s*=\s*false/);
  const css = cssText();
  assert.match(css, /\.chroma/);
  assert.match(css, /html\.dark \.chroma/);
});
