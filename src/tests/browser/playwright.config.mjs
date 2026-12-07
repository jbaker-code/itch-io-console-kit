/**
 * playwright.config.mjs — the browser suite (`npm run test:browser`): @playwright/test over the committed
 * single file (the fixture console's, built through the SDK), opened from file://. The suite never builds (test-design T15); the
 * `pretest:browser` script builds the fixture kit's single file first (lib/build-fixture.mjs).
 *
 * Playwright's own output (traces, failure screenshots) goes to the OS temp folder, never into the project
 * (CLAUDE.md: the shared project folder is VirtioFS). No HTML report is written; the output folder is left for the
 * OS to clear (no test code deletes a folder it was handed). `CONSOLE_KIT_FILE` / `CONSOLE_KIT_ROOT` point the
 * suite at another built file / source tree (the mutation probe uses them); see lib/env.mjs.
 * Browser: Chromium from the machine's Playwright cache (1.65.0 uses Chromium revision 1254).
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const OUTPUT = path.join(scratchRoot(SDK_ROOT), 'browser-tests', 'test-results');

export default defineConfig({
  testDir: import.meta.dirname,
  testMatch: '*.spec.mjs',
  outputDir: OUTPUT,
  reporter: [['list']],
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,   // a spec may spend LOOP_WAIT_MS (lib/page.mjs) waiting for the first frames before its own checks
  use: { ...devices['Desktop Chrome'], trace: 'off', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
