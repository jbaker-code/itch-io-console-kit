// shot.mjs <single-file.html> <WxH> <out.png> [i]: screenshot the start screen (or the about screen with "i") at a viewport. Playwright from the GB kit.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire('/Volumes/My Shared Files/claude/console-workspace/itch-io-gb-kit/package.json');
const { chromium } = require('@playwright/test');
const [file, size, out, key] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: w, height: h } });
await p.goto(pathToFileURL(file).href);
await p.waitForFunction(() => window.__consoleKit, null, { timeout: 60000 });
await p.evaluate(() => window.__consoleKit.advanceFrame(3));
if (key) { await p.evaluate(() => window.__consoleKit.startGame()); await p.keyboard.press(key); await p.waitForTimeout(300); }
await p.screenshot({ path: out }); await b.close();
