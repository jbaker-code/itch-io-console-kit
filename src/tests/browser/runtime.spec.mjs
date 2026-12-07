/**
 * runtime.spec.mjs — the runtime in a real browser: the test hooks and pause on blur.
 *
 * Guards:
 *   - window.__consoleKit: a Start press through the hooks moves the fixture past its title screen (frame hash
 *     changes), where the same number of frames with no press leave the hash unchanged (the title's stripes repeat every 16
 *     frames, so 64 is a whole number of cycles);
 *   - a window blur pauses the loop (frames stop) and focus resumes it.
 * (Phase 02's storage-throws, fullscreen and sound tests moved: storage is I8-2 and fullscreen is I8-4 in itch.spec.mjs,
 * sound is audio.spec.mjs.) Each test dismisses the start screen through the hooks' startGame() (not a user gesture).
 * The network is blocked in every test. Time is driven through advanceFrame or waited on by condition (expect.poll),
 * never by a fixed sleep (test-design T5).
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import { openGame, TITLE_FRAME, LOOP_WAIT_MS } from './lib/page.mjs';

test('hooks: a Start press through window.__consoleKit changes the frame; no press leaves it', async ({ page }) => {
  const problems = await openGame(page, undefined, { start: true });
  const r = await page.evaluate((title) => {
    const h = window.__consoleKit;
    h.advanceFrame(title);
    const titleHash = h.frameHash();
    h.advanceFrame(64);
    const stillHash = h.frameHash();
    h.press('start');
    h.advanceFrame(6);
    h.release('start');
    h.advanceFrame(58);
    return { titleHash, stillHash, afterHash: h.frameHash(), screen: h.screen() };
  }, TITLE_FRAME);
  expect(r.stillHash, 'the title screen holds without input').toBe(r.titleHash);
  expect(r.afterHash, 'Start moved the game on').not.toBe(r.titleHash);
  expect(r.screen.name).toBe('game');
  expect(r.screen.reasons).toEqual(['hooks']);
  expect(r.screen.storage).toBe('local');
  expect(problems, problems.join('\n')).toEqual([]);
});

test('pause on blur: frames stop while the window is blurred and run again on focus', async ({ page }) => {
  const problems = await openGame(page, undefined, { start: true });
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { message: 'the live loop runs', timeout: LOOP_WAIT_MS }).toBeGreaterThan(10);
  const paused = await page.evaluate(() => { window.dispatchEvent(new Event('blur')); return window.__consoleKit.screen(); });
  expect(paused.reasons).toEqual(['blur']);
  const later = await page.evaluate(() => new Promise((done) => { let n = 0; const f = () => (++n < 10 ? requestAnimationFrame(f) : done(window.__consoleKit.screen().frames)); requestAnimationFrame(f); }));
  expect(later, 'no frames while blurred').toBe(paused.frames);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { message: 'frames run again after focus', timeout: LOOP_WAIT_MS }).toBeGreaterThan(later);
  expect(problems, problems.join('\n')).toEqual([]);
});
