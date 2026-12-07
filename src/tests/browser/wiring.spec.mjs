/**
 * wiring.spec.mjs — what app.mjs connects, in the default build: the places where a module is correct on its own and
 * the page can still be wrong (phase 02 verifier V3; the config-driven half is in config.spec.mjs).
 *
 * Guards:
 *   - a key held when the window blurs is released (a key let go while the page has no focus sends no keyup): the
 *     game ends up in exactly the state it reaches when the key is let go by hand, and not the held one;
 *   - the same when the tab is hidden (visibilitychange with document.hidden);
 *   - a hidden tab pauses the loop with reason 'hidden' and a visible one resumes it;
 *   - the pause key (P) pauses with reason 'user', freezes the frames and resumes on a second press;
 *   - the canvas is drawn nearest-neighbour (the computed image-rendering is 'pixelated');
 *   - a fullscreenchange re-fits the canvas to the new window size, with no resize event in between;
 *   - the hooks' press(name, player) goes to the player named: the fixture has one pad, so player 2 is refused by the
 *     adapter (by name), and a player 1 Start leaves the title screen.
 * "Held" is observed through the fixture game: an arrow held for 90 frames leaves a different picture than the same
 * 5 frames of press followed by 90 of nothing. Time is driven through the hooks' advanceFrame (the test owns it).
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import { FILE_URL } from './lib/env.mjs';
import { openGame, screen, afterDisplayFrames, TITLE_FRAME, LOOP_WAIT_MS } from './lib/page.mjs';

// A fresh game at its title screen, then Start, then into the menu where the arrows do something. Returns nothing;
// the loop is held by the hooks from here on, so no frame runs between two page.evaluate calls.
async function intoMenu(page) {
  await page.goto(FILE_URL);
  await expect.poll(() => page.evaluate(() => typeof window.__consoleKit)).toBe('object');
  await page.evaluate((title) => {
    const h = window.__consoleKit;
    h.advanceFrame(1);
    h.startGame();
    h.advanceFrame(title);
    h.press('start'); h.advanceFrame(6); h.release('start'); h.advanceFrame(120);
  }, TITLE_FRAME);
}

// Hold ArrowRight for 5 frames, end the hold the way `how` says, run 90 frames, return the picture's hash.
async function holdThenEnd(page, how) {
  await intoMenu(page);
  await page.keyboard.down('ArrowRight');
  await page.evaluate(() => window.__consoleKit.advanceFrame(5));
  if (how === 'keyup') await page.keyboard.up('ArrowRight');
  if (how === 'blur') await page.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); });
  if (how === 'hidden') await page.evaluate(() => {
    const hide = (hidden) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new Event('visibilitychange')); };
    hide(true); hide(false);
  });
  const hash = await page.evaluate(() => { window.__consoleKit.advanceFrame(90); return window.__consoleKit.frameHash(); });
  await page.keyboard.up('ArrowRight').catch(() => {});
  return hash;
}

test('a key held while the window blurs is released', async ({ page }) => {
  const problems = await openGame(page);
  const released = await holdThenEnd(page, 'keyup');
  const held = await holdThenEnd(page, 'held');
  expect(held, 'the control: a held arrow does change the picture').not.toBe(released);
  expect(await holdThenEnd(page, 'blur'), 'blur let go of the key').toBe(released);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('a key held while the tab is hidden is released', async ({ page }) => {
  const problems = await openGame(page);
  const released = await holdThenEnd(page, 'keyup');
  expect(await holdThenEnd(page, 'hidden'), 'hiding the tab let go of the key').toBe(released);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('visibilitychange pauses the loop while the tab is hidden and resumes it when it is shown', async ({ page }) => {
  const problems = await openGame(page, FILE_URL, { start: true });
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(10);
  const hidden = await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    return window.__consoleKit.screen();
  });
  expect(hidden.reasons).toEqual(['hidden']);
  const a = await afterDisplayFrames(page, 3);
  const b = await afterDisplayFrames(page, 15);
  expect(b.frames, 'no frames while the tab is hidden').toBe(a.frames);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect((await screen(page)).reasons).toEqual([]);
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { message: 'frames run again when shown', timeout: LOOP_WAIT_MS }).toBeGreaterThan(b.frames);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('the pause key pauses with reason user, freezes the game, and a second press resumes it', async ({ page }) => {
  const problems = await openGame(page, FILE_URL, { start: true });
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(10);
  await page.keyboard.press('KeyP');
  expect((await screen(page)).reasons).toEqual(['user']);
  const a = await afterDisplayFrames(page, 3);
  const b = await afterDisplayFrames(page, 15);
  expect(b.frames, 'frozen').toBe(a.frames);
  expect(b.hash).toBe(a.hash);
  await page.keyboard.press('KeyP');
  expect((await screen(page)).reasons).toEqual([]);
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(b.frames);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('the canvas is drawn nearest-neighbour', async ({ page }) => {
  const problems = await openGame(page);
  expect(await page.locator('#console-kit-screen').evaluate((c) => getComputedStyle(c).imageRendering)).toBe('pixelated');
  expect(problems, problems.join('\n')).toEqual([]);
});

test('a fullscreenchange re-fits the canvas to the new window size', async ({ page }) => {
  const problems = await openGame(page, FILE_URL, { start: true });
  expect((await screen(page)).cssWidth, 'before: 11× in 1280 × 720').toBe(1056);
  // the window's size changes with no resize event, as it does when fullscreen is entered or left
  await page.evaluate(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => 600 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => 480 });
    document.dispatchEvent(new Event('fullscreenchange'));
  });
  const s = await screen(page);
  expect({ w: s.cssWidth, h: s.cssHeight }, 'after: 6× in 600 × 480').toEqual({ w: 576, h: 384 });
  const box = await page.locator('#console-kit-screen').boundingBox();
  expect({ w: box.width, h: box.height }).toEqual({ w: 576, h: 384 });
  expect(problems, problems.join('\n')).toEqual([]);
});

test('the hooks\' press() goes to the player named: the one-player fixture refuses player 2, player 1 Start leaves the title', async ({ page }) => {
  const problems = await openGame(page, FILE_URL, { start: true });
  // The fixture console has one pad. press(name, 2) must reach adapter.button(2, ...), which refuses it by name; if the
  // shell dropped the player argument (always 1) the title would silently leave instead.
  const refused = await page.evaluate(() => { try { window.__consoleKit.press('start', 2); return null; } catch (e) { return `${e.name}: ${e.message}`; } });
  expect(refused, 'player 2 reached the adapter and was refused there').toMatch(/^RangeError: button\(\): player must be 1, got 2/);
  const r = await page.evaluate((title) => {
    const h = window.__consoleKit;
    h.advanceFrame(title);
    const titleHash = h.frameHash();
    h.advanceFrame(64);
    const still = h.frameHash();
    h.press('start', 1); h.advanceFrame(6); h.release('start', 1); h.advanceFrame(58);
    return { titleHash, still, afterP1: h.frameHash() };
  }, TITLE_FRAME);
  expect(r.still, 'the title holds without input (64 frames is whole stripe cycles)').toBe(r.titleHash);
  expect(r.afterP1, 'player 1 Start moves it on').not.toBe(r.titleHash);
  expect(problems, problems.join('\n')).toEqual([]);
});
