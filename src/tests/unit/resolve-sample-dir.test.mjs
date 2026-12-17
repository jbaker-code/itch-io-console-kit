/**
 * resolve-sample-dir.test.mjs — resolveSampleDir(kitRoot) in src/build/layout.mjs: where a kit's shipped sample game lives.
 *
 *   - only <root>/example/            → <root>/example
 *   - only <root>/src/example/        → <root>/src/example   (a kit that ships the sample inside its npm tarball)
 *   - both                            → <root>/example wins (the older layout takes precedence)
 *   - neither                         → <root>/example (the default only words the "does not exist" error)
 *   - the `sample` verb names the resolved dir in its "does not exist" refusal (a scratch copy of Fixture Pocket with no example, no build spawned)
 * Everything runs in scratch folders under os.tmpdir(). Run: node --test src/tests/unit/resolve-sample-dir.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { resolveSampleDir } from '../../build/layout.mjs';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchDir } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const BASE = fs.mkdtempSync(path.join(scratchDir(SDK_ROOT, 'resolve-sample-dir'), 'run-'));
after(() => { if (fs.realpathSync(BASE).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(BASE, { recursive: true, force: true }); });
let n = 0;
const root = (...dirs) => {
  const r = path.join(BASE, `r${++n}`);
  fs.mkdirSync(r, { recursive: true });
  for (const d of dirs) fs.mkdirSync(path.join(r, d), { recursive: true });
  return r;
};

test('only example/ exists: the sample dir is <root>/example', () => {
  const r = root('example');
  assert.equal(resolveSampleDir(r), path.join(r, 'example'));
});

test('only src/example/ exists: the sample dir is <root>/src/example', () => {
  const r = root('src/example');
  assert.equal(resolveSampleDir(r), path.join(r, 'src', 'example'));
});

test('both exist: example/ wins over src/example/', () => {
  const r = root('example', 'src/example');
  assert.equal(resolveSampleDir(r), path.join(r, 'example'));
});

test('neither exists: falls back to <root>/example, which only words the error', () => {
  const r = root('src');
  assert.equal(resolveSampleDir(r), path.join(r, 'example'));
  assert.equal(fs.existsSync(path.join(r, 'example')), false, 'the resolver does not create anything');
});

test('the sample verb with no example game refuses and names the resolved dir', async () => {
  const copy = await copyFixtureKit();
  try {
    fs.renameSync(path.join(copy.dir, 'example'), path.join(copy.dir, 'example-aside'));
    const r = spawnSync(process.execPath, [path.join(copy.dir, 'bin/fixture-itch'), 'sample'], { cwd: copy.dir, encoding: 'utf8' });
    assert.equal(r.status, 1, r.stderr);
    assert.ok(r.stderr.includes(`${path.join(resolveSampleDir(copy.dir))} does not exist`), `names the resolved dir: ${r.stderr}`);
    assert.match(r.stderr, /the kit has no example game/);
  } finally { copy.cleanup(); }
});
