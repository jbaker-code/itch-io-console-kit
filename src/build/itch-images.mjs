/**
 * itch-images.mjs — every itch.io image, rendered from the real single file with Playwright through the test hooks
 * (itch-io.md I6). Nothing here sleeps: the game is driven with the hooks' advanceFrame (game time, not wall time),
 * and every capture waits on a condition (the start screen is visible, window.__coverReady is true).
 *
 * renderImages({ root, config, kit, chromium, singleFile, faviconFile }) → Promise<{ images, problems }>
 *   images    [{ name, bytes }]: cover.png (1260 x 1000: 630 x 500 at 2x), screenshot-1-start.png,
 *             screenshot-2-<what>.png, screenshot-3-<what>.png (1920 x 1080), promo-social-1200x630.png and
 *             favicon-512.png (a copy of `build icon`'s output).
 *   problems  every console error, page error and non-file request any page logged; the verb exits 1 when any.
 *   The shots of play follow config.itch.screenshots, else kit.itch.scenes[slug] (taps through the hooks, see itch-scenes.mjs); a game with neither gets Start pressed
 *   and then 300 and 1200 frames of play. The framing page gets the picture's size from kit.display.
 *
 * The framing page for the cover and the social image is the SDK's src/itch/frame.html.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { IMAGE_SIZES } from './itch-listing.mjs';
import { shotsFor, sourceFor } from './itch-scenes.mjs';
import { ITCH_FRAME, FONT_FILE } from './layout.mjs';
import { openGame } from '../tests/browser/lib/page.mjs';

export { renderImages };

async function runSteps(page, steps) {
  const adv = (n) => page.evaluate((k) => window.__consoleKit.advanceFrame(k), n);
  for (const [kind, a, b, c] of steps) {
    if (kind === 'wait') await adv(a);
    else if (kind === 'hold') await page.evaluate((x) => window.__consoleKit.press(x), a);
    else if (kind === 'release') await page.evaluate((x) => window.__consoleKit.release(x), a);
    else {
      await page.evaluate((x) => window.__consoleKit.press(x), a);
      await adv(b);
      await page.evaluate((x) => window.__consoleKit.release(x), a);
      await adv(c);
    }
  }
}

const canvasFrame = (page) => page.evaluate(() => document.querySelector('#console-kit-screen').toDataURL('image/png'));

async function renderImages({ root, config, kit, chromium, singleFile, faviconFile }) {
  const fileUrl = pathToFileURL(singleFile).href;
  const watched = [];   // each page's live problems array: read after the pages are done, not when they open
  const images = [];
  const browser = await chromium.launch();
  try {
    const shotSize = IMAGE_SIZES.screenshot;
    const shots = shotsFor(config.slug, sourceFor(config, kit));

    // screenshot 1: the start screen, waiting on the screen being up and the page's fonts loaded
    {
      const page = await browser.newPage({ viewport: { width: shotSize.width, height: shotSize.height }, deviceScaleFactor: 1 });
      watched.push(await openGame(page, fileUrl));
      await page.getByTestId('start-title').waitFor();
      await page.evaluate(() => document.fonts.ready);
      images.push({ name: 'screenshot-1-start.png', bytes: await page.screenshot() });
      await page.close();
    }

    // screenshots 2 on (one per shot): play reached through the hooks; the first one's canvas also feeds the cover and the social image
    let liveFrame = null;
    for (const [i, { name, steps }] of shots.entries()) {
      const page = await browser.newPage({ viewport: { width: shotSize.width, height: shotSize.height }, deviceScaleFactor: 1 });
      watched.push(await openGame(page, fileUrl));
      // take over time while the start screen still holds the game at frame 0, so no real-time frame runs before the
      // first step and the same steps always give the same picture (a Fun board is random from the frame count)
      await page.evaluate(() => { window.__consoleKit.advanceFrame(0); window.__consoleKit.startGame(); });
      await page.waitForFunction(() => window.__consoleKit.screen().name === 'game');
      await runSteps(page, steps);
      if (i === 0) liveFrame = await canvasFrame(page);
      await page.addStyleTag({ content: '[data-testid="overlay-menu"] { visibility: hidden; }' });   // N7: the dim corner Menu button is not part of the picture
      images.push({ name, bytes: await page.screenshot() });
      await page.close();
    }

    // the cover and the social image: the title over the live frame, on the framing page
    const frameUrl = pathToFileURL(ITCH_FRAME).href;
    const font = `data:font/ttf;base64,${fs.readFileSync(FONT_FILE).toString('base64')}`;
    const background = config.display?.background ?? '#000000';
    for (const { layout, name, width, height, scale } of [
      { layout: 'cover', name: 'cover.png', width: 630, height: 500, scale: IMAGE_SIZES.cover.scale },
      { layout: 'social', name: 'promo-social-1200x630.png', width: IMAGE_SIZES.social.width, height: IMAGE_SIZES.social.height, scale: 1 },
    ]) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
      watched.push(await openGame(page, frameUrl, { skipHooks: true }));
      await page.evaluate((args) => window.__frame.set(args), { layout, title: config.title, frame: liveFrame, frameSize: { width: kit.display.width, height: kit.display.height }, font, background });
      await page.waitForFunction(() => window.__coverReady === true);
      images.push({ name, bytes: await page.screenshot() });
      await page.close();
    }

    if (!fs.existsSync(faviconFile)) throw new Error(`${faviconFile} does not exist: run ${kit.command} build icon first`);
    images.push({ name: 'favicon-512.png', bytes: fs.readFileSync(faviconFile) });
  } finally {
    await browser.close();
  }
  return { images, problems: watched.flat() };
}
