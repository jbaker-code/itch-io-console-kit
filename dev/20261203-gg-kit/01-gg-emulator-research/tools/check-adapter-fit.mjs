/**
 * check-adapter-fit.mjs: the adapter questions the frame probes do not answer, asked of both top candidates.
 *
 *   before   the picture before the first frame (the adapter contract wants black, alpha 255)
 *   reset    run N frames, power-cycle, run N frames: is the picture the same as N frames from a fresh load?
 *            mastersystem: machine.powerOn(); sandopolis: sandopolis_reset (the only reset it exports) and, separately,
 *            sandopolis_destroy + sandopolis_create
 *   twins    two instances side by side, one pressed and one not: do they stay independent?
 *   badRom   what loading 0 bytes and 100 bytes of junk does (throws, returns null, or runs)
 *
 * Usage:   node check-adapter-fit.mjs --mastersystem <bundle.mjs> --sandopolis <sandopolis.wasm> --rom <100-squares.gg>
 * Output:  one JSON object on stdout.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createMastersystemDriver } from './driver-mastersystem.mjs';
import { createSandopolisDriver } from './driver-sandopolis.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, v, i, all) => (i % 2 ? pairs : [...pairs, [all[i].slice(2), all[i + 1]]]), []));
for (const name of ['mastersystem', 'sandopolis', 'rom']) if (!args[name]) throw new Error(`missing --${name}`);
const rom = new Uint8Array(readFileSync(args.rom));
const core = await import(pathToFileURL(resolve(args.mastersystem)).href);
const wasmBytes = readFileSync(args.sandopolis);
const N = 450;
const hash = (rgba) => createHash('sha256').update(rgba).digest('hex').slice(0, 16);
const run = (d, n) => { for (let i = 0; i < n; i++) d.frame(); return hash(d.pixels()); };
const press = (d, n) => { d.button('1', true); for (let i = 0; i < n; i++) d.frame(); d.button('1', false); };

const makeMs = (bytes = rom) => createMastersystemDriver({ core, rom: bytes, fileName: 'game.gg' });
const makeSp = (bytes = rom) => createSandopolisDriver({ wasmBytes, rom: bytes, systemHint: 2 });
const out = { frames: N };

// before the first frame
const ms0 = makeMs();
const sp0 = await makeSp();
const blackness = (rgba) => ({ allBlack: rgba.every((v, i) => (i % 4 === 3 ? true : v === 0)), alpha255: rgba.every((v, i) => i % 4 !== 3 || v === 255) });
out.before = { mastersystem: blackness(ms0.pixels()), sandopolis: blackness(sp0.pixels()) };

// reset
const msFresh = run(makeMs(), N);
const msA = makeMs();
run(msA, 470); press(msA, 4); run(msA, 300);
msA.reset();
out.reset = { mastersystem: { fresh: msFresh, freshAgain: run(makeMs(), N), afterPowerOn: run(msA, N) } };
const spFresh = run(await makeSp(), N);
const spB = await makeSp();
run(spB, 470); press(spB, 4); run(spB, 300);
spB.reset();
out.reset.sandopolis = { fresh: spFresh, afterSoftReset: run(spB, N) };

// twins
const t1 = makeMs();
const t2 = makeMs();
for (let i = 0; i < 500; i++) { if (i === 470) t1.button('1', true); if (i === 474) t1.button('1', false); t1.frame(); t2.frame(); }
const s1 = await makeSp();
const s2 = await makeSp();
for (let i = 0; i < 500; i++) { if (i === 470) s1.button('1', true); if (i === 474) s1.button('1', false); s1.frame(); s2.frame(); }
out.twins = {
  mastersystem: { pressed: run(t1, 60), idle: run(t2, 60) },
  sandopolis: { pressed: run(s1, 60), idle: run(s2, 60) },
};

// bad ROMs
const junk = new Uint8Array(100).map((_, i) => (i * 37) & 255);
out.badRom = {};
for (const [label, bytes] of [['empty', new Uint8Array(0)], ['junk100', junk]]) {
  out.badRom[label] = {
    mastersystem: attempt(() => { const d = makeMs(bytes); return run(d, 60); }),
    sandopolis: await attemptAsync(async () => { const d = await makeSp(bytes); return run(d, 60); }),
  };
}
console.log(JSON.stringify(out, null, 1));

function attempt(fn) {
  try { return { ok: fn() }; } catch (e) { return { threw: String(e.message ?? e).slice(0, 160) }; }
}
async function attemptAsync(fn) {
  try { return { ok: await fn() }; } catch (e) { return { threw: String(e.message ?? e).slice(0, 160) }; }
}
