#!/usr/bin/env node
/**
 * build-fixture-zips.mjs — the `pretest:electron` step: make sure the fixture kit's scratch copy exists at
 * <os.tmpdir()>/itch-io-console-kit/fixture-kit/ (the browser suite's build-fixture.mjs makes it) with its single file built,
 * then run `fixture-itch electron build --os <host>` there. The zips land in that copy's dist/electron/, which the
 * suite reads; nothing is written into the repo and no desktop package is ever committed.
 *
 * The fixture kit pins no Electron of its own, so this step gives the copy a package.json that pins the SDK's own pin
 * (Electron 45.0.0 / electron-builder 25.1.8: the SDK's devDependencies) and links the SDK's node_modules, so the packager finds them.
 *
 * node src/tests/electron/lib/build-fixture-zips.mjs [--os mac|win]     exits 1 when a build fails; prints the zips it made
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { SDK_ROOT } from '../../../kit/sdk-paths.mjs';
import { scratchRoot } from '../../../build/scratch-root.mjs';

const target = path.join(scratchRoot(SDK_ROOT), 'fixture-kit');
const run = (args, opts = {}) => spawnSync(process.execPath, [path.join(target, 'bin/fixture-itch'), ...args], { cwd: target, stdio: 'inherit', ...opts });
if (!fs.existsSync(path.join(target, 'bin/fixture-itch'))) {
  const b = spawnSync(process.execPath, [path.join(SDK_ROOT, 'src/tests/browser/lib/build-fixture.mjs')], { stdio: 'inherit' });
  if (b.status !== 0) process.exit(b.status ?? 1);
}
// pin the packager versions the SDK pins, in the copy's package.json (never in the repo's fixture folder)
const sdkPkg = JSON.parse(fs.readFileSync(path.join(SDK_ROOT, 'package.json'), 'utf8'));
const pkgFile = path.join(target, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
pkg.devDependencies = { electron: sdkPkg.devDependencies.electron, 'electron-builder': sdkPkg.devDependencies['electron-builder'], '@playwright/test': sdkPkg.devDependencies['@playwright/test'] };
fs.writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`);
const nm = path.join(target, 'node_modules');
for (const name of ['electron', 'electron-builder', '@playwright', '@electron']) {
  const link = path.join(nm, name);
  if (!fs.existsSync(link) && fs.existsSync(path.join(SDK_ROOT, 'node_modules', name))) fs.symlinkSync(path.join(SDK_ROOT, 'node_modules', name), link, 'dir');
}
const osFlag = process.argv.includes('--os') ? process.argv[process.argv.indexOf('--os') + 1] : (process.platform === 'win32' ? 'win' : 'mac');
const r = run(['electron', 'build', '--game', 'example', '--os', osFlag, '--arch', process.arch === 'arm64' ? 'arm64' : 'x64']);
process.exit(r.status ?? 1);
