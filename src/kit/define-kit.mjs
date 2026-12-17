/**
 * define-kit.mjs — the kit manifest's shape check. A kit is one plain object (see docs/kit-contract.md);
 * defineKit(spec) validates it, fills the optional fields and returns it frozen.
 *
 * defineKit(spec) → kit      Throws KitError whose `.problems[]` lists EVERY violation, not just the first.
 *                            Checks presence and types, never behaviour (verify-kit.mjs checks behaviour).
 * KitError                   Error with `.problems: string[]`.
 * SDK_REQUIRED_KEYS          the config keys SDK code reads by name; a kit's schema must define all of them.
 * SCHEMA_EXPORTS, ROM_EXPORTS the names a kit's schema and rom modules must export.
 *
 * Optional fields and their defaults: command (`${id}-itch`; loadKit overrides it with the real command), licence ('Apache-2.0': the kit's own licence name, shown in the about screen's licence list),
 * emulator.versionFile (null), shell.assets ([]), shell.fallbackIcon (null), itch ({ scenes: {}, titleFrame: null }), romCheck ({ presses: null, skipColumns: 0 }), vendor (null).
 * Pure: no I/O, nothing at import.
 */

export { defineKit, KitError, SDK_REQUIRED_KEYS, SCHEMA_EXPORTS, ROM_EXPORTS };

class KitError extends Error {
  constructor(problems) {
    super(`the kit manifest is not valid:\n  - ${problems.join('\n  - ')}`);
    this.name = 'KitError';
    this.problems = problems;
  }
}

const SCHEMA_EXPORTS = Object.freeze(['SECTIONS', 'KEYS', 'KEY_INDEX', 'TYPES', 'CROSS_CHECKS', 'NAME_PLACEHOLDERS', 'BUTTONS', 'KEY_CODES', 'RESERVED_SCHEMES', 'schemeFromSlug', 'schemaEntry', 'defaultsObject', 'hasPlaceholder']);
const ROM_EXPORTS = Object.freeze(['readHeader', 'RomError', 'formatSize', 'supportedVariants', 'variantOf', 'variantName', 'variantWord', 'headerName', 'describeHeader']);

// the config keys SDK code reads by name (everything else in a schema is the kit's business). The pad keys
// keymap.player1.<button>, one per schema.BUTTONS entry, are checked separately.
const SDK_REQUIRED_KEYS = Object.freeze([
  'title', 'slug', 'version', 'shareUrl', 'rom',
  'display.aspect', 'display.scaling', 'display.background',
  'keymap.player2', 'keymap.overlay', 'keymap.fullscreen', 'keymap.about', 'keymap.pause', 'keymap.volume',
  'features.startScreen', 'features.controlsOverlay', 'features.aboutScreen', 'features.pauseOnBlur', 'features.fullscreenButton',
  'shell.theme', 'shell.startPrompt', 'shell.controllerDiagram', 'shell.volume',
  'copyright', 'contactEmail', 'privacyUrl', 'privacyUpdated',
  'desktop.scheme', 'desktop.appName', 'desktop.appId', 'desktop.background',
  'names.itchZip', 'names.desktopZip', 'names.desktopFolder', 'targets',
]);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const isAbs = (v) => isStr(v) && /^(\/|[A-Za-z]:[\\/]|\\\\)/.test(v);

