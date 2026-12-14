import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLog, exists, postSlugs } from './helpers/site.mjs';

test('Hugo 构建成功，且没有 WARN / ERROR', () => {
  const log = buildLog();
  assert.equal(log.status, 0, '构建退出码不为 0');
  const lines = `${log.stdout}\n${log.stderr}`
    .split(/\r?\n/)
    .filter((l) => /\b(WARN|ERROR)\b/.test(l));
  assert.deepEqual(lines, []);
});

test('关键页面全部生成', () => {
  const expected = [
    'index.html',
    'posts/index.html',
    'about/index.html',
    'acknowledgements/index.html',
    'index.xml',
    'sitemap.xml',
    ...postSlugs().map((s) => `posts/${s}/index.html`),
  ];
  assert.deepEqual(expected.filter((f) => !exists(f)), []);
});
