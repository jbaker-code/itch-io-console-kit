/**
 * r1-check3-window.mjs — risk R1 of the build plan: where does `itch verify` check 3's Start press land on 100-squares, and does
 * the press itself change the picture there (or only the intro's own animation)?
 *
 * Part 1 (Node, the kit's adapter): for each press frame P in --from..--to step --step, the picture at P+60 with Start held
 *   P..P+6 versus without, and the picture at P versus P+60 without any press (check 3 compares those two).
 * Part 2 (Chromium, the built single file, --runs times): the frame count check 3 sees when it starts advancing (frames > 30
 *   after a real Enter start), so the press frame is that + titleFrame.
 *
 * Usage: node r1-check3-window.mjs --kit <kit folder> --title-frame 100 --from 60 --to 480 --step 30 --runs 5
 * Output: JSON on stdout.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (i % 2 ? acc : [...acc, [v.slice(2), all[i + 1]]]), []));
for (const k of ['kit', 'title-frame', 'from', 'to', 'step', 'runs']) if (!args[k]) throw new Error(`missing --${k}`);
const KIT = path.resolve(args.kit);
const { createMastersystemAdapter } = await import(pathToFileURL(path.join(KIT, 'src/emulator/mastersystem-adapter.mjs')).href);
const ROM = new Uint8Array(fs.readFileSync(path.join(KIT, 'example/100-squares.gg')));
const fnv = (b) => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i += 4) { h = Math.imul(h ^ b[i], 0x01000193); h = Math.imul(h ^ b[i + 1], 0x01000193); h = Math.imul(h ^ b[i + 2], 0x01000193); } return (h >>> 0).toString(16); };
const at = (n, press) => { const a = createMastersystemAdapter(); a.load(ROM); for (let f = 0; f < n; f++) { if (press !== undefined && f === press) a.button(1, 'start', true); if (press !== undefined && f === press + 6) a.button(1, 'start', false); a.frame(); a.audioSamples(); } return fnv(a.pixels()); };
const node = [];
for (let p = Number(args.from); p <= Number(args.to); p += Number(args.step)) {
  const without = at(p + 60);
  node.push({ press: p, startActs: at(p + 60, p) !== without, pictureMovesAnyway: at(p) !== without });
}
const pw = await import(pathToFileURL(path.join(KIT, 'node_modules/@playwright/test/index.js')).href);
const chromium = pw.chromium ?? pw.default.chromium;
const browser = await chromium.launch();
const pageRuns = [];
try {
  for (let i = 0; i < Number(args.runs); i++) {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(KIT, 'dist/single-file/one-hundred-squares.html')).href);
    await page.waitForFunction(() => typeof window.__consoleKit === 'object');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__consoleKit.screen().frames > 30, null, { timeout: 30000 });
    const before = await page.evaluate(() => window.__consoleKit.screen().frames);
    pageRuns.push({ framesWhenCheck3Advances: before, pressAt: before + Number(args['title-frame']) });
    await page.close();
  }
} finally { await browser.close(); }
console.log(JSON.stringify({ titleFrame: Number(args['title-frame']), node, pageRuns }, null, 1));
