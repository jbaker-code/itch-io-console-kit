/**
 * audio.spec.mjs — sound in a real browser, with a fixture core that always hums.
 *
 * Guards:
 *   - the fixture core's tone (a ±0.25 square wave, 440 Hz) built into the single file: after a click (the user gesture
 *     that starts the AudioContext) the audio path is 'running', its callbacks come, and the samples sent to the
 *     speakers reach a peak above 0.02 and no higher than 0.5 (the tone is ±0.25 and the output filter rings a little: the shell must not amplify it);
 *   - the control, volume off: the volume key (M) twice sets the level to off; the same path, the same samples fed, and
 *     the peak that reaches the speakers is under 0.001 (so the peak test above is measuring the gain, not noise), and
 *     there is no page or console error, no sustained underruns once the loop is warm (an underrun right after the
 *     context starts is expected: the ring plays silence until the adapter has fed it, so the counters are zeroed
 *     again after a warm-up window, and an isolated stall is tolerated: a window with no underrun must come within 6);
 *   - the ring buffer is sized from the context's own sample rate (the page forced to a 96 kHz context): contextRate
 *     is 96000 and capacity is 120 ms of it (11,520 frames), not a figure for 48 kHz.
 * Each listen waits until the loop has run past the first frames before it zeroes the counters. Conditions are
 * polled, never slept on (T5). The NES kit's version of this file also built an APU probe ROM and used the silent
 * example ROM as the control; the fixture console has neither, the volume-off control takes the silent ROM's place.
 *
 * Run: npm run test:browser
 */

import { test, expect } from '@playwright/test';
import { openGame, screen, LOOP_WAIT_MS } from './lib/page.mjs';

async function listen(page) {
  await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { message: 'the loop never ran past the start-up frames', timeout: LOOP_WAIT_MS }).toBeGreaterThan(30);
  await page.locator('#console-kit-screen').click();      // the user gesture that may start sound
  await expect.poll(() => page.evaluate(() => window.__consoleKit.audioStats().state)).toBe('running');
  await expect.poll(() => page.evaluate(() => window.__consoleKit.audioStats().callbacks), { message: 'the audio output never asked for samples' }).toBeGreaterThan(2);
  await page.evaluate(() => window.__consoleKit.audioStats(true));   // forget the start-up transient
  await expect.poll(() => page.evaluate(() => window.__consoleKit.audioStats().played), { message: 'no samples reached the output' }).toBeGreaterThan(4096);
  // Warm-up: the ring plays silence (an underrun) until the emulator has fed it, so underruns right after the context
  // starts are expected. Once more than 4096 samples have played the loop is warm; count again from here.
  await page.evaluate(() => window.__consoleKit.audioStats(true));
  await expect.poll(() => page.evaluate(() => window.__consoleKit.audioStats().played), { message: 'no samples reached the output after warm-up' }).toBeGreaterThan(4096);
  return page.evaluate(() => window.__consoleKit.audioStats());
}

test('sound: the fixture core\'s tone plays non-silent samples after a click, at the gain it was fed', async ({ page }) => {
  const problems = await openGame(page, undefined, { start: true });
  const tone = await listen(page);
  expect(tone.contextRate).toBeGreaterThan(0);
  expect(tone.peak, `tone peak ${tone.peak}`).toBeGreaterThan(0.02);
  expect(tone.peak, `tone peak ${tone.peak} is near the core's 0.25 at full volume (the output filter rings a little), not amplified`).toBeLessThanOrEqual(0.5);
  expect(tone.played).toBeGreaterThan(4096);
  expect(problems, problems.join('\n')).toEqual([]);
});

test('sound: with the volume off the same path stays silent, reports no errors and stops starving once warm', async ({ page }) => {
  const problems = await openGame(page, undefined, { start: true });
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyM');
  expect((await screen(page)).volume, 'the level is off').toBe(0);
  const quiet = await listen(page);
  expect(quiet.peak, `volume-off peak ${quiet.peak}`).toBeLessThan(0.001);
  // An underrun is one audio callback the ring could not fill. Start-up ones are expected, and a loaded VM can stall the
  // main thread once in a while, so a single window may hold one. What must hold: starvation stops. Within 6 windows of
  // 4096 samples each, one has no underrun at all (an output that starves for good never gets there).
  let last = quiet;
  for (let n = 0; last.underruns > 0 && n < 6; n++) {
    await page.evaluate(() => window.__consoleKit.audioStats(true));
    await expect.poll(() => page.evaluate(() => window.__consoleKit.audioStats().played), { message: 'no samples reached the output' }).toBeGreaterThan(4096);
    last = await page.evaluate(() => window.__consoleKit.audioStats());
    expect(last.peak, `volume-off peak ${last.peak}`).toBeLessThan(0.001);
  }
  expect(last.underruns, 'the output stopped starving once the loop was warm (a window with no underrun within 6)').toBe(0);
  expect(await page.evaluate(() => window.__consoleKit.audioStats().state)).toBe('running');
  expect(problems, problems.join('\n')).toEqual([]);
});

test('sound: the ring buffer is sized from the audio context\'s own sample rate', async ({ page }) => {
  const problems = await openGame(page, undefined, {
    start: true,
    before: () => {
      const Real = window.AudioContext;
      window.AudioContext = class extends Real { constructor(o) { super({ ...o, sampleRate: 96000 }); } };
    },
  });
  const s = await listen(page);
  expect(s.contextRate, 'the context is the 96 kHz one').toBe(96000);
  expect(s.capacity, '120 ms of 96 kHz').toBe(Math.round((96000 * 120) / 1000));
  expect(problems, problems.join('\n')).toEqual([]);
});
