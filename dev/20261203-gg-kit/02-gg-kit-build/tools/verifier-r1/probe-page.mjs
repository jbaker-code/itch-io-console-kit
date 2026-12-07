// usage: node probe-page.mjs <kitRoot> <scratchDir>
// Independent page checks: builds the lab and a tone ROM into scratch with the SDK's buildSingleFile, opens each built
// file from file:// with every non-file request aborted, starts it, steps it with the hooks, and compares the CANVAS bytes
// (not the hook's frameHash) with the Node adapter's pixels at the same frame count; checks a press changes the picture;
// reads the page's audio peak for the tone ROM.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [root, scratch] = process.argv.slice(2);
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { loadKit } = await imp('node_modules/@codercowboy/console-kit/src/kit/load-kit.mjs');
const { buildSingleFile } = await imp('node_modules/@codercowboy/console-kit/src/build/single-file.mjs');
const { createMastersystemAdapter } = await imp('src/emulator/mastersystem-adapter.mjs');
const { toneRom } = await imp('src/tests/fixtures/make-rom.mjs');
const { kit } = await loadKit({ kitFile: path.join(root, 'src/kit.mjs'), command: 'gg-itch', root });
function build(name, romFile) {
  const game = path.join(scratch, name, 'game');
  fs.mkdirSync(game, { recursive: true });
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'example/build-config.json'), 'utf8'));
  cfg.rom = null;
  fs.writeFileSync(path.join(game, 'build-config.json'), JSON.stringify(cfg, null, 2));
  fs.copyFileSync(romFile, path.join(game, path.basename(romFile)));
  const out = path.join(scratch, name, 'page.html');
  fs.writeFileSync(out, buildSingleFile({ root, gameDir: game, kit }).html);
  return out;
}
const toneFile = path.join(scratch, 'tone.gg');
fs.writeFileSync(toneFile, toneRom({ stereo: 0x11 }));
const targets = [
  { name: 'example', file: path.join(root, 'dist/single-file/one-hundred-squares.html'), rom: path.join(root, 'example/100-squares.gg'), button: 'one' },
  { name: 'lab', file: build('lab', path.join(root, 'src/tests/fixtures/game-lab/square-lab.gg')), rom: path.join(root, 'src/tests/fixtures/game-lab/square-lab.gg'), button: 'two' },
  { name: 'tone', file: build('tone', toneFile), rom: toneFile, button: null },
];
const pw = await import(pathToFileURL(path.join(root, 'node_modules/@playwright/test/index.js')).href);
const browser = await (pw.chromium ?? pw.default.chromium).launch();
const nodePixels = (romFile, total, press) => {
  const a = createMastersystemAdapter(); a.load(new Uint8Array(fs.readFileSync(romFile)));
  for (let f = 0; f < total; f++) { if (press && f === press.at) a.button(1, press.b, true); if (press && f === press.at + 6) a.button(1, press.b, false); a.frame(); a.audioSamples(); }
  return Array.from(a.pixels());
};
const report = [];
for (const t of targets) {
  const ctx = await browser.newContext();
  const requests = [];
  await ctx.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return route.continue(); requests.push(u); return route.abort(); });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) requests.push(r.url()); });
  await page.goto(pathToFileURL(t.file).href);
  await page.waitForFunction(() => typeof window.__consoleKit === 'object');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__consoleKit.screen().name === 'game');
  // hold the loop immediately so the frame count is known
  const f0 = await page.evaluate(() => window.__consoleKit.advanceFrame(0) ?? window.__consoleKit.screen().frames);
  const canvas = () => page.evaluate(() => { const c = document.getElementById('console-kit-screen'); return Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data); });
  const r = { name: t.name, startFrames: f0, checkpoints: [] };
  const press = t.button ? { at: 470, b: t.button } : null;
  for (const target of [120, 470, 600, 700]) {
    const now = await page.evaluate(() => window.__consoleKit.screen().frames);
    // press/release at frame 470..476 through the hooks
    if (press && now <= press.at && target > press.at) {
      await page.evaluate((n) => window.__consoleKit.advanceFrame(n), press.at - now);
      await page.evaluate((b) => window.__consoleKit.press(b), press.b);
      await page.evaluate(() => window.__consoleKit.advanceFrame(6));
      await page.evaluate((b) => window.__consoleKit.release(b), press.b);
      const n2 = await page.evaluate(() => window.__consoleKit.screen().frames);
      await page.evaluate((n) => window.__consoleKit.advanceFrame(n), target - n2);
    } else await page.evaluate((n) => window.__consoleKit.advanceFrame(n), target - now);
    // let the display draw the held frame
    await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
    const frames = await page.evaluate(() => window.__consoleKit.screen().frames);
    const c = await canvas();
    const n = nodePixels(t.rom, frames, press);
    let diff = 0; for (let i = 0; i < n.length; i++) if (c[i] !== n[i]) diff++;
    const colours = new Set(); for (let i = 0; i < c.length; i += 4) colours.add((c[i] << 16) | (c[i + 1] << 8) | c[i + 2]);
    r.checkpoints.push({ frames, canvasLen: c.length, nodeLen: n.length, differingBytes: diff, colours: colours.size, hash: c.slice(0, 0).length + c.reduce((h, v) => (Math.imul(h ^ v, 16777619) >>> 0), 2166136261) });
  }
  if (t.name === 'tone') {
    await page.evaluate(() => window.__consoleKit.resume());
    await page.locator('#console-kit-screen').click();
    await page.waitForFunction(() => window.__consoleKit.audioStats().state === 'running', null, { timeout: 30000 });
    await page.evaluate(() => window.__consoleKit.audioStats(true));
    await page.waitForFunction(() => window.__consoleKit.audioStats().played > 8192, null, { timeout: 60000 });
    r.audio = await page.evaluate(() => window.__consoleKit.audioStats());
  }
  r.requests = requests; r.errors = errs;
  report.push(r);
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(report, null, 1));
