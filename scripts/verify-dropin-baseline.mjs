/**
 * 实验田 drop-in 版本防护 · 零依赖
 * 逐文件比对 scripts/dropin-baseline.json 的 sha256（真源：md3e-try@main 与
 * orbital-drift 第 21 轮收敛包双证一致）。
 * 目的：防止搬迁时误取老版本（如 r45/bare-host3 的 6 文件差异版、
 * r45/md1 的 23 文件早期版）。失败退出码 1。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DI = join(ROOT, 'src/drop-in');
const baseline = JSON.parse(readFileSync(join(ROOT, 'scripts/dropin-baseline.json'), 'utf8'));

function walk(dir, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}
const files = walk(DI).map((p) => relative(DI, p).split('\\').join('/'));
const sha = (p) => createHash('sha256').update(readFileSync(join(DI, p))).digest('hex');
const errors = [];
for (const [name, hash] of Object.entries(baseline)) {
  if (!files.includes(name)) errors.push(`缺文件 ${name}`);
  else if (sha(name) !== hash) errors.push(`版本漂移 ${name}（疑似老版本）`);
}
for (const f of files) if (!(f in baseline)) errors.push(`未登记文件 ${f}`);
if (errors.length) {
  console.error('  ❌ drop-in 版本校验失败：\n' + errors.map((e) => '     ' + e).join('\n'));
  process.exit(1);
}
console.log(`  ✅ drop-in 版本校验通过 · ${files.length} 文件 · 与实验田 md3e-try@main 逐位一致`);
