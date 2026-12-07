#!/usr/bin/env node
/**
 * list-tests.mjs — run every *.test.mjs of a folder, one file per `node --test` run, and write one JSON line per
 * test: { file, name, status, depth }. The TAP reporter does not name the file, so the files are run one by one.
 *
 * Why: the 03-nes-copy-consume reconciliation needs "file + test name + result" for the baseline (505 tests) and for
 * the rewired kit and the SDK, and `node --test` over a folder does not say which file a test came from.
 *
 * Usage:  node list-tests.mjs <cwd> <test-dir-relative-to-cwd> <out.jsonl> [--jobs N]
 * Example: node list-tests.mjs /path/to/copy src/tests/unit out.jsonl --jobs 3
 * Output: <out.jsonl>, and a final line on stdout: `files N tests N pass N fail N skip N`.
 * Exit:   0 always when the runs completed (failures are in the data); 2 on bad usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const [cwd, dir, out, ...rest] = process.argv.slice(2);
if (!cwd || !dir || !out) { console.error('usage: list-tests.mjs <cwd> <test-dir> <out.jsonl> [--jobs N]'); process.exit(2); }
const jobs = rest[0] === '--jobs' ? Number(rest[1]) : 2;
const files = fs.readdirSync(path.join(cwd, dir)).filter((f) => f.endsWith('.test.mjs')).sort();

function runOne(file) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['--test', '--test-reporter=tap', path.join(dir, file)], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.stderr.on('data', (d) => { text += d; });
    child.on('close', () => {
      const rows = [];
      for (const line of text.split('\n')) {
        const m = /^(\s*)(not ok|ok) \d+ - (.*?)(?: # (SKIP|TODO).*)?$/.exec(line);
        if (!m) continue;
        const status = m[4] === 'SKIP' ? 'skip' : m[2] === 'ok' ? 'pass' : 'fail';
        rows.push({ file, name: m[3], status, depth: m[1].length / 4 });
      }
      resolve(rows);
    });
  });
}

const all = [];
let next = 0;
await Promise.all(Array.from({ length: jobs }, async () => {
  while (next < files.length) {
    const f = files[next++];
    all.push(...(await runOne(f)));
  }
}));
all.sort((a, b) => a.file.localeCompare(b.file));
fs.writeFileSync(out, all.map((r) => JSON.stringify(r)).join('\n') + '\n');
const c = (s) => all.filter((r) => r.status === s).length;
console.log(`files ${files.length} tests ${all.length} pass ${c('pass')} fail ${c('fail')} skip ${c('skip')}`);
