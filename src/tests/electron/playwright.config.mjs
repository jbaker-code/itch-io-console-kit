/**
 * playwright.config.mjs — the desktop app suite (`npm run test:electron`, `<command> electron test`): @playwright/test's
 * `_electron` against the packaged app for this Mac's arch, unzipped from the kit's dist/electron/ into the OS temp folder (E9).
 * The suite never builds: `pretest:electron` (lib/build-fixture-zips.mjs) or `<command> electron build --os mac` first (the Windows zips are only read, never run).
 *
 * Playwright's own output goes to the OS temp folder, never into the project; it is left for the OS to clear. One worker: every test launches a real app window.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defineConfig } from '@playwright/test';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const OUTPUT = path.join(scratchRoot(SDK_ROOT), 'electron-tests', 'test-results');

export default defineConfig({
  testDir: import.meta.dirname,
  testMatch: '*.spec.mjs',
  outputDir: OUTPUT,
  reporter: [['list']],
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  use: { trace: 'off' },
});
