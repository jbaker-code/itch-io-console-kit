#!/usr/bin/env node
/**
 * vendor-router.mjs — the `vendor` suite router for the CLI dispatcher: the pinned emulator.
 *
 * PURPOSE
 *   Owns this suite's verb table. The dispatcher (../dispatcher.mjs) spawns this file with everything after
 *   the suite name. A verb is one entry in VERBS: { summary, run(args) → exit code }.
 *   A bare `<command> vendor` prints the help.
 *
 *   The kit says what to vendor in `kit.vendor` (docs/kit-contract.md): the npm `package`, the target `dir`, the
 *   subfolder `from` to copy, an `include(rel)` filter, a `refuseGlobals` pattern (or null for a WebAssembly core's glue),
 *   `checkImports`, and the `licenceFile`. For a JavaScript core the usual spec copies the package's ESM `src/` minus its
 *   browser front end, its `.d.ts` files and any re-exporting index that could never load. Beside the tree: the
 *   package's licence file, and `VERSION`, a JSON file with the package name, the version, the sha256 of
 *   every file and the sha256 of the whole tree.
 *
 *   Tree hash: sha256 of the lines `<sha256 of the file>  <path>\n`, one per file except VERSION (and
 *   any .DS_Store), paths relative to the tree with `/` separators, sorted by byte order. That is the
 *   output format of `shasum -a 256`, so the same number comes out of:
 *     cd <the vendor dir> && find . -type f ! -name VERSION ! -name .DS_Store | sed 's|^\./||' \
 *       | LC_ALL=C sort | xargs shasum -a 256 | shasum -a 256
 *
 * USAGE
 *   <command> vendor update [--from <dir>] [--to <dir>]
 *        copy the package from node_modules/<package> (or --from) into the kit's vendor dir (or --to), rewrite VERSION.
 *        Refuses when the installed version is not package.json's exact devDependencies pin, or when a
 *        copied file names a browser or Node global (window, document, navigator, localStorage,
 *        globalThis, self, require, process.). An unchanged tree is left alone; a changed one replaces
 *        the old, which is moved to tmp/safe-to-delete/ (never deleted; for a --to outside the project,
 *        to <to>.previous-<time>/ beside it). Staged under os.tmpdir().
 *   <command> vendor verify [--dir <dir>]
 *        recompute every hash and compare with VERSION; check VERSION's version is package.json's pin,
 *        LICENSE is there, and every relative import inside the tree resolves to a vendored file.
 *   <command> vendor --help
 *
 * EXIT CODES
 *   0 ok or help; 1 verify failed, or update refused; 2 unknown verb or bad usage.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { moveAside as moveAsideTo } from '../../build/move-aside.mjs';
import { scratchDir } from '../../build/scratch-root.mjs';
import { routerKit } from '../lib/router-kit.mjs';

const SUITE = "vendor";
const DEFAULT_VERB = null;
const { kit, command, root: ROOT } = await routerKit();
// kit.vendor is the update spec (docs/kit-contract.md): { package, dir, from, include(rel), refuseGlobals, checkImports, licenceFile }
const V = kit.vendor;
const PACKAGE = V?.package;
const DEFAULT_TO = V ? path.join(ROOT, V.dir) : null;
const DEFAULT_FROM = V ? path.join(ROOT, 'node_modules', V.package) : null;
const FROM_SUB = V?.from ?? '';
const LICENCE_FILE = V?.licenceFile ?? 'LICENSE';
const LICENCE_NAME = path.basename(LICENCE_FILE);
const INCLUDE = V?.include ?? (() => true);
const GLOBALS = V?.refuseGlobals ?? null;
const IGNORED = new Set(['VERSION', '.DS_Store']);

// a kit with no vendored emulator has nothing for these verbs to do
const noVendor = (verb) => fail(verb, `this kit has no vendored emulator (kit.vendor is null), so there is nothing to ${verb}`);

function fail(verb, msg, code = 1) {
  process.stderr.write(`${command} ${SUITE} ${verb}: ${msg}\n`);
  return code;
}

// --name value / --name=value parsing for the given flag names. Returns { opts } or { error }.
function parseFlags(args, names) {
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const eq = a.indexOf('=');
    const name = eq > 0 ? a.slice(2, eq) : a.slice(2);
    if (!a.startsWith('--') || !names.includes(name)) return { error: `unknown option ${a}` };
    const value = eq > 0 ? a.slice(eq + 1) : args[++i];
    if (!value) return { error: `--${name} needs a value` };
    opts[name] = path.resolve(value);
  }
  return { opts };
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// Every file under dir (relative, '/'-separated), except IGNORED names, sorted by byte order.
function listTree(dir) {
  const out = [];
  (function walk(rel) {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(r);
      else if (!IGNORED.has(e.name)) out.push(r);
    }
  })('');
  return out.sort((a, b) => (Buffer.from(a) < Buffer.from(b) ? -1 : Buffer.from(a) > Buffer.from(b) ? 1 : 0));
}

function hashTree(dir) {
  const files = {};
  for (const rel of listTree(dir)) files[rel] = sha256(fs.readFileSync(path.join(dir, rel)));
  const lines = Object.entries(files).map(([rel, h]) => `${h}  ${rel}\n`).join('');
  return { files, sha256: sha256(lines) };
}

// The exact version package.json pins for the package, or an error string.
function readPin() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const pin = pkg.devDependencies?.[PACKAGE];
  if (!pin) return { error: `package.json has no devDependencies.${PACKAGE}` };
  if (!/^\d+\.\d+\.\d+$/.test(pin)) return { error: `package.json pins ${PACKAGE} as "${pin}", expected an exact version like 2.1.0` };
  return { pin };
}

// The source files of the package that get vendored: those under `from` that the kit's include() accepts.
function sourceFiles(from) {
  return listTree(path.join(from, FROM_SUB)).filter((rel) => INCLUDE(rel));
}

// Code with // and /* */ comments blanked out, so a word in a comment doesn't count as a use.
function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
}

