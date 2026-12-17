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
 *   fit        a pad with a Select/Start centre group (the fixture has none, so this one is synthetic) fits inside a 390 or 360 px portrait
 *              viewport with no button past an edge and no two overlapping, and in landscape the action buttons stay one row
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { openGame, screen, TITLE_FRAME } from './lib/page.mjs';
import { FILE, scratch } from './lib/env.mjs';
import { renderTouch } from '../../shell/screens/touch-controls.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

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

// GAP-11: the fixture's pad has no centre group, so the real overhang (d-pad + Select/Start + two action buttons in one 390 px row) never
// showed. This pad is synthetic: the real markup (renderTouch) and the real touch.css on a bare page.
test.describe('pad with a centre group', () => {
  const PAD = {
    names: { up: 'Up', down: 'Down', left: 'Left', right: 'Right', a: 'A', b: 'B', select: 'Select', start: 'Start' },
    touch: { dpad: ['up', 'down', 'left', 'right'], actions: ['a', 'b'], center: ['select', 'start'] },
  };
  const BUTTONS = ['up', 'down', 'left', 'right', 'a', 'b', 'select', 'start'];
  const css = fs.readFileSync(path.join(SDK_ROOT, 'src/shell/styles/touch.css'), 'utf8');

  async function boxes(page, width, height) {
    await page.setViewportSize({ width, height });
    await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%}${css}</style><div id="console-kit-touch" class="touch-root">${renderTouch({ pad: PAD, buttons: BUTTONS })}</div>`);
    const out = {};
    for (const n of BUTTONS) out[n] = await page.locator(`[data-touch="${n}"]`).boundingBox();
    return out;
  }
  const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  for (const [width, height] of [[390, 844], [360, 640]]) {
    test(`at ${width} x ${height} portrait every button is inside the viewport, finger-sized and clear of the others`, async ({ page }) => {
      const b = await boxes(page, width, height);
      for (const [name, r] of Object.entries(b)) {
        expect(r.x, `${name} left edge`).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width, `${name} right edge past ${width}`).toBeLessThanOrEqual(width);
        expect(r.y, `${name} top edge`).toBeGreaterThanOrEqual(0);
        expect(r.y + r.height, `${name} bottom edge`).toBeLessThanOrEqual(height);
        expect(r.width, `${name} width`).toBeGreaterThanOrEqual(44);
        expect(r.height, `${name} height`).toBeGreaterThanOrEqual(44);
      }
      const names = Object.keys(b);
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) expect(overlaps(b[names[i]], b[names[j]]), `${names[i]} overlaps ${names[j]}`).toBe(false);
    });
  }

  test('in portrait Select and Start sit on their own row above the d-pad and the action buttons, centred', async ({ page }) => {
    const b = await boxes(page, 390, 844);
    const centreBottom = Math.max(b.select.y + b.select.height, b.start.y + b.start.height);
    const padTop = Math.min(...['up', 'down', 'left', 'right', 'a', 'b'].map((n) => b[n].y));
    expect(centreBottom, 'the centre row ends above the d-pad and the actions').toBeLessThanOrEqual(padTop);
    const mid = (b.select.x + b.start.x + b.start.width) / 2;
    expect(Math.abs(mid - 390 / 2), 'the centre pair is centred in the row').toBeLessThan(2);
  });

  test('in landscape Select and Start stay between the d-pad and the actions on the same row', async ({ page }) => {
    const b = await boxes(page, 844, 390);
    expect(b.select.x, 'after the d-pad').toBeGreaterThan(b.right.x + b.right.width - 1);
    expect(b.start.x + b.start.width, 'before the actions').toBeLessThan(Math.min(b.a.x, b.b.x) + 1);
  });

  test('in landscape the action buttons are still one row and nothing is clipped', async ({ page }) => {
    const b = await boxes(page, 844, 390);
    expect(Math.abs(b.a.y - b.b.y), 'A and B on one row').toBeLessThan(2);
    for (const [name, r] of Object.entries(b)) expect(r.x + r.width, `${name} inside 844`).toBeLessThanOrEqual(844);
  });
});
