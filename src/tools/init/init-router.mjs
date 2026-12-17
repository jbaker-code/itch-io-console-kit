#!/usr/bin/env node
/**
 * init-router.mjs — the `init` suite router for the CLI dispatcher: scaffold a consumer project in one command.
 *
 * PURPOSE
 *   One verb with no sub-verbs: `<command> init` (run it as `npx <command> init`). The dispatcher (../dispatcher.mjs) spawns this file with
 *   everything after `init`. The work is in src/build/init.mjs (planInit, applyInit); this file parses flags, prints what it did and
 *   what to do next. It is a CLI verb only: nothing runs it during `npm install`.
 *
 * USAGE
 *   <command> init [--dry-run] [--with-scripts]
 *                       # writes itch-io-kit.cfg (the project root), the itch-io-kit/ skeleton (game/ with a note that the ROM goes there, starter
 *                       #   about.md, privacy-policy.txt, itch-listing.md and an icon) and appends .gitignore lines. Never overwrites: what exists is
 *                       #   skipped and named, so a second run changes nothing. Never edits package.json.
 *   --dry-run           print what would be written, write nothing
 *   --with-scripts      also add the npm scripts (dist, dist:itch, dist:single, dist:electron, dist:mac, dist:win, dist:check, dist:verify) to
 *                       package.json, creating it when there is none; a script that already exists is kept
 *   <command> init --help
 *
 * EXIT CODES
 *   0 ok (including "everything was already there") or help; 1 a package.json that cannot be read for --with-scripts, or a game path that is not a folder; 2 bad usage.
 */
import path from 'node:path';
import { planInit, applyInit, InitError } from '../../build/init.mjs';
import { LEGACY_FILE } from '../../build/kit-config.mjs';
import { routerKit } from '../lib/router-kit.mjs';
import fs from 'node:fs';

const { kit, command, projectRoot: PROJECT_ROOT, paths: PATHS } = await routerKit();

const USAGE = `${command} init — set up this project

Usage:
  ${command} init [--dry-run] [--with-scripts]

  Sets up this project: itch-io-kit.cfg, the itch-io-kit/ folder (game/, starter about, privacy and itch page texts, an icon) and .gitignore lines.
  Never overwrites a file and never edits package.json (unless --with-scripts); a second run changes nothing.

  --dry-run        show what it would do, write nothing
  --with-scripts   add the npm scripts (dist, dist:itch, ...) to package.json; an existing script is kept`;

function main(args) {
  if (args.includes('--help') || args.includes('-h')) { console.log(USAGE); return 0; }
  const known = ['--dry-run', '--with-scripts'];
  const bad = args.find((a) => !known.includes(a));
  if (bad) { process.stderr.write(`${command} init: unknown argument '${bad}'\nusage:\n${USAGE}\n`); return 2; }
  const dryRun = args.includes('--dry-run');
  const withScripts = args.includes('--with-scripts');
  // the old settings file in any place the resolver looks: the project root, the game folder, and the old <project>/game/ layout
  const legacy = [PROJECT_ROOT, PATHS.game, path.join(PROJECT_ROOT, 'game')].map((d) => path.join(d, LEGACY_FILE)).find((f) => fs.existsSync(f)) ?? null;
  let plan;
  try {
    plan = planInit({ kit, command, projectRoot: PROJECT_ROOT, paths: PATHS, legacyFile: legacy, withScripts });
    if (!dryRun) applyInit(plan);
  } catch (err) {
    if (!(err instanceof InitError)) throw err;
    process.stderr.write(`${command} init: ${err.message}\n`);
    return 1;
  }
  const verb = { write: dryRun ? 'would write' : 'wrote', append: dryRun ? 'would append to' : 'appended to', skip: 'skipped' };
  console.log(`${command} init${dryRun ? ' --dry-run (nothing is written)' : ''} in ${PROJECT_ROOT}`);
  for (const a of plan.actions) {
    const what = a.kind === 'gitignore' ? ` (${a.lines?.join(', ') ?? ''})` : a.kind === 'scripts' && a.scripts ? ` (${Object.keys(a.scripts).join(', ')})` : '';
    const kept = a.kept?.length ? `; kept the existing ${a.kept.join(', ')}` : '';
    console.log(`  ${verb[a.status].padEnd(15)}${a.rel}${a.kind === 'folder' ? '/' : ''}${a.status === 'skip' ? ` (${a.note})` : what}${kept}`);
  }
  const wrote = plan.actions.filter((a) => a.status !== 'skip').length;
  if (wrote === 0) console.log('Everything was already in place; nothing changed.');
  if (!withScripts) console.log('package.json was not touched (--with-scripts adds npm scripts; npx works without them).');
  const gameRel = path.relative(PROJECT_ROOT, plan.gameDir).split(path.sep).join('/') || '.';
  console.log('');
  if (plan.romPresent) console.log(`A ROM is in ${gameRel}/.`);
  else console.log(`The ROM is missing: put your ${kit.romExtensions.join(' or ')} file in ${gameRel}/ (exactly one).`);
  console.log(`Next:
  npx ${command} doctor        check the project
  npx ${command} build all     doctor, then every artifact (build single | itch | electron for one at a time)
  npx ${command} config where <key>   which file a setting comes from
  npx ${command}               the full list of verbs`);
  return 0;
}

try { process.exitCode = main(process.argv.slice(2)); } catch (err) { process.stderr.write(`${command} init: ${err.stack ?? err}\n`); process.exitCode = 1; }
