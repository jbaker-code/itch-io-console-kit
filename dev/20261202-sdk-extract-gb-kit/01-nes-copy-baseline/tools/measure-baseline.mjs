#!/usr/bin/env node
// Usage: node measure-baseline.mjs [copyDir] [--skip-suites] [--out file]
// Re-measures the NES-kit copy: runs build:single twice (determinism), build:itch,
// then the unit/browser/electron suites; prints a JSON-ish report with counts + sha256.
// Default copyDir: <project root>/tmp/nes-kit-copy. Zero deps.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2);
const skip = args.includes('--skip-suites');
const oi = args.indexOf('--out');
const outFile = oi >= 0 ? args[oi + 1] : null;
const pos = args.filter((a, i) => !a.startsWith('--') && i !== oi + 1);
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../../..');
const copy = resolve(pos[0] || join(root, 'tmp/nes-kit-copy'));
const sha = p => createHash('sha256').update(readFileSync(p)).digest('hex');
const run = (script) => {
  const t = Date.now();
  const r = spawnSync('npm', ['run', script], { cwd: copy, encoding: 'utf8', maxBuffer: 1 << 28 });
  return { exit: r.status, out: (r.stdout || '') + (r.stderr || ''), secs: ((Date.now() - t) / 1000).toFixed(1) };
};
const strip = s => s.replace(/\x1b\[[0-9;]*m/g, '');
const rep = { copy, builds: {}, suites: {} };
const single = join(copy, 'dist/single-file/one-hundred-squares.html');
const b1 = run('build:single'); const h1 = sha(single);
const b2 = run('build:single'); const h2 = sha(single);
rep.builds.single = { exit: [b1.exit, b2.exit], sha256_run1: h1, sha256_run2: h2, deterministic: h1 === h2 };
const bi = run('build:itch');
rep.builds.itch = { exit: bi.exit };
for (const f of ['dist/itch-io/one-hundred-squares-html5.zip', 'dist/itch-io/itch-page.md']) {
  if (existsSync(join(copy, f))) rep.builds.itch[f] = sha(join(copy, f));
}
if (!skip) {
  const u = run('test'); const o = strip(u.out);
  rep.suites.unit = { exit: u.exit, secs: u.secs, tests: +(/ℹ tests (\d+)/.exec(o) || [])[1], pass: +(/ℹ pass (\d+)/.exec(o) || [])[1], fail: +(/ℹ fail (\d+)/.exec(o) || [])[1], skipped: +(/ℹ skipped (\d+)/.exec(o) || [])[1] };
  for (const [k, s] of [['browser', 'test:browser'], ['electron', 'test:electron']]) {
    const r = run(s); const o = strip(r.out);
    const n = re => +((re.exec(o) || [])[1] || 0);
    rep.suites[k] = { exit: r.exit, secs: r.secs, passed: n(/(\d+) passed/), failed: n(/(\d+) failed/), skipped: n(/(\d+) skipped/), flaky: n(/(\d+) flaky/) };
  }
}
const text = JSON.stringify(rep, null, 2) + '\n';
if (outFile) writeFileSync(outFile, text);
process.stdout.write(text);
process.exit(Object.values(rep.suites).some(s => s.exit !== 0) || rep.builds.itch.exit !== 0 ? 1 : 0);
