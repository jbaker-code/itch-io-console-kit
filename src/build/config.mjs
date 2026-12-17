/**
 * config.mjs — load and validate a game folder's build-config.json against the kit's schema.
 *
 * The SDK imports no schema. Everything that reads the schema lives in createConfigEngine(schema, { romExtensions }),
 * which returns the helpers below bound to that schema; configFor(kit) gives the same for a kit (memoised on
 * kit.schema). ConfigError, CONFIG_FILE, slugify and readHarnessVersion do not read the schema and stay plain exports.
 *
 * loadConfig(dir, { target, harnessRoot }) reads <dir>/build-config.json (a missing file means all
 * defaults), rejects unknown keys and bad values with a ConfigError that names the key, the value and what
 * was expected, applies the defaults, fills a null title/slug from the ROM's file name, lays
 * targets.<target> over the result (an unknown target name is an error), then fills the null desktop.* keys
 * (resolveDesktop: scheme from the slug, appName from the title, appId io.itch.<slug>). It returns
 *   { file, exists, raw, config, target, gameVersion, harnessVersion }
 * where gameVersion is the config's `version` and harnessVersion is the kit's package.json version (harnessRoot, required:
 * the kit root; it is never guessed).
 *
 * The rest are pure helpers the config verbs share: flatten / validate / order / serialize / get / set.
 * Reads files only inside loadConfig and readHarnessVersion; prints nothing; nothing at import.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ConfigError } from './config-error.mjs';
import { extendSchema } from './base-schema.mjs';
import { resolveRawConfig, stripComments, LEGACY_FILE } from './kit-config.mjs';

export { CONFIG_FILE, ConfigError, createConfigEngine, configFor, readHarnessVersion, slugify };

const CONFIG_FILE = LEGACY_FILE;   // the pre-itch-io-kit.cfg per-game file, still read (same rung as the project itch-io-kit.cfg) so existing kits keep building

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const show = (v) => (v === undefined ? 'missing' : JSON.stringify(v));

function slugify(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'game';
}

function readHarnessVersion(harnessRoot) {
  if (typeof harnessRoot !== 'string' || harnessRoot === '') throw new TypeError('readHarnessVersion needs the kit root (harnessRoot); it is never guessed');
  const pkg = JSON.parse(fs.readFileSync(path.join(harnessRoot, 'package.json'), 'utf8'));
  return pkg.version;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function createConfigEngine(kitSchema, { romExtensions, configDefaults = {} }) {
  const schema = extendSchema(kitSchema);   // the kit's keys plus the SDK's neutral ones (base-schema.mjs)
  const { KEYS, KEY_INDEX, CROSS_CHECKS, TYPES, defaultsObject, schemaEntry, schemeFromSlug } = schema;
  if (!Array.isArray(romExtensions) || romExtensions.length === 0) throw new TypeError('createConfigEngine needs romExtensions, e.g. [".fix"]');
  const extRe = new RegExp(`(${romExtensions.map(escapeRe).join('|')})$`, 'i');
  const isContainer = (p) => KEYS.some((e) => e.key.startsWith(`${p}.`));

  // Walk a raw (nested) object against the schema. Returns { flat: {key: value}, problems: [...] }.
  // `skip` lists keys that may not appear (targets inside a target).
  function flattenConfig(raw, { prefix = '', skip = [] } = {}) {
    const flat = {};
    const problems = [];
    const walk = (obj, pre) => {
      for (const [name, value] of Object.entries(obj)) {
        if (name.startsWith('_')) continue;   // a leading-underscore key (init's `_comment`) is a note, not a setting: ignored here, as on read
        const key = pre ? `${pre}.${name}` : name;
        if (Object.hasOwn(KEY_INDEX, key) && !skip.includes(key)) { flat[key] = value; continue; }
        if (isContainer(key) && !skip.includes(key)) {
          if (isObj(value)) { walk(value, key); continue; }
          problems.push(problem(prefix + key, value, 'an object'));
          continue;
        }
        problems.push({ key: prefix + key, value, expected: null, message: `unknown key "${prefix + key}"${suggest(key)}` });
      }
    };
    if (!isObj(raw)) problems.push(problem(prefix || '(top level)', raw, 'a JSON object'));
    else walk(raw, '');
    return { flat, problems };
  }

  function suggest(key) {
    const leaf = key.split('.').at(-1).toLowerCase();
    const hit = KEYS.find((e) => e.key.split('.').at(-1).toLowerCase() === leaf);
    return hit ? ` (did you mean "${hit.key}"?)` : '';
  }

  function problem(key, value, expected) {
    return { key, value, expected, message: `${key} is ${show(value)}, expected ${expected}` };
  }

  // Every problem in a raw config: unknown keys, bad values, bad target overrides, cross-key clashes.
  // ctx: { files } (the game folder's file names, lets `rom` check existence).
  function validateConfig(raw, ctx = {}) {
    const { flat, problems } = flattenConfig(raw);
    for (const [key, value] of Object.entries(flat)) {
      const expected = KEY_INDEX[key].validate(value, ctx);
      if (expected) problems.push(problem(key, value, expected));
    }
    if (isObj(flat.targets) && !problems.some((p) => p.key === 'targets')) {
      for (const [name, over] of Object.entries(flat.targets)) {
        const sub = flattenConfig(over, { prefix: `targets.${name}.`, skip: ['targets'] });
        problems.push(...sub.problems);
        for (const [key, value] of Object.entries(sub.flat)) {
          const expected = KEY_INDEX[key].validate(value, ctx);
          if (expected) problems.push(problem(`targets.${name}.${key}`, value, expected));
        }
      }
    }
    if (problems.length === 0) {
      const full = flattenConfig(mergeDeep(defaultsObject(), raw)).flat;
      for (const check of CROSS_CHECKS) for (const p of check(full)) problems.push({ ...p, value: full[p.key] });
    }
    return problems;
  }

  // Only the cross-key clashes (a duplicate key in the key map…) of a raw config, whatever else is wrong with it.
  function crossProblems(raw) {
    const full = flattenConfig(mergeDeep(defaultsObject(), raw)).flat;
    return CROSS_CHECKS.flatMap((check) => check(full).map((p) => ({ ...p, value: full[p.key] })));
  }

  function mergeDeep(base, over) {
    const out = structuredClone(base);
    const put = (dst, src, pre) => {
      for (const [name, value] of Object.entries(src)) {
        const key = pre ? `${pre}.${name}` : name;
        if (!Object.hasOwn(KEY_INDEX, key) && isObj(value) && isObj(dst[name])) put(dst[name], value, key);
        else dst[name] = structuredClone(value);
      }
    };
    put(out, over, '');
    return out;
  }

  function titleFromRom(romFile) {
    return romFile ? path.basename(romFile).replace(extRe, '') : null;
  }

  // Defaults + raw, then title/slug filled in. romFile: the ROM's file name, for a null title.
  function resolveConfig(raw, { romFile = null } = {}) {
    const config = mergeDeep(defaultsObject(), raw);
    if (config.title === null) config.title = titleFromRom(config.rom ?? romFile);
    if (config.slug === null && config.title) config.slug = slugify(config.title);
    return config;
  }

  // The desktop keys left null, filled in (after any target overlay): scheme from the slug's letters, appName from the
  // title, appId io.itch.<slug>, background from display.background. Changes `config` in place and returns it.
  function resolveDesktop(config) {
    const d = (config.desktop ??= {});
    if (d.scheme == null && config.slug) d.scheme = schemeFromSlug(config.slug);
    if (d.appName == null && config.title) d.appName = config.title;
    if (d.appId == null && config.slug) d.appId = `io.itch.${config.slug}`;
    if (d.background == null) d.background = config.display?.background ?? '#000000';
    return config;
  }

  function overlayTarget(config, target) {
    if (target == null) return config;
    const targets = config.targets ?? {};
    if (!Object.hasOwn(targets, target)) {
      const known = Object.keys(targets);
      throw new ConfigError(`unknown build target "${target}" (${known.length ? `known: ${known.join(', ')}` : 'build-config.json has no targets'})`,
        { key: 'targets', value: target, expected: known.length ? `one of ${known.join(', ')}` : 'a target defined in targets' });
    }
    return mergeDeep(config, targets[target]);
  }

  // loadConfig(dir, { target, harnessRoot, projectRoot, env, homeDir })
  //   With projectRoot the raw config is the layered itch-io-kit.cfg stack (kit-config.mjs): env, project, itch-io-kit/, ~/.itch-io-kit/, defaults. A
  //   <dir>/build-config.json (or <projectRoot>/build-config.json) is the legacy file: it stands in for the project rung, and having it
  //   as well as itch-io-kit.cfg is an error. Without projectRoot only <dir>/build-config.json is read, as before.
  //   Returns { file, exists, legacyFile, raw, config, target, gameVersion, harnessVersion }; legacyFile is set when the settings came from build-config.json.
  function loadConfig(dir, { target = null, harnessRoot, projectRoot = null, env = process.env, homeDir } = {}) {
    const dirFile = path.join(dir, CONFIG_FILE);
    const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
    let raw = {};
    let file = dirFile;
    let exists = files.includes(CONFIG_FILE);
    let legacyFile = exists ? dirFile : null;
    if (projectRoot) {
      const r = resolveRawConfig({ projectRoot, env, schema, kitDefaults: configDefaults, ...(homeDir ? { homeDir } : {}), legacyFiles: [dirFile, path.join(projectRoot, CONFIG_FILE)] });
      raw = r.raw; exists = r.exists; legacyFile = r.legacyFile;
      file = r.file ?? dirFile;
    } else if (exists) {
      const text = fs.readFileSync(dirFile, 'utf8');
      try { raw = stripComments(JSON.parse(text)); } catch (err) {
        throw new ConfigError(`${dirFile}: not valid JSON (${err.message})`, { expected: 'valid JSON' });
      }
    }
    const problems = validateConfig(raw, { files });
    if (problems.length) {
      const first = problems[0];
      const more = problems.length > 1 ? ` (and ${problems.length - 1} more: ${problems.slice(1).map((p) => p.key).join(', ')})` : '';
      throw new ConfigError(`${file}: ${first.message}${more}`, { key: first.key, value: first.value, expected: first.expected, problems });
    }
    const roms = files.filter((f) => extRe.test(f) && !f.startsWith('.'));
    const base = resolveConfig(raw, { romFile: roms.length === 1 ? roms[0] : null });
    const config = resolveDesktop(overlayTarget(base, target));
    return { file, exists, legacyFile, raw, config, target, gameVersion: config.version, harnessVersion: readHarnessVersion(harnessRoot) };
  }

  // Re-key a raw config in schema order (only the keys it has). Target overrides are ordered too.
  function orderLikeSchema(raw) {
    const { flat } = flattenConfig(raw);
    const out = {};
    if (isObj(raw)) for (const [k, v] of Object.entries(raw)) if (k.startsWith('_')) out[k] = v;   // notes stay, first
    for (const e of KEYS) {
      if (!Object.hasOwn(flat, e.key)) continue;
      const parts = e.key.split('.');
      let o = out;
      for (const p of parts.slice(0, -1)) o = (o[p] ??= {});
      let v = flat[e.key];
      if (e.key === 'targets' && isObj(v)) v = Object.fromEntries(Object.entries(v).map(([n, over]) => [n, isObj(over) ? orderLikeSchema(over) : over]));
      o[parts.at(-1)] = v;
    }
    return out;
  }

  function serializeConfig(raw) { return `${JSON.stringify(orderLikeSchema(raw), null, 2)}\n`; }

  // A dotted path into a nested object: a leaf key or a container (`display`). undefined when absent.
  function getKey(config, key) {
    let o = config;
    for (const p of key.split('.')) {
      if (!isObj(o) || !Object.hasOwn(o, p)) return undefined;
      o = o[p];
    }
    return o;
  }

  // A copy of raw with one schema key set. Throws ConfigError for an unknown key or a bad value.
  function setKey(raw, key, value, ctx = {}) {
    const e = schemaEntry(key);
    if (!e) throw new ConfigError(`unknown key "${key}"${suggest(key)}`, { key, value, expected: 'a key from `config schema`' });
    const expected = e.validate(value, ctx);
    if (expected) throw new ConfigError(problem(key, value, expected).message, { key, value, expected });
    const out = structuredClone(raw);
    const parts = key.split('.');
    let o = out;
    for (const p of parts.slice(0, -1)) o = isObj(o[p]) ? o[p] : (o[p] = {});
    o[parts.at(-1)] = structuredClone(value);
    return out;
  }

  // What a person typed → the value for that key's type.
  function parseValue(key, text) {
    const e = schemaEntry(key);
    if (!e) throw new ConfigError(`unknown key "${key}"${suggest(key)}`, { key, expected: 'a key from `config schema`' });
    return TYPES[e.type].parse(text);
  }

  // Leaf keys whose value differs between two raw configs (defaults applied to both).
  function diffConfigs(before, after) {
    const a = flattenConfig(mergeDeep(defaultsObject(), before)).flat;
    const b = flattenConfig(mergeDeep(defaultsObject(), after)).flat;
    return KEYS.filter((e) => JSON.stringify(a[e.key]) !== JSON.stringify(b[e.key]))
      .map((e) => ({ key: e.key, from: a[e.key], to: b[e.key] }));
  }

  return Object.freeze({ flattenConfig, validateConfig, crossProblems, mergeDeep, resolveConfig, resolveDesktop, overlayTarget, loadConfig, orderLikeSchema, serializeConfig, getKey, setKey, parseValue, diffConfigs, titleFromRom, KEYS, KEY_INDEX });
}

// The engine bound to a kit's schema, built once per schema.
const engines = new WeakMap();
function configFor(kit) {
  if (!engines.has(kit.schema)) engines.set(kit.schema, createConfigEngine(kit.schema, { romExtensions: kit.romExtensions, configDefaults: kit.configDefaults ?? {} }));
  return engines.get(kit.schema);
}
