/**
 * base-schema.mjs — the SDK's schema for the NEW console-neutral config keys, and the extension that joins it to a kit's schema.
 *
 * The kit owns its schema (tier B): identity, display, keymap, features, shell look, texts, desktop, names. This file adds only the
 * keys the SDK itself reads and that no console changes: paths.*, romBuild, icon, credits.*, verify.*, itch.screenshots,
 * electron.icon. The storage prefix is not a config key: it is the kit manifest's shell.storagePrefix. Their defaults are the SDK defaults file (kit-config-defaults.json), read once on first use.
 *
 * baseKeys() → [entry]            the new keys, each { key, section, type, default, description, validate }, the shape a kit's KEYS use.
 * extendSchema(kitSchema) → schema   the kit's schema plus the base keys: KEYS, KEY_INDEX, SECTIONS, TYPES, defaultsObject, schemaEntry joined;
 *                                 everything else (CROSS_CHECKS, BUTTONS, NAME_PLACEHOLDERS…) passes through. Memoised per kit schema; a schema that
 *                                 is already extended comes back as it is. A kit key with the same name as a base key wins.
 *
 * Reads the defaults file lazily (never at import); no console words here.
 */
import { sdkDefaults, getAtPath } from './kit-config.mjs';

export { baseKeys, baseSections, extendSchema, BASE_TYPES };

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const parseJson = (t) => {
  const s = String(t).trim();
  if (s === 'null' || s === 'none') return null;
  try { return JSON.parse(s); } catch { return t; }
};
const BASE_TYPES = Object.freeze({
  'array': { parse: parseJson },
  'number|null': { parse: parseJson },
});

const vPath = (v) => (typeof v === 'string' && v.trim() !== '' ? null : 'a non-empty path (relative to the project, or absolute)');
const vNullPath = (v) => (v === null || (typeof v === 'string' && v.trim() !== '') ? null : 'null or a non-empty path');
const vNullString = (v) => (v === null || (typeof v === 'string' && v.trim() !== '') ? null : 'null or a non-empty string');
const vBool = (v) => (typeof v === 'boolean' ? null : 'true or false');
const vTitleFrame = (v) => (v === null || (Number.isInteger(v) && v >= 1) ? null : 'null or a whole number of at least 1');
const vScreenshots = (v) => (Array.isArray(v) && v.every(isObj) ? null : 'an array of screenshot step objects');

const SPEC = Object.freeze([
  ['paths.root', 'paths', 'string', vPath, 'The one folder the kit works in, relative to the project root (or absolute). Holds game/, dist/ and releases/ by default.'],
  ['paths.game', 'paths', 'string', vPath, 'The game folder (the ROM and its files). {root} stands for paths.root.'],
  ['paths.dist', 'paths', 'string', vPath, 'Where the builds are written (single-file/, itch-io/, electron/ inside it). {root} stands for paths.root.'],
  ['paths.releases', 'paths', 'string', vPath, 'Where `release snapshot` writes releases/<version>/. {root} stands for paths.root.'],
  ['romBuild', 'build', 'string|null', vNullString, 'A command that builds the ROM, run before the build. null runs nothing.'],
  ['icon', 'build', 'string|null', vNullPath, 'The game\'s icon, relative to the project root. null falls back to the game folder\'s icon file, then the kit\'s.'],
  ['credits.kit', 'credits', 'boolean', vBool, 'Name the kit in the credits text. The licence files always ship.'],
  ['credits.emulator', 'credits', 'boolean', vBool, 'Name the emulator in the credits text. The licence files always ship.'],
  ['credits.claude', 'credits', 'boolean', vBool, 'Include the line saying the kit was made with Claude.'],
  ['verify.romCheck.presses', 'verify', 'string|null', vNullString, 'The button presses the ROM check makes, e.g. "start@60". null uses the kit\'s default.'],
  ['verify.titleFrame', 'verify', 'number|null', vTitleFrame, 'The frame the title screenshot is taken at. null uses the kit\'s default.'],
  ['itch.screenshots', 'itch', 'array', vScreenshots, 'The game\'s own screenshot steps for the itch page. An empty list uses the generic Start-and-wait default.'],
  ['electron.icon', 'electron', 'string|null', vNullPath, 'The icon for the desktop app, relative to the project root. null uses `icon`.'],
]);

const SECTION_LIST = Object.freeze([
  { id: 'paths', title: 'Paths', blurb: 'Where the kit reads the game and writes builds and releases.' },
  { id: 'build', title: 'Build', blurb: 'The ROM build command and the game icon.' },
  { id: 'credits', title: 'Credits', blurb: 'Which credit lines the about screen shows.' },
  { id: 'verify', title: 'Verify', blurb: 'What the ROM check and the title screenshot do.' },
  { id: 'itch', title: 'itch page', blurb: 'Per-game itch.io page data.' },
  { id: 'electron', title: 'Electron', blurb: 'The desktop app\'s own files.' },
]);
const baseSections = () => SECTION_LIST;

let memoKeys = null;
function baseKeys() {
  if (memoKeys) return memoKeys;
  const defaults = sdkDefaults();
  memoKeys = Object.freeze(SPEC.map(([key, section, type, validate, description]) => {
    const hit = getAtPath(defaults, key);
    if (!hit.found) throw new Error(`kit-config-defaults.json has no default for ${key}`);
    return Object.freeze({ key, section, type, default: hit.value, validate, description });
  }));
  return memoKeys;
}

const setPath = (obj, key, value) => {
  const parts = key.split('.');
  let o = obj;
  for (const p of parts.slice(0, -1)) o = isObj(o[p]) ? o[p] : (o[p] = {});
  o[parts.at(-1)] = value;
};

const memo = new WeakMap();
function extendSchema(schema) {
  if (schema.__extended) return schema;
  if (memo.has(schema)) return memo.get(schema);
  const extra = baseKeys().filter((e) => !Object.hasOwn(schema.KEY_INDEX, e.key));
  const KEYS = Object.freeze([...schema.KEYS, ...extra]);
  const KEY_INDEX = Object.freeze(Object.fromEntries(KEYS.map((e) => [e.key, e])));
  const defaultsObject = () => {
    const out = schema.defaultsObject();
    for (const e of extra) setPath(out, e.key, structuredClone(e.default));
    return out;
  };
  const extended = Object.freeze({
    ...schema,
    __extended: true,
    SECTIONS: Object.freeze([...schema.SECTIONS, ...SECTION_LIST.filter((s) => !schema.SECTIONS.some((k) => k.id === s.id))]),
    TYPES: Object.freeze({ ...BASE_TYPES, ...schema.TYPES }),
    KEYS,
    KEY_INDEX,
    defaultsObject,
    schemaEntry: (key) => (Object.hasOwn(KEY_INDEX, key) ? KEY_INDEX[key] : null),
  });
  memo.set(schema, extended);
  return extended;
}
