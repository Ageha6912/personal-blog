import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, walk, page, read, jsText, stage } from './helpers/site.mjs';

const htmlPages = walk();

test('不再加载 three.js、gsap、lenis', stage(1), () => {
  const hits = [];
  for (const rel of htmlPages) {
    for (const s of page(rel).querySelectorAll('script[src]')) {
      const src = s.getAttribute('src');
      if (/three|gsap|lenis/i.test(src)) hits.push(`${rel}: ${src}`);
    }
  }
  assert.deepEqual(hits, []);
});

test('页面和脚本里不再有阅读量', stage(1), () => {
  assert.deepEqual(htmlPages.filter((rel) => read(rel).includes('次阅读')), []);
  assert.ok(!jsText().includes('view-count-'), 'JS 里仍有阅读量的 localStorage 逻辑');
});

test('已停用特效的 DOM 已移除', stage(1), () => {
  const ids = ['particleBg', 'warpText', 'warpSandbox', 'warpGradientScheme'];
  const hits = [];
  for (const rel of htmlPages) {
    for (const id of ids) if (page(rel).getElementById(id)) hits.push(`${rel}: #${id}`);
  }
  assert.deepEqual(hits, []);
});

test('JS 打包已压缩', stage(1), () => {
  const js = jsText();
  assert.ok(js.length > 0, '没有找到 JS 打包文件');
  assert.ok(!js.includes('====='), 'JS 打包里仍有注释横幅，说明没有压缩');
});

test('仓库里已删除 legacy/ 和 .tmp-verify/', stage(1), () => {
  assert.equal(existsSync(join(ROOT, 'legacy')), false, 'legacy/ 仍存在');
  assert.equal(existsSync(join(ROOT, '.tmp-verify')), false, '.tmp-verify/ 仍存在');
});

test('README 描述的是当前的 Hugo 站点', stage(1), () => {
  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  assert.match(readme, /Hugo/);
  assert.match(readme, /npm test/);
  assert.doesNotMatch(readme, /单 HTML 文件/);
});
