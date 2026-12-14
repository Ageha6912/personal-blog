import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walk, page, exists, isExternal, resolveUrl, srcsetUrls } from './helpers/site.mjs';

// 每个页面里的站内链接、样式、脚本、图片都必须指向真实文件；带锚点的还要指向真实 id
for (const rel of walk()) {
  test(`站内链接可达：${rel}`, () => {
    const root = page(rel);
    const refs = [
      ...root.querySelectorAll('a[href], link[href]').map((el) => el.getAttribute('href')),
      ...root.querySelectorAll('script[src], img[src], source[src]').map((el) => el.getAttribute('src')),
      ...root.querySelectorAll('img[srcset], source[srcset]').flatMap((el) => srcsetUrls(el.getAttribute('srcset'))),
    ];
    const broken = [];
    for (const url of refs) {
      if (!url || isExternal(url)) continue;
      const { file, hash } = resolveUrl(rel, url);
      if (!exists(file)) {
        broken.push(`${url} → ${file} 不存在`);
        continue;
      }
      if (hash && file.endsWith('.html') && !page(file).getElementById(hash)) {
        broken.push(`${url} → 锚点 #${hash} 不存在`);
      }
    }
    assert.deepEqual(broken, []);
  });
}
