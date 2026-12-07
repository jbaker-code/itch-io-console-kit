/**
 * boot-async.spec.mjs — a kit whose adapter factory returns a Promise (a WebAssembly core's asynchronous set-up) boots in
 * a real browser. The unit test (unit/boot.test.mjs) proves the same on a fake window; this proves it in a built file.
 *
 * Guards (each builds a variant of the fixture kit with another inliner entry, from src/tests/fixtures/console/src/shell/):
 *   - entry-async.mjs (the adapter arrives after 600 ms): window.__consoleKit does not exist until the adapter has,
 *     then the page boots as usual: start screen, a key press starts, frames run and the picture changes, no errors;
 *   - entry-async-reject.mjs (the Promise rejects): the failure message is shown in the error box, no hooks, no frames,
 *     and the page itself did not throw (the only console error is the one boot logs on purpose).
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import { cleanScratch } from './lib/env.mjs';
import { watch, LOOP_WAIT_MS } from './lib/page.mjs';
import { buildVariant } from './lib/variants.mjs';

test.afterAll(cleanScratch);

test('an asynchronous adapter factory: the hooks appear only once it resolves, then the game boots and runs', async ({ page }) => {
  const url = await buildVariant('boot-async', { entry: 'src/shell/entry-async.mjs' });
  const problems = watch(page);
  await page.goto(url);
  expect(await page.evaluate(() => typeof window.__consoleKit), 'no hooks while the adapter is pending').toBe('undefined');
  await expect.poll(() => page.evaluate(() => typeof window.__consoleKit), { message: 'the hooks never appeared', timeout: LOOP_WAIT_MS }).toBe('object');
  await expect(page.getByTestId('start-title')).toBeVisible();
  await page.keyboard.press('KeyQ');
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(20);
  const first = await page.evaluate(() => window.__consoleKit.frameHash());
  await expect.poll(() => page.evaluate(() => window.__consoleKit.frameHash()), { message: 'the picture changes' }).not.toBe(first);
  expect(await page.locator('#console-kit-error').isHidden()).toBe(true);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('an asynchronous adapter factory that rejects: the failure is shown on the page and nothing else breaks', async ({ page }) => {
  const url = await buildVariant('boot-async-reject', { entry: 'src/shell/entry-async-reject.mjs' });
  const problems = watch(page);
  await page.goto(url);
  await expect(page.locator('#console-kit-error')).toBeVisible({ timeout: LOOP_WAIT_MS });
  await expect(page.locator('#console-kit-error')).toContainText('the fixture core failed to initialise');
  expect(await page.evaluate(() => typeof window.__consoleKit)).toBe('undefined');
  // boot logs the failure with console.error on purpose; any other problem is a real one
  expect(problems.filter((p) => !p.includes('the fixture core failed to initialise')), problems.join('\n')).toEqual([]);
});
