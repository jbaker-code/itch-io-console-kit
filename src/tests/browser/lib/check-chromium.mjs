/**
 * check-chromium.mjs — `pretest:browser` step: is Playwright's Chromium installed for the pinned @playwright/test?
 * Exits 0 when the browser binary exists, 1 with the install command when it does not.
 */

import fs from 'node:fs';
import { chromium } from '@playwright/test';

const exe = chromium.executablePath();
if (!exe || !fs.existsSync(exe)) {
  process.stderr.write(`Playwright's Chromium is not installed (looked for ${exe || 'its default location'}).\nInstall it with:  npx playwright install chromium\n`);
  process.exit(1);
}
process.stdout.write(`chromium ok  ${exe}\n`);
