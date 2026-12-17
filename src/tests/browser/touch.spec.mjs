/**
 * touch.spec.mjs — the on-screen touch pad (touch-controls.mjs) at a phone viewport with real touch input.
 *
 * The page is the built single file opened from file:// in a Chromium context with hasTouch and isMobile, and the touches are real:
 * Chrome DevTools `Input.dispatchTouchEvent`, which the browser turns into pointer events exactly as a finger does (nothing is
 * poked through the hooks to press a button). The fixture's example sets no features.touchControls (the schema default is on: auto-show, D6), so the pad is drawn
 * once the start screen is gone; a copy of the page with the config's touchControls set false has neither pad nor toggle. Plain http on iOS Safari is not covered here (no WebKit in this suite); the module uses only
 * pointer events and touch-action: none, nothing that needs https (see docs/technical.md, "touch controls").
 *
 *   layout     d-pad and action buttons drawn, every target at least 44 x 44 CSS px, touch-action none, the layer inside the stage
 *   taps       a touch on Start moves the fixture off its title (the same picture change the keyboard's Start makes)
 *   multi      two fingers at once: d-pad right and A held together, released together
 *   release    held buttons are let go on blur, on a hidden tab and when the controls overlay opens
 *   toggle     the overlay's Touch controls button hides the pad, ui:v1 remembers it across a reload, and it comes back on
 *   dev-off    features.touchControls false in the config: no pad and no toggle even on a touch device
 *   absent     a context without touch shows no pad at all
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { openGame, screen, TITLE_FRAME } from './lib/page.mjs';
import { FILE, scratch } from './lib/env.mjs';

test.describe('touch device', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } });

  async function centre(page, id) {
    const b = await page.getByTestId(id).boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }
  async function touch(page, cdp, type, ids) {
    const touchPoints = [];
    for (const [i, id] of ids.entries()) { const p = await centre(page, id); touchPoints.push({ ...p, id: i + 1 }); }
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  }
  const held = async (page) => (await screen(page)).touch.held;

  test('the pad is drawn over the stage with finger-sized targets and nothing that lets a touch scroll the page', async ({ page }) => {
    const problems = await openGame(page, undefined, { start: true });
    expect((await screen(page)).touch).toEqual({ active: true, held: [] });
    for (const id of ['touch-up', 'touch-down', 'touch-left', 'touch-right', 'touch-a', 'touch-b', 'touch-start']) {
      const b = await page.getByTestId(id).boundingBox();
      expect(b.width, `${id} width`).toBeGreaterThanOrEqual(44);
      expect(b.height, `${id} height`).toBeGreaterThanOrEqual(44);
    }
    const css = await page.evaluate(() => {
      const root = document.getElementById('console-kit-touch');
      return { inStage: document.getElementById('console-kit-stage').contains(root), action: getComputedStyle(root).touchAction, btn: getComputedStyle(document.querySelector('[data-testid="touch-a"]')).touchAction };
    });
    expect(css).toEqual({ inStage: true, action: 'none', btn: 'none' });
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('a real touch on Start presses the adapter\'s Start: the title moves on; without the touch it does not', async ({ page }) => {
    const problems = await openGame(page, undefined, { start: true });
    const cdp = await page.context().newCDPSession(page);
    const base = await page.evaluate((title) => { const h = window.__consoleKit; h.advanceFrame(title); const a = h.frameHash(); h.advanceFrame(64); return { a, still: h.frameHash() }; }, TITLE_FRAME);
    expect(base.still, 'the control: the title holds with no touch').toBe(base.a);
    await touch(page, cdp, 'touchStart', ['touch-start']);
    expect(await held(page)).toEqual(['start']);
    await page.evaluate(() => window.__consoleKit.advanceFrame(6));
    await touch(page, cdp, 'touchEnd', []);
    expect(await held(page)).toEqual([]);
    const after = await page.evaluate(() => { window.__consoleKit.advanceFrame(58); return window.__consoleKit.frameHash(); });
    expect(after, 'the touch moved the game on').not.toBe(base.a);
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('two fingers at once hold two buttons, and each lifts on its own', async ({ page }) => {
    const problems = await openGame(page, undefined, { start: true });
    const cdp = await page.context().newCDPSession(page);
    await touch(page, cdp, 'touchStart', ['touch-right', 'touch-a']);
    expect(await held(page)).toEqual(['a', 'right']);
    // lift the right finger only (point 1; the touchEnd's points are the ones that lift): a stays down
    const right = await centre(page, 'touch-right');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ ...right, id: 1 }] });
    expect(await held(page)).toEqual(['a']);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(await held(page)).toEqual([]);
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('held buttons are released on blur, on a hidden tab and when the controls overlay opens', async ({ page }) => {
    const problems = await openGame(page, undefined, { start: true });
    const cdp = await page.context().newCDPSession(page);
    const hold = async () => { await touch(page, cdp, 'touchStart', ['touch-left', 'touch-b']); expect(await held(page)).toEqual(['b', 'left']); };
    await hold();
    await page.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); });
    expect(await held(page), 'blur').toEqual([]);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await hold();
    await page.evaluate(() => {
      const hide = (hidden) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new Event('visibilitychange')); };
      hide(true); hide(false);
    });
    expect(await held(page), 'hidden tab').toEqual([]);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await hold();
    await page.keyboard.press('KeyH');
    await expect(page.getByTestId('overlay-panel')).toBeVisible();
    expect(await held(page), 'overlay opened').toEqual([]);
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('the overlay\'s Touch controls toggle hides the pad, the choice survives a reload, and it can come back', async ({ page }) => {
    const problems = await openGame(page, undefined, { start: true });
    await page.getByTestId('overlay-menu').tap();
    await expect(page.getByTestId('overlay-touch')).toHaveText('Touch controls: on');
    await page.getByTestId('overlay-touch').tap();
    await expect(page.getByTestId('overlay-touch')).toHaveText('Touch controls: off');
    expect((await screen(page)).touch.active).toBe(false);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith(':ui:v1')))).touch)).toBe(false);
    await page.reload();
    await page.waitForFunction(() => typeof window.__consoleKit === 'object');
    expect((await screen(page)).touch, 'still off after the reload').toEqual({ active: false, held: [] });
    await page.evaluate(() => window.__consoleKit.startGame());
    await page.getByTestId('overlay-menu').tap();
    await expect(page.getByTestId('overlay-touch')).toHaveText('Touch controls: off');
    await page.getByTestId('overlay-touch').tap();
    expect((await screen(page)).touch.active).toBe(true);
    await expect(page.getByTestId('touch-a')).toBeVisible();
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('a build with features.touchControls false has no pad and no toggle even on a touch device (the config in this copy is the only change)', async ({ page }) => {
    const html = fs.readFileSync(FILE, 'utf8');
    const re = /(<script type="application\/json" id="console-kit-config">)([\s\S]*?)(<\/script>)/;
    const m = re.exec(html);
    const cfg = JSON.parse(m[2]);
    expect(cfg.features.touchControls, 'the control: the built default is on').toBe(true);
    cfg.features.touchControls = false;
    const off = path.join(scratch('touch-dev-off'), 'dev-off.html');
    fs.writeFileSync(off, html.replace(re, (_, a, _b, c) => a + JSON.stringify(cfg).replace(/</g, '\\u003c') + c));
    const problems = await openGame(page, pathToFileURL(off).href, { start: true });
    expect((await screen(page)).touch).toBeNull();
    await expect(page.getByTestId('touch-a')).toHaveCount(0);
    await page.getByTestId('overlay-menu').tap();
    await expect(page.getByTestId('overlay-panel')).toBeVisible();
    await expect(page.getByTestId('overlay-touch')).toHaveCount(0);
    expect(await page.evaluate(() => document.getElementById('console-kit-touch').innerHTML)).toBe('');
    expect(problems, problems.join('\n')).toEqual([]);
  });
});

test.describe('no touch device', () => {
  test('a desktop context (no touch points) draws no pad and offers no toggle', async ({ page }) => {
    const problems = await openGame(page, undefined, { start: true });
    expect((await screen(page)).touch).toBeNull();
    await expect(page.getByTestId('touch-a')).toHaveCount(0);
    await page.keyboard.press('KeyH');
    await expect(page.getByTestId('overlay-panel')).toBeVisible();
    await expect(page.getByTestId('overlay-touch')).toHaveCount(0);
    expect(problems, problems.join('\n')).toEqual([]);
  });
});
