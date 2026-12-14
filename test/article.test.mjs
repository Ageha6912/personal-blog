import { test } from 'node:test';
import assert from 'node:assert/strict';
import { page, postSlugs, cssText, stage } from './helpers/site.mjs';

const headingsOf = (root) => root.querySelectorAll('.prose h2, .prose h3');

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
      if (!h.querySelector(`a.heading-anchor[href="#${id}"]`)) problems.push(`缺少锚点链接：#${id}`);
    }
    assert.deepEqual(problems, []);
  });

  test(`${slug}：目录仅在标题不少于 3 个时生成，且条目指向真实标题`, stage(3), () => {
    const root = page(rel);
    const ids = headingsOf(root).map((h) => h.getAttribute('id'));
    const toc = root.querySelector('nav.toc');
    if (ids.length < 3) {
      assert.equal(toc, null, '标题少于 3 个却生成了目录');
      return;
    }
    assert.ok(toc, '标题不少于 3 个却没有目录');
    const hrefs = toc.querySelectorAll('a[href^="#"]').map((a) => a.getAttribute('href').slice(1));
    assert.deepEqual(hrefs, ids);
  });
}

test('配置了基于 class 的浅色代码高亮（.chroma）', stage(3), () => {
  assert.match(cssText(), /\.chroma/);
});
