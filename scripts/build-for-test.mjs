// 为测试构建站点：输出到 .test-build/site，构建日志写入 .test-build/build.json。
// 与线上部署使用同样的 `hugo --gc`，只是输出目录不同，不会动到 public/。
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const outRoot = join(root, '.test-build');
const site = join(outRoot, 'site');

rmSync(outRoot, { recursive: true, force: true });
mkdirSync(outRoot, { recursive: true });

const args = ['--gc', '--cleanDestinationDir', '--destination', site, '--logLevel', 'warn'];
const r = spawnSync('hugo', args, { cwd: root, encoding: 'utf8' });
if (r.error) {
  console.error('无法运行 hugo：', r.error.message);
  process.exit(1);
}

writeFileSync(
  join(outRoot, 'build.json'),
  JSON.stringify({ status: r.status, stdout: r.stdout, stderr: r.stderr }, null, 2),
);
process.stdout.write(r.stdout);
process.stderr.write(r.stderr);
process.exit(r.status ?? 1);