function defineKit(spec) {
  const p = [];
  if (!isObj(spec)) throw new KitError(['the manifest must be an object (the default export of kit.mjs)']);
  const need = (cond, msg) => { if (!cond) p.push(msg); };

  need(typeof spec.id === 'string' && /^[a-z][a-z0-9-]*$/.test(spec.id), 'id must match /^[a-z][a-z0-9-]*$/');
  for (const f of ['name', 'kitName', 'repoUrl']) need(isStr(spec[f]), `${f} must be a non-empty string`);
  need(isAbs(spec.root), 'root must be an absolute path (path.resolve(import.meta.dirname, \'..\'))');
  need(spec.licence === undefined || isStr(spec.licence), 'licence, when given, must be a non-empty string (the kit\'s own licence name; default "Apache-2.0")');
  need(spec.command === undefined || (typeof spec.command === 'string' && /^[a-z][a-z0-9-]*$/.test(spec.command)), 'command, when given, must match /^[a-z][a-z0-9-]*$/');
  need(Array.isArray(spec.romExtensions) && spec.romExtensions.length > 0 && spec.romExtensions.every((e) => typeof e === 'string' && /^\.[a-z0-9]+$/.test(e)),
    'romExtensions must be a non-empty array of lower-case extensions with the dot, e.g. [".fix"]');

  // schema
  if (!isObj(spec.schema) && typeof spec.schema !== 'object') p.push('schema must be the kit\'s schema module (import * as schema)');
  else {
    const missing = SCHEMA_EXPORTS.filter((n) => !(n in spec.schema));
    if (missing.length) p.push(`schema is missing exports: ${missing.join(', ')}`);
    else {
      const absent = SDK_REQUIRED_KEYS.filter((k) => !Object.hasOwn(spec.schema.KEY_INDEX, k));
      if (absent.length) p.push(`schema.KEY_INDEX is missing keys the SDK reads by name: ${absent.join(', ')}`);
      const padKeys = [...spec.schema.BUTTONS].filter((b) => !Object.hasOwn(spec.schema.KEY_INDEX, `keymap.player1.${b}`));
      if (padKeys.length) p.push(`schema.KEY_INDEX has no keymap.player1.<button> key for: ${padKeys.join(', ')}`);
    }
  }
  // rom
  if (typeof spec.rom !== 'object' || spec.rom === null) p.push('rom must be the kit\'s ROM module (import * as rom)');
  else {
    const missing = ROM_EXPORTS.filter((n) => !(n in spec.rom));
    if (missing.length) p.push(`rom is missing exports: ${missing.join(', ')}`);
    else {
      for (const f of ['readHeader', 'formatSize', 'supportedVariants', 'variantOf', 'variantName', 'describeHeader']) need(typeof spec.rom[f] === 'function', `rom.${f} must be a function`);
      need(typeof spec.rom.RomError === 'function', 'rom.RomError must be a class');
      for (const f of ['variantWord', 'headerName']) need(isStr(spec.rom[f]), `rom.${f} must be a non-empty string`);
    }
  }
  // display
  const d = spec.display;
  if (!isObj(d)) p.push('display must be { width, height, aspects, defaultAspect }');
  else {
    for (const f of ['width', 'height']) need(Number.isInteger(d[f]) && d[f] > 0, `display.${f} must be a positive integer`);
    need(isObj(d.aspects) && Object.keys(d.aspects).length > 0 && Object.values(d.aspects).every((v) => v === null || (typeof v === 'number' && v > 0)),
      'display.aspects must be a non-empty { name: null | positive number }');
    need(isObj(d.aspects) && Object.hasOwn(d.aspects, d.defaultAspect), 'display.defaultAspect must be a key of display.aspects');
  }
  need(isObj(spec.theme) && isStr(spec.theme.default), 'theme must be { default: string }');
  // pad
  const pad = spec.pad;
  if (!isObj(pad)) p.push('pad must be the pad geometry object');
  else {
    for (const f of ['className', 'title', 'viewBox', 'bodyMarkup']) need(typeof pad[f] === 'string' && pad[f] !== '', `pad.${f} must be a non-empty string`);
    need(isObj(pad.colors) && isStr(pad.colors.light) && isStr(pad.colors.edge), 'pad.colors must be { light, edge }');
    need(Array.isArray(pad.leads) && pad.leads.every((l) => Array.isArray(l) && l.length === 3 && l.every(Number.isFinite)), 'pad.leads must be an array of [x, y1, y2]');
    need(Array.isArray(pad.keys) && pad.keys.length > 0 && pad.keys.every((k) => isObj(k) && isStr(k.button) && Number.isFinite(k.x) && Number.isFinite(k.y) && ['start', 'middle', 'end'].includes(k.anchor)),
      'pad.keys must be an array of { button, x, y, anchor: start|middle|end }');
    need(isObj(pad.names) && Object.keys(pad.names).length > 0, 'pad.names must be an ordered { button: label }');
    need(Array.isArray(pad.readmeOrder) && pad.readmeOrder.every((b) => typeof b === 'string'), 'pad.readmeOrder must be an array of button names');
  }
  need(typeof spec.createAdapter === 'function', 'createAdapter must be a function');
  // emulator
  const e = spec.emulator;
  if (!isObj(e)) p.push('emulator must be { id, name, licence, licenceFile, versionFile?, licenceName }');
  else {
    for (const f of ['id', 'name', 'licence', 'licenceFile', 'licenceName']) need(isStr(e[f]), `emulator.${f} must be a non-empty string`);
    need(e.versionFile === undefined || e.versionFile === null || isStr(e.versionFile), 'emulator.versionFile must be a string or absent');
  }
  // texts
  const t = spec.texts;
  if (!isObj(t)) p.push('texts must be { aiStatement, licenceSentence, licenceCommentIntro }');
  else {
    need(isStr(t.aiStatement), 'texts.aiStatement must be a non-empty string');
    const split = [t.licenceSentenceKit, t.licenceSentenceEmulator];
    const splitGiven = split.filter((f) => f !== undefined && f !== null).length;
    need(splitGiven === 0 || splitGiven === 2, 'texts.licenceSentenceKit and texts.licenceSentenceEmulator must be given together (or neither)');
    need(splitGiven !== 2 || split.every((f) => typeof f === 'function'), 'texts.licenceSentenceKit ({ harnessVersion }) => string and texts.licenceSentenceEmulator ({ emulatorLabel }) => string must be functions');
    need(splitGiven === 2 || typeof t.licenceSentence === 'function', 'texts.licenceSentence must be a function ({ harnessVersion, emulatorLabel }) => string (required unless texts.licenceSentenceKit and texts.licenceSentenceEmulator are both given)');
    need(t.licenceSentence === undefined || t.licenceSentence === null || typeof t.licenceSentence === 'function', 'texts.licenceSentence must be a function when given');
    need(Array.isArray(t.licenceCommentIntro) && t.licenceCommentIntro.every((l) => typeof l === 'string'), 'texts.licenceCommentIntro must be an array of strings');
    need(t.romHowToRun === undefined || t.romHowToRun === null || isStr(t.romHowToRun), 'texts.romHowToRun must be a non-empty string or absent (the console-specific blurb in the ROM zip\'s HOW-TO-RUN.txt)');
  }
  // shell
  const s = spec.shell;
  if (!isObj(s)) p.push('shell must be { entry, styleDirs, assets? }');
  else {
    need(isStr(s.entry), 'shell.entry must be a path relative to root');
    need(Array.isArray(s.styleDirs) && s.styleDirs.every(isStr), 'shell.styleDirs must be an array of paths relative to root');
    need(s.assets === undefined || (Array.isArray(s.assets) && s.assets.every((a) => isObj(a) && /^[a-z0-9][a-z0-9._-]*$/.test(a.name ?? '') && isStr(a.file) && ['binary', 'script'].includes(a.kind))),
      'shell.assets must be an array of { name: /^[a-z0-9][a-z0-9._-]*$/, file, kind: "binary" | "script" }');
    need(s.storagePrefix === undefined || (isStr(s.storagePrefix) && /^[A-Za-z0-9._-]+$/.test(s.storagePrefix)), 'shell.storagePrefix must be a string of letters, digits, dots, dashes or underscores (default "console-kit")');
    need(s.fallbackIcon === undefined || s.fallbackIcon === null || isStr(s.fallbackIcon), 'shell.fallbackIcon must be a path relative to root or absent');
  }
  need(spec.vendor === undefined || spec.vendor === null || isObj(spec.vendor), 'vendor must be null or the update spec');
  need(spec.romCheck === undefined || (isObj(spec.romCheck) && (spec.romCheck.presses === undefined || spec.romCheck.presses === null || typeof spec.romCheck.presses === 'string') && (spec.romCheck.skipColumns === undefined || (Number.isInteger(spec.romCheck.skipColumns) && spec.romCheck.skipColumns >= 0))),
    'romCheck must be { presses?: "start@60,a@60"-style string | null, skipColumns?: whole number }');
  need(spec.itch === undefined || (isObj(spec.itch) && (spec.itch.scenes === undefined || isObj(spec.itch.scenes))), 'itch must be { scenes?: { [slug]: steps }, titleFrame?: whole number >= 1 }');
  need(spec.itch === undefined || !isObj(spec.itch) || spec.itch.titleFrame === undefined || spec.itch.titleFrame === null || (Number.isInteger(spec.itch.titleFrame) && spec.itch.titleFrame >= 1), 'itch.titleFrame must be a whole number of at least 1');

  need(spec.configDefaults === undefined || isObj(spec.configDefaults), 'configDefaults, when given, must be an object of itch-io-kit.cfg defaults for the console (the rung under the user\'s files); default {}');

  if (p.length) throw new KitError(p);
  return Object.freeze({
    ...spec,
    command: spec.command ?? `${spec.id}-itch`,
    licence: spec.licence ?? 'Apache-2.0',
    configDefaults: spec.configDefaults ?? {},
    emulator: Object.freeze({ versionFile: null, ...spec.emulator }),
    shell: Object.freeze({ assets: [], fallbackIcon: null, storagePrefix: 'console-kit', ...spec.shell }),
    itch: Object.freeze({ scenes: {}, titleFrame: null, ...(spec.itch ?? {}) }),
    romCheck: Object.freeze({ presses: null, skipColumns: 0, ...(spec.romCheck ?? {}) }),
    vendor: spec.vendor ?? null,
  });
}
