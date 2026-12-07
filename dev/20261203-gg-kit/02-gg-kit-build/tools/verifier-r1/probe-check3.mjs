// usage: node probe-check3.mjs <kitRoot> <titleFrame> <runs> [sandbox]
// Replays itch verify check 3 on the built single file (framed cross-origin, storage throwing), records the frame
// count at each step, and runs the same sequence without the Start press as a control.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [root, tf, runs, sandbox] = process.argv.slice(2);
const titleFrame = Number(tf);
const sdk = (p) => import(pathToFileURL(path.join(root, 'node_modules/@codercowboy/console-kit/src', p)).href);
const { startCrossOrigin } = await sdk('tests/browser/lib/cross-origin.mjs');
const pw = await import(pathToFileURL(path.join(root, 'node_modules/@playwright/test/index.js')).href);
const browser = await (pw.chromium ?? pw.default.chromium).launch();
const file = path.join(root, 'dist/single-file/one-hundred-squares.html');
const out = [];
for (let r = 0; r < Number(runs); r++) for (const press of [true, false]) {
  const pair = await startCrossOrigin({ file, sandbox: sandbox ?? null });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { if (window === window.top) return; Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('x', 'SecurityError'); } }); });
  await page.goto(pair.parentUrl);
  await page.waitForFunction(() => document.getElementById('game'));
  const frame = page.frames().find((f) => f !== page.mainFrame());
  await frame.waitForFunction(() => typeof window.__consoleKit === 'object', null, { timeout: 30000 });
  await page.locator('#game').focus();
  await page.keyboard.press('Enter');
  await frame.waitForFunction(() => window.__consoleKit.screen().name === 'game', null, { timeout: 30000 });
  await frame.waitForFunction(() => window.__consoleKit.screen().frames > 30, null, { timeout: 60000 });
  const atWait = await frame.evaluate(() => window.__consoleKit.screen().frames);
  const r1 = await frame.evaluate((n) => { const f0 = window.__consoleKit.screen().frames; window.__consoleKit.advanceFrame(n); return { f0, f1: window.__consoleKit.screen().frames, h: window.__consoleKit.frameHash() }; }, titleFrame);
  if (press) await page.keyboard.down('Enter');
  await frame.evaluate(() => window.__consoleKit.advanceFrame(6));
  if (press) await page.keyboard.up('Enter');
  const r2 = await frame.evaluate(() => { window.__consoleKit.advanceFrame(54); return { f: window.__consoleKit.screen().frames, h: window.__consoleKit.frameHash() }; });
  out.push({ run: r, press, framesAtWait: atWait, framesWhenAdvanceStarts: r1.f0, pressLandsAtFrame: r1.f1, framesAfter: r2.f, changed: r1.h !== r2.h, errors, requests: pair.requests });
  await ctx.close(); await pair.close();
}
await browser.close();
console.log(JSON.stringify({ titleFrame, sandbox: sandbox ?? null, out }, null, 1));
