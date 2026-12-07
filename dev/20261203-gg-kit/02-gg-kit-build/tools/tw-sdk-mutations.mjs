/**
 * tw-sdk-mutations.mjs — test-writer r1: S1's SDK tests (src/tests/unit/source-audit.test.mjs, cleanup-guards.test.mjs) can fail.
 * Copies the SDK's src/ and package.json into scratch (node_modules symlinked), weakens src/tests/lib/source-audit.mjs one way per
 * copy and runs the two test files there. Expected: red on every mutation, green on the clean copy.
 * Usage: node tw-sdk-mutations.mjs --sdk <itch-io-console-kit> --scratch <dir under the temp dir>
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (i % 2 ? acc : [...acc, [v.slice(2), all[i + 1]]]), []));
const SDK = path.resolve(args.sdk); const BASE = path.resolve(args.scratch);
const F = 'src/tests/lib/source-audit.mjs';
const CASES = [
  ['clean', null, null],
  ['M4-resolve-allowed', "if (wrappedBy('resolve') || wrappedBy('normalize')) {", 'if (false) {'],
  ['M3-built-on-ignored', 'if (builtOn(rs, n)) bad(', 'if (false) bad('],
  ['bare-tmpdir-ignored', "bad(t.start, `os.tmpdir() outside a fs.realpathSync(os.tmpdir()) guard: ${USE_SCRATCH}`);", '/* mutated */'],
  ['env-TMPDIR-ignored', "if (t.type === 'id' && /^(TMPDIR|TMP|TEMP)$/.test(t.value)", "if (false && /^(TMPDIR|TMP|TEMP)$/.test(t.value)"],
  ['allow-marker-everywhere', "if (/\\/\\/.*\\bsource-audit: allow\\b/.test(lines[n - 1])) return;", 'return;'],
];
let failed = 0;
for (const [name, from, to] of CASES) {
  const dir = path.join(BASE, name);
  fs.cpSync(path.join(SDK, 'src'), path.join(dir, 'src'), { recursive: true });
  for (const f of ['package.json', 'CLAUDE.md']) fs.copyFileSync(path.join(SDK, f), path.join(dir, f));
  fs.symlinkSync(path.join(SDK, 'node_modules'), path.join(dir, 'node_modules'));
  if (from) { const p = path.join(dir, F); const t = fs.readFileSync(p, 'utf8'); if (!t.includes(from)) throw new Error(`${name}: target not found`); fs.writeFileSync(p, t.replace(from, to)); }
  const r = spawnSync(process.execPath, ['--test', 'src/tests/unit/source-audit.test.mjs', 'src/tests/unit/cleanup-guards.test.mjs'], { encoding: 'utf8', cwd: dir });
  const ok = from ? r.status !== 0 : r.status === 0;
  const fails = [...new Set([...r.stdout.matchAll(/^\s*✖ (.+?) \(\d/gm)].map((m) => m[1]).filter((t) => !t.startsWith('src/')))];
  console.log(`${ok ? 'as expected' : 'NOT AS EXPECTED'}  ${name}  exit ${r.status}  ${(r.stdout.match(/ℹ fail \d+/) ?? ['?'])[0]}  ${fails.slice(0, 3).join(' | ').slice(0, 250)}`);
  if (!ok) failed++;
}
process.exitCode = failed ? 1 : 0;
