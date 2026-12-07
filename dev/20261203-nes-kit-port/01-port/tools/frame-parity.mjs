#!/usr/bin/env node
/**
 * frame-parity.mjs — do two builds of the same game draw the same frames?
 *
 * PURPOSE
 *   03-nes-copy-consume must show that the rewired NES kit still plays the baseline's game. This opens both single-file
 *   HTML builds in headless Chromium, runs the SAME input script against each through the page's test hooks
 *   (window.__nesItch in the baseline, window.__consoleKit in the rewired build), and compares the frame hash
 *   (FNV-1a over the adapter's RGB pixels) at every checkpoint, plus the stage DOM (start screen, controls overlay, about screen as rendered at boot; after the neutral rename and without the SDK's licence entry).
 *
 * USAGE
 *   node frame-parity.mjs <baseline.html> <new.html> [--out result.json]
 *   The input script is the One Hundred Squares "fun board" run the itch screenshots use (title, Start, menu, A, a stroke),
 *   with a hash taken after every step; the script is in SCRIPT below.
 *
 * OUTPUT
 *   One line per checkpoint: `frame <n> <label> <hashA> <hashB> same|DIFFERENT`; then the DOM verdict and
 *   `parity: N of M checkpoints identical`. Exit 0 when every checkpoint and the DOM match, 1 otherwise, 2 on bad usage.
 *   Runs offline; network requests are aborted and reported as a failure.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const files = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--out');
if (files.length !== 2) { console.error('usage: frame-parity.mjs <baseline.html> <new.html> [--out result.json]'); process.exit(2); }
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;

// ['advance', n] runs n emulator frames; ['tap', button, hold, after] presses, runs hold frames, releases, runs `after`;
// ['hold'|'release', button]; every step ends with a hash checkpoint labelled by the step.
const SCRIPT = [
  ['advance', 1], ['advance', 59], ['advance', 140], ['advance', 200], ['advance', 100], ['advance', 60],
  ['tap', 'start', 6, 120], ['tap', 'down', 6, 30], ['tap', 'a', 6, 360],
  ['hold', 'a'], ['tap', 'right', 8, 8], ['tap', 'right', 8, 8], ['tap', 'right', 8, 8], ['tap', 'down', 8, 8], ['tap', 'down', 8, 8], ['tap', 'left', 8, 8], ['tap', 'left', 8, 20], ['release', 'a'], ['advance', 120],
  ['tap', 'select', 6, 30], ['tap', 'b', 6, 60], ['advance', 600],
];

async function run(browser, file) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 900 } });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console error: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  await page.context().route((u) => !['file:', 'data:', 'blob:', 'about:'].includes(u.protocol), (r) => { problems.push(`network: ${r.request().url()}`); return r.abort(); });
  await page.goto(pathToFileURL(path.resolve(file)).href);
  const hookName = await page.waitForFunction(() => (typeof window.__nesItch === 'object' ? '__nesItch' : typeof window.__consoleKit === 'object' ? '__consoleKit' : null), null, { timeout: 120_000 }).then((h) => h.jsonValue());
  const call = (fn, ...a) => page.evaluate(([name, f, rest]) => window[name][f](...rest), [hookName, fn, a]);
  const startDom = await page.evaluate(() => document.querySelector('main.stage').innerHTML);
  const screen0 = await call('screen');
  const marks = [];
  const mark = async (label) => marks.push({ label, frames: (await call('screen')).frames, hash: await call('frameHash') });
  await mark('boot');
  await call('startGame');            // dismiss the start screen like its Start button does (no user gesture)
  await mark('after startGame');
  for (const step of SCRIPT) {
    const [kind, a, b, c] = step;
    if (kind === 'advance') await call('advanceFrame', a);
    else if (kind === 'tap') { await call('press', a); await call('advanceFrame', b); await call('release', a); await call('advanceFrame', c); }
    else if (kind === 'hold') await call('press', a);
    else if (kind === 'release') await call('release', a);
    await mark(step.join(' '));
  }
  const final = await call('screen');
  await page.close();
  return { hookName, startDom, screen0, marks, problems, final };
}

const browser = await chromium.launch();
const A = await run(browser, files[0]);
const B = await run(browser, files[1]);
await browser.close();

let same = 0;
const rows = A.marks.map((m, i) => {
  const n = B.marks[i];
  const ok = m.hash === n.hash && m.frames === n.frames;
  if (ok) same++;
  console.log(`frame ${String(m.frames).padStart(5)} ${m.label.padEnd(26)} ${String(m.hash).padStart(10)} ${String(n.hash).padStart(10)} ${ok ? 'same' : 'DIFFERENT'}`);
  return { label: m.label, framesA: m.frames, framesB: n.frames, hashA: m.hash, hashB: n.hash, same: ok };
});
const rename = (s) => s.replace(/nes-itch/g, 'console-kit');
// the about screen's licence list gains the SDK entry (the one expected DOM difference); take it out of the new side, once
const SDK_ENTRY = /<details class="licence" data-licence="sdk">[\s\S]*?<\/details>/;
// (forked in dev/20261203-nes-kit-port/01-port: when the baseline is itself an SDK build it carries the entry too, so it is taken
// out of both sides; a pre-SDK baseline has none and is compared as before)
const sdkEntries = (B.startDom.match(new RegExp(SDK_ENTRY, 'g')) ?? []).length;
B.startDom = B.startDom.replace(SDK_ENTRY, '');
A.startDom = A.startDom.replace(SDK_ENTRY, '');
const domSame = sdkEntries === 1 && rename(A.startDom) === B.startDom;
if (!domSame) {
  const x = rename(A.startDom).split('><'); const y = B.startDom.split('><');
  const d = [];
  for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) d.push(`  - ${x[i]?.slice(0, 160)}\n  + ${y[i]?.slice(0, 160)}`);
  console.log(`first DOM differences:\n${d.slice(0, 6).join('\n')}`);
}
const distinct = new Set(A.marks.map((m) => m.hash)).size;
console.log(`stage DOM after the neutral rename and without the SDK licence entry (${sdkEntries} found): ${domSame ? 'identical' : 'DIFFERENT'} (${A.startDom.length} chars)`);
console.log(`hooks: baseline ${A.hookName}, new ${B.hookName}; screens at boot: ${A.screen0.name} / ${B.screen0.name}; ${distinct} distinct hashes in the run`);
console.log(`page problems: baseline ${A.problems.length}, new ${B.problems.length} ${[...A.problems, ...B.problems].join('; ')}`);
console.log(`parity: ${same} of ${rows.length} checkpoints identical`);
if (out) fs.writeFileSync(out, JSON.stringify({ rows, domSame, distinct, problems: { baseline: A.problems, new: B.problems } }, null, 2));
process.exit(same === rows.length && domSame && distinct >= 6 && A.problems.length + B.problems.length === 0 ? 0 : 1);
