#!/usr/bin/env node
/**
 * release-router.mjs — the `release` suite router for the CLI dispatcher: releases.
 *
 * PURPOSE
 *   Owns this suite's verb table. The dispatcher (../dispatcher.mjs) spawns this file with everything after
 *   the suite name. A verb is one entry in VERBS: { summary, usage, run(args) → exit code (or a promise of one) }.
 *   A bare `<command> release` prints the help.
 *
 * USAGE
 *   <command> release snapshot [--game <dir>] [--root <dir>]
 *                                  # copy dist/ into releases/<version>/ (single file, itch zip and page kit, desktop zips)
 *                                  #   with a MANIFEST.txt of every file's size and sha256; refuses (exit 1, naming the
 *                                  #   folder) when releases/<version>/ exists, or when a built output is not that version
 *   <command> release --help
 *
 * EXIT CODES
 *   0 ok or help; 1 a refusal (the folder exists, a stale build, nothing in dist/); 2 unknown verb or bad usage.
 */

import fs from 'node:fs';
import path from 'node:path';
import { resolveGameFolder, listGameFolder } from '../../build/game-folder.mjs';
import { configFor } from '../../build/config.mjs';
import { checkVersions } from '../../build/version-check.mjs';
import { routerKit } from '../lib/router-kit.mjs';
import { planSnapshot, writeSnapshot, ReleaseError } from '../../build/release.mjs';

const SUITE = "release";
const DEFAULT_VERB = null;
const { kit, command, root: KIT_ROOT, projectRoot: PROJECT_ROOT, paths: PATHS } = await routerKit();
const { loadConfig } = configFor(kit);
const SNAPSHOT_USAGE = `  ${command} release snapshot [--game <dir>] [--root <dir>]   # copy dist/ into releases/<version>/ with a MANIFEST.txt; refuses to overwrite`;

// snapshot: check the built outputs are the game's current version, then copy dist/ into releases/<version>/.
async function snapshot(args) {
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    const m = args[i].match(/^--(game|root)(?:=(.*))?$/);
    const v = m ? (m[2] ?? args[++i]) : undefined;
    if (!m || v === undefined || v === '') { process.stderr.write(`${command} ${SUITE} snapshot: ${m ? `--${m[1]} needs a value` : `unknown option ${args[i]}`}\nusage:\n${SNAPSHOT_USAGE}\n`); return 2; }
    opts[m[1]] = v;
  }
  try {
    const { dir } = resolveGameFolder({ cwd: process.cwd(), game: opts.game ?? null, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, paths: PATHS });
    const { config } = loadConfig(dir, { harnessRoot: KIT_ROOT, projectRoot: PROJECT_ROOT });
    const root = opts.root ? path.resolve(process.cwd(), opts.root) : PROJECT_ROOT;
    const plan = planSnapshot({ root, config, kit, hasListing: listGameFolder(dir, { kit }).itchListing != null });
    if (fs.existsSync(plan.dir)) throw new ReleaseError(`${path.relative(root, plan.dir)} already exists: a release is never overwritten (bump the version in build-config.json, or move that folder aside)`);
    const versions = await checkVersions({ root, config, kit });
    if (versions.stale.length) throw new ReleaseError(`built outputs are not version ${versions.version}: ${versions.stale.join(', ')}; rebuild first (${command} build all)`);
    const r = writeSnapshot({ root, plan, game: config.title });
    const others = plan.otherGames.length ? ` (left out, they are not ${config.title} ${config.version}: ${plan.otherGames.join(', ')})` : '';
    const unknown = plan.ignored.length ? ` (not build outputs, not copied: ${plan.ignored.join(', ')})` : '';
    console.log(`release ${plan.version}: ${r.entries.length} files in ${path.relative(root, r.dir)}/ with MANIFEST.txt${others}${unknown}`);
    for (const e of r.entries) console.log(`  ${e.rel}  ${e.bytes} bytes  ${e.sha256.slice(0, 12)}`);
    return 0;
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} snapshot: ${err.message}\n`);
    return 1;
  }
}

const VERBS = {
  "snapshot"     : { summary: "copy dist/ into releases/<version>/, refusing to overwrite", usage: SNAPSHOT_USAGE, run: snapshot },
};

function help() {
  const lines = Object.entries(VERBS).map(([name, v]) => `  ${name.padEnd(14)}${v.summary}`);
  console.log(`${command} ${SUITE} — releases

Usage:
  ${command} ${SUITE} <verb> [args…]

Verbs:
${lines.join('\n')}${DEFAULT_VERB ? `\n\nWith no verb, runs '${DEFAULT_VERB}'.` : ''}`);
}

// `the CLI <suite> <verb> --help`: that verb's usage, exit 0.
function verbHelp(verb) {
  const v = VERBS[verb];
  console.log(`${command} ${SUITE} ${verb} — ${v.summary}${v.usage ? `\n\nUsage:\n${v.usage}` : ''}`);
  return 0;
}

function main(argv) {
  let args = argv.slice(2);
  if (args[0] === '--help' || args[0] === '-h' || (args.length === 0 && !DEFAULT_VERB)) {
    help();
    return 0;
  }
  if (DEFAULT_VERB && (args.length === 0 || args[0].startsWith('-'))) args = [DEFAULT_VERB, ...args];
  const [verb, ...rest] = args;
  if (!Object.hasOwn(VERBS, verb)) {
    process.stderr.write(`${command} ${SUITE}: unknown verb '${verb}' (try ${command} ${SUITE} --help)\n`);
    return 2;
  }
  if (rest.includes('--help') || rest.includes('-h')) return verbHelp(verb);
  return VERBS[verb].run(rest);
}

// exitCode, not exit(): stdout to a pipe is asynchronous on macOS and exit() can cut it short.
Promise.resolve(main(process.argv)).then((code) => { process.exitCode = code; });
