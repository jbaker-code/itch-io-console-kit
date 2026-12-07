/**
 * measure-embed.mjs <single-file.html> [WxH ...]: for each viewport, open the single file from file:// and report the canvas
 * size the start screen and the running game get, and whether the page scrolls (start screen, game, about screen).
 * Usage: node measure-embed.mjs /path/to/one-hundred-squares.html 640x360 640x576 768x720 800x720 960x864
 * Playwright comes from the Game Boy kit's node_modules.
 */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire('/Volumes/My Shared Files/claude/console-workspace/itch-io-gb-kit/package.json');
const { chromium } = require('@playwright/test');
const [file, ...sizes] = process.argv.slice(2);
const browser = await chromium.launch();
for (const s of sizes) {
  const [w, h] = s.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(pathToFileURL(file).href);
  await page.waitForFunction(() => window.__consoleKit && window.__consoleKit.screen().frames >= 0, null, { timeout: 60000 });
  await page.evaluate(() => window.__consoleKit.advanceFrame(3));
  const scrolls = () => page.evaluate(() => ({ down: document.documentElement.scrollHeight > innerHeight, side: document.documentElement.scrollWidth > innerWidth }));
  const a = await page.evaluate(() => window.__consoleKit.screen());
  const sStart = await scrolls();
  await page.evaluate(() => window.__consoleKit.startGame());
  await page.evaluate(() => window.__consoleKit.advanceFrame(2));
  const b = await page.evaluate(() => window.__consoleKit.screen());
  await page.keyboard.press('i');
  await page.waitForTimeout(300);
  const sAbout = await scrolls();
  console.log(`${s}: start screen canvas ${a.cssWidth}x${a.cssHeight} (${a.name}), game canvas ${b.cssWidth}x${b.cssHeight} (${b.name}); page scrolls: start ${JSON.stringify(sStart)}, about ${JSON.stringify(sAbout)}; errors ${errors.length}`);
  await page.close();
}
await browser.close();
