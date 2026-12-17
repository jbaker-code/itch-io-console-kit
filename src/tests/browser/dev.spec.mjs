/**
 * dev.spec.mjs — the two dev verbs in a real browser.
 *
 * Guards:
 *   - `dev serve`: the shell served unbundled (src/build/dev-server.mjs on port 0) boots in Chromium through native
 *     imports: the start screen shows with the title, a key press starts the game and frames run, the about screen
 *     opens with its licences, no console or page error, and the page requests nothing but the dev server itself;
 *   - `dev shots`: the CLI writes 01-start.png, 02-game.png, 03-overlay.png and 04-about.png, each a 960 × 720 PNG,
 *     into the --out folder; a second run moves the first run's PNGs into previous-<time>/ instead of deleting them.
 * Scratch goes to os.tmpdir()/itch-io-console-kit/browser-tests/ and is removed after. The `dev shots` run goes through the fixture's own bin.
 *
 * Run: npm run test:browser
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, expect } from '@playwright/test';
import { createDevServer } from '../../build/dev-server.mjs';
import { loadKit } from '../../kit/load-kit.mjs';
import { ROOT, scratch, cleanScratch } from './lib/env.mjs';
import { LOOP_WAIT_MS } from './lib/page.mjs';

test.afterAll(cleanScratch);

test('dev serve: the unbundled shell boots, starts on a key press and opens the about screen', async ({ page }) => {
  const { kit } = await loadKit({ kitFile: path.join(ROOT, 'src/kit.mjs'), root: ROOT });
  const server = await createDevServer({ root: ROOT, gameDir: 'example', kit, port: 0 });
  try {
    const origin = new URL(server.url).origin;
    const problems = [];
    page.on('console', (msg) => { if (msg.type() === 'error') problems.push(`console error: ${msg.text()}`); });
    page.on('pageerror', (err) => problems.push(`page error: ${err.message}`));
    await page.context().route((u) => u.origin !== origin, (route) => { problems.push(`network request: ${route.request().url()}`); return route.abort(); });
    const modules = [];
    page.on('request', (r) => { if (r.url().endsWith('.mjs') || r.url().endsWith('.js')) modules.push(new URL(r.url()).pathname); });
    await page.goto(server.url);
    await expect.poll(() => page.evaluate(() => typeof window.__consoleKit), { timeout: LOOP_WAIT_MS }).toBe('object');
    expect(await page.title()).toBe('Fixture Demo (dev)');
    // served unbundled from two trees: the kit's entry and adapter under /kit, the SDK's shell under /sdk (the kit's
    // `@jbaker-code/itch-io-console-kit/...` import is rewritten to /sdk/...)
    expect(modules, 'served unbundled: the kit entry, its adapter and the SDK\'s boot').toEqual(expect.arrayContaining(['/__console-kit/dev-boot.mjs', '/kit/shell/entry.mjs', '/kit/emulator/fixture-adapter.mjs', '/sdk/shell/boot.mjs']));
    await expect(page.getByTestId('start-title')).toHaveText('Fixture Demo');
    await page.keyboard.press('Space');
    await expect.poll(() => page.evaluate(() => window.__consoleKit.screen().frames), { timeout: LOOP_WAIT_MS }).toBeGreaterThan(10);
    await page.keyboard.press('KeyI');
    await expect(page.locator('details.licence summary')).toHaveCount(4);
    // the fixture theme uses a system font, so the page never needs the SDK's pixel font; the face is declared and the
    // server can deliver it (load() fetches the file through the font.css url())
    const font = await page.evaluate(async () => {
      const face = [...document.fonts].find((f) => f.family.replace(/"/g, '') === 'Press Start 2P');
      if (!face) return null;
      await face.load();
      return face.status;
    });
    expect(font, 'the SDK font face is declared and its file is served').toBe('loaded');
    expect(problems, problems.join('\n')).toEqual([]);
  } finally {
    await server.close();
  }
});

// width and height from a PNG's IHDR
function pngSize(file) {
  const b = fs.readFileSync(file);
  expect(b.subarray(1, 4).toString('latin1')).toBe('PNG');
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

test('dev shots: four PNGs of 960 × 720, and older shots are moved aside, not deleted', async () => {
  test.setTimeout(90_000);
  const out = path.join(scratch('dev-shots'), 'shots');
  const run = () => spawnSync(process.execPath, [path.join(ROOT, 'bin/fixture-itch'), 'dev', 'shots', '--game', 'example', '--out', out], { cwd: ROOT, encoding: 'utf8' });
  const first = run();
  expect(first.status, first.stderr).toBe(0);
  const names = ['01-start.png', '02-game.png', '03-overlay.png', '04-about.png'];
  expect(fs.readdirSync(out).filter((f) => f.endsWith('.png')).sort()).toEqual(names);
  for (const f of names) expect(pngSize(path.join(out, f)), f).toEqual({ width: 960, height: 720 });
  const sizes = names.map((f) => fs.statSync(path.join(out, f)).size);
  expect(new Set(sizes).size, 'four different pictures').toBe(4);
  const second = run();
  expect(second.status, second.stderr).toBe(0);
  // outside the project each old shot is kept beside itself as <name>.previous-<time> (src/build/move-aside.mjs)
  const aside = fs.readdirSync(out).filter((f) => f.includes('.png.previous-'));
  expect(aside.map((f) => f.split('.previous-')[0]).sort()).toEqual(names);
});
