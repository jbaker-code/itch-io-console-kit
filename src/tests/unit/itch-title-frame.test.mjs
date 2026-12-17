/**
 * itch-title-frame.test.mjs — `itch verify` check 3 presses Start only after `kit.itch.titleFrame` frames (the default is 64),
 * because a real game ignores Start while its logo and fade-in play. The fixture's slow-start ROM (flag bit 2) holds a still
 * title and ignores Start until frame 400, so a kit that does not set `itch.titleFrame` gets check 3 PASS-with-a-note ("the picture did
 * not change after a Start press"; never a FAIL, only a boot failure or console/page error fails) and a kit that sets it past frame 400 passes
 * with no note. A check that stopped reading `kit.itch.titleFrame` fails the second half. The game's own `verify.titleFrame` (env or
 * itch-io-kit.cfg) wins over the kit's.
 *
 * Scratch: a copy of the fixture kit under os.tmpdir()/itch-io-console-kit/ (removed in after()), and the game folder and outputs in it.
 * Run: node --test src/tests/unit/itch-title-frame.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const GOOD = path.join(import.meta.dirname, '../fixtures/good');
const SLOW = path.join(import.meta.dirname, '../fixtures/roms/slow-start.fix');
// The page's own loop has already run a few dozen frames when check 3 presses Start (it waits for more than 30), so the margins
// are wide: 64 + about 35 is far under 400, 500 is far over it, and 250 + 35 is still under.
const copy = await copyFixtureKit();
const base = path.join(scratchRoot(SDK_ROOT), `title-frame-${process.pid}`);
fs.mkdirSync(base, { recursive: true });
after(() => { copy.cleanup(); if (base.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(base, { recursive: true, force: true }); });   // our own per-pid folder
const CLI = path.join(copy.dir, 'bin/fixture-itch');
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd: copy.dir });

function slowGame() {
  const dir = fs.mkdtempSync(path.join(base, 'g-'));
  const game = path.join(dir, 'game');
  fs.cpSync(GOOD, game, { recursive: true });
  fs.copyFileSync(SLOW, path.join(game, 'game.fix'));
  const out = path.join(dir, 'out');
  assert.equal(cli('build', 'single', '--game', game, '--out', out).status, 0);
  assert.equal(cli('itch', 'zip', '--game', game, '--single', path.join(out, 'fixture-game.html'), '--out', out).status, 0);
  return { dir, game, out, zip: path.join(out, 'fixture-game-html5.zip') };
}

test('check 3 with the default titleFrame (64) presses Start while the slow-start title ignores it: PASS with a note, exit 0, not a FAIL', () => {
  const g = slowGame();
  try {
    const r = cli('itch', 'verify', '--game', g.game, '--zip', g.zip, '--only', '2,3');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /PASS 3 /);
    assert.doesNotMatch(r.stdout, /FAIL/);
    assert.match(r.stdout, /the picture did not change after a Start press at frame 64/);
    assert.match(r.stdout, /2 of 2 checks passed/);
  } finally { /* the folder goes with `base` in after() */ }
});

test('check 3 passes once the kit sets itch.titleFrame past the title (500): the press happens after frame 400', () => {
  const kitFile = path.join(copy.dir, 'src/kit.mjs');
  const original = fs.readFileSync(kitFile, 'utf8');
  assert.match(original, /vendor: null,\n\};/);
  fs.writeFileSync(kitFile, original.replace('vendor: null,\n};', 'vendor: null,\n  itch: { titleFrame: 500 },\n};'));
  const g = slowGame();
  try {
    const r = cli('itch', 'verify', '--game', g.game, '--zip', g.zip, '--only', '2,3');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /PASS 3 /);
    assert.doesNotMatch(r.stdout, /did not change/, 'pressing after frame 400 changes the picture: no note');
    assert.match(r.stdout, /2 of 2 checks passed/);
    // and a titleFrame that is still too early (250, before frame 400) gets the note again: the number is what decides
    fs.writeFileSync(kitFile, original.replace('vendor: null,\n};', 'vendor: null,\n  itch: { titleFrame: 250 },\n};'));
    const early = cli('itch', 'verify', '--game', g.game, '--zip', g.zip, '--only', '2,3');
    assert.equal(early.status, 0, early.stdout + early.stderr);
    assert.match(early.stdout, /PASS 3 [\s\S]*did not change after a Start press at frame 250/);
  } finally { fs.writeFileSync(kitFile, original); }
});

test('the game\'s verify.titleFrame (env) wins over the kit\'s: 500 from the game config removes the note the kit default (64) gives', () => {
  const g = slowGame();
  const run = (env) => spawnSync(process.execPath, [CLI, 'itch', 'verify', '--game', g.game, '--zip', g.zip, '--only', '2,3'], { encoding: 'utf8', cwd: copy.dir, env: { ...process.env, ...env } });
  const plain = run({});
  assert.match(plain.stdout, /did not change after a Start press at frame 64/);
  const mine = run({ ITCH_IO_KIT_VERIFY_TITLE_FRAME: '500' });
  assert.equal(mine.status, 0, mine.stdout + mine.stderr);
  assert.doesNotMatch(mine.stdout, /did not change/);
  assert.match(mine.stdout, /PASS 3 /);
});
