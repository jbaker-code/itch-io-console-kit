/**
 * fold.spec.mjs — what the inliner's output does in a real browser, for the two forms the fold treats specially.
 *
 * Guards:
 *   - `import.meta` is kept verbatim by the fold and the folded app runs as a <script type="module">, so it parses and
 *     runs; its `url` is the PAGE's address, not the module's file (a folded module has no file of its own, and
 *     `import.meta.dirname` / `filename` are undefined in a browser). A kit must not use it to find files;
 *   - top-level `await` is refused by the fold (the unit test pins the message); the control here shows why: the same
 *     code put in a module script by hand does run in a browser (so the refusal is the fold's limit, not the
 *     browser's), but the fold's plain-function wrapper would not parse it.
 * Pages are written to scratch under the OS temp dir and opened from file://, network blocked.
 *
 * Run: npm run test:browser
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test, expect } from '@playwright/test';
import { foldModules } from '../../build/inline.mjs';
import { cleanScratch, scratch } from './lib/env.mjs';
import { watch } from './lib/page.mjs';

test.afterAll(cleanScratch);

function pageFor(name, moduleSource) {
  const dir = scratch(name);
  fs.writeFileSync(path.join(dir, 'entry.mjs'), moduleSource);
  const { code } = foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir });
  const file = path.join(dir, 'page.html');
  fs.writeFileSync(file, `<!doctype html><meta charset="utf-8"><title>fold</title><script type="module">\n${code}</script>`);
  return pathToFileURL(file).href;
}

test('import.meta in a folded module parses, runs, and is the page\'s URL; dirname and filename do not exist', async ({ page }) => {
  const url = pageFor('fold-meta', 'globalThis.__meta = { url: import.meta.url, dirname: import.meta.dirname ?? null, filename: import.meta.filename ?? null };\n');
  const problems = watch(page);
  await page.goto(url);
  const meta = await page.evaluate(() => window.__meta);
  expect(meta, 'the module ran').toBeTruthy();
  expect(meta.url, 'the module\'s import.meta.url is the page address').toBe(url);
  expect(meta.dirname).toBeNull();
  expect(meta.filename).toBeNull();
  expect(problems, problems.join('\n')).toEqual([]);
});

test('a native module script with top-level await runs in the browser: the fold\'s refusal is the fold\'s own limit', async ({ page }) => {
  const dir = scratch('fold-tla');
  const file = path.join(dir, 'page.html');
  fs.writeFileSync(file, '<!doctype html><meta charset="utf-8"><title>tla</title><script type="module">globalThis.__v = await Promise.resolve(41) + 1;</script>');
  const problems = watch(page);
  await page.goto(pathToFileURL(file).href);
  await expect.poll(() => page.evaluate(() => window.__v)).toBe(42);
  expect(problems, problems.join('\n')).toEqual([]);
  // and the fold, given the same code, refuses it rather than emitting a page that would not parse
  const src = path.join(dir, 'entry.mjs');
  fs.writeFileSync(src, 'globalThis.__v = await Promise.resolve(41) + 1;\n');
  expect(() => foldModules({ entry: src, roots: [dir], root: dir })).toThrow(/top-level await is not supported/);
});
