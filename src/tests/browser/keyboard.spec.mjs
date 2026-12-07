/**
 * keyboard.spec.mjs — the whole game is reachable and closable without a mouse, and the browser draws a focus ring
 * wherever the keyboard goes (WCAG 2.4.7).
 *
 * One journey on the built file, keys only (no click, no hook): load → focus is on Start, Tab/Shift+Tab reach About
 * and Fullscreen → Enter opens About, Escape closes it and focus goes back to its button → Start by keyboard →
 * H opens the controls overlay and moves focus into it → Tab reaches Sound, Fullscreen and About; Enter on Sound
 * steps the level; Enter on About opens the about screen over the overlay; Escape peels about, then the overlay,
 * one at a time, and the game runs again (the pause key is in wiring.spec.mjs). After every focus move the focused element has
 * :focus-visible and a drawn outline. Tab never goes past the last control of the start screen in this test (a Tab
 * past it leaves the page for the browser's own chrome, which blurs the window, a browser behaviour not tested here).
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import { openGame, screen, focusInfo, afterDisplayFrames, LOOP_WAIT_MS } from './lib/page.mjs';

async function expectRing(page, testid, label) {
  const f = await focusInfo(page);
  expect(f.testid, `${label}: focus is on ${testid}`).toBe(testid);
  expect(f.visible && f.outline !== 'none' && f.outlineWidth !== '0px', `${label}: a focus ring is drawn on ${testid} (${JSON.stringify(f)})`).toBe(true);
}

test('keyboard only: every screen opens and closes with keys, focus is always visible, the game plays on after each', async ({ page }) => {
  const problems = await openGame(page);
  const press = (key) => page.keyboard.press(key);

  // start screen
  await expectRing(page, 'start-button', 'on load');
  await press('Tab');  await expectRing(page, 'start-about', 'tab 1');
  await press('Tab');  await expectRing(page, 'start-fullscreen', 'tab 2');
  await press('Shift+Tab'); await expectRing(page, 'start-about', 'shift+tab');

  // about from the start screen
  await press('Enter');
  await expect(page.getByTestId('about-panel')).toBeVisible();
  expect((await screen(page)).name).toBe('about');
  await expectRing(page, 'modal-close-x', 'about opened');
  await press('Escape');
  await expect(page.getByTestId('about-panel')).toBeHidden();
  expect((await screen(page)).name, 'back on the start screen').toBe('start');
  await expectRing(page, 'start-about', 'about closed');

  // start with the keyboard (Shift+Tab to the Start button, Enter on it)
  await press('Shift+Tab'); await expectRing(page, 'start-button', 'shift+tab to Start');
  await press('Enter');
  await expect(page.getByTestId('start-title')).toBeHidden();
  expect((await screen(page)).name).toBe('game');
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { message: 'the game runs', timeout: LOOP_WAIT_MS }).toBeGreaterThan(20);

  // overlay
  await press('KeyH');
  await expect(page.getByTestId('overlay-panel')).toBeVisible();
  await expectRing(page, 'modal-close-x', 'overlay opened');
  await press('Tab'); await expectRing(page, 'overlay-sound', 'overlay tab 1');
  await press('Enter');
  await expect(page.getByTestId('overlay-sound')).toHaveText('Sound: half');
  await press('Tab'); await expectRing(page, 'overlay-fullscreen', 'overlay tab 2');
  await press('Tab'); await expectRing(page, 'overlay-about', 'overlay tab 3');
  await press('Enter');
  await expect(page.getByTestId('about-panel')).toBeVisible();
  expect((await screen(page)).name, 'about is on top of the overlay').toBe('about');
  await expectRing(page, 'modal-close-x', 'about over overlay');
  await press('Escape');
  await expect(page.getByTestId('about-panel')).toBeHidden();
  expect((await screen(page)).name, 'the overlay is still there').toBe('overlay');
  await expectRing(page, 'overlay-about', 'about closed over overlay');
  const frozen = await afterDisplayFrames(page, 5);
  await press('Escape');
  await expect(page.getByTestId('overlay-panel')).toBeHidden();
  expect((await screen(page)).name).toBe('game');
  expect((await screen(page)).reasons, 'nothing holds the game').toEqual([]);
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { message: 'the game runs again', timeout: LOOP_WAIT_MS }).toBeGreaterThan(frozen.frames);

  expect(problems, problems.join('\n')).toEqual([]);
});
