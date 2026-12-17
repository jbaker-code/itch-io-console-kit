/**
 * schema.mjs — every build-config.json key, defined once.
 *
 * The one source for the loader (config.mjs), the doctor, `fixture-itch config walk`, `fixture-itch config docs`
 * (docs/config-guide.md) and `config schema`. A key is a dotted path to a leaf of the JSON
 * (`display.aspect`, `keymap.player1.a`). KEYS is in walk order: sections in SECTIONS order, keys in the
 * order they are asked, which is also the order keys are written to the file.
 *
 * Each entry: { key, section, type, default, description, help?, validate(value, ctx) → null | "expected …" }.
 * `validate` returns null when the value is fine, else a phrase saying what was expected. `ctx` is
 * { dir?, config? }: `dir` is the game folder (lets `rom` check the file is there).
 * TYPES[type].parse(text) turns what a person typed (config set, config walk) into a value.
 *
 * Placeholders in angle brackets (`<contact-email>`) are valid values: they load clean and the doctor
 * flags them as warnings. That is what lets a fresh config from `config init` load.
 *
 * Pure: no I/O, nothing at import.
 */

export { RESERVED_SCHEMES, schemeFromSlug, SECTIONS, KEYS, KEY_INDEX, TYPES, CROSS_CHECKS, NAME_PLACEHOLDERS, BUTTONS, KEY_CODES, schemaEntry, defaultsObject, hasPlaceholder };

const SECTIONS = Object.freeze([
  { id: 'identity', title: 'Identity', blurb: 'What the game is called, its slug for file names, its version and its itch page.' },
  { id: 'rom', title: 'ROM', blurb: 'Which `.fix` file in the game folder is the game.' },
  { id: 'display', title: 'Display', blurb: 'How the 96 × 64 picture is fitted into the window.' },
  { id: 'controls', title: 'Controls', blurb: 'The keyboard map. Values are `KeyboardEvent.code` names (`KeyX`, `ArrowUp`, `Enter`), so they mean the key position and ignore the keyboard layout.' },
  { id: 'features', title: 'Features', blurb: 'Parts of the shell that can be turned on or off. The v1.1 ones are off until they are built.' },
  { id: 'shell', title: 'Look and sound', blurb: 'How the screens around the game look and how loud it plays. The background colour is `display.background`.' },
  { id: 'texts', title: 'Texts', blurb: 'Copyright, contact and privacy details for the about screen and the README in every zip.' },
  { id: 'desktop', title: 'Desktop app', blurb: 'The Electron app\'s identity (conventions E4). FIXED FOREVER once a desktop build is public: the save lives at `<scheme>://app` inside a data folder named after `desktop.appName`, and macOS and Windows know the app by `desktop.appId`. Change any of the three after release and every player opens an empty save (or a different app). Set them before the first release; the doctor warns while they are left to their defaults.' },
  { id: 'names', title: 'Names', blurb: 'Output file and folder names (conventions L8). Templates take `{slug}`, `{version}`, `{os}`, `{arch}`, `{osName}` and `{title}`.' },
  { id: 'targets', title: 'Targets', blurb: 'Per-target overrides (conventions L4): `fixture-itch config get <key> --target <name>` lays `targets.<name>` over the rest and prints the result. No build verb takes `--target` yet.' },
]);

const BUTTONS = Object.freeze(['up', 'down', 'left', 'right', 'a', 'b', 'start']);
const NAME_PLACEHOLDERS = Object.freeze(['slug', 'version', 'os', 'arch', 'osName', 'title']);

// KeyboardEvent.code values a key map may use.
const KEY_CODES = Object.freeze(new Set([
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => `Key${c}`),
  ...'0123456789'.split('').map((d) => `Digit${d}`),
  ...'0123456789'.split('').map((d) => `Numpad${d}`),
  ...Array.from({ length: 24 }, (_, i) => `F${i + 1}`),
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'NumpadAdd', 'NumpadSubtract', 'NumpadMultiply', 'NumpadDivide', 'NumpadDecimal', 'NumpadEnter',
  'Enter', 'Space', 'Tab', 'Escape', 'Backspace', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown',
  'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'CapsLock',
  'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Backquote', 'Comma', 'Period', 'Slash',
]));

const PLACEHOLDER = /<[^<>\s][^<>]*>/;
function hasPlaceholder(v) { return typeof v === 'string' && PLACEHOLDER.test(v); }

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const show = (v) => JSON.stringify(v);

