/**
 * page.mjs — opening the game in a Playwright page the same way in every spec.
 *
 * openGame(page, url = FILE_URL, { before, start, allowOrigins }) → problems[]
 *   Wires the page's console errors, page errors and every request that is not file:// (or one of allowOrigins) into
 *   the returned `problems` array (a spec ends with expect(problems).toEqual([])), aborts those requests so the
 *   network is blocked, runs `before` (a function run in the page before any of its scripts), goes to url and waits
 *   for window.__consoleKit. start: true then dismisses the start screen through the hooks (not a user gesture).
 * screen(page), hash(page)         the hooks' screen() and frameHash()
 * afterDisplayFrames(page, n)      lets n display frames pass, then reads { frames, hash }
 * focusInfo(page)                  what has focus, and whether the browser draws a focus ring on it
 * LOOP_WAIT_MS                     the budget for any wait on the emulator's first frames (see below)
 */

import { FILE_URL } from './env.mjs';

export { openGame, watch, screen, hash, afterDisplayFrames, focusInfo, TITLE_FRAME, LOOP_WAIT_MS };

// How many frames to advance to be well into the fixture's title screen. The title's stripes shift every 4 frames and
// repeat every 16, so a multiple of 16 lands on the same picture as any other multiple: two hashes taken a multiple of 16
// frames apart agree while nothing is pressed (the `title holds` checks), and differ once Start has been pressed.
const TITLE_FRAME = 64;

// How long a wait on the loop's first frames may take. While the macOS screen is locked, Chromium (Playwright's headless
// shell and Electron alike) delivers no animation frame for about seven seconds after a page starts, then runs at full
// speed; a loaded VM adds to that. The page is sound, only late, so every wait for the first frames, or for the first
// thing the loop has to notice, gets this budget instead of Playwright's five or ten seconds. Other projects on this
// machine needed the same allowance. Waits that follow once frames are flowing keep their shorter budgets.
const LOOP_WAIT_MS = 30_000;

function watch(page, { allowOrigins = [] } = {}) {
  const problems = [];
  page.on('console', (msg) => { if (msg.type() === 'error') problems.push(`console error: ${msg.text()}`); });
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));
  page.context().route((u) => u.protocol !== 'file:' && u.protocol !== 'data:' && u.protocol !== 'blob:' && u.protocol !== 'about:' && !allowOrigins.includes(u.origin), (route) => {
    problems.push(`network request: ${route.request().url()}`);
    return route.abort();
  });
  return problems;
}

// A small poll of our own, not `expect.poll`: this file is also loaded by `itch images` and `itch verify` (src/build/), which run in the
// kit's Node process with the kit's copy of Playwright. A static `import '@playwright/test'` here would load the SDK's copy as well,
// and Playwright refuses to be required twice ("Requiring @playwright/test second time"). Nothing in this file may import it.
async function waitUntil(test, { message, timeout = LOOP_WAIT_MS, interval = 50 }) {
  const end = Date.now() + timeout;
  for (;;) {
    if (await test()) return;
    if (Date.now() > end) throw new Error(`${message} (waited ${timeout} ms)`);
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
}

async function openGame(page, url = FILE_URL, { before, beforeArg, start = false, allowOrigins, skipHooks = false } = {}) {
  const problems = watch(page, { allowOrigins });
  if (before) await page.addInitScript(before, beforeArg);
  await page.goto(url);
  if (skipHooks) return problems;   // a page that is not the game (the itch framing page)
  await waitUntil(async () => (await page.evaluate(() => typeof window.__consoleKit)) === 'object', { message: 'window.__consoleKit never appeared' });
  if (start) {
    const first = (await screen(page)).name;
    if (first !== 'start') throw new Error(`expected the start screen before startGame(), the page shows '${first}'`);
    await page.evaluate(() => window.__consoleKit.startGame());
    const then = (await screen(page)).name;
    if (then !== 'game') throw new Error(`expected the game after startGame(), the page shows '${then}'`);
  }
  return problems;
}

const screen = (page) => page.evaluate(() => window.__consoleKit.screen());
const hash = (page) => page.evaluate(() => window.__consoleKit.frameHash());

const afterDisplayFrames = (page, n) => page.evaluate((count) => new Promise((done) => {
  let i = 0;
  const f = () => (++i < count ? requestAnimationFrame(f) : done({ frames: window.__consoleKit.screen().frames, hash: window.__consoleKit.frameHash() }));
  requestAnimationFrame(f);
}), n);

const focusInfo = (page) => page.evaluate(() => {
  const el = document.activeElement;
  const style = getComputedStyle(el);
  return { testid: el.dataset?.testid ?? null, tag: el.tagName, visible: el.matches(':focus-visible'), outline: style.outlineStyle, outlineWidth: style.outlineWidth };
});
