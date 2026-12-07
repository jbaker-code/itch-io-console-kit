/**
 * scratch-root.test.mjs — src/build/scratch-root.mjs: where scratch goes. Real folders, a fake temp dir and fake project roots made
 * inside it; nothing is written outside the scratch-unit-* folder this file makes under os.tmpdir()/<this project's folder>/, removed in after().
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scratchRoot, scratchDir } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const REAL_TMP = fs.realpathSync(os.tmpdir());
const BASE = fs.mkdtempSync(path.join(scratchRoot(SDK_ROOT), 'scratch-unit-'));
after(() => { if (fs.realpathSync(BASE).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(BASE, { recursive: true, force: true }); });   // our own mkdtemp folder
const made = (...parts) => { const d = path.join(BASE, ...parts); fs.mkdirSync(d, { recursive: true }); return d; };

test('a project outside the temp dir gets <tmpdir>/<its folder name>', () => {
  const tmp = made('fake-tmp');
  const project = made('elsewhere', 'my-kit');
  assert.equal(scratchRoot(project, { tmp }), path.join(fs.realpathSync(tmp), 'my-kit'));
});

test('the SDK root gets <real tmpdir>/<the SDK folder name>, and the real tmpdir is the resolved one', () => {
  assert.equal(scratchRoot(SDK_ROOT), path.join(REAL_TMP, path.basename(fs.realpathSync(SDK_ROOT))));   // source-audit: allow (the expected value, not a scratch path)
});

test('a project that lives under the temp dir shares the scratch root of the top folder it lives in', () => {
  const tmp = made('fake-tmp2');
  const top = path.join(tmp, 'some-kit');
  const copy = path.join(top, 'fixture-kits', 'copy-1');
  fs.mkdirSync(copy, { recursive: true });
  assert.equal(scratchRoot(copy, { tmp }), path.join(fs.realpathSync(tmp), 'some-kit'));
  assert.equal(scratchRoot(top, { tmp }), path.join(fs.realpathSync(tmp), 'some-kit'));
});

test('a symlinked project root is resolved first, so the folder name is the real one', () => {
  const tmp = made('fake-tmp3');
  const real = made('elsewhere3', 'real-name');
  const link = path.join(BASE, 'link-name');
  fs.symlinkSync(real, link, 'dir');
  assert.equal(scratchRoot(link, { tmp }), path.join(fs.realpathSync(tmp), 'real-name'));
});

test('scratchRoot makes nothing; scratchDir makes the folder and returns it', () => {
  const dir = scratchDir(SDK_ROOT, path.basename(BASE), 'probe', 'a');
  assert.equal(dir, path.join(BASE, 'probe', 'a'));
  assert.equal(fs.statSync(dir).isDirectory(), true);
  assert.equal(scratchDir(SDK_ROOT, path.basename(BASE), 'probe', 'a'), dir, 'twice is fine');
  const tmp = made('fake-tmp4');
  const project = made('elsewhere4', 'proj');
  const before = fs.readdirSync(tmp);
  scratchRoot(project, { tmp });
  assert.deepEqual(fs.readdirSync(tmp), before, 'scratchRoot alone creates nothing');
});

test('a project root that does not exist throws rather than guessing a name', () => {
  assert.throws(() => scratchRoot(path.join(BASE, 'no-such-folder')), /ENOENT/);
});
