/**
 * layout.spec.mjs — nothing overflows at the sizes the file is shown at (itch-io.md I8 check 4): the two embed
 * sizes the listing considers (768 × 720 and 512 × 480) and a phone in portrait with touch (390 × 844). The fixture picture is
 * 96 × 64 (3:2), so the integer scales are 8×, 5× and 4× (the largest whole multiple that fits the window).
 *
 * Guards, one test per viewport, each walking start screen → running game → controls overlay → about screen:
 *   - the page itself never scrolls (document scroll size ≤ the viewport) on any screen;
 *   - the canvas stays inside the viewport, keeps the 3:2 shape (96 × 64) and sits at the integer scale the config
 *     asks for (8, 5 and 4 here: the largest whole multiple that fits the window);
 *   - every piece of text on the start screen, the overlay and the about screen (and its close button) lies inside the
 *     viewport horizontally, and the dialogs' boxes lie inside it vertically (a long dialog scrolls inside its
 *     panel, never off the page: the overlay's buttons and the about screen's last item can be scrolled to).
 * The same checks run on the one built file; only the viewport differs.
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import { openGame, screen } from './lib/page.mjs';

const VIEWPORTS = [
  { name: '768 × 720 (8× embed)', viewport: { width: 768, height: 720 }, scale: 8 },
  { name: '512 × 480 (5× embed)', viewport: { width: 512, height: 480 }, scale: 5 },
  { name: '390 × 844 (phone, portrait, touch)', viewport: { width: 390, height: 844 }, scale: 4, touch: true },
];

// rectangles of every element under `selector` that has text of its own, plus the elements asked for by `extra`
function textBoxes({ selector, extra }) {
  const out = [];
  const consider = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    out.push({ what: `${el.tagName.toLowerCase()}${el.dataset.testid ? `[${el.dataset.testid}]` : ''} "${(el.textContent || '').trim().slice(0, 24)}"`, left: r.left, right: r.right, top: r.top, bottom: r.bottom });
  };
  for (const root of document.querySelectorAll(selector)) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.textContent.trim() && n.parentElement && !seen.has(n.parentElement) && !n.parentElement.closest('[hidden]')) { seen.add(n.parentElement); consider(n.parentElement); }
    }
  }
  for (const el of document.querySelectorAll(extra || ':not(*)')) consider(el);
  return { boxes: out, innerWidth: window.innerWidth, innerHeight: window.innerHeight, scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight };
}

async function expectFits(page, label, { selector, extra, vertical = false, min = 4 }) {
  const m = await page.evaluate(textBoxes, { selector, extra });
  expect(m.boxes.length, `${label}: found text to check`).toBeGreaterThanOrEqual(min);
  expect(m.scrollWidth, `${label}: the page scrolls sideways`).toBeLessThanOrEqual(m.innerWidth);
  expect(m.scrollHeight, `${label}: the page scrolls down`).toBeLessThanOrEqual(m.innerHeight);
  const out = m.boxes.filter((b) => b.left < -0.5 || b.right > m.innerWidth + 0.5 || (vertical && (b.top < -0.5 || b.bottom > m.innerHeight + 0.5)));
  expect(out, `${label}: text outside the ${m.innerWidth} × ${m.innerHeight} viewport`).toEqual([]);
}

async function expectCanvas(page, label, scale, viewport) {
  const box = await page.locator('#console-kit-screen').boundingBox();
  expect(box, `${label}: canvas box`).toBeTruthy();
  expect({ w: box.width, h: box.height }, `${label}: the canvas is ${scale}× of 96 × 64`).toEqual({ w: 96 * scale, h: 64 * scale });
  expect(box.x, label).toBeGreaterThanOrEqual(-0.5);
  expect(box.y, label).toBeGreaterThanOrEqual(-0.5);
  expect(box.x + box.width, label).toBeLessThanOrEqual(viewport.width + 0.5);
  expect(box.y + box.height, label).toBeLessThanOrEqual(viewport.height + 0.5);
  expect(box.width / box.height, `${label}: aspect`).toBeCloseTo(96 / 64, 3);
}

for (const v of VIEWPORTS) {
  test.describe(v.name, () => {
    test.use({ viewport: v.viewport, hasTouch: Boolean(v.touch), isMobile: Boolean(v.touch) });

    test(`${v.name}: start, game, overlay and about fit; the canvas keeps its shape at ${v.scale}×`, async ({ page }) => {
      const problems = await openGame(page);
      const s = await screen(page);
      expect({ w: s.cssWidth, h: s.cssHeight }, 'the hooks report the same size').toEqual({ w: 96 * v.scale, h: 64 * v.scale });
      await expectCanvas(page, 'start', v.scale, v.viewport);
      await expectFits(page, 'start screen', { selector: '#console-kit-start', extra: '[data-testid="start-button"], [data-testid="start-about"], .start-title, .start-prompt', vertical: true });

      await page.evaluate(() => window.__consoleKit.startGame());
      await expectCanvas(page, 'game', v.scale, v.viewport);
      await expectFits(page, 'game (Menu button)', { selector: '#console-kit-overlay', extra: '[data-testid="overlay-menu"]', min: 1 });

      await page.getByTestId('overlay-menu').click();
      await expect(page.getByTestId('overlay-panel')).toBeVisible();
      await expectFits(page, 'overlay', { selector: '[data-testid="overlay-panel"]', extra: '[data-testid="modal-close-x"]' });
      const panel = await page.getByTestId('overlay-panel').boundingBox();
      expect(panel.y, 'overlay panel top').toBeGreaterThanOrEqual(-0.5);
      expect(panel.y + panel.height, 'overlay panel bottom inside the viewport').toBeLessThanOrEqual(v.viewport.height + 0.5);
      // the panel scrolls inside itself when the screen is short (512 × 480): every button can be scrolled to, inside the viewport
      for (const id of ['overlay-sound', 'overlay-fullscreen', 'overlay-about']) {
        await page.getByTestId(id).scrollIntoViewIfNeeded();
        const b = await page.getByTestId(id).boundingBox();
        expect(b.y, `${id} reachable`).toBeGreaterThanOrEqual(-0.5);
        expect(b.y + b.height, `${id} reachable`).toBeLessThanOrEqual(v.viewport.height + 0.5);
        expect(b.x + b.width, `${id} inside the width`).toBeLessThanOrEqual(v.viewport.width + 0.5);
      }
      await page.keyboard.press('Escape');

      await page.keyboard.press('KeyI');
      await expect(page.getByTestId('about-panel')).toBeVisible();
      await expectFits(page, 'about', { selector: '[data-testid="about-panel"]', extra: '[data-testid="about-panel"] [data-testid="modal-close-x"]' });
      const about = await page.getByTestId('about-panel').boundingBox();
      expect(about.x, 'about panel left').toBeGreaterThanOrEqual(-0.5);
      expect(about.x + about.width, 'about panel right').toBeLessThanOrEqual(v.viewport.width + 0.5);
      expect(about.y, 'about panel top').toBeGreaterThanOrEqual(-0.5);
      expect(about.y + about.height, 'about panel bottom').toBeLessThanOrEqual(v.viewport.height + 0.5);
      const x = await page.getByTestId('about-panel').getByTestId('modal-close-x').boundingBox();
      expect(x.y, 'the close button is on screen').toBeGreaterThanOrEqual(0);
      expect(x.y + x.height).toBeLessThanOrEqual(v.viewport.height);
      // a long about page scrolls inside its panel: the last item can be reached
      await page.getByTestId('about-panel').locator('[data-item="built-with"]').scrollIntoViewIfNeeded();
      await expectFits(page, 'about, scrolled to the end', { selector: '[data-testid="about-panel"]', extra: '[data-testid="about-panel"] [data-testid="modal-close-x"]' });
      expect(problems, problems.join('\n')).toEqual([]);
    });
  });
}
