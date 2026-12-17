/**
 * env.mjs — where the browser suite finds the built file and where its scratch lives.
 *
 * ROOT   the kit folder the suite runs against: CONSOLE_KIT_ROOT, else the fixture kit's scratch copy that
 *        `node src/tests/browser/lib/build-fixture.mjs` (the pretest:browser step) makes at
 *        <os.tmpdir()>/itch-io-console-kit/fixture-kit/. A kit running the SDK's specs against its own example sets
 *        CONSOLE_KIT_ROOT (its project folder) and CONSOLE_KIT_FILE (its built single file).
 * FILE   dist/single-file/<SLUG>.html under ROOT, or CONSOLE_KIT_FILE.
 * SLUG   the example game's slug (CONSOLE_KIT_SLUG, default the fixture's 'fixture-demo').
 * scratch(name)  a fresh-per-process folder under the OS temp dir (realpath'd: macOS /var is /private/var), never
 *        inside the shared project folder (CLAUDE.md). cleanScratch() removes only what this process made.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scratchRoot } from '../../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../../kit/sdk-paths.mjs';

export { ROOT, FILE, FILE_URL, SLUG, scratch, cleanScratch };

const ROOT = process.env.CONSOLE_KIT_ROOT ?? path.join(scratchRoot(SDK_ROOT), 'fixture-kit');
const SLUG = process.env.CONSOLE_KIT_SLUG ?? 'fixture-demo';
const FILE = process.env.CONSOLE_KIT_FILE ?? path.join(ROOT, 'itch-io-kit/dist/single-file', `${SLUG}.html`);
const FILE_URL = pathToFileURL(FILE).href;

const BASE = path.join(scratchRoot(SDK_ROOT), 'browser-tests', `run-${process.pid}`);

function scratch(name) {
  const dir = path.join(BASE, name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function cleanScratch() {
  if (BASE.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(BASE, { recursive: true, force: true });
}
