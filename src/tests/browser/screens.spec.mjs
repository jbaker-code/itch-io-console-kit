/**
 * screens.spec.mjs — the start screen, the controls overlay and the about screen in the committed single file,
 * driven like a player would: real key presses and clicks, keyboard only where the claim is keyboard access.
 *
 * Guards:
 *   - start: shows on load with the title and the configured prompt, the game waits behind it (frame count stays
 *     0 over many display frames); one key press hides it, the frames and the frame hash start moving, and the
 *     same press started sound (audio 'running': the start screen is the browser's audio gesture);
 *   - overlay: the overlay key (H) opens it and pauses the game (frame count and hash frozen over many display
 *     frames), H again closes it and the game runs on; Escape closes it too; the corner Menu button opens it;
 *     Tab stays inside it;
 *   - about, keyboard only: Tab from Start to About, Enter opens it with focus on ×; every item of docs/prd.md § 9
 *     is there; a licence expander opens with Enter from the keyboard; every link has target="_blank" and
 *     rel="noopener"; Escape closes it and focus goes back to the About button; focus is visible (:focus-visible
 *     with a real outline) on every control reached by keyboard;
 *   - the about key (I) opens it over the running game and pauses it; I closes it;
 *   - the volume key (M) steps full → half → off, says so in the toast, sets the gain (shell.volume × level; the fixture's shell.volume is 1) and is
 *     remembered across a reload in the ui:v1 record.
 * The network is blocked; no console or page error is allowed. No fixed sleeps: display frames are counted with
 * requestAnimationFrame and everything else is polled (test-design T5).
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import { openGame, screen, hash, afterDisplayFrames, focusInfo, LOOP_WAIT_MS } from './lib/page.mjs';

const open = (page) => openGame(page);

test('start screen: shown on load with the game waiting; a key press hides it, starts the game and unlocks sound', async ({ page }) => {
  const problems = await open(page);
  await expect(page.getByTestId('start-title')).toHaveText('Fixture Demo');
  await expect(page.getByTestId('start-prompt')).toHaveText('Click or press any key to start');
  await expect(page.locator('#console-kit-start .console-pad')).toBeVisible();
  expect((await screen(page)).name).toBe('start');
  const waiting = await afterDisplayFrames(page, 20);
  expect(waiting.frames, 'no emulator frames behind the start screen').toBe(0);
  expect((await screen(page)).reasons).toEqual(['start']);
  expect(await page.evaluate(() => window.__consoleKit.audioStats().state)).toBe('idle');

  await page.keyboard.press('KeyQ');
  await expect(page.getByTestId('start-title')).toBeHidden();
  expect((await screen(page)).name).toBe('game');
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { message: 'frames run after the key press', timeout: LOOP_WAIT_MS }).toBeGreaterThan(30);
  const first = await hash(page);
  await expect.poll(() => hash(page), { message: 'the picture changes' }).not.toBe(first);
  await expect.poll(() => page.evaluate(() => window.__consoleKit.audioStats().state)).toBe('running');
  expect(problems, problems.join('\n')).toEqual([]);
});

test('start screen: a click anywhere starts too', async ({ page }) => {
  const problems = await open(page);
  await page.mouse.click(20, 20);
  await expect(page.getByTestId('start-title')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(0);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('controls overlay: H shows it and freezes the game, H again resumes; Escape and the Menu button work; Tab stays inside', async ({ page }) => {
  const problems = await open(page);
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(20);

  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('overlay-panel')).toBeVisible();
  const s = await screen(page);
  expect(s.name).toBe('overlay');
  expect(s.reasons).toEqual(['overlay']);
  await expect(page.locator('[data-testid="overlay-panel"] .console-pad')).toHaveCount(1);
  const a = await afterDisplayFrames(page, 3);
  const b = await afterDisplayFrames(page, 20);
  expect(b.frames, 'no frames while the overlay shows').toBe(a.frames);
  expect(b.hash, 'the picture is frozen').toBe(a.hash);
  expect((await focusInfo(page)).testid, 'focus starts on ×').toBe('modal-close-x');

  // Tab cycles inside the panel: × → Sound → Fullscreen → About → back to ×
  const order = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); order.push((await focusInfo(page)).testid); }
  expect(order).toEqual(['overlay-sound', 'overlay-fullscreen', 'overlay-about', 'modal-close-x']);

  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('overlay-panel')).toBeHidden();
  expect((await screen(page)).reasons).toEqual([]);
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { message: 'the game runs again', timeout: LOOP_WAIT_MS }).toBeGreaterThan(b.frames);

  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('overlay-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('overlay-panel')).toBeHidden();

  await page.getByTestId('overlay-menu').click();
  await expect(page.getByTestId('overlay-panel')).toBeVisible();
  await page.getByTestId('overlay-panel').getByTestId('modal-close-x').click();
  await expect(page.getByTestId('overlay-panel')).toBeHidden();
  expect((await screen(page)).name).toBe('game');
  expect(problems, problems.join('\n')).toEqual([]);
});

test('about screen, keyboard only: open from the start screen, every item, an expander, links, Escape, focus back', async ({ page }) => {
  const problems = await open(page);
  expect((await focusInfo(page)).testid, 'Start has focus on load').toBe('start-button');
  await page.keyboard.press('Tab');
  const onAbout = await focusInfo(page);
  expect(onAbout.testid).toBe('start-about');
  expect(onAbout.visible && onAbout.outline !== 'none' && onAbout.outlineWidth !== '0px', `focus is visible on About (${JSON.stringify(onAbout)})`).toBe(true);
  await page.keyboard.press('Enter');
  const panel = page.getByTestId('about-panel');
  await expect(panel).toBeVisible();
  expect((await screen(page)).name).toBe('about');
  expect((await focusInfo(page)).testid).toBe('modal-close-x');

  const items = await panel.locator('[data-item]').evaluateAll((els) => els.map((e) => e.dataset.item));
  expect(items).toEqual(['about-text', 'versions', 'privacy', 'credits', 'licences', 'built-with']);
  await expect(panel.locator('[data-item="about-text"]')).toContainText('Fixture Demo is a stand-in game for the SDK\'s own tests.');
  await expect(panel.locator('[data-item="privacy"]')).toContainText('The game collects nothing.');
  await expect(panel.getByTestId('about-game-version')).toHaveText('Game version 1.0.0');
  await expect(panel.getByTestId('about-harness-version')).toHaveText('Kit version 0.0.1');
  await expect(panel.locator('details.licence summary')).toHaveText(['itch-io-fixture-kit: Apache-2.0', '@jbaker-code/itch-io-console-kit: Apache-2.0', 'fakecore 0.0.1: Apache-2.0', 'Press Start 2P font: SIL Open Font License 1.1']);
  const links = await panel.locator('a').evaluateAll((els) => els.map((a) => ({ href: a.href, target: a.target, rel: a.rel })));
  expect(links).toEqual([{ href: 'https://example.invalid/itch-io-fixture-kit', target: '_blank', rel: 'noopener' }]);

  // Tab to the first licence expander and open it with Enter
  await page.keyboard.press('Tab');
  const summary = await focusInfo(page);
  expect(summary.tag).toBe('SUMMARY');
  expect(summary.visible && summary.outline !== 'none', 'focus is visible on the expander').toBe(true);
  await page.keyboard.press('Enter');
  await expect(panel.locator('details[data-licence="harness"]')).toHaveAttribute('open', '');
  await expect(panel.locator('details[data-licence="harness"] pre')).toContainText('Apache License');
  // Tab goes through the open licence text, the other expanders and the link, then wraps back to ×
  const seen = [];
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); seen.push((await focusInfo(page)).tag); }
  // the fixture's licence text is short, so it does not scroll and Chromium does not give it focus (the NES kit's long
  // Apache text did: 'PRE' came first there); the four expanders and the link are the stops
  expect(seen).toEqual(['SUMMARY', 'SUMMARY', 'SUMMARY', 'A', 'BUTTON', 'SUMMARY']);

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  expect((await screen(page)).name, 'back on the start screen').toBe('start');
  expect((await focusInfo(page)).testid, 'focus is back on About').toBe('start-about');
  expect(problems, problems.join('\n')).toEqual([]);
});

test('about key over the running game: I opens it and pauses, I closes it and the game runs on', async ({ page }) => {
  const problems = await open(page);
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(10);
  await page.keyboard.press('KeyI');
  await expect(page.getByTestId('about-panel')).toBeVisible();
  expect((await screen(page)).reasons).toEqual(['about']);
  const a = await afterDisplayFrames(page, 10);
  const b = await afterDisplayFrames(page, 10);
  expect(b.frames).toBe(a.frames);
  await page.keyboard.press('KeyI');
  await expect(page.getByTestId('about-panel')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(b.frames);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('volume key: full → half → off, shown in the toast, applied to the gain, remembered after a reload', async ({ page }) => {
  const problems = await open(page);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect.poll(() => page.evaluate(() => typeof window.__consoleKit)).toBe('object');
  expect((await screen(page)).volume).toBe(1);
  await page.keyboard.press('KeyM');                       // works over the start screen, without starting
  await expect(page.locator('#console-kit-toast')).toHaveText('Sound: half');
  expect((await screen(page)).name).toBe('start');
  expect((await screen(page)).volume).toBe(0.5);
  await page.keyboard.press('KeyM');
  await expect(page.locator('#console-kit-toast')).toHaveText('Sound: off');
  expect((await screen(page)).volume).toBe(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('fixture-itch:fixture-demo:ui:v1')))).toEqual({ volume: 0 });
  await page.reload();
  await expect.poll(() => page.evaluate(() => typeof window.__consoleKit)).toBe('object');
  expect((await screen(page)).volume, 'remembered').toBe(0);
  await page.evaluate(() => window.__consoleKit.startGame());
  await page.keyboard.press('KeyH');
  await expect(page.getByTestId('overlay-sound')).toHaveText('Sound: off');
  await page.getByTestId('overlay-sound').click();
  await expect(page.getByTestId('overlay-sound')).toHaveText('Sound: full');
  expect((await screen(page)).volume).toBe(1);
  expect(problems, problems.join('\n')).toEqual([]);
});