// ---- types: how a typed answer becomes a value ----

const parseString = (t) => t;
const parseNullable = (t) => (t === 'null' || t === 'none' ? null : t);
const parseBool = (t) => {
  const s = String(t).trim().toLowerCase();
  if (['true', 'yes', 'y', 'on', '1'].includes(s)) return true;
  if (['false', 'no', 'n', 'off', '0'].includes(s)) return false;
  return t; // left as text, validate() rejects it
};
const parseJson = (t) => {
  const s = String(t).trim();
  if (s === 'null' || s === 'none') return null;
  try { return JSON.parse(s); } catch { return t; }
};

const TYPES = Object.freeze({
  'string':        { parse: parseString },
  'string|null':   { parse: parseNullable },
  'boolean':       { parse: parseBool },
  'enum':          { parse: parseString },
  'key':           { parse: parseString },
  'buttons|null':  { parse: parseJson },
  'object':        { parse: parseJson },
  'number':        { parse: (t) => { const s = String(t).trim(); const n = Number(s); return s !== '' && Number.isFinite(n) ? n : t; } },
});

// ---- validators ----

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const URL_RE = /^https?:\/\/\S+$/;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;

const vString = (v) => (typeof v === 'string' && v.trim() !== '' ? null : 'a non-empty string');
const vNullOr = (inner, what) => (v) => (v === null ? null : inner(v) && `null or ${what}`);
const vEnum = (...opts) => (v) => (opts.includes(v) ? null : `one of ${opts.map(show).join(', ')}`);
const vBool = (v) => (typeof v === 'boolean' ? null : 'true or false');
const vKey = (v) => (typeof v === 'string' && KEY_CODES.has(v) ? null : 'a KeyboardEvent.code such as "KeyX", "ArrowUp" or "Enter"');

// keys the shell keeps for keyboard navigation and closing dialogs; a hotkey may not use them
const NAV_KEYS = Object.freeze(['Tab', 'Escape']);
const vHotkey = (v) => vKey(v) || (NAV_KEYS.includes(v) ? `a KeyboardEvent.code other than ${NAV_KEYS.join(', ')}, which the shell keeps for keyboard navigation and closing dialogs` : null);

function vTitle(v) { return v === null || (typeof v === 'string' && v.trim() !== '') ? null : 'null (use the ROM file name) or a non-empty string'; }
function vSlug(v) { return v === null || (typeof v === 'string' && SLUG.test(v)) ? null : 'null (derive from the title) or kebab-case: lowercase letters and digits joined by single hyphens'; }
function vVersion(v) { return typeof v === 'string' && SEMVER.test(v) ? null : 'a semver version such as "1.0.0"'; }
function vUrl(v) { return v === null || (typeof v === 'string' && URL_RE.test(v)) ? null : 'null or an http(s):// URL'; }
function vEmail(v) {
  if (typeof v === 'string' && (EMAIL.test(v) || /^<[^<>]+>$/.test(v))) return null;
  return 'an email address (or the "<contact-email>" placeholder until one is set)';
}
function vDate(v) { return v === null || (typeof v === 'string' && DATE.test(v)) ? null : 'null or a date as YYYY-MM-DD'; }
function vVolume(v) { return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 8 ? null : 'a number from 0 (silent) to 8'; }
function vPrompt(v) { return typeof v === 'string' && v.trim() !== '' && v.length <= 60 ? null : 'a non-empty string of at most 60 characters'; }
function vColor(v) { return typeof v === 'string' && COLOR.test(v) ? null : 'a colour as #rrggbb'; }

