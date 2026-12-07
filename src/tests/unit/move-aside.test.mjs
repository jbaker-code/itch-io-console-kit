// move-aside.mjs on a FAKE project root under os.tmpdir()/itch-io-console-kit/t3-04/. Every path handed to moveAside is inside it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

// CONSOLE_KIT_MOVE_ASIDE names another copy of the module (a mutated one under os.tmpdir()) to run these tests against
const MOD = process.env.CONSOLE_KIT_MOVE_ASIDE ? pathToFileURL(process.env.CONSOLE_KIT_MOVE_ASIDE).href : '../../build/move-aside.mjs';
const { moveAside, MoveAsideError } = await import(MOD);

const BASE = path.join(scratchRoot(SDK_ROOT), 't3-04');
function fake() {
  fs.mkdirSync(BASE, { recursive: true });
  const dir = fs.mkdtempSync(path.join(BASE, `fake-root-${process.pid}-`));
  const root = path.join(dir, 'project');
  const outside = path.join(dir, 'elsewhere');
  fs.mkdirSync(root); fs.mkdirSync(outside);
  const done = () => { if (dir.startsWith(BASE + path.sep)) fs.rmSync(dir, { recursive: true, force: true }); };
  return { root, outside, done };
}

test('a file inside the project is renamed into tmp/safe-to-delete/<bucket>/<name>-<stamp>', () => {
  const f = fake();
  try {
    const file = path.join(f.root, 'dist', 'a.zip');
    fs.mkdirSync(path.dirname(file)); fs.writeFileSync(file, 'old bytes');
    const aside = moveAside(file, 'electron', { root: f.root, stamp: 'S1' });
    assert.equal(aside, path.join(f.root, 'tmp', 'safe-to-delete', 'electron', 'a.zip-S1'));
    assert.equal(fs.readFileSync(aside, 'utf8'), 'old bytes');
    assert.equal(fs.existsSync(file), false);
  } finally { f.done(); }
});

test('a file outside the project lands beside itself as <file>.previous-<stamp>', () => {
  const f = fake();
  try {
    const file = path.join(f.outside, 'b.html');
    fs.writeFileSync(file, 'x');
    const aside = moveAside(file, 'single-file', { root: f.root, stamp: 'S2' });
    assert.equal(aside, `${file}.previous-S2`);
    assert.equal(fs.readFileSync(aside, 'utf8'), 'x');
    assert.equal(fs.existsSync(path.join(f.root, 'tmp')), false, 'nothing was made in the project');
  } finally { f.done(); }
});

test('a folder is renamed whole, and a nested bucket works', () => {
  const f = fake();
  try {
    const dir = path.join(f.root, 'src', 'vendor', 'x');
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'f.js'), '1');
    const aside = moveAside(dir, 'vendor/old', { root: f.root, stamp: 'S3' });
    assert.equal(fs.readFileSync(path.join(aside, 'f.js'), 'utf8'), '1');
    assert.ok(aside.includes(path.join('safe-to-delete', 'vendor', 'old')));
  } finally { f.done(); }
});

test('a cross-device rename copies, verifies size and sha256, then unlinks only that file', () => {
  const f = fake();
  try {
    const file = path.join(f.root, 'c.bin'); const keep = path.join(f.root, 'keep.bin');
    fs.writeFileSync(file, 'payload'); fs.writeFileSync(keep, 'other');
    const calls = [];
    const io = {
      renameSync: () => { const e = new Error('cross-device'); e.code = 'EXDEV'; throw e; },
      unlinkSync: (p) => { calls.push(p); fs.renameSync(p, `${p}.unlinked`); },   // records the call; the file leaves by a rename, the test deletes nothing
    };
    const aside = moveAside(file, 'b', { root: f.root, stamp: 'S4', io });
    assert.deepEqual(calls, [file]);
    assert.equal(fs.readFileSync(aside, 'utf8'), 'payload');
    assert.equal(fs.existsSync(file), false);
    assert.equal(fs.readFileSync(keep, 'utf8'), 'other');
  } finally { f.done(); }
});

