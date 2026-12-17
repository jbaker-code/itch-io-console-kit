#!/usr/bin/env node
/**
 * config-router.mjs — the `config` suite router for the CLI dispatcher: the layered itch-io-kit.cfg (and the old build-config.json).
 *
 * PURPOSE
 *   Owns this suite's verb table. The dispatcher (../dispatcher.mjs) spawns this file with everything after
 *   the suite name. A verb is one entry in VERBS: { summary, run(args) → exit code (or a promise of one) }.
 *   The verbs are thin: the work is in src/build/ (schema.mjs, config.mjs, game-folder.mjs,
 *   config-walk.mjs, config-guide.mjs). Default verb: `walk`, used for a bare `<command> config` and for a
 *   leading flag (so `npm run config -- --set features.gamepad=true` works).
 *
 * USAGE
 *   <command> config walk [--game <dir>] [--all]       # ask about flagged settings (every one with --all
 *                                                       #   or when the file is new), write in schema order
 *   <command> config walk --set <key>=<value> | --get <key>
 *   <command> config init [--game <dir>]                # write itch-io-kit.cfg (the project root) from the kit's defaults; refuses to overwrite
 *   <command> config get <key> [--game <dir>] [--target <name>] [--json]   # the value after every layer, defaults included
 *   <command> config where <key> [--game <dir>] [--json]   # the value and which layer (env, project, itch-io-kit/, ~, defaults) and file it came from
 *   <command> config set <key>=<value>… [--global | --sub]  # validated; writes ./itch-io-kit.cfg (--sub: ./itch-io-kit/itch-io-kit.cfg, --global: ~/.itch-io-kit/itch-io-kit.cfg)
 *   <command> config schema [--json]                    # every key, type, default, description
 *   <command> config docs [--out <file>] [--example <file>]   # write docs/config-guide.md from the schema
 *   <command> config sync-version [--game <dir>] [--root <dir>]
 *                                                      # check: every built artifact carries the game's version; exit 1 names the stale ones
 *   <command> config --help
 *
 *   Which file: set, init and walk write itch-io-kit.cfg at the project root (the rung --sub and --global pick another). `--game <dir>` is the
 *   legacy per-game mode: they read and write <dir>/build-config.json, the old file, which the build still reads. get and where read every layer;
 *   the game folder is paths.game (itch-io-kit/game/ by default, the old game/ if that holds the ROM). There is no fallback to example/; `--game <dir>` names any other folder.
 *   Non-TTY stdin: walk reads one answer per line, so it can be scripted and tested.
 *
 * EXIT CODES
 *   0 ok or help; 1 a bad config, a bad value, a missing folder, a file that exists (init), a stale artifact
 *   (sync-version); 2 unknown verb or bad usage.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { CONFIG_FILE, ConfigError, configFor } from '../../build/config.mjs';
import { RUNG, rungFiles, setLayer, whereResolves, resolvePaths, projectRelative } from '../../build/kit-config.mjs';
import { extendSchema } from '../../build/base-schema.mjs';
import { resolveGameFolder, GameFolderError } from '../../build/game-folder.mjs';
import { walkFor, formatValue } from '../../build/config-walk.mjs';
import { resolveSampleDir } from '../../build/layout.mjs';
import { routerKit, layeredConfig } from '../lib/router-kit.mjs';
import { renderConfigGuide } from '../../build/config-guide.mjs';
import { checkVersions } from '../../build/version-check.mjs';

const SUITE = "config";
const DEFAULT_VERB = "walk";
const { kit, command, root: KIT_ROOT, projectRoot: PROJECT_ROOT, paths: PATHS } = await routerKit();
const { loadConfig, getKey, setKey, parseValue, validateConfig, serializeConfig, diffConfigs, KEYS: ALL_KEYS, KEY_INDEX: ALL_KEY_INDEX } = configFor(kit);
const { walkConfig, flaggedKeys } = walkFor(kit);
const { KEYS, KEY_INDEX, defaultsObject } = kit.schema;

class UsageError extends Error {}

// --flag value / --flag=value / --bool; everything else positional.
function parseArgs(verb, args, { values = [], bools = [] }) {
  const opts = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('--')) { opts._.push(a); continue; }
    const [name, inline] = a.slice(2).split(/=(.*)/s);
    if (bools.includes(name) && inline === undefined) { opts[name] = true; continue; }
    if (!values.includes(name)) throw new UsageError(`${command} ${SUITE} ${verb}: unknown option --${name}`);
    const v = inline ?? args[++i];
    if (v === undefined) throw new UsageError(`${command} ${SUITE} ${verb}: --${name} needs a value`);
    (opts[name] ??= []).push(v);
  }
  return opts;
}
const one = (o, name) => (o[name] ? o[name].at(-1) : null);

function readFolder(opts) {
  return resolveGameFolder({ cwd: process.cwd(), root: KIT_ROOT, projectRoot: PROJECT_ROOT, game: one(opts, 'game'), kit, paths: PATHS }).dir;
}

// Where init, set and walk write: --game <dir> is the legacy <dir>/build-config.json; otherwise a rung of itch-io-kit.cfg (2 project root, --sub 3, --global 4).
function writeTarget(opts) {
  if (one(opts, 'game')) { const dir = readFolder(opts); return { file: path.join(dir, CONFIG_FILE), ctxDir: dir, rung: null }; }
  if (opts.global && opts.sub) throw new UsageError(`${command} ${SUITE}: --global and --sub pick different files, give one`);
  const rung = opts.global ? RUNG.user : opts.sub ? RUNG.subfolder : RUNG.project;
  const files = rungFiles({ projectRoot: PROJECT_ROOT });
  if (rung === RUNG.project && !fs.existsSync(files.project)) refuseLegacyCollision(files.project);
  return { file: { [RUNG.project]: files.project, [RUNG.subfolder]: files.subfolder, [RUNG.user]: files.user }[rung], ctxDir: PATHS.game, rung };
}

// A legacy build-config.json plus a new ./itch-io-kit.cfg is a build error (both files). So with a legacy file and no cfg yet,
// creating ./itch-io-kit.cfg would break the next build: refuse and say how to move on (--game <dir> keeps editing the legacy file).
function refuseLegacyCollision(projectFile) {
  const candidates = [path.join(PROJECT_ROOT, CONFIG_FILE)];
  try { candidates.unshift(path.join(readFolder({}), CONFIG_FILE)); } catch (err) { if (!(err instanceof GameFolderError)) throw err; }
  const legacy = candidates.find((f) => fs.existsSync(f));
  if (!legacy) return;
  throw new ConfigError(`${rel(legacy)} is the old settings file and ${rel(projectFile)} does not exist; creating it would make the build fail (both files). Move the settings from ${CONFIG_FILE} into ${rel(projectFile)} by hand and remove the old file, or keep editing the old file with --game ${rel(path.dirname(legacy))}`);
}

function readRaw(file) {
  if (!fs.existsSync(file)) return { file, raw: null };
  try { return { file, raw: JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch (err) {
    throw new ConfigError(`${file}: not valid JSON (${err.message})`);
  }
}
const filesIn = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir) : []);
const rel = (f) => { const r = path.relative(process.cwd(), f); return !r || r.startsWith('..') ? f : r; };

function printValue(v, json) {
  if (json) console.log(JSON.stringify(v, null, 2));
  else console.log(v !== null && typeof v === 'object' ? JSON.stringify(v, null, 2) : formatValue(v));
}

function printChanges(changes) {
  for (const c of changes) console.log(`  ${c.key}: ${formatValue(c.from)} -> ${formatValue(c.to)}`);
}

// ---- verbs ----

function init(args) {
  const opts = parseArgs('init', args, { values: ['game'], bools: ['global', 'sub'] });
  if (opts._.length) throw new UsageError(`${command} ${SUITE} init: unexpected argument '${opts._[0]}'`);
  const { file } = writeTarget(opts);
  if (fs.existsSync(file)) {
    process.stderr.write(`${command} ${SUITE} init: ${rel(file)} already exists, not overwriting it (edit it, or use config set / config walk)\n`);
    return 1;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, serializeConfig(defaultsObject()));
  console.log(`wrote ${rel(file)} with the defaults`);
  return 0;
}

function get(args) {
  const opts = parseArgs('get', args, { values: ['game', 'target'], bools: ['json'] });
  if (opts._.length !== 1) throw new UsageError(`${command} ${SUITE} get: give one key, e.g. config get display.aspect`);
  const key = opts._[0];
  const { config } = loadConfig(readFolder(opts), { target: one(opts, 'target'), harnessRoot: KIT_ROOT, projectRoot: PROJECT_ROOT });
  const v = getKey(config, key);
  if (v === undefined) {
    process.stderr.write(`${command} ${SUITE} get: unknown key "${key}" (${command} config schema lists them)\n`);
    return 1;
  }
  printValue(v, opts.json);
  return 0;
}

function applySets(raw, pairs, ctx) {
  let out = raw;
  for (const pair of pairs) {
    const m = pair.match(/^([^=]+)=(.*)$/s);
    if (!m) throw new UsageError(`${command} ${SUITE} set: expected <key>=<value>, got '${pair}'`);
    out = setKey(out, m[1], parseValue(m[1], m[2]), ctx);
  }
  return out;
}

function writeChecked(file, before, after, ctx) {
  const problems = validateConfig(after, ctx);
  if (problems.length) {
    for (const p of problems) process.stderr.write(`${command} ${SUITE}: ${p.message}\n`);
    process.stderr.write(`${command} ${SUITE}: ${rel(file)} not written\n`);
    return 1;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, serializeConfig(after));
  const changes = diffConfigs(before ?? {}, after);
  console.log(`wrote ${rel(file)}${changes.length ? '' : ' (no changes)'}`);
  printChanges(changes);
  return 0;
}

function set(args) {
  const opts = parseArgs('set', args, { values: ['game'], bools: ['global', 'sub'] });
  if (!opts._.length) throw new UsageError(`${command} ${SUITE} set: give <key>=<value>, e.g. config set features.gamepad=true`);
  const { file, ctxDir, rung } = writeTarget(opts);
  const ctx = { files: filesIn(ctxDir) };
  const { raw } = readRaw(file);
  if (rung === null) return writeChecked(file, raw, applySets(raw ?? defaultsObject(), opts._, ctx), ctx);
  const after = applySets(raw ?? {}, opts._, ctx);
  const problems = validateConfig(after, ctx);
  if (problems.length) {
    for (const p of problems) process.stderr.write(`${command} ${SUITE}: ${p.message}\n`);
    process.stderr.write(`${command} ${SUITE}: ${rel(file)} not written\n`);
    return 1;
  }
  // setLayer edits the one file in place (comments and sibling keys kept) rather than re-serialising it
  for (const pair of opts._) {
    const [key, text] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)];
    setLayer({ projectRoot: PROJECT_ROOT, key, value: parseValue(key, text), rung });
  }
  const changes = diffConfigs(raw ?? {}, after);
  console.log(`wrote ${rel(file)}${changes.length ? '' : ' (no changes)'}`);
  printChanges(changes);
  return 0;
}

// where: the winning layer for one key.
function where(args) {
  const opts = parseArgs('where', args, { values: ['game'], bools: ['json'] });
  if (opts._.length !== 1) throw new UsageError(`${command} ${SUITE} where: give one key, e.g. config where paths.dist`);
  const key = opts._[0];
  let dirFile = null;
  try { dirFile = path.join(readFolder(opts), CONFIG_FILE); } catch (err) { if (!(err instanceof GameFolderError)) throw err; }
  const legacyFiles = [dirFile, path.join(PROJECT_ROOT, CONFIG_FILE)].filter(Boolean);
  const r = whereResolves({ key, projectRoot: PROJECT_ROOT, schema: extendSchema(kit.schema), kitDefaults: kit.configDefaults, legacyFiles });
  if (!r.found) {
    process.stderr.write(`${command} ${SUITE} where: unknown key "${key}" (${command} config schema lists them)\n`);
    return 1;
  }
  // a paths.* value is shown as written (`{root}/dist`); `resolved` is where that points, relative to the project
  const resolved = key.startsWith('paths.') ? resolvedPath(key.slice(6), legacyFiles) : null;
  if (opts.json) { console.log(JSON.stringify({ key: r.key, value: r.value, ...(resolved ? { resolved } : {}), rung: r.rung, name: r.name, file: r.file }, null, 2)); return 0; }
  const shown = r.value !== null && typeof r.value === 'object' ? JSON.stringify(r.value) : formatValue(r.value);
  console.log(`${key} = ${shown}`);
  console.log(`  from rung ${r.rung} (${r.name}): ${r.file === '(environment)' || r.file.startsWith('(') ? r.file : rel(r.file)}`);
  if (resolved) console.log(`  resolves to ${resolved}`);
  return 0;
}

function resolvedPath(name, legacyFiles) {
  const raw = layeredConfig({ kit, projectRoot: PROJECT_ROOT, legacyFiles }).raw;
  const p = resolvePaths({ projectRoot: PROJECT_ROOT, raw })[name];
  return typeof p === 'string' ? projectRelative(p, PROJECT_ROOT) : null;
}

function schema(args) {
  const opts = parseArgs('schema', args, { bools: ['json'] });
  if (opts.json) {
    console.log(JSON.stringify(ALL_KEYS.map(({ key, section, type, description }) => ({ key, section, type, default: ALL_KEY_INDEX[key].default, description })), null, 2));
    return 0;
  }
  const w = Math.max(...ALL_KEYS.map((e) => e.key.length));
  const tw = Math.max(...ALL_KEYS.map((e) => e.type.length));
  let section = null;
  for (const e of ALL_KEYS) {
    if (e.section !== section) { section = e.section; console.log(`\n[${section}]`); }
    console.log(`  ${e.key.padEnd(w)}  ${e.type.padEnd(tw)}  ${JSON.stringify(e.default)}  ${e.description}`);
  }
  return 0;
}

function docs(args) {
  const opts = parseArgs('docs', args, { values: ['out', 'example'] });
  const out = path.resolve(one(opts, 'out') ?? path.join(PROJECT_ROOT, 'docs', 'config-guide.md'));
  const exampleFile = path.resolve(one(opts, 'example') ?? path.join(resolveSampleDir(KIT_ROOT), CONFIG_FILE));
  const example = fs.existsSync(exampleFile) ? JSON.parse(fs.readFileSync(exampleFile, 'utf8')) : defaultsObject();
  const problems = validateConfig(example, {});
  if (problems.length) throw new ConfigError(`${exampleFile}: ${problems[0].message}`);
  const text = renderConfigGuide({ kit, example, exampleFile: path.relative(KIT_ROOT, exampleFile).split(path.sep).join('/') });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const same = fs.existsSync(out) && fs.readFileSync(out, 'utf8') === text;
  if (!same) fs.writeFileSync(out, text);
  console.log(`${same ? 'unchanged' : 'wrote'} ${rel(out)}`);
  return 0;
}

// One line per answer from any stream; on a TTY the prompt is shown first.
function lineReader(input, output) {
  const rl = readline.createInterface({ input, terminal: false });
  const it = rl[Symbol.asyncIterator]();
  return {
    ask: async (prompt) => {
      output.write(prompt);
      const { value, done } = await it.next();
      if (!input.isTTY) output.write(done ? '\n' : `${value}\n`);
      return done ? null : value;
    },
    close: () => rl.close(),
  };
}

async function walk(args) {
  const opts = parseArgs('walk', args, { values: ['game', 'set', 'get'], bools: ['all', 'json', 'global', 'sub'] });
  if (opts.set) return set([...opts.set, ...(opts.game ? ['--game', one(opts, 'game')] : []), ...(opts.global ? ['--global'] : []), ...(opts.sub ? ['--sub'] : [])]);
  if (opts.get) return get([one(opts, 'get'), ...(opts.game ? ['--game', one(opts, 'game')] : []), ...(opts.json ? ['--json'] : [])]);
  if (opts._.length) throw new UsageError(`${command} ${SUITE} walk: unexpected argument '${opts._[0]}'`);
  const { file: target, ctxDir } = writeTarget(opts);
  const { file, raw } = readRaw(target);
  const ctx = { files: filesIn(ctxDir) };
  const fresh = raw === null;
  const start = raw ?? defaultsObject();
  console.log(`${fresh ? 'creating' : 'editing'} ${rel(file)}${fresh ? ' from the defaults' : ''}`);
  const problems = validateConfig(start, ctx);
  for (const p of problems) console.log(`  needs attention: ${p.message}`);
  const keys = opts.all || fresh ? KEYS : flaggedKeys(start, ctx);
  if (!keys.length) {
    console.log('nothing flagged; run with --all for every setting');
    return 0;
  }
  console.log(`${keys.length === KEYS.length ? 'every setting' : `${keys.length} flagged setting(s)`}: Enter keeps, ? for help, q saves and quits`);
  const io = lineReader(process.stdin, process.stdout);
  let result;
  try {
    result = await walkConfig({ raw: start, keys, ask: io.ask, say: (s) => console.log(s), ctx });
  } finally { io.close(); }
  if (fresh && result.eof && result.answered === 0) {
    process.stderr.write(`${command} ${SUITE} walk: no answers on stdin, ${rel(file)} not written (config init writes the defaults)\n`);
    return 1;
  }
  if (!fresh && result.changes.length === 0) { console.log('no changes'); return 0; }
  return writeChecked(file, raw, result.raw, ctx);
}

// sync-version: a check, not a writer. The version lives in build-config.json (never in package.json); this reads the
// built outputs and says which ones still carry another one.
async function syncVersion(args) {
  const opts = parseArgs('sync-version', args, { values: ['game', 'root'] });
  const dir = readFolder(opts);
  const root = one(opts, 'root') ? path.resolve(process.cwd(), one(opts, 'root')) : PROJECT_ROOT;
  const { config } = loadConfig(dir, { harnessRoot: KIT_ROOT, projectRoot: PROJECT_ROOT });
  const dist = resolvePaths({ projectRoot: root, raw: config }).dist;
  const r = await checkVersions({ root, config, kit });
  console.log(`game version ${r.version} (${rel(path.join(dir, CONFIG_FILE))})`);
  if (r.found.length === 0) {
    process.stderr.write(`${command} ${SUITE} sync-version: no built artifact under ${dist} to check; build first (npm run build)\n`);
    return 1;
  }
  for (const f of r.found) console.log(`${f.ok ? 'ok   ' : 'STALE'} ${f.artifact}: ${f.version ?? 'no version found'} (${f.note})`);
  if (r.stale.length) {
    process.stderr.write(`${command} ${SUITE} sync-version: ${r.stale.length} stale artifact${r.stale.length === 1 ? '' : 's'}, rebuild (npm run build): ${r.stale.join(', ')}\n`);
    return 1;
  }
  console.log(`all ${r.found.length} built artifact${r.found.length === 1 ? '' : 's'} are version ${r.version}`);
  return 0;
}

const VERBS = {
  "walk"         : { summary: "interactive walk through the settings (default verb)", usage: `  ${command} config walk [--game <dir>] [--all]\n  ${command} config walk --set <key>=<value> | --get <key>\n  Asks about the flagged settings (every one with --all or for a new file); Enter keeps, ? helps, q saves and quits.`, run: walk },
  "init"         : { summary: "write an itch-io-kit.cfg with the defaults", usage: `  ${command} config init [--game <dir>] [--sub | --global]\n  Writes ./itch-io-kit.cfg from the kit's defaults (--game <dir>: the old <dir>/build-config.json); refuses to overwrite one.`, run: init },
  "get"          : { summary: "print one setting after every layer: get <key> [--json]", usage: `  ${command} config get <key> [--game <dir>] [--target <name>] [--json]`, run: get },
  "where"        : { summary: "print one setting and the layer and file it came from: where <key>", usage: `  ${command} config where <key> [--game <dir>] [--json]\n  The layers, highest first: env (ITCH_IO_KIT_<KEY>), ./itch-io-kit.cfg, ./itch-io-kit/itch-io-kit.cfg, ~/.itch-io-kit/itch-io-kit.cfg, the defaults.`, run: where },
  "set"          : { summary: "change one setting: set <key>=<value>", usage: `  ${command} config set <key>=<value>… [--sub | --global] [--game <dir>]\n  Validated. Writes ./itch-io-kit.cfg (--sub: ./itch-io-kit/itch-io-kit.cfg, --global: ~/.itch-io-kit/itch-io-kit.cfg); --game <dir> writes the old <dir>/build-config.json instead.`, run: set },
  "schema"       : { summary: "print the schema: every key, type, default", usage: `  ${command} config schema [--json]`, run: schema },
  "docs"         : { summary: "regenerate docs/config-guide.md from the schema", usage: `  ${command} config docs [--out <file>] [--example <file>]`, run: docs },
  "sync-version" : { summary: "check every built artifact carries the game's version (read only)", usage: `  ${command} config sync-version [--game <dir>] [--root <dir>]\n  Reads the game's version from the settings, then looks under paths.dist (default itch-io-kit/dist/) of <root> (default: this project) at the single file, the itch zip and each desktop zip (name and app version). Exit 1 names each stale artifact; exit 0 when all match. Writes nothing.`, run: syncVersion },
};

function help() {
  const lines = Object.entries(VERBS).map(([name, v]) => `  ${name.padEnd(14)}${v.summary}`);
  console.log(`${command} ${SUITE} — the layered itch-io-kit.cfg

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

async function main(argv) {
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
  try {
    return await VERBS[verb].run(rest);
  } catch (err) {
    if (err instanceof UsageError) { process.stderr.write(`${err.message}\n`); return 2; }
    if (err instanceof ConfigError || err instanceof GameFolderError) {
      process.stderr.write(`${command} ${SUITE} ${verb}: ${err.message}\n`);
      return 1;
    }
    throw err;
  }
}

// exitCode, not exit(): stdout to a pipe is asynchronous on macOS and exit() can cut it short.
main(process.argv).then((code) => { process.exitCode = code; });
