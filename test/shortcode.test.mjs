// 用 test/fixtures/content 单独构建一次（同一份 hugo.toml 和模板），检查正式文章覆盖不到的情况：
// callout shortcode 的各种写法、长篇中文的阅读时长
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';
import { ROOT, stage } from './helpers/site.mjs';

const OUT = join(ROOT, '.test-build', 'fixture');

let built = null;
function build() {
  if (!built) {
    built = spawnSync('hugo', ['--contentDir', 'test/fixtures/content', '--destination', OUT, '--cleanDestinationDir', '--logLevel', 'warn'], { cwd: ROOT, encoding: 'utf8' });
  }
  return built;
}
const fixturePage = (slug) => parse(readFileSync(join(OUT, 'posts', slug, 'index.html'), 'utf8'));

test('fixture 站点构建成功，且没有 WARN / ERROR', stage(7), () => {
  const r = build();
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(`${r.stdout}\n${r.stderr}`.split(/\r?\n/).filter((l) => /\b(WARN|ERROR)\b/.test(l)), []);
});

test('callout shortcode：位置参数 / 命名参数、Markdown 内容、无效颜色回落为灰色', stage(7), () => {
  assert.equal(build().status, 0);
  const root = fixturePage('callout-fixture');
  const callouts = root.querySelectorAll('.prose aside.callout').filter((a) => !a.classList.contains('callout--summary'));
  assert.deepEqual(
    callouts.map((a) => [a.querySelector('.callout__icon')?.text.trim(), a.getAttribute('data-color')]),
    [['⚠️', 'red'], ['📌', 'gray'], ['🔥', 'gray']],
  );
  assert.equal(callouts[0].querySelector('.callout__body strong')?.text, '注意', 'Markdown 没有渲染');
  assert.ok(callouts[0].querySelector('.callout__body em'), 'Markdown 没有渲染');
});

// 约 1600 个汉字：按中文字数（约 500 字/分钟）应为 3～5 分钟；没开 hasCJKLanguage 时只会算出 1 分钟
test('长篇中文按字数估算阅读时长', stage(7), () => {
  assert.equal(build().status, 0);
  const dd = fixturePage('reading-time-fixture').querySelector('dd[data-minutes]');
  const n = Number(dd?.getAttribute('data-minutes'));
  assert.ok(n >= 3 && n <= 5, `阅读时长为：${n}`);
  assert.equal(dd.text.trim(), `约 ${n} 分钟`);
});