test('a failed copy (bytes differ) leaves the source untouched and unlinks nothing', () => {
  const f = fake();
  try {
    const file = path.join(f.root, 'd.bin'); fs.writeFileSync(file, 'precious');
    let unlinked = 0;
    const io = {
      renameSync: () => { const e = new Error('x'); e.code = 'EXDEV'; throw e; },
      copyFileSync: (a, b) => fs.writeFileSync(b, 'pxecious'),   // same size, different bytes
      unlinkSync: () => { unlinked++; },
    };
    assert.throws(() => moveAside(file, 'b', { root: f.root, stamp: 'S5', io }), /does not match/);
    assert.equal(unlinked, 0);
    assert.equal(fs.readFileSync(file, 'utf8'), 'precious');
  } finally { f.done(); }
});

test('a failed copy (truncated) leaves the source untouched and unlinks nothing', () => {
  const f = fake();
  try {
    const file = path.join(f.root, 'd2.bin'); fs.writeFileSync(file, 'precious bytes');
    let unlinked = 0;
    const io = {
      renameSync: () => { const e = new Error('x'); e.code = 'EXDEV'; throw e; },
      copyFileSync: (a, b) => fs.writeFileSync(b, 'precious'),
      unlinkSync: () => { unlinked++; },
    };
    assert.throws(() => moveAside(file, 'b', { root: f.root, stamp: 'S5b', io }), /does not match/);
    assert.equal(unlinked, 0);
    assert.equal(fs.readFileSync(file, 'utf8'), 'precious bytes');
  } finally { f.done(); }
});

test('a copy that throws leaves the source untouched', () => {
  const f = fake();
  try {
    const file = path.join(f.root, 'e.bin'); fs.writeFileSync(file, 'data');
    const io = {
      renameSync: () => { const e = new Error('x'); e.code = 'EXDEV'; throw e; },
      copyFileSync: () => { throw new Error('disk full'); },
    };
    assert.throws(() => moveAside(file, 'b', { root: f.root, io }), /disk full/);
    assert.equal(fs.readFileSync(file, 'utf8'), 'data');
  } finally { f.done(); }
});

test('a folder that cannot be renamed across disks is an error, not a recursive copy', () => {
  const f = fake();
  try {
    const dir = path.join(f.root, 'dd'); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'k'), '1');
    const io = { renameSync: () => { const e = new Error('x'); e.code = 'EXDEV'; throw e; } };
    assert.throws(() => moveAside(dir, 'b', { root: f.root, io }), /across disks/);
    assert.equal(fs.readFileSync(path.join(dir, 'k'), 'utf8'), '1');
  } finally { f.done(); }
});

test('it refuses the project root, a folder that holds it, a missing file, a bad bucket and an existing target', () => {
  const f = fake();
  try {
    assert.throws(() => moveAside(f.root, 'b', { root: f.root }), MoveAsideError);
    assert.throws(() => moveAside(path.dirname(f.root), 'b', { root: f.root }), /holds|is,/);
    assert.throws(() => moveAside(path.join(f.root, 'nope'), 'b', { root: f.root }), /does not exist/);
    const file = path.join(f.root, 'g'); fs.writeFileSync(file, '1');
    for (const bad of ['', '..', '../x', 'a/../b', path.join(f.outside, 'abs')]) assert.throws(() => moveAside(file, bad, { root: f.root }), /bad bucket/);
    fs.mkdirSync(path.join(f.root, 'tmp/safe-to-delete/b/g-S6'), { recursive: true });
    assert.throws(() => moveAside(file, 'b', { root: f.root, stamp: 'S6' }), /already exists/);
    assert.equal(fs.readFileSync(file, 'utf8'), '1');
  } finally { f.done(); }
});

test('the module has no recursive delete, no folder delete and no function that removes a folder', () => {
  const src = fs.readFileSync(process.env.CONSOLE_KIT_MOVE_ASIDE ?? path.join(import.meta.dirname, '../../build/move-aside.mjs'), 'utf8').replace(/\/\*[\s\S]*?\*\//, '');
  assert.doesNotMatch(src, /rmSync|rmdirSync|\.rm\(|recursive: true, force|rimraf/);
  assert.equal((src.match(/unlinkSync\(/g) ?? []).length, 1);
});
