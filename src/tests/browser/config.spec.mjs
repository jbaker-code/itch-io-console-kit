/**
 * config.spec.mjs — values from build-config.json reach the running page. Each test builds a variant of the example
 * (a changed config, same ROM) into a scratch single file under the OS temp dir with the project's own build code.
 *
 * Variant "shape" (display.aspect "16:9", display.scaling "fit") at a 1200 × 500 window, where every wrong answer is a
 * different size: 16:9 + fit fills the height (500) and is 891 wide; 3:2 + fit is 750 wide; 16:9 + integer is smaller
 * again (a whole multiple of 64 high, 448 at most).
 *   - aspect: the canvas is 16:9 and the hooks report '16:9';
 *   - scaling: the canvas fills the height (not a whole multiple of 64) and the hooks report 'fit'.
 * Variant "keys" (player 1 on WASD/K/J/Q, overlay key O, features.pauseOnBlur false):
 *   - keymap.player1 from the config: a keydown of a mapped code is used (default prevented), an unmapped code (the
 *     old defaults) is not. (The NES kit's version also mapped player 2; the fixture console has one pad and its
 *     adapter refuses player 2, so a player 2 map would raise page errors: left to the kit that has two pads.);
 *   - pauseOnBlur false: a blur does not pause the loop (frames keep coming, no 'blur' reason) and a focus event is
 *     harmless;
 *   - the overlay draws the controller diagram with the configured keys (W S A D K J Q E, never "?");
 *   - the overlay opens and closes on the configured overlay key (O), and the old H does nothing.
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import { cleanScratch } from './lib/env.mjs';
import { openGame, screen, afterDisplayFrames, TITLE_FRAME, LOOP_WAIT_MS } from './lib/page.mjs';
import { buildVariant } from './lib/variants.mjs';

test.afterAll(cleanScratch);

const urls = {};
test.beforeAll(async () => {
  urls.shape = await buildVariant('config-shape', { config: (c) => { c.display.aspect = '16:9'; c.display.scaling = 'fit'; } });
  urls.keys = await buildVariant('config-keys', {
    config: (c) => {
      c.keymap.player1 = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', a: 'KeyK', b: 'KeyJ', start: 'KeyQ' };
      c.keymap.overlay = 'KeyO';
      c.features.pauseOnBlur = false;
    },
  });
});

test.describe('shape', () => {
  test.use({ viewport: { width: 1200, height: 500 } });

  test('display.aspect "16:9" from the config shapes the canvas', async ({ page }) => {
    const problems = await openGame(page, urls.shape, { start: true });
    const s = await screen(page);
    expect(s.aspect).toBe('16:9');
    const box = await page.locator('#console-kit-screen').boundingBox();
    expect(box.width / box.height, 'the canvas is 16:9').toBeCloseTo(16 / 9, 2);
    expect(box.height).toBe(500);
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('display.scaling "fit" from the config fills the window instead of stepping by whole multiples', async ({ page }) => {
    const problems = await openGame(page, urls.shape, { start: true });
    expect((await screen(page)).scaling).toBe('fit');
    const box = await page.locator('#console-kit-screen').boundingBox();
    expect(box.height, 'fit uses the whole 500 px height (integer scaling would stop at 448)').toBe(500);
    expect(box.width, 'round(64 * 16/9) = 114 wide per 64 high, so 500 high is 891 wide').toBe(891);
    expect(Number.isInteger(box.height / 64), '500 is not a whole multiple of 64').toBe(false);
    expect(problems, problems.join('\n')).toEqual([]);
  });
});

// a keydown dispatched at the window; true when the shell used it (and so prevented the browser's default)
const used = (page, code) => page.evaluate((c) => {
  const e = new KeyboardEvent('keydown', { code: c, bubbles: true, cancelable: true });
  window.dispatchEvent(e);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: c, bubbles: true }));
  return e.defaultPrevented;
}, code);

test('keymap.player1 from the config is the keys the game listens to', async ({ page }) => {
  const problems = await openGame(page, urls.keys, { start: true });
  for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyK', 'KeyJ', 'KeyQ']) expect(await used(page, code), `player 1 ${code}`).toBe(true);
  for (const code of ['ArrowUp', 'KeyX', 'Enter', 'KeyL']) expect(await used(page, code), `${code} is not mapped in this build`).toBe(false);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('features.pauseOnBlur false from the config: a blur does not pause the game', async ({ page }) => {
  const problems = await openGame(page, urls.keys, { start: true });
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(10);
  const s = await page.evaluate(() => { window.dispatchEvent(new Event('blur')); return window.__consoleKit.screen(); });
  expect(s.reasons, 'no blur reason').toEqual([]);
  const a = await afterDisplayFrames(page, 3);
  const b = await afterDisplayFrames(page, 20);
  expect(b.frames, 'the game keeps running while blurred').toBeGreaterThan(a.frames);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  expect((await screen(page)).reasons).toEqual([]);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('features.pauseOnBlur false: a key held while the window blurs is still released', async ({ page }) => {
  // the config-keys variant maps player 1 to WASD; the fixture's title needs Start (Q), then the square moves on W/S/A/D
  const run = async (how) => {
    await page.goto(urls.keys);
    await expect.poll(() => page.evaluate(() => typeof window.__consoleKit)).toBe('object');
    await page.evaluate((title) => {
      const h = window.__consoleKit;
      h.advanceFrame(1); h.startGame(); h.advanceFrame(title);
      h.press('start'); h.advanceFrame(6); h.release('start'); h.advanceFrame(120);
    }, TITLE_FRAME);
    await page.keyboard.down('KeyD');
    await page.evaluate(() => window.__consoleKit.advanceFrame(5));
    if (how === 'keyup') await page.keyboard.up('KeyD');
    if (how === 'blur') await page.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); });
    const hash = await page.evaluate(() => { window.__consoleKit.advanceFrame(90); return window.__consoleKit.frameHash(); });
    await page.keyboard.up('KeyD').catch(() => {});
    return hash;
  };
  const problems = await openGame(page, urls.keys);
  const released = await run('keyup');
  const held = await run('held');
  expect(held, 'the control: a held key does change the picture').not.toBe(released);
  expect(await run('blur'), 'blur let go of the key although the game does not pause').toBe(released);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('the overlay draws the controller diagram with the configured keys, never "?"', async ({ page }) => {
  const problems = await openGame(page, urls.keys, { start: true });
  await page.keyboard.press('KeyO');
  await expect(page.getByTestId('overlay-panel')).toBeVisible();
  const caps = await page.locator('[data-testid="overlay-panel"] .console-pad .pad-key text').allTextContents();
  expect(caps.sort(), 'the seven key names of player 1').toEqual(['A', 'D', 'J', 'K', 'Q', 'S', 'W']);
  expect(await page.locator('[data-testid="overlay-panel"] .console-pad').getAttribute('aria-label')).toContain('Up: W, Down: S, Left: A, Right: D, Start: Q, B: J, A: K');
  // the start screen's diagram shows the same keys (they share one function; this pins that both are given the config)
  await page.reload();
  await expect.poll(() => page.evaluate(() => typeof window.__consoleKit)).toBe('object');
  const startCaps = await page.locator('#console-kit-start .console-pad .pad-key text').allTextContents();
  expect(startCaps.sort()).toEqual(['A', 'D', 'J', 'K', 'Q', 'S', 'W']);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('the overlay opens and closes on the configured overlay key, not on a fixed H', async ({ page }) => {
  const problems = await openGame(page, urls.keys, { start: true });
  const panel = page.getByTestId('overlay-panel');
  await page.keyboard.press('KeyH');
  await expect(panel, 'H is not the overlay key in this build').toBeHidden();
  await page.keyboard.press('KeyO');
  await expect(panel).toBeVisible();
  expect((await screen(page)).name).toBe('overlay');
  await page.keyboard.press('KeyH');
  await expect(panel, 'H does not close it either').toBeVisible();
  await page.keyboard.press('KeyO');
  await expect(panel).toBeHidden();
  expect((await screen(page)).name).toBe('game');
  expect(problems, problems.join('\n')).toEqual([]);
});
