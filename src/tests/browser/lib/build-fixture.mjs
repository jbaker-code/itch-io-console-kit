#!/usr/bin/env node
/**
 * build-fixture.mjs — the `pretest:browser` step: copy the fixture console kit to <os.tmpdir()>/itch-io-console-kit/fixture-kit/
 * (a fixed path, because an npm `pre` script cannot hand an environment variable to the next one), link
 * node_modules/@jbaker-code/itch-io-console-kit to this repo there, and build its single file with the fixture's own bin
 * (`fixture-itch build single`). The browser specs read the result through lib/env.mjs; nothing in the repo is written.
 *
 * node src/tests/browser/lib/build-fixture.mjs      prints the built file's path, exits 1 when the build fails
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { SDK_ROOT } from '../../../kit/sdk-paths.mjs';
import { scratchRoot } from '../../../build/scratch-root.mjs';

const target = path.join(scratchRoot(SDK_ROOT), 'fixture-kit');
fs.mkdirSync(path.dirname(target), { recursive: true });
// The copy is refreshed in place (files overwritten, nothing deleted: no file under src/ may delete, see
// cleanup-guards.test). A previous Electron zip in its dist/ stays until `electron build` moves it aside, which the
// pretest:electron step does; the folder is the OS's to clear.
fs.cpSync(path.join(SDK_ROOT, 'src/tests/fixtures/console'), target, { recursive: true, force: true });
fs.mkdirSync(path.join(target, 'node_modules/@jbaker-code'), { recursive: true });
const link = path.join(target, 'node_modules/@jbaker-code/itch-io-console-kit');
if (!fs.existsSync(link)) fs.symlinkSync(SDK_ROOT, link, 'dir');
const r = spawnSync(process.execPath, [path.join(target, 'bin/fixture-itch'), 'build', 'single', '--game', 'example'], { cwd: target, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);
process.stdout.write(`${path.join(target, 'itch-io-kit/dist/single-file/fixture-demo.html')}\n`);
