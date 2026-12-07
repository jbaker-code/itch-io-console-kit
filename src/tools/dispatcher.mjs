/**
 * dispatcher.mjs — the CLI factory: the DUMB top-level dispatcher every kit's `bin` file wraps (shape copied from
 * claude-tpm's `tpm`).
 *
 * createDispatcher({ command, tagline, kitFile, suites = SUITE_TABLE, bin = process.argv[1] }) → { run(argv), help() }
 *   command   the CLI's name ('gb-itch'): used in the help and in every router's messages.
 *   tagline   one line for the top of the help.
 *   kitFile   ABSOLUTE path of the kit manifest (<kit>/src/kit.mjs), handed to every router.
 *   suites    { name: [router path relative to this folder, one-line blurb] }; a kit may add a suite or drop one.
 *   bin       absolute path of the kit's bin file, for routers that re-invoke the CLI (build all, build itch, ...).
 *   run(argv) → exit code. argv is the arguments after the command (process.argv.slice(2)). No arguments, `help`, `--help` or
 *             `-h` prints the menu and returns 0; an unknown suite prints `<command>: unknown suite '<x>' (try <command>
 *             --help)` to stderr and returns 2; otherwise the suite's router runs as a child process (stdio inherited,
 *             CONSOLE_KIT_KIT, CONSOLE_KIT_COMMAND and CONSOLE_KIT_BIN set in its environment) and its exit code is returned.
 *   help() → the menu text.
 *
 * Dispatch is by child process because each suite is its own program; the kit reaches it across that boundary through
 * the three environment variables, which src/kit/load-kit.mjs reads. Routers are located relative to THIS file, so the
 * SDK can live anywhere (a `file:` link, node_modules, this repo). It knows only suite names: adding a verb touches one
 * router and one library module, never this file.
 *
 * Exit codes: 0 help; 2 unknown suite; otherwise the router's.
 */

import { spawnSync } from 'node:child_process';
import path from 'node:path';

export { createDispatcher, SUITE_TABLE };

// suite -> [router path relative to this file, one-line blurb].
const SUITE_TABLE = Object.freeze({
  build: ['build/build-router.mjs', 'build the single file, the itch kit and the desktop zips'],
  doctor: ['doctor/doctor-router.mjs', 'check the game folder, config and ROM; no build'],
  config: ['config/config-router.mjs', 'build-config.json: walk, init, get, set, schema, docs'],
  rom: ['rom/rom-router.mjs', 'read a ROM header, boot it headless'],
  itch: ['itch/itch-router.mjs', 'the itch.io HTML5 zip, images, listing and checks'],
  electron: ['electron/electron-router.mjs', 'the unsigned desktop apps'],
  dev: ['dev/dev-router.mjs', 'dev server and screenshots for working on the shell'],
  vendor: ['vendor/vendor-router.mjs', 'the pinned emulator under src/vendor/'],
  release: ['release/release-router.mjs', 'snapshot dist/ into releases/<version>/'],
});

function createDispatcher({ command, tagline, kitFile, suites = SUITE_TABLE, bin = process.argv[1], spawn = spawnSync, stdout = process.stdout, stderr = process.stderr }) {
  if (typeof command !== 'string' || !/^[a-z][a-z0-9-]*$/.test(command)) throw new TypeError('createDispatcher: command must be a name like "gb-itch"');
  if (typeof kitFile !== 'string' || !path.isAbsolute(kitFile)) throw new TypeError('createDispatcher: kitFile must be the absolute path of the kit manifest');

  function help() {
    const lines = Object.entries(suites).map(([name, [, blurb]]) => `  ${name.padEnd(10)}${blurb}`);
    return `${command} — ${tagline}

Usage:
  ${command} <suite> <verb> [args…]

Suites:
${lines.join('\n')}

Flat aliases:
  doctor [args…]     with no verb, runs \`doctor run\`
  help               this menu

  ${command} <suite> --help    list that suite's verbs
  ${command} --help, -h        show this message

Everything after the suite is passed straight through, e.g.:
  ${command} config get a.b --json
`;
  }

  function run(argv) {
    const args = [...argv];
    if (args.length === 0 || ['--help', '-h', 'help'].includes(args[0])) {
      stdout.write(help());
      return 0;
    }
    const suite = args[0];
    if (!Object.hasOwn(suites, suite)) {
      stderr.write(`${command}: unknown suite '${suite}' (try ${command} --help)\n`);
      return 2;
    }
    const router = path.join(import.meta.dirname, suites[suite][0]);
    const env = { ...process.env, CONSOLE_KIT_KIT: kitFile, CONSOLE_KIT_COMMAND: command, CONSOLE_KIT_BIN: bin };
    const r = spawn(process.execPath, [router, ...args.slice(1)], { stdio: 'inherit', env });
    if (r.error) {
      stderr.write(`${command}: could not run ${suite} router: ${r.error.message}\n`);
      return 1;
    }
    return r.status ?? 1;
  }

  return Object.freeze({ run, help });
}