// Relative import specifiers in a module's text.
function relativeImports(text) {
  const specs = [];
  const re = /(?:^|[\s;])(?:import|export)\b[^'"]*?from\s*['"](\.[^'"]+)['"]|(?:^|[\s;])import\s*['"](\.[^'"]+)['"]/g;
  for (const m of stripComments(text).matchAll(re)) specs.push(m[1] || m[2]);
  return specs;
}

// Problems with the imports of a tree: a relative import that names a file not in it.
function importProblems(dir, files) {
  const have = new Set(files);
  const problems = [];
  for (const rel of files.filter((f) => f.endsWith('.js'))) {
    for (const spec of relativeImports(fs.readFileSync(path.join(dir, rel), 'utf8'))) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
      if (!have.has(target)) problems.push(`${rel} imports ${spec}, which is not in the tree`);
    }
  }
  return problems;
}

function update(args) {
  if (!V) return noVendor('update');
  const { opts, error } = parseFlags(args, ['from', 'to']);
  if (error) return fail('update', `${error} (usage: update [--from <dir>] [--to <dir>])`, 2);
  const from = opts.from ?? DEFAULT_FROM;
  const to = opts.to ?? DEFAULT_TO;

  const pinned = readPin();
  if (pinned.error) return fail('update', pinned.error);
  let installed;
  try {
    installed = JSON.parse(fs.readFileSync(path.join(from, 'package.json'), 'utf8'));
  } catch {
    return fail('update', `no ${PACKAGE} package at ${from} (run npm install first)`);
  }
  if (installed.name !== PACKAGE) return fail('update', `${from} holds "${installed.name}", not ${PACKAGE}`);
  if (installed.version !== pinned.pin) {
    return fail('update', `installed ${PACKAGE} is ${installed.version} but package.json pins ${pinned.pin}; run npm install, or change the pin first`);
  }

  // stage under os.tmpdir(): copy, check, hash
  const stage = fs.mkdtempSync(path.join(scratchDir(ROOT, 'vendor'), 'run-'));
  try {
    const files = sourceFiles(from);
    for (const rel of files) {
      fs.mkdirSync(path.dirname(path.join(stage, rel)), { recursive: true });
      fs.copyFileSync(path.join(from, FROM_SUB, rel), path.join(stage, rel));
    }
    fs.copyFileSync(path.join(from, LICENCE_FILE), path.join(stage, LICENCE_NAME));

    const problems = V.checkImports === false ? [] : importProblems(stage, files);
    for (const rel of GLOBALS ? files : []) {
      const lines = stripComments(fs.readFileSync(path.join(stage, rel), 'utf8')).split('\n');
      lines.forEach((line, i) => {
        const m = line.match(GLOBALS);
        if (m) problems.push(`${rel}:${i + 1} uses ${m[0]}`);
      });
    }
    if (problems.length) return fail('update', `refusing, the copied tree is not clean:\n  ${problems.join('\n  ')}`);

    const tree = hashTree(stage);
    const version = { package: PACKAGE, version: installed.version, sha256: tree.sha256, files: tree.files };
    fs.writeFileSync(path.join(stage, 'VERSION'), JSON.stringify(version, null, 2) + '\n');

    let old = null;
    try { old = JSON.parse(fs.readFileSync(path.join(to, 'VERSION'), 'utf8')); } catch { /* no tree yet */ }
    if (old && old.sha256 === tree.sha256 && old.version === installed.version && hashTree(to).sha256 === tree.sha256) {
      console.log(`${PACKAGE} ${installed.version} already vendored in ${path.relative(ROOT, to) || to}, unchanged (sha256 ${tree.sha256})`);
      return 0;
    }
    if (fs.existsSync(to)) {
      const aside = moveAsideTo(to, 'vendor', { root: ROOT });
      console.log(`moved the old tree to ${aside}`);
    }
    fs.mkdirSync(to, { recursive: true });
    fs.cpSync(stage, to, { recursive: true });
    console.log(`vendored ${PACKAGE} ${installed.version}: ${files.length} source files + ${LICENCE_NAME} into ${path.relative(ROOT, to) || to}`);
    console.log(`tree sha256 ${tree.sha256}`);
    return 0;
  } finally {
    if (fs.realpathSync(stage).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(stage, { recursive: true, force: true });   // our own mkdtemp folder
  }
}

function verify(args) {
  if (!V) return noVendor('verify');
  const { opts, error } = parseFlags(args, ['dir']);
  if (error) return fail('verify', `${error} (usage: verify [--dir <dir>])`, 2);
  const dir = opts.dir ?? DEFAULT_TO;
  const shown = path.relative(process.cwd(), dir) || dir;

  let recorded;
  try {
    recorded = JSON.parse(fs.readFileSync(path.join(dir, 'VERSION'), 'utf8'));
  } catch (err) {
    return fail('verify', `${shown}/VERSION is missing or not JSON (${err.code ?? err.message}); run ${command} vendor update`);
  }
  const problems = [];
  if (recorded.package !== PACKAGE) problems.push(`VERSION names package "${recorded.package}", expected ${PACKAGE}`);
  const pinned = readPin();
  if (pinned.error) problems.push(pinned.error);
  else if (recorded.version !== pinned.pin) problems.push(`VERSION says ${recorded.version} but package.json pins ${pinned.pin}`);

  const actual = hashTree(dir);
  const want = recorded.files ?? {};
  for (const [rel, h] of Object.entries(want)) {
    if (!(rel in actual.files)) problems.push(`missing: ${rel}`);
    else if (actual.files[rel] !== h) problems.push(`changed: ${rel}`);
  }
  for (const rel of Object.keys(actual.files)) if (!(rel in want)) problems.push(`not in VERSION: ${rel}`);
  if (!(LICENCE_NAME in actual.files)) problems.push(`no ${LICENCE_NAME} file`);
  if (actual.sha256 !== recorded.sha256) problems.push(`tree sha256 is ${actual.sha256}, VERSION says ${recorded.sha256}`);
  if (V.checkImports !== false) problems.push(...importProblems(dir, Object.keys(actual.files)));

  if (problems.length) return fail('verify', `${shown} does not match its VERSION:\n  ${problems.join('\n  ')}`);
  console.log(`${shown}: ${PACKAGE} ${recorded.version}, ${Object.keys(actual.files).length} files, tree sha256 ${actual.sha256}, ok`);
  return 0;
}

const VERBS = {
  "update"       : { summary: "copy the pinned emulator package from node_modules into the kit's vendor folder", usage: `  ${command} vendor update [--from <dir>] [--to <dir>]\n  Copies the emulator package from node_modules into the kit's vendor folder and rewrites VERSION.`, run: update },
  "verify"       : { summary: "check the vendored tree against its VERSION hashes", usage: `  ${command} vendor verify [--dir <dir>]\n  Recomputes every hash and compares with VERSION; exit 1 on any difference.`, run: verify },
};

function help() {
  const lines = Object.entries(VERBS).map(([name, v]) => `  ${name.padEnd(14)}${v.summary}`);
  console.log(`${command} ${SUITE} — the pinned emulator

Usage:
  ${command} ${SUITE} <verb> [args…]
  ${command} ${SUITE} update [--from <dir>] [--to <dir>]
  ${command} ${SUITE} verify [--dir <dir>]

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
process.exitCode = main(process.argv);