// desktop.*: null means "derive it" (config.mjs resolveConfig fills the value from the slug, title or display.background)
// schemes Chromium or the OS already own, which a game may not take over
const RESERVED_SCHEMES = Object.freeze(['http', 'https', 'file', 'ftp', 'data', 'blob', 'about', 'javascript', 'mailto', 'ws', 'wss', 'chrome', 'devtools', 'view', 'filesystem', 'electron']);
function vScheme(v) {
  if (v === null) return null;
  if (typeof v !== 'string' || !/^[a-z]{2,32}$/.test(v) || RESERVED_SCHEMES.includes(v)) return `null (the slug with everything but letters removed) or 2 to 32 lowercase letters, not one of ${RESERVED_SCHEMES.join(', ')}`;
  return null;
}
function vAppName(v) {
  if (v === null) return null;
  if (typeof v !== 'string' || v.trim() !== v || v === '' || v.length > 64 || /[<>:"/\\|?*\x00-\x1f]/.test(v) || /^\.|\.$/.test(v)) {
    return 'null (the title) or a name of at most 64 characters that is a valid file name on macOS and Windows (none of < > : " / \\ | ? *, no leading or trailing space or dot)';
  }
  return null;
}
function vAppId(v) {
  if (v === null) return null;
  return typeof v === 'string' && /^[A-Za-z][A-Za-z0-9-]*(\.[A-Za-z0-9][A-Za-z0-9-]*)+$/.test(v) && v.length <= 155
    ? null : 'null (io.itch.<slug>) or a reverse-DNS id such as "org.example.my-game": letters, digits and hyphens in dot-separated parts';
}
const vNullColor = (v) => (v === null ? null : vColor(v) && 'null (display.background) or a colour as #rrggbb');
// the scheme a slug gives when desktop.scheme is null: its letters only ("one-hundred-squares" → "onehundredsquares")
function schemeFromSlug(slug) {
  const s = String(slug ?? '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 32);
  return s.length >= 2 && !RESERVED_SCHEMES.includes(s) ? s : `fix${s}game`.slice(0, 32);
}

function vRom(v, ctx = {}) {
  if (v === null) return null;
  if (typeof v !== 'string' || !/\.fix$/i.test(v) || /[\\/]/.test(v) || v.startsWith('.')) {
    return 'null (the one .fix in the folder) or the file name of a .fix file in the game folder, no path';
  }
  if (ctx.files && !ctx.files.some((f) => f.toLowerCase() === v.toLowerCase())) return `a .fix file that exists in the game folder (found: ${ctx.files.filter((f) => /\.fix$/i.test(f)).join(', ') || 'none'})`;
  return null;
}

function vPlayer2(v) {
  if (v === null) return null;
  const want = `null or an object with the seven buttons ${BUTTONS.join(', ')} mapped to KeyboardEvent.code names`;
  if (!isObj(v)) return want;
  const keys = Object.keys(v);
  if (keys.length !== BUTTONS.length || !BUTTONS.every((b) => keys.includes(b))) return want;
  return BUTTONS.every((b) => KEY_CODES.has(v[b])) ? null : want;
}

function vTemplate({ zip }) {
  return (v) => {
    const want = `a file name template using only ${NAME_PLACEHOLDERS.map((p) => `{${p}}`).join(' ')}${zip ? ', ending in .zip' : ''}, no / or \\`;
    if (typeof v !== 'string' || v.trim() === '' || /[\\/]/.test(v)) return want;
    for (const m of v.matchAll(/\{([^{}]*)\}/g)) if (!NAME_PLACEHOLDERS.includes(m[1])) return want;
    if (/[{}]/.test(v.replace(/\{[^{}]*\}/g, ''))) return want;
    if (zip && !v.endsWith('.zip')) return want;
    return null;
  };
}

// targets is validated by the loader, which knows the rest of the schema; here only the shape.
function vTargets(v) {
  if (!isObj(v)) return 'an object of target name → overrides, e.g. { "appstore": { "shareUrl": "https://…" } }';
  for (const [name, over] of Object.entries(v)) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return `target names in kebab-case (got ${show(name)})`;
    if (!isObj(over)) return `each target to be an object of overrides (targets.${name} is ${show(over)})`;
  }
  return null;
}

// ---- the keys, in walk order ----

const k = (key, section, type, def, validate, description, help) =>
  Object.freeze({ key, section, type, default: def, validate, description, ...(help ? { help } : {}) });

const keymapButton = (b, code, label) =>
  k(`keymap.player1.${b}`, 'controls', 'key', code, vKey, `Player 1 ${label}.`);

const KEYS = Object.freeze([
  // identity
  k('title', 'identity', 'string|null', null, vTitle,
    'The game\'s display name: start screen, about screen, window title, the folder inside each desktop zip. null uses the ROM\'s file name.'),
  k('slug', 'identity', 'string|null', null, vSlug,
    'Kebab-case name for output files (`<slug>-html5.zip`). null derives it from the title.'),
  k('version', 'identity', 'string', '0.1.0', vVersion,
    'The game\'s version (semver). Goes into the desktop zip names and the about screen. The kit has its own version in package.json, and both show on the about screen.'),
  k('shareUrl', 'identity', 'string|null', 'https://<itch-user>.itch.io/<slug>', vUrl,
    'The game\'s public page, linked from the about screen and the README in every zip.'),
  // rom
  k('rom', 'rom', 'string|null', null, vRom,
    'The ROM\'s file name when the game folder holds more than one `.fix`. null means the folder\'s only `.fix`.'),
  // display
  k('display.aspect', 'display', 'enum', '3:2', vEnum('3:2', '16:9'),
    'Picture shape. "3:2" is square pixels (96 × 64 as drawn). "16:9" stretches the picture wide.'),
  k('display.scaling', 'display', 'enum', 'integer', vEnum('integer', 'fit'),
    '"integer" scales by whole multiples so every pixel is the same size. "fit" fills the window and may blur edges.'),
  k('display.background', 'display', 'string', '#000000', vColor,
    'Colour around the picture, as #rrggbb.'),
  // controls
  keymapButton('up', 'ArrowUp', 'D-pad up'),
  keymapButton('down', 'ArrowDown', 'D-pad down'),
  keymapButton('left', 'ArrowLeft', 'D-pad left'),
  keymapButton('right', 'ArrowRight', 'D-pad right'),
  keymapButton('a', 'KeyX', 'A button'),
  keymapButton('b', 'KeyZ', 'B button'),
  keymapButton('start', 'Enter', 'Start'),
  k('keymap.player2', 'controls', 'buttons|null', null, vPlayer2,
    'Player 2\'s seven buttons as an object like player1\'s, or null for one player (v1.1).',
    'Give a JSON object: {"up":"KeyW","down":"KeyS","left":"KeyA","right":"KeyD","a":"KeyK","b":"KeyJ","start":"Digit1"}. Type null or none for no second player.'),
  k('keymap.overlay', 'controls', 'key', 'KeyH', vHotkey, 'Hotkey that shows the controls overlay over the running game and pauses it; the same key or Escape closes it. Not an F key: on a Mac F1 and F2 are brightness keys unless fn is held.'),
  k('keymap.fullscreen', 'controls', 'key', 'KeyF', vHotkey, 'Hotkey for fullscreen. Not F11, which a desktop browser window keeps for its own fullscreen.'),
  k('keymap.about', 'controls', 'key', 'KeyI', vHotkey, 'Hotkey for the about screen; Escape closes it.'),
  k('keymap.pause', 'controls', 'key', 'KeyP', vHotkey, 'Hotkey that pauses and resumes.'),
  k('keymap.volume', 'controls', 'key', 'KeyM', vHotkey, 'Hotkey that steps the sound through full, half and off. The choice is remembered on the device.'),
  // features
  k('features.startScreen', 'features', 'boolean', true, vBool, 'Open on a start screen with the controller diagram. The click to start also unlocks audio.'),
  k('features.controlsOverlay', 'features', 'boolean', true, vBool, 'The in-game controls overlay on its hotkey.'),
  k('features.aboutScreen', 'features', 'boolean', true, vBool, 'The about screen: about text, privacy policy, licences, versions.'),
  k('features.pauseOnBlur', 'features', 'boolean', true, vBool, 'Pause when the window or tab loses focus.'),
  k('features.fullscreenButton', 'features', 'boolean', true, vBool, 'Show a fullscreen button.'),
  k('features.runtimeRemap', 'features', 'boolean', false, vBool, 'Let the player remap keys in the game, saved in localStorage (v1.1).'),
  k('features.saveStates', 'features', 'boolean', false, vBool, 'Save and load states with an export code (v1.1).'),
  k('features.gamepad', 'features', 'boolean', false, vBool, 'Gamepads through the browser Gamepad API (v1.1).'),
  k('features.touchControls', 'features', 'boolean', true, vBool, 'On-screen touch controls, shown by default on phones and tablets (browser only). Set false to turn them off.'),
  // shell: look and sound
  k('shell.theme', 'shell', 'enum', 'fixture', vEnum('fixture'),
    'The look of the start screen, overlay and about screen. "fixture" (blues on dark) is the only theme.'),
  k('shell.startPrompt', 'shell', 'string', 'Click or press any key to start', vPrompt,
    'The line under the controller on the start screen, at most 60 characters.'),
  k('shell.controllerDiagram', 'shell', 'boolean', true, vBool,
    'Draw the controller with the key names on the start screen and the controls overlay. false lists the keys as text only.'),
  k('shell.volume', 'shell', 'number', 1, vVolume,
    'Master gain on the emulator\'s sound, 0 to 8. 1 is the emulator as-is and the default; 0 is silent.'),
  // texts
  k('copyright', 'texts', 'string', 'Copyright <year>, <company>.', vString,
    'The copyright line on the about screen and in the README of every zip.'),
  k('contactEmail', 'texts', 'string', '<contact-email>', vEmail,
    'Where players reach the author. The privacy policy and the about screen use it. The placeholder loads but the doctor warns until it is replaced.'),
  k('privacyUrl', 'texts', 'string|null', null, vUrl,
    'A hosted copy of the privacy policy, if there is one. null shows the bundled privacy-policy.txt only.'),
  k('privacyUpdated', 'texts', 'string|null', null, vDate,
    'The date the privacy policy last changed, YYYY-MM-DD, shown with it.'),
  // desktop: fixed forever once a desktop build ships (conventions E4)
  k('desktop.scheme', 'desktop', 'string|null', null, vScheme,
    'The custom URL scheme the desktop app serves the game from (`<scheme>://app/index.html`); the save belongs to that origin. Lowercase letters only. null takes the slug\'s letters (`one-hundred-squares` → `onehundredsquares`). FIXED FOREVER after the first public desktop build.'),
  k('desktop.appName', 'desktop', 'string|null', null, vAppName,
    'The desktop app\'s name: the `.app` and `.exe`, the window title, the Dock and taskbar, and the data folder that holds the save (`~/Library/Application Support/<appName>` on a Mac, `%APPDATA%\\<appName>` on Windows). null uses the title. FIXED FOREVER after the first public desktop build.'),
  k('desktop.appId', 'desktop', 'string|null', null, vAppId,
    'The reverse-DNS id macOS and Windows know the app by (electron-builder\'s `appId`). null uses `io.itch.<slug>`. FIXED FOREVER after the first public desktop build.'),
  k('desktop.background', 'desktop', 'string|null', null, vNullColor,
    'The window\'s colour before the page paints, so it never flashes white. null uses `display.background`. Safe to change.'),
  // names
  k('names.itchZip', 'names', 'string', '{slug}-html5.zip', vTemplate({ zip: true }),
    'The itch.io upload, written to dist/itch-io/.'),
  k('names.desktopZip', 'names', 'string', '{slug}-{version}-{os}-{arch}.zip', vTemplate({ zip: true }),
    'Each desktop zip, written to dist/electron/. Keep {version}, {os} and {arch} so releases and platforms never overwrite each other.'),
  k('names.desktopFolder', 'names', 'string', '{title} {version} ({osName} {arch})', vTemplate({ zip: false }),
    'The one folder inside each desktop zip, so unzipping never spills files.'),
  // targets
  k('targets', 'targets', 'object', {}, vTargets,
    'Per-target overrides: { "<target>": { "<key>": value } }. `config get --target <name>` uses them (no build verb takes --target yet). An unknown target name is an error.',
    'Each override object uses the same nested shape as the file, for example { "appstore": { "shareUrl": "https://apps.apple.com/app/<app-id>" } }. Any key except targets can be overridden.'),
]);

const KEY_INDEX = Object.freeze(Object.fromEntries(KEYS.map((e) => [e.key, e])));

function schemaEntry(key) { return Object.hasOwn(KEY_INDEX, key) ? KEY_INDEX[key] : null; }

// The defaults as the nested object the file holds, keys in schema order.
function defaultsObject() {
  const out = {};
  for (const e of KEYS) {
    const parts = e.key.split('.');
    let o = out;
    for (const p of parts.slice(0, -1)) o = (o[p] ??= {});
    o[parts.at(-1)] = structuredClone(e.default);
  }
  return out;
}

// Checks across keys. Each: (flat config: key → value) → [{ key, message }].
const CROSS_CHECKS = Object.freeze([
  function keymapNoDuplicates(flat) {
    const seen = new Map();
    const out = [];
    const add = (key, code) => {
      if (typeof code !== 'string') return;
      if (seen.has(code)) out.push({ key, message: `${key} is ${show(code)}, already used by ${seen.get(code)}; expected every key in the key map to be different` });
      else seen.set(code, key);
    };
    for (const e of KEYS) if (e.type === 'key') add(e.key, flat[e.key]);
    const p2 = flat['keymap.player2'];
    if (isObj(p2)) for (const b of BUTTONS) add(`keymap.player2.${b}`, p2[b]);
    return out;
  },
]);
