/**
 * boot.spec.mjs — the committed single file boots from file:// and the emulator's frames reach the canvas.
 *
 * Guards: the page opens with the network blocked (any non-file:// request is aborted and fails the test), no
 * console error and no page error; the page is titled before any interaction; the start screen shows first and a
 * key press dismisses it; then the canvas first shows a drawn frame (it stops being the blank canvas), then a later,
 * different frame with more than one colour (the fixture's title stripes shift every 4 frames, so that frame proves
 * the adapter keeps running and drawing); the canvas sits at a whole-number multiple of the adapter's 96 × 64.
 * No fixed sleeps: each step polls the canvas (test-design T5).
 *
 * Run: npm run test:browser   (pretest:browser builds the fixture console's single file first)
 */

import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { test, expect } from '@playwright/test';

import { FILE } from './lib/env.mjs';
import { LOOP_WAIT_MS } from './lib/page.mjs';

// In the page: an FNV-1a hash of the canvas pixels and the number of distinct colours.
function sampleCanvas() {
  const c = document.getElementById('console-kit-screen');
  const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 0x811c9dc5;
  const colours = new Set();
  for (let i = 0; i < data.length; i += 4) {
    const rgb = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    colours.add(rgb);
    h = Math.imul(h ^ rgb, 0x01000193) >>> 0;
  }
  return { hash: h, colours: colours.size, width: c.width, height: c.height, cssWidth: c.getBoundingClientRect().width, cssHeight: c.getBoundingClientRect().height };
}

test('the single file boots from file:// and draws changing frames with no errors', async ({ page }) => {
  expect(fs.existsSync(FILE), `${FILE} is missing: run npm run test:browser (its pretest builds the fixture file)`).toBe(true);
  const problems = [];
  page.on('console', (msg) => { if (msg.type() === 'error') problems.push(`console error: ${msg.text()}`); });
  page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));
  // the network is blocked: anything but the page's own file:// URL is aborted and reported
  await page.context().route((url) => url.protocol !== 'file:', (route) => { problems.push(`network request: ${route.request().url()}`); return route.abort(); });

  await page.goto(pathToFileURL(FILE).href);
  expect(await page.title()).toBe('Fixture Demo');
  await expect(page.getByTestId('start-title')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('start-title')).toBeHidden();
  const blank = await page.evaluate(sampleCanvas);
  expect(blank.width, 'canvas backing store is the native width').toBe(96);
  expect(blank.height, 'canvas backing store is the native height').toBe(64);

  // first drawn frame: anything other than the never-drawn canvas (LOOP_WAIT_MS: a locked screen holds the first frame back)
  await expect.poll(async () => (await page.evaluate(sampleCanvas)).hash, { message: 'the canvas never received a frame', timeout: LOOP_WAIT_MS }).not.toBe(blank.hash);
  const first = await page.evaluate(sampleCanvas);

  // a later frame that differs from it and has a picture (the stripes have moved)
  await expect.poll(async () => {
    const s = await page.evaluate(sampleCanvas);
    return s.hash !== first.hash && s.colours > 1;
  }, { message: `the canvas stayed on frame hash ${first.hash} (${first.colours} colour(s)): the emulator is not advancing`, timeout: 15_000 }).toBe(true);

  const later = await page.evaluate(sampleCanvas);
  const scale = later.cssWidth / 96;
  expect(Number.isInteger(scale) && scale >= 1, `css width ${later.cssWidth} is a whole multiple of 96`).toBe(true);
  expect(later.cssHeight, 'css height uses the same whole-number scale').toBe(64 * scale);
  expect(await page.title()).toBe('Fixture Demo');
  expect(await page.locator('#console-kit-error').isHidden()).toBe(true);
  expect(problems, problems.join('\n')).toEqual([]);
});
