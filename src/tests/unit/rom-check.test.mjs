/**
 * rom-check.test.mjs — `rom check` and its pure core src/build/rom-check.mjs, against the fixture console.
 *
 * Unit: the press-list parser, the frame schedule, the flat-colour test (with an explicit skipColumns), and fake adapters (sync and
 * asynchronous load) that record or throw. CLI: the fixture bin on the example ROM and on generated ROMs: the default run, an
 * unsupported cart type, a ROM that crashes the core, a ROM that draws nothing, bad usage, the move-aside of an earlier run's
 * PNGs. The NES kit's gate-screens comparison and its mapper cases stay with that kit.
 * Scratch: os.tmpdir()/itch-io-console-kit/t1-03/, removed in after().
 * Run: node --test src/tests/unit/rom-check.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parsePresses, defaultFrames, runRomCheck, countColours, isOneColour, RomCheckError, DEFAULT_PRESSES } from '../../build/rom-check.mjs';
import { decodePng } from '../lib/png-decode.mjs';
import { copyFixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { makeRom } from '../fixtures/console/make-rom.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const BUTTONS = ['up', 'down', 'left', 'right', 'a', 'b', 'start'];
const copy = await copyFixtureKit();
const CLI = path.join(copy.dir, 'bin/fixture-itch');

const made = [copy.dir];
after(() => {
  for (const d of made) if (d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(d, { recursive: true, force: true });
});
let n = 0;
function scratch() {
  const dir = path.join(scratchRoot(SDK_ROOT), 't1-03', `rom-check-${process.pid}-${n++}`);
  fs.mkdirSync(dir, { recursive: true });
  made.push(dir);
  return dir;
}
const consoleKit = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: copy.dir, encoding: 'utf8' });

// ---- parser and schedule

test('parsePresses: frames count from the previous press; absolute frames come back as `at`', () => {
  assert.deepEqual(parsePresses('start@180,start@76, A@76', { buttons: BUTTONS }), [
    { button: 'start', after: 180, at: 180 },
    { button: 'start', after: 76, at: 256 },
    { button: 'a', after: 76, at: 332 },
  ]);
  assert.deepEqual(parsePresses('', { buttons: BUTTONS }), []);
  assert.deepEqual(parsePresses(DEFAULT_PRESSES, { buttons: BUTTONS }).map((p) => p.at), [60, 120], 'the SDK default: start@60,a@60');
});

test('parsePresses refuses bad entries with the entry in the message', () => {
  const p = (t, hold) => () => parsePresses(t, { buttons: BUTTONS, hold });
  assert.throws(p('start'), /press "start": expected <button>@<frames>/);
  assert.throws(p('jump@10'), /unknown button "jump"/);
  assert.throws(p('start@0'), /first press needs at least 1 frame/);
  assert.throws(p('start@10,a@3'), /3 frames is shorter than the 4-frame hold/);
  assert.throws(p('start@10,a@5', 6), /5 frames is shorter than the 6-frame hold/);
  assert.throws(p('start@-5'), /expected <button>@<frames>/);
});

test('defaultFrames: last press + 120, at least 180', () => {
  assert.equal(defaultFrames([]), 180);
  assert.equal(defaultFrames([{ at: 10 }]), 180);
  assert.equal(defaultFrames([{ at: 468 }]), 588);
});

function fakeAdapter({ throwOn = Infinity } = {}) {
  const log = [];
  let frames = 0;
  return {
    log,
    constants: { width: 256, height: 240 },
    load: () => log.push('load'),
    frame: () => { frames++; if (frames === throwOn) throw new Error('boom'); },
    pixels: () => { const px = new Uint8ClampedArray(256 * 240 * 4); px[40] = frames & 0xff; return px; },
    audioSamples: () => ({ left: new Float32Array(0), right: new Float32Array(0) }),
    button: (p, b, d) => log.push(`${frames}:${b}:${d ? 'down' : 'up'}`),
  };
}

test('runRomCheck: captures before each press and at the end, holds for `hold` frames', async () => {
  const a = fakeAdapter();
  const { shots } = await runRomCheck({ adapter: a, bytes: new Uint8Array(1), presses: parsePresses('start@10,a@6', { buttons: BUTTONS }), frames: 30, hold: 4 });
  assert.deepEqual(shots.map((s) => [s.frame, s.label]), [[10, 'before start'], [16, 'before a'], [30, 'end']]);
  assert.deepEqual(a.log, ['load', '10:start:down', '14:start:up', '16:a:down', '20:a:up']);
  assert.equal(shots[2].rgba[40], 30, 'the captured frame is a copy taken at that frame');
  assert.equal(shots[0].rgba[40], 10);
});

test('runRomCheck: an emulator throw becomes RomCheckError with the frame number', async () => {
  await assert.rejects(
    () => runRomCheck({ adapter: fakeAdapter({ throwOn: 7 }), bytes: new Uint8Array(1), presses: [], frames: 20 }),
    (e) => e instanceof RomCheckError && e.frame === 7 && /stopped on frame 7: boom/.test(e.message),
  );
  await assert.rejects(() => runRomCheck({ adapter: fakeAdapter(), bytes: new Uint8Array(1), presses: parsePresses('a@10', { buttons: BUTTONS }), frames: 14 }), /more than 14/);
});

test('runRomCheck: an adapter whose load() returns a promise is awaited before the first frame', async () => {
  const a = fakeAdapter();
  const load = a.load;
  a.load = () => new Promise((resolve) => setTimeout(() => { load(); resolve(); }, 5));
  const { shots } = await runRomCheck({ adapter: a, bytes: new Uint8Array(1), presses: [], frames: 3 });
  assert.equal(a.log[0], 'load');
  assert.equal(shots[0].frame, 3);
});

test('countColours and isOneColour: skipColumns is explicit (default 0), the leftmost columns are ignored only when asked', () => {
  const px = new Uint8ClampedArray(256 * 240 * 4).fill(255);
  assert.equal(countColours(px), 1);
  assert.equal(isOneColour(px, 256), true);
  for (let y = 0; y < 240; y++) { const i = y * 256 * 4; px[i] = 0; px[i + 1] = 0; px[i + 2] = 0; }   // column 0 black
  assert.equal(countColours(px), 2);
  assert.equal(isOneColour(px, 256), false, 'by default every column counts');
  assert.equal(isOneColour(px, 256, 8), true, 'a kit whose hardware blanks 8 columns says so');
  px[(100 * 256 + 200) * 4] = 7;
  assert.equal(isOneColour(px, 256, 8), false);
  assert.equal(isOneColour(px, 256), false);
});

// ---- the CLI, against the fixture console (the gate-screens comparison against a real emulator stays with the kit)

const GOOD = path.join(FIXTURE_DIR, 'example/game.fix');

test('rom check with only --game example: the example ROM, default presses, the picture changes', () => {
  const out = scratch();
  const r = consoleKit('rom', 'check', '--game', 'example', '--out', out);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /rom {7}example\/game\.fix/);
  assert.match(r.stdout, /cart type 2 \(Banked\): supported by fakecore 0\.0\.1/);
  assert.match(r.stdout, /presses {3}start@60, a@120/);
  assert.deepEqual(fs.readdirSync(out).sort(), ['frame-0060.png', 'frame-0120.png', 'frame-0240.png']);
  const start = decodePng(fs.readFileSync(path.join(out, 'frame-0060.png')));
  const end = decodePng(fs.readFileSync(path.join(out, 'frame-0240.png')));
  assert.equal(start.width, 96);
  assert.equal(start.height, 64);
  assert.notDeepEqual(start.rgba, end.rgba, 'Start moved the game from the title to play');
  assert.doesNotMatch(r.stdout, /warning/);
});

test('rom check: an earlier run\'s PNGs are moved aside, not deleted', () => {
  const out = scratch();
  fs.writeFileSync(path.join(out, 'frame-9999.png'), 'old');
  fs.writeFileSync(path.join(out, 'keep.txt'), 'not ours');
  const r = consoleKit('rom', 'check', '--presses', 'a@10', '--frames', '20', '--out', out);
  assert.equal(r.status, 0, r.stderr);
  // outside the project the old file lands beside itself as <file>.previous-<time> (move-aside.mjs)
  const names = fs.readdirSync(out).sort();
  assert.equal(names.length, 4);
  assert.deepEqual(names.filter((n) => !n.includes('.previous-')), ['frame-0010.png', 'frame-0020.png', 'keep.txt']);
  const aside = names.find((n) => n.startsWith('frame-9999.png.previous-'));
  assert.ok(aside, 'the old PNG is kept beside the output as .previous-');
  assert.equal(fs.readFileSync(path.join(out, aside), 'utf8'), 'old');
});

test('rom check: without --out the PNGs go to tmp/rom-check/<rom slug>/ in the project, and a second run moves them to tmp/safe-to-delete/rom-check/', async () => {
  const project = await copyFixtureKit();   // a scratch kit folder: the default output and the move-aside land under os.tmpdir()
  made.push(project.dir);
  const rom = path.join(project.dir, 'My Game.fix');
  fs.copyFileSync(GOOD, rom);
  const cli = path.join(project.dir, 'bin/fixture-itch');
  const first = spawnSync(process.execPath, [cli, 'rom', 'check', rom, '--presses', '', '--frames', '30'], { cwd: project.dir, encoding: 'utf8' });
  assert.equal(first.status, 0, first.stderr);
  const out = path.join(project.dir, 'tmp/rom-check/my-game');
  assert.deepEqual(fs.readdirSync(out), ['frame-0030.png']);
  assert.match(first.stdout, /wrote {5}tmp\/rom-check\/my-game\/frame-0030\.png/);
  assert.doesNotMatch(first.stdout, /moved/);
  const before = fs.readFileSync(path.join(out, 'frame-0030.png'));

  const second = spawnSync(process.execPath, [cli, 'rom', 'check', rom, '--presses', '', '--frames', '40'], { cwd: project.dir, encoding: 'utf8' });
  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(fs.readdirSync(out), ['frame-0040.png']);
  assert.match(second.stdout, /moved {5}the previous run's PNGs to tmp\/safe-to-delete\/rom-check\/my-game-/);
  const aside = path.join(project.dir, 'tmp/safe-to-delete/rom-check');
  const [folder, ...more] = fs.readdirSync(aside);
  assert.equal(more.length, 0);
  assert.match(folder, /^my-game-\d{4}-\d{2}-\d{2}T/);
  const [moved, ...none] = fs.readdirSync(path.join(aside, folder));
  assert.equal(none.length, 0);
  assert.match(moved, /^frame-0030\.png-\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(fs.readFileSync(path.join(aside, folder, moved)), before);
});

test('rom check: an unsupported cart type is refused before booting, exit 1', () => {
  const dir = scratch();
  fs.writeFileSync(path.join(dir, 'c9.fix'), makeRom({ cart: 9 }));
  const r = consoleKit('rom', 'check', path.join(dir, 'c9.fix'), '--out', path.join(dir, 'out'));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /cart type 9 \(cart type 9\): NOT supported by fakecore 0\.0\.1/);
  assert.match(r.stdout, /fakecore 0\.0\.1 runs cart types 1, 2, 3/);
  assert.match(r.stderr, /cart type 9 is not one the emulator implements/);
  assert.equal(fs.existsSync(path.join(dir, 'out')), false);
});

test('rom check: a ROM that crashes the core fails with the frame, exit 1', () => {
  const dir = scratch();
  fs.writeFileSync(path.join(dir, 'jam.fix'), makeRom({ flags: 1 }));
  const r = consoleKit('rom', 'check', path.join(dir, 'jam.fix'), '--out', path.join(dir, 'out'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /the emulator stopped on frame 5: the fixture core crashed on frame 5/);
});

test('rom check: a ROM that draws nothing gets the one-colour warning but exits 0', () => {
  const out = scratch();
  const flat = path.join(out, 'flat.fix');
  fs.writeFileSync(flat, makeRom({ flags: 2 }));
  const r = consoleKit('rom', 'check', flat, '--presses', '', '--out', path.join(out, 'o'));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /frame-0180\.png {2}end, one flat colour/);
  assert.match(r.stdout, /warning {3}every captured frame is one colour: the ROM ran/);
});

test('rom check: bad usage exits 2 with the usage line; a missing file exits 1', () => {
  for (const args of [['--presses', 'start'], ['--presses', 'jump@5'], ['--frames', 'ten'], ['--presses', 'a@100', '--frames', '50'], ['--hold', '0'], ['--bogus'], ['a.fix', 'b.fix']]) {
    const r = consoleKit('rom', 'check', ...args);
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stderr}`);
    assert.match(r.stderr, /usage: check/);
  }
  const r = consoleKit('rom', 'check', 'no-such.fix');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no-such\.fix/);
});

test('rom check: the default schedule comes from kit.romCheck.presses when the kit sets one (and skipColumns is the kit\'s too)', async () => {
  const project = await copyFixtureKit();
  made.push(project.dir);
  const file = path.join(project.dir, 'src/kit.mjs');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace("  vendor: null,", "  romCheck: { presses: 'start@30', skipColumns: 4 },\n  vendor: null,"));
  const r = spawnSync(process.execPath, [path.join(project.dir, 'bin/fixture-itch'), 'rom', 'check', '--game', 'example', '--out', path.join(project.dir, 'o')], { cwd: project.dir, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /presses {3}start@30 /);
});
