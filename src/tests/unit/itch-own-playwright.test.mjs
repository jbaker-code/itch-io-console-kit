/**
 * itch-own-playwright.test.mjs — a kit with its own copy of Playwright (the normal shape: its devDependencies pin
 * @playwright/test, and the SDK is `file:`-linked from somewhere else) can run `itch images` and `itch verify`.
 *
 * Found in 03-nes-copy-consume: those two verbs got Chromium from the kit's Playwright but imported `expect` from the SDK's own
 * copy through src/tests/browser/lib/page.mjs, and Playwright refuses to be loaded twice ("Requiring @playwright/test second
 * time"). The fix is that nothing the Node tools import may import `@playwright/test` themselves. Two checks:
 *   1. static: no file reachable by relative imports from itch-images.mjs or itch-verify.mjs names the bare specifier
 *      `@playwright/test` (check-chromium.mjs, which does and is not reachable, is the positive control for the scan);
 *   2. dynamic: a scratch copy of the fixture kit whose node_modules holds its OWN copy of playwright (a real copy at another path)
 *      builds its single file, zips it, and `itch images` and `itch verify --only 3` (the boot check) pass.
 * Scratch: os.tmpdir()/itch-io-console-kit/ (a copy of the fixture kit and about 18 MB of Playwright, and the own-playwright-<pid> output folder), both removed in after().
 * Run: node --test src/tests/unit/itch-own-playwright.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { tokenize } from '../../build/inline.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';

const importsOf = (file) => {
  const src = fs.readFileSync(file, 'utf8');
  const toks = tokenize(src, file);
  const out = [];
  toks.forEach((t, i) => {
    if (t.type === 'id' && (t.value === 'import' || t.value === 'from') && toks[i + 1]?.type === 'str' && toks[i - 1]?.value !== '.') out.push(toks[i + 1].value.slice(1, -1));
  });
  return out;
};
function reachable(entry, seen = new Set()) {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  for (const spec of importsOf(entry)) if (spec.startsWith('.')) reachable(path.resolve(path.dirname(entry), spec), seen);
  return seen;
}

test('nothing the itch tools reach imports @playwright/test, so the kit\'s copy is the only one loaded', () => {
  const files = new Set();
  for (const entry of ['src/build/itch-images.mjs', 'src/build/itch-verify.mjs']) reachable(path.join(SDK_ROOT, entry), files);
  assert.ok([...files].some((f) => f.endsWith('tests/browser/lib/page.mjs')), 'the scan reaches page.mjs');
  assert.ok(files.size >= 5, `reached ${files.size} files`);
  const offenders = [...files].filter((f) => importsOf(f).includes('@playwright/test')).map((f) => path.relative(SDK_ROOT, f));
  assert.deepEqual(offenders, []);
  // positive control: the scan does see a bare playwright import where there is one
  assert.ok(importsOf(path.join(SDK_ROOT, 'src/tests/browser/lib/check-chromium.mjs')).includes('@playwright/test'));
});

const copy = await copyFixtureKit();
const OUT = path.join(scratchRoot(SDK_ROOT), `own-playwright-${process.pid}`);
after(() => {
  copy.cleanup();
  if (fs.existsSync(OUT) && fs.realpathSync(OUT).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(OUT, { recursive: true, force: true });
});

test('a kit with its own copy of Playwright builds, zips, makes its itch images and passes the boot check', () => {
  const nm = path.join(copy.dir, 'node_modules');
  for (const pkg of ['@playwright/test', 'playwright', 'playwright-core']) {
    fs.mkdirSync(path.dirname(path.join(nm, pkg)), { recursive: true });
    fs.cpSync(fs.realpathSync(path.join(SDK_ROOT, 'node_modules', pkg)), path.join(nm, pkg), { recursive: true });
  }
  assert.notEqual(fs.realpathSync(path.join(nm, '@playwright/test')), fs.realpathSync(path.join(SDK_ROOT, 'node_modules/@playwright/test')), 'a second, separate copy');
  const bin = path.join(copy.dir, 'bin/fixture-itch');
  const out = OUT;
  const run = (...args) => spawnSync(process.execPath, [bin, ...args], { cwd: copy.dir, encoding: 'utf8' });
  for (const args of [['build', 'single'], ['itch', 'zip', '--out', out], ['itch', 'images', '--out', out], ['itch', 'verify', '--out', out, '--only', '3']]) {
    const r = run(...args);
    assert.equal(r.status, 0, `${args.join(' ')}\n${r.stdout}\n${r.stderr}`);
  }
  assert.ok(fs.existsSync(path.join(out, 'cover-630x500.png')) || fs.readdirSync(out).some((f) => f.endsWith('.png')), 'images were written');
});
