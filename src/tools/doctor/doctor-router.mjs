#!/usr/bin/env node
/**
 * doctor-router.mjs — the `doctor` suite router for the CLI dispatcher: checks only, no build.
 *
 * PURPOSE
 *   Owns this suite's verb table. The dispatcher (../dispatcher.mjs) spawns this file with everything after
 *   the suite name. A verb is one entry in VERBS: { summary, usage?, run(args) → exit code }. The checks
 *   themselves are data in src/build/doctor.mjs (`checks`); this file only parses arguments and prints
 *   what `doctorReport` returns. Default verb: `run`, used for a bare `<command> doctor` and for a leading
 *   flag (so `npm run doctor -- --json` works).
 *
 * USAGE
 *   <command> doctor run [--game <dir>] [--json]
 *                       # run every check; one line each: `ok ✓ | warn ! | error ✗  <id>  <message>`,
 *                       #   then the game folder listing (what was picked up, what rides along) and a
 *                       #   summary line. --json prints the same as one JSON object.
 *   <command> doctor list [--json]
 *                       # the checks in order: id, level, section, what each looks at
 *   <command> doctor --help
 *
 * EXIT CODES
 *   0 no errors (warnings are fine) or help; 1 at least one error; 2 unknown verb or bad usage.
 */

import { checks, doctorReport, describeOf } from '../../build/doctor.mjs';
import { routerKit } from '../lib/router-kit.mjs';

const SUITE = "doctor";
const DEFAULT_VERB = "run";
const { kit, command, root: KIT_ROOT, projectRoot: PROJECT_ROOT } = await routerKit();

// --game <dir> / --game=<dir> / --json; anything else is a usage error. Returns { game, json } or { error }.
function parseArgs(verb, args, { game = true } = {}) {
  const opts = { game: null, json: false };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--json') opts.json = true;
    else if (game && a === '--game') {
      opts.game = args[++i];
      if (opts.game === undefined) return { error: `${command} ${SUITE} ${verb}: --game needs a folder` };
    } else if (game && a.startsWith('--game=')) opts.game = a.slice(7);
    else return { error: `${command} ${SUITE} ${verb}: ${a.startsWith('-') ? 'unknown option' : 'unexpected argument'} ${a}` };
  }
  return opts;
}

async function run(args) {
  const opts = parseArgs('run', args);
  if (opts.error) { process.stderr.write(`${opts.error}\nusage: ${command} doctor run [--game <dir>] [--json]\n`); return 2; }
  const report = await doctorReport({ kit, root: KIT_ROOT, projectRoot: PROJECT_ROOT, cwd: process.cwd(), game: opts.game, json: opts.json });
  process.stdout.write(report.text);
  return report.code;
}

function list(args) {
  const opts = parseArgs('list', args, { game: false });
  if (opts.error) { process.stderr.write(`${opts.error}\nusage: ${command} doctor list [--json]\n`); return 2; }
  if (opts.json) {
    console.log(JSON.stringify(checks.map((c) => ({ id: c.id, level: c.level, section: c.section, describe: describeOf(c, { kit }) })), null, 2));
    return 0;
  }
  for (const c of checks) console.log(`${c.level.padEnd(6)}${c.id.padEnd(22)}${c.section.padEnd(14)}${describeOf(c, { kit })}`);
  return 0;
}

const VERBS = {
  "run"          : { summary: "run every check, print ok | warn | error lines (default verb)", usage: `  ${command} doctor run [--game <dir>] [--json]`, run },
  "list"         : { summary: "list the checks and their levels", usage: `  ${command} doctor list [--json]`, run: list },
};

function help() {
  const lines = Object.entries(VERBS).map(([name, v]) => `  ${name.padEnd(14)}${v.summary}`);
  console.log(`${command} ${SUITE} — checks only, no build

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
process.exitCode = await main(process.argv);
