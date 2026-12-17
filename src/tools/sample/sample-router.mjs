#!/usr/bin/env node
/**
 * sample-router.mjs — the `sample` suite router for the CLI dispatcher: build the kit's own example/ game, for working on the kit itself.
 *
 * PURPOSE
 *   One verb, no sub-verbs: `<command> sample`. It builds <kit.root>/example/ (the game the kit ships) into <kit.root>/sample/dist/ — the single
 *   file, then the itch zip, images and listing — by running the CLI's own `build single` and `build itch` with the game folder and the output
 *   folder pointed there (--game, and ITCH_IO_KIT_PATHS_DIST for the child processes). It replaces the old silent fallback from an empty game
 *   folder to example/ (resolveGameFolder no longer does that). It never writes into a consumer project: run from a project that has the kit
 *   installed (the kit under node_modules, or a project folder that is not the kit's own), it refuses and says so.
 *
 * USAGE
 *   <command> sample        # in the kit's own repo: build example/ into sample/dist/
 *   <command> sample --help
 *
 * EXIT CODES
 *   0 ok or help; 1 refused (not the kit's own repo, no example/) or a build failed; 2 bad usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveSampleDir } from '../../build/layout.mjs';
import { routerKit } from '../lib/router-kit.mjs';

const { command, root: KIT_ROOT, projectRoot: PROJECT_ROOT, spawnCli } = await routerKit();
const USAGE = `${command} sample — build the kit's own example game

Usage:
  ${command} sample

  Builds the kit's own example game (example/) into sample/dist/ inside the kit's folder: the single file, the itch zip, images and listing.
  Only for working on the kit itself: it never writes into your project, and refuses to run from one.`;

function main(args) {
  if (args.includes('--help') || args.includes('-h')) { console.log(USAGE); return 0; }
  if (args.length) { process.stderr.write(`${command} sample: unexpected argument '${args[0]}'\nusage:\n${USAGE}\n`); return 2; }
  const insideNodeModules = KIT_ROOT.split(path.sep).includes('node_modules');
  if (insideNodeModules || path.resolve(PROJECT_ROOT) !== path.resolve(KIT_ROOT)) {
    process.stderr.write(`${command} sample: this builds the kit's own example game, for working on the kit; it is not a command for your project (and it will not write into it). To build your game: ${command} build all\n`);
    return 1;
  }
  const example = resolveSampleDir(KIT_ROOT);
  if (!fs.existsSync(example)) { process.stderr.write(`${command} sample: ${example} does not exist, the kit has no example game\n`); return 1; }
  const dist = path.join(KIT_ROOT, 'sample', 'dist');
  const env = { ITCH_IO_KIT_PATHS_DIST: dist };
  console.log(`sample: ${path.relative(KIT_ROOT, example)}/ -> ${path.relative(KIT_ROOT, dist)}/`);
  for (const args2 of [['build', 'single'], ['build', 'itch']]) {
    console.log(`== ${command} ${args2.join(' ')}`);
    const r = spawnCli([...args2, '--game', example], { stdio: 'inherit', env });
    if (r.status !== 0) { process.stderr.write(`${command} sample: ${args2.join(' ')} failed (exit ${r.status}), stopping\n`); return r.status || 1; }
  }
  console.log(`sample built in ${path.relative(KIT_ROOT, dist)}/`);
  return 0;
}

try { process.exitCode = main(process.argv.slice(2)); } catch (err) { process.stderr.write(`${command} sample: ${err.stack ?? err}\n`); process.exitCode = 1; }
