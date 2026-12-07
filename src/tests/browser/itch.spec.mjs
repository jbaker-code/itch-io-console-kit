/**
 * itch.spec.mjs — the itch.io-facing guarantees of conventions/build-and-ship/itch-io.md I8, over the built single file.
 *
 * Guards (test names start with the plan's check label):
 *   - I8-2: parent page and game on two different origins (two node:http servers on port 0), the game in an <iframe>
 *     as itch embeds it, localStorage throwing on every access (defineProperty before any page script): the game
 *     boots, storage falls back to memory, a real Enter press starts it and the frames move on; no console error, no
 *     page error, and the game asks the network for nothing but its own page;
 *   - I8-3: start through the hooks, overlay and about through real key presses (a real Enter start is in I8-2 and
 *     keyboard.spec): the hooks' startGame() hides the
 *     start screen and the game runs; H pauses (frames and hash frozen) and resumes; I opens the about screen with
 *     every item of prd § 9 and Escape closes it;
 *   - I8-4: fullscreen: the request reaches requestFullscreen on the stage from the hotkey and from the start screen's
 *     button, and a request the browser refuses (a rejected promise) leaves the page working.
 * The network is blocked everywhere but the two local origins. Time is driven by conditions, never fixed sleeps (T5).
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import { FILE, FILE_URL, ROOT } from './lib/env.mjs';
import { openGame, watch, screen, hash, afterDisplayFrames, TITLE_FRAME, LOOP_WAIT_MS } from './lib/page.mjs';
import { startCrossOrigin } from './lib/cross-origin.mjs';

test('I8-2 the game framed from another origin boots, starts and plays with localStorage throwing on every access', async ({ page }) => {
  const pair = await startCrossOrigin({ file: FILE });
  try {
    const problems = watch(page, { allowOrigins: [pair.parentOrigin, pair.gameOrigin] });
    // runs in every frame before any script of the page: only the framed game gets the trap
    await page.addInitScript(() => {
      if (window === window.top) return;
      Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } });
    });
    await page.goto(pair.parentUrl);
    const frame = page.frames().find((f) => f !== page.mainFrame());
    expect(frame, 'the game frame exists').toBeTruthy();
    expect(new URL(frame.url()).origin, 'the frame is on another origin than its parent').toBe(pair.gameOrigin);
    expect(new URL(page.url()).origin).not.toBe(pair.gameOrigin);
    await expect.poll(() => frame.evaluate(() => typeof window.__consoleKit), { message: 'window.__consoleKit never appeared in the frame' }).toBe('object');
    expect(await frame.evaluate(() => { try { return typeof window.localStorage; } catch (e) { return e.name; } }), 'the trap is in place').toBe('SecurityError');

    const s = await frame.evaluate(() => window.__consoleKit.screen());
    expect(s.name).toBe('start');
    expect(s.storage, 'storage fell back to memory').toBe('memory');
    await expect(frame.getByTestId('start-title')).toBeVisible();
    // a real key press from the embedding page into the frame
    await page.locator('#game').focus();
    await page.keyboard.press('Enter');
    await expect(frame.getByTestId('start-title')).toBeHidden();
    expect((await frame.evaluate(() => window.__consoleKit.screen())).name).toBe('game');
    await expect.poll(() => frame.evaluate(() => window.__consoleKit.screen().frames), { message: 'the frames never ran', timeout: LOOP_WAIT_MS }).toBeGreaterThan(30);

    // and it really plays: from the title screen, a Start key press changes the picture
    const title = await frame.evaluate((n) => { window.__consoleKit.advanceFrame(n); return window.__consoleKit.frameHash(); }, TITLE_FRAME);
    await page.keyboard.down('Enter');
    await frame.evaluate(() => window.__consoleKit.advanceFrame(6));
    await page.keyboard.up('Enter');
    const after = await frame.evaluate(() => { window.__consoleKit.advanceFrame(54); return window.__consoleKit.frameHash(); });
    expect(after, 'the frame hash changed after Start').not.toBe(title);
    expect(await frame.locator('#console-kit-error').isHidden()).toBe(true);

    expect(pair.requests.sort(), 'only the two pages were requested').toEqual(['game /game.html', 'parent /']);
    expect(problems, problems.join('\n')).toEqual([]);
  } finally {
    await pair.close();
  }
});

// itch frames a game with a sandbox attribute (the list below is the long one, from memory: unverified against itch itself). `allow-scripts` alone gives
// the frame an opaque origin, where localStorage throws; with allow-same-origin it works. Either way the game boots, starts and runs.
const SANDBOXES = ['allow-scripts', 'allow-scripts allow-same-origin allow-popups allow-modals allow-forms allow-pointer-lock allow-top-navigation-by-user-activation allow-downloads'];
for (const sandbox of SANDBOXES) {
  test(`I8-2b the game framed with sandbox="${sandbox.split(' ').slice(0, 2).join(' ')}${sandbox.includes(' ') ? ' ...' : ''}" boots, starts from a key press and runs`, async ({ page }) => {
    const pair = await startCrossOrigin({ file: FILE, sandbox });
    try {
      const problems = watch(page, { allowOrigins: [pair.parentOrigin, pair.gameOrigin] });
      await page.goto(pair.parentUrl);
      expect(await page.locator('#game').getAttribute('sandbox')).toBe(sandbox);
      const frame = page.frames().find((f) => f !== page.mainFrame());
      expect(frame, 'the game frame exists').toBeTruthy();
      await expect.poll(() => frame.evaluate(() => typeof window.__consoleKit), { message: 'window.__consoleKit never appeared in the frame' }).toBe('object');
      expect((await frame.evaluate(() => window.__consoleKit.screen())).name).toBe('start');
      await page.locator('#game').focus();
      await page.keyboard.press('Enter');
      await expect(frame.getByTestId('start-title')).toBeHidden();
      await expect.poll(() => frame.evaluate(() => window.__consoleKit.screen().frames), { message: 'the frames never ran', timeout: LOOP_WAIT_MS }).toBeGreaterThan(30);
      expect(await frame.locator('#console-kit-error').isHidden()).toBe(true);
      expect(problems, problems.join('\n')).toEqual([]);
    } finally {
      await pair.close();
    }
  });
}

test('I8-3 start through the hooks, then overlay and about through real key presses', async ({ page }) => {
  const problems = await openGame(page);
  // start: the hooks' startGame hides the start screen and the game runs
  expect((await screen(page)).name).toBe('start');
  expect((await screen(page)).frames, 'the game waits behind the start screen').toBe(0);
  await page.evaluate(() => window.__consoleKit.startGame());
  await expect(page.getByTestId('start-title')).toBeHidden();
  expect((await screen(page)).name).toBe('game');
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { message: 'the game runs after start', timeout: LOOP_WAIT_MS }).toBeGreaterThan(20);

  // overlay: H pauses (frozen frames and picture), H resumes
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('overlay-panel')).toBeVisible();
  expect((await screen(page)).name).toBe('overlay');
  const a = await afterDisplayFrames(page, 3);
  const b = await afterDisplayFrames(page, 15);
  expect(b.frames, 'paused: no frames').toBe(a.frames);
  expect(b.hash, 'paused: the picture is frozen').toBe(a.hash);
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('overlay-panel')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { message: 'resumed', timeout: LOOP_WAIT_MS }).toBeGreaterThan(b.frames);

  // about: I opens it with every prd § 9 item (about text, version, privacy, credits, licences, built-with link); Escape closes it
  await page.keyboard.press('KeyI');
  const panel = page.getByTestId('about-panel');
  await expect(panel).toBeVisible();
  expect((await screen(page)).name).toBe('about');
  expect(await panel.locator('[data-item]').evaluateAll((els) => els.map((e) => e.dataset.item))).toEqual(['about-text', 'versions', 'privacy', 'credits', 'licences', 'built-with']);
  await expect(panel.getByTestId('about-game-version')).toHaveText('Game version 1.0.0');
  await expect(panel.locator('details.licence')).toHaveCount(4);
  await expect(panel.locator('[data-item="built-with"] a')).toHaveAttribute('href', 'https://example.invalid/itch-io-fixture-kit');
  const frozen = await afterDisplayFrames(page, 10);
  expect((await afterDisplayFrames(page, 10)).frames, 'the about screen pauses the game').toBe(frozen.frames);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  expect((await screen(page)).name).toBe('game');
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(frozen.frames);
  expect(problems, problems.join('\n')).toEqual([]);
});

// requestFullscreen on every element is recorded; `refuse` makes the request fail the way a browser's refusal does
function stubFullscreen(refuse) {
  window.__fullscreenCalls = [];
  Element.prototype.requestFullscreen = function () {
    window.__fullscreenCalls.push(this.id);
    return refuse ? Promise.reject(new TypeError('Fullscreen request denied')) : Promise.resolve();
  };
}

test('I8-4 fullscreen is requested on the hotkey and on the button, and a refused request leaves the page working', async ({ page, browser }) => {
  const problems = await openGame(page, FILE_URL, { before: stubFullscreen, beforeArg: false });
  await page.keyboard.press('KeyF');                       // the hotkey works over the start screen too
  await expect.poll(() => page.evaluate(() => window.__fullscreenCalls)).toEqual(['console-kit-stage']);
  await page.getByTestId('start-fullscreen').click();      // the button
  await expect.poll(() => page.evaluate(() => window.__fullscreenCalls)).toEqual(['console-kit-stage', 'console-kit-stage']);
  expect((await screen(page)).fullscreenRequests).toBe(2);
  expect((await screen(page)).name, 'asking for fullscreen does not start the game').toBe('start');
  expect(problems, problems.join('\n')).toEqual([]);

  // refused: the promise rejects; nothing throws, nothing is shown, the game starts and runs
  const ctx = await browser.newContext();
  try {
    const refused = await ctx.newPage();
    const refusedProblems = await openGame(refused, FILE_URL, { before: stubFullscreen, beforeArg: true });
    await refused.keyboard.press('KeyF');
    await refused.getByTestId('start-fullscreen').click();
    await expect.poll(() => refused.evaluate(() => window.__fullscreenCalls.length), { message: 'both requests were made' }).toBe(2);
    const s = await screen(refused);
    expect(s.fullscreen, 'refused: not fullscreen').toBe(false);
    expect(s.name, 'refused: still on the start screen').toBe('start');
    await expect(refused.locator('#console-kit-error')).toBeHidden();
    await refused.keyboard.press('KeyQ');                  // any key starts (Space would press the focused Fullscreen button)
    await expect(refused.getByTestId('start-title')).toBeHidden();
    await expect.poll(() => refused.evaluate(() => window.__consoleKit.screen().frames), { message: 'the game runs after a refusal', timeout: LOOP_WAIT_MS }).toBeGreaterThan(30);
    expect(refusedProblems, refusedProblems.join('\n')).toEqual([]);
  } finally {
    await ctx.close();
  }
});

test('I8-4b fullscreen from the running game: the F hotkey and the overlay\'s Fullscreen button request it on the stage', async ({ page }) => {
  const problems = await openGame(page, FILE_URL, { before: stubFullscreen, beforeArg: false, start: true });
  expect((await screen(page)).name).toBe('game');
  await page.keyboard.press('KeyF');                       // the running game's own hotkey path, not the start screen's
  await expect.poll(() => page.evaluate(() => window.__fullscreenCalls)).toEqual(['console-kit-stage']);
  expect((await screen(page)).name, 'the hotkey leaves the game running').toBe('game');
  await page.keyboard.press('KeyH');                       // the overlay
  await expect(page.getByTestId('overlay-panel')).toBeVisible();
  await page.getByTestId('overlay-fullscreen').click();
  await expect.poll(() => page.evaluate(() => window.__fullscreenCalls)).toEqual(['console-kit-stage', 'console-kit-stage']);
  expect((await screen(page)).fullscreenRequests).toBe(2);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('the about screen\'s credits show the AI statement (the kit paragraph and the example\'s own), word for word', async ({ page }) => {
  const { loadKit } = await import('../../kit/load-kit.mjs');
  const { readAiStatement, readGameAiStatement } = await import('../../build/shell-texts.mjs');
  const { kit } = await loadKit({ kitFile: `${ROOT}/src/kit.mjs`, root: ROOT });
  expect(readGameAiStatement(`${ROOT}/example`), 'the example listing has its own paragraph').toBeTruthy();
  const statement = readAiStatement(`${ROOT}/example`, kit);
  expect(statement.startsWith(kit.texts.aiStatement), 'the kit paragraph comes first').toBe(true);
  const problems = await openGame(page, FILE_URL, { start: true });
  await page.keyboard.press('KeyI');
  await expect.poll(async () => (await screen(page)).name).toBe('about');
  const ai = page.getByTestId('about-ai');
  await ai.scrollIntoViewIfNeeded();
  await expect(ai).toBeVisible();
  expect(((await ai.textContent()) ?? '').replace(/\s+/g, ' ')).toBe(`How this was made. ${statement.replace(/\s+/g, ' ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
});
