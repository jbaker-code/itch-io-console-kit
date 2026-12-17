/**
 * kit-config.mjs — the layered itch-io-kit.cfg resolver. The one place that answers "what is this setting, and where did it come from".
 *
 * The stack, highest rung wins, folded key by key (deepMerge: objects merge, scalars and arrays replace):
 *   1  env        an ITCH_IO_KIT_<KEY> variable per known key (paths.dist → ITCH_IO_KIT_PATHS_DIST, contactEmail → ITCH_IO_KIT_CONTACT_EMAIL)
 *   2  project    <projectRoot>/itch-io-kit.cfg           (or the legacy build-config.json, the same rung; both is an error)
 *   3  subfolder  <projectRoot>/itch-io-kit/itch-io-kit.cfg
 *   4  user       <home>/.itch-io-kit/itch-io-kit.cfg
 *   5  defaults   the kit's own (kit.configDefaults) laid over the SDK's (kit-config-defaults.json)
 * A file is JSON with comments tolerated as `_comment` / `$comment` keys (dropped on read). A missing file is a skipped rung. A file that does not
 * parse is a ConfigError naming it, except the user's (rung 4), which is warned about and skipped. The kit schema's own per-key defaults are not in
 * rung 5: config.mjs applies them after the fold.
 *
 * deepMerge(base, overlay)                          pure fold of two values
 * sdkDefaults()                                     the SDK defaults, a fresh object
 * envNameFor(key)                                   ITCH_IO_KIT_ name for a dotted key
 * getAtPath(obj, dotted) → { found, value }         read a dotted path
 * rungFiles({ projectRoot, homeDir })               the three file paths
 * resolveRawConfig({ projectRoot, env, schema, kitDefaults, homeDir, legacyFiles, warn })
 *     → { raw, layers, exists, file, legacyFile }   layers: [{ rung, name, file, raw }] lowest to highest (only rungs that set something)
 * expandPaths(paths)                                the paths section with {root} filled in (strings, not yet absolute)
 * resolvePaths({ projectRoot, raw })                → { root, game, dist, releases } absolute; raw may be the raw config or a loaded config
 * projectRelative(p, projectRoot)                   a '/'-separated path relative to the project, or p when it cannot be made relative
 * whereResolves({ ...same, key })                   → { key, found, value, rung, name, file }
 * getResolved({ ...same, key })                     → value (undefined when no rung and no schema default has the key)
 * setLayer({ projectRoot, homeDir, key, value, rung }) → { file, key, value }   edit ONE file (rung 2 default, 3, or 4)
 *
 * Reads files only when called; the only write is setLayer. No console words; nothing at import.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConfigError } from './config-error.mjs';

export { CFG_FILE, LEGACY_FILE, RUNG, deepMerge, sdkDefaults, envNameFor, getAtPath, rungFiles, resolveRawConfig, expandPaths, resolvePaths, projectRelative, whereResolves, getResolved, setLayer, stripComments };

const CFG_FILE = 'itch-io-kit.cfg';
const LEGACY_FILE = 'build-config.json';
const RUNG = Object.freeze({ env: 1, project: 2, subfolder: 3, user: 4, defaults: 5 });
const DEFAULTS_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'kit-config-defaults.json');

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isComment = (k) => k === '_comment' || k === '$comment';

// a deep copy with the comment keys dropped at every depth
function stripComments(v) {
  if (Array.isArray(v)) return v.map(stripComments);
  if (!isObj(v)) return v;
  return Object.fromEntries(Object.entries(v).filter(([k]) => !isComment(k)).map(([k, x]) => [k, stripComments(x)]));
}

// objects merge key by key (overlay wins); scalars, arrays and a type mismatch are replaced by the overlay
function deepMerge(base, overlay) {
  if (overlay === undefined) return stripComments(base);
  if (base === undefined) return stripComments(overlay);
  if (isObj(base) && isObj(overlay)) {
    const out = stripComments(base);
    for (const [k, v] of Object.entries(overlay)) if (!isComment(k)) out[k] = k in out ? deepMerge(out[k], v) : stripComments(v);
    return out;
  }
  return stripComments(overlay);
}

let sdkMemo = null;
function sdkDefaults() {
  sdkMemo ??= stripComments(JSON.parse(fs.readFileSync(DEFAULTS_FILE, 'utf8')));
  return structuredClone(sdkMemo);
}

function getAtPath(obj, dotted) {
  let cur = obj;
  for (const p of String(dotted).split('.')) {
    if (!isObj(cur) || !Object.hasOwn(cur, p)) return { found: false, value: undefined };
    cur = cur[p];
  }
  return { found: true, value: cur };
}

function setAtPath(obj, dotted, value) {
  const parts = String(dotted).split('.');
  let o = obj;
  for (const p of parts.slice(0, -1)) o = isObj(o[p]) ? o[p] : (o[p] = {});
  o[parts.at(-1)] = value;
  return obj;
}

const envNameFor = (key) => `ITCH_IO_KIT_${key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/\./g, '_').toUpperCase()}`;

function rungFiles({ projectRoot, homeDir = os.homedir() }) {
  return {
    project: path.join(projectRoot, CFG_FILE),
    subfolder: path.join(projectRoot, 'itch-io-kit', CFG_FILE),
    user: path.join(homeDir, '.itch-io-kit', CFG_FILE),
  };
}

// one file → its raw (comments dropped) or null when absent. tolerant: warn and skip a bad file instead of throwing.
function readLayer(file, { tolerant = false, warn = (m) => process.stderr.write(m) } = {}) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return null; }
  try {
    const parsed = JSON.parse(text);
    if (!isObj(parsed)) throw new Error('the top level must be a JSON object');
    return stripComments(parsed);
  } catch (err) {
    if (tolerant) { warn(`itch-io-kit: could not read ${file} (${err.message}); ignoring that layer\n`); return null; }
    throw new ConfigError(`${file}: not valid JSON (${err.message})`, { expected: 'valid JSON' });
  }
}

// ITCH_IO_KIT_* → a raw object, over the schema's leaf keys only (an unknown variable is ignored)
function envLayer(env, schema) {
  if (!schema) return null;
  let out = null;
  for (const e of schema.KEYS) {
    const text = env[envNameFor(e.key)];
    if (text === undefined || text === '') continue;
    out ??= {};
    setAtPath(out, e.key, schema.TYPES[e.type]?.parse ? schema.TYPES[e.type].parse(text) : text);
  }
  return out;
}

function resolveRawConfig({ projectRoot, env = process.env, schema = null, kitDefaults = {}, homeDir = os.homedir(), legacyFiles = [], warn } = {}) {
  if (typeof projectRoot !== 'string' || projectRoot === '') throw new TypeError('resolveRawConfig needs projectRoot');
  const files = rungFiles({ projectRoot, homeDir });
  const layers = [];
  const push = (rung, name, file, raw) => { if (raw !== null && raw !== undefined) layers.push({ rung, name, file, raw }); };
  push(RUNG.defaults, 'sdk defaults', DEFAULTS_FILE, sdkDefaults());
  if (isObj(kitDefaults) && Object.keys(kitDefaults).length) push(RUNG.defaults, 'kit defaults', '(kit.configDefaults)', stripComments(kitDefaults));
  push(RUNG.user, 'user', files.user, readLayer(files.user, { tolerant: true, warn }));
  push(RUNG.subfolder, 'subfolder', files.subfolder, readLayer(files.subfolder));
  const project = readLayer(files.project);
  const legacyFile = legacyFiles.find((f) => fs.existsSync(f)) ?? null;
  if (project !== null && legacyFile) {
    throw new ConfigError(`both ${files.project} and ${legacyFile} exist: keep ${CFG_FILE} and move the settings from ${LEGACY_FILE} into it (the doctor's config-legacy-file warning says how), then remove ${LEGACY_FILE}`, { expected: `only one of ${CFG_FILE} and ${LEGACY_FILE}` });
  }
  if (project !== null) push(RUNG.project, 'project', files.project, project);
  else if (legacyFile) push(RUNG.project, 'project (legacy build-config.json)', legacyFile, readLayer(legacyFile));
  push(RUNG.env, 'env', '(environment)', envLayer(env, schema));
  let raw = {};
  for (const l of layers) raw = deepMerge(raw, l.raw);
  const top = layers.find((l) => l.rung === RUNG.project);
  return { raw, layers, exists: top !== undefined, file: top?.file ?? null, legacyFile: project === null ? legacyFile : null };
}

// ---- paths ----

function expandPaths(paths = {}) {
  const base = sdkDefaults().paths;
  const p = { ...base, ...(isObj(paths) ? Object.fromEntries(Object.entries(paths).filter(([, v]) => typeof v === 'string' && v.trim() !== '')) : {}) };
  const fill = (name, s) => s.replace(/\{([^{}]*)\}/g, (_, w) => {
    if (w !== 'root') throw new ConfigError(`paths.${name} is ${JSON.stringify(s)}: only {root} can be used in a path`, { key: `paths.${name}`, value: s, expected: 'a path using at most {root}' });
    return p.root;
  });
  return { root: p.root, game: fill('game', p.game), dist: fill('dist', p.dist), releases: fill('releases', p.releases) };
}

function resolvePaths({ projectRoot, raw = {} }) {
  const x = expandPaths(raw?.paths);
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, path.resolve(projectRoot, v)]));
}

function projectRelative(p, projectRoot) {
  const posix = (s) => s.split(path.sep).join('/');
  if (path.isAbsolute(p)) return projectRoot ? posix(path.relative(projectRoot, p)) || '.' : posix(p);
  return posix(path.normalize(p)).replace(/\/$/, '') || '.';
}

// ---- where / get / set ----

function whereResolves({ key, schema = null, ...rest }) {
  const { layers } = resolveRawConfig({ ...rest, schema });
  // layers are in fold order (lowest rung first), so the winner is the last one holding the key; the value is the fold of all of them
  const holders = layers.filter((l) => getAtPath(l.raw, key).found);
  if (holders.length) {
    const winner = holders.at(-1);
    const value = holders.reduce((v, l) => deepMerge(v, getAtPath(l.raw, key).value), undefined);
    return { key, found: true, value, rung: winner.rung, name: winner.name, file: winner.file };
  }
  const e = schema?.KEY_INDEX?.[key];
  if (e) return { key, found: true, value: structuredClone(e.default), rung: RUNG.defaults, name: 'kit schema default', file: '(kit schema default)' };
  return { key, found: false, value: undefined, rung: null, name: null, file: null };
}

function getResolved(args) { return whereResolves(args).value; }

function setLayer({ projectRoot, homeDir = os.homedir(), key, value, rung = RUNG.project }) {
  const files = rungFiles({ projectRoot, homeDir });
  const file = { [RUNG.project]: files.project, [RUNG.subfolder]: files.subfolder, [RUNG.user]: files.user }[rung];
  if (!file) throw new TypeError(`setLayer: rung ${rung} cannot be written (2 project, 3 subfolder, 4 user)`);
  let obj = {};
  if (fs.existsSync(file)) {
    try { obj = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) {
      throw new ConfigError(`${file}: not valid JSON (${err.message}); refusing to overwrite it`, { expected: 'valid JSON' });
    }
    if (!isObj(obj)) obj = {};
  }
  setAtPath(obj, key, value);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(obj, null, 2)}\n`);
  return { file, key, value };
}
