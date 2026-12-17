/**
 * doctor.mjs — the doctor's checks as ordered data, a runner that never prints, and the plain-words report.
 *
 * `checks` is the ordered list (docs/prd.md § 8, items 1 to 8). Each entry:
 *   { id, level: 'error' | 'warn', section, describe, run(ctx) → { ok, message, detail?, level?, skipped? } }
 *   `level` is what a failing check counts as. A result may override it with its own `level` (a check
 *   that is an error for a bad value and a warning for a soft one). `detail` is an array of extra lines
 *   shown under a failing check. `skipped: true` (with ok: true) says the check had nothing to look at
 *   because an earlier check already failed (no game folder, no ROM): it is not counted as ok and never
 *   as a second error for the same cause.
 * `ctx` is plain data (gatherContext builds it from the disk; the tests build it by hand):
 *   cwd, root, node ('26.13.0'), nodeFloor ('20.11'), freeDiskBytes (number | null, measured on os.tmpdir(), which
 *   is freeDiskDir; gatherContext takes `freeDisk(dir) → bytes` so a test can inject it), depsMissing[], chromiumPath (Playwright's Chromium binary path | null when Playwright is not installed | undefined
 *   when not looked up) and chromiumFound (the file exists),
 *   game { dir, source } | null, gameError, listing | null, listingError (GameFolderError, its .problems),
 *   config (loadConfig's result) | null, configError, configRaw (parsed build-config.json) | null,
 *   kit (the kit manifest: its schema, rom module, emulator, command and extensions are what the checks read),
 *   romFile, romBytes, header (the kit's rom.readHeader result) | null, romError, supportedMappers[] (the kit's variants the
 *   emulator runs), boot { frames, threw, varied } | null (the headless boot, precomputed by gatherContext because an
 *   adapter may be asynchronous; a hand-built ctx supplies it),
 *   texts { privacy, about } each { file, text } | null, icon { file, bytes } | null,
 *   files [{ file, size }] (every file the build would ship), createAdapter() → adapter | Promise<adapter> (the headless boot).
 *
 * runDoctor(ctx, { only }) → { results, errors, warnings }
 *   results: every check in order as { id, section, level, status: 'ok' | 'warn' | 'error' | 'skip',
 *   describe, message, detail }; errors and warnings: the failing results of each level (use .length for
 *   the counts). A check that throws becomes an error result naming the exception, so the doctor itself
 *   never crashes on odd input. `only` is an optional array of section names. Prints nothing.
 * renderDoctor(ctx, outcome) → text for people, doctorJson(ctx, outcome) → object for --json.
 * gatherContext({ root, cwd, game, node, kit }) → Promise<ctx>, the one function here that reads files. It never
 *   throws for a problem with the user's folder: each failure lands in ctx as game/listing/config/rom error. It awaits
 *   kit.createAdapter() and runs the boot (runBoot) once, when a ROM and a variant the emulator runs exist.
 * doctorReport({ root, cwd, game, json, only, kit }) → Promise<{ code, text, outcome, ctx }>: gather, run, render.
 *   The `doctor run` verb and `build all` both use it, so they print the same thing.
 *
 * Boot check: the ROM runs headless for 120 frames at least (a throw is an error) and on to 240 frames
 * until a frame that is not one flat colour shows up (none by then is a warning). A game whose picture only starts to
 * change after frame 120 would be called blank by 120 frames alone, hence the longer look.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { resolveGameFolder, listGameFolder, gameLabel, GameFolderError } from './game-folder.mjs';
import { configFor, CONFIG_FILE } from './config.mjs';
import { extendSchema } from './base-schema.mjs';
import { resolveRawConfig, resolvePaths, CFG_FILE } from './kit-config.mjs';
import { importFromKit } from '../kit/kit-require.mjs';
import { resolveSampleDir } from './layout.mjs';
import { checkNameTemplates } from './names.mjs';
import { readImage } from './image.mjs';
import { gameLicenceRenames, kitFiles, licencePath } from './notices.mjs';
import { isOneColour } from './rom-check.mjs';
import { isSet } from '../shell/placeholder.mjs';

export {
  checks, SECTIONS, LIMITS, BOOT_FRAMES, BOOT_MAX_FRAMES, MIN_FREE_BYTES, runBoot,
  describeOf, runDoctor, renderDoctor, doctorJson, gatherContext, doctorReport, findPlaceholders, compareVersions,
};

const MB = 1024 * 1024;
const LIMITS = Object.freeze({ files: 1000, totalBytes: 500 * MB, fileBytes: 200 * MB, pathChars: 240 });
const MIN_FREE_BYTES = 2 * 1024 * MB;   // the Electron build is the big one
const BOOT_FRAMES = 120;
const BOOT_MAX_FRAMES = 240;
const ICON_SIZE = 1024;

// the features.* switches the kit's schema marks "(v1.1)": accepted, validated and read by nothing yet
// (a switch an older kit schema still tags "(v1.1)" but the shell now reads is listed in READ_FEATURES and never warned about: touchControls, since the touch pad)
const READ_FEATURES = Object.freeze(['touchControls']);
const v11Features = (kit) => kit.schema.KEYS.filter((e) => e.key.startsWith('features.') && /\(v1\.1\)/.test(e.description) && !READ_FEATURES.includes(e.key.slice('features.'.length))).map((e) => e.key.slice('features.'.length));

const SECTIONS = Object.freeze(['environment', 'game folder', 'rom', 'boot', 'config', 'texts', 'icon', 'pass-through']);

const isKitExample = (ctx) => path.resolve(ctx.game.dir) === path.resolve(resolveSampleDir(ctx.root));
const ok = (message, extra = {}) => ({ ok: true, message, ...extra });
const fail = (message, detail, extra = {}) => ({ ok: false, message, ...(detail?.length ? { detail } : {}), ...extra });
const skip = (why) => ({ ok: true, skipped: true, message: `skipped: ${why}` });
const variantLabel = (kit, n) => {
  const name = kit.rom.variantName(n);
  const plain = `${kit.rom.variantWord} ${n}`;
  return name === plain ? plain : `${plain} (${name})`;
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ---- small pure helpers

// '26.13.0' vs '20.11' → compares major, minor, patch as numbers; negative when a < b.
function compareVersions(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

// Template placeholders left in a text: <…> in angle brackets (it may run over several lines, like the
// template's "<## Haptics … >" blocks), "[Insert …]" and TODO. A web or mail link in angle brackets, an email
// address (<name@host>), an HTML tag and an HTML comment are not placeholders. Returns [{ line, text }];
// a block over several lines is one hit at its first line, shown as its first line plus " …".
// the HTML element names people use in text (section, center, …), so a real tag is not mistaken for a template
// placeholder; names a template would use for a slot (<title>, <date> …) are left out on purpose
const HTML_TAGS = new Set(['a', 'abbr', 'acronym', 'area', 'article', 'aside', 'audio', 'b', 'bdi', 'bdo', 'big', 'blockquote', 'br', 'button', 'canvas', 'caption', 'center', 'cite', 'code', 'col', 'colgroup', 'datalist', 'dd', 'del', 'details', 'dfn', 'dialog', 'div', 'dl', 'dt', 'em', 'embed', 'fieldset', 'figcaption', 'figure', 'font', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hgroup', 'hr', 'i', 'iframe', 'img', 'ins', 'kbd', 'legend', 'li', 'map', 'mark', 'menu', 'meter', 'nav', 'noscript', 'ol', 'optgroup', 'p', 'picture', 'pre', 'progress', 'q', 'rp', 'rt', 'ruby', 's', 'samp', 'section', 'small', 'span', 'strike', 'strong', 'sub', 'summary', 'sup', 'svg', 'table', 'tbody', 'td', 'textarea', 'tfoot', 'th', 'thead', 'tr', 'track', 'tt', 'u', 'ul', 'var', 'video', 'wbr']);
const MAX_BLOCK = 1500;
// licence file names people expect in capitals, so the capitals warning leaves them alone
const CONVENTIONAL = /^(licen[cs]e|copying)(\.(txt|md))?$/i;
function isMarkup(tag) {
  if (/^<(https?:\/\/|mailto:)/i.test(tag) || /^<!--/.test(tag)) return true;
  if (/^<[^\s<>@]+@[^\s<>@]+>$/.test(tag)) return true;
  const m = tag.match(/^<\/?([a-z][a-z0-9]*)(\s[^<>]*)?\/?>$/i);
  return Boolean(m && HTML_TAGS.has(m[1].toLowerCase()));
}

function findPlaceholders(text) {
  const src = String(text);
  const lineAt = (index) => src.slice(0, index).split(/\r?\n/).length;
  const found = [];
  for (const m of src.matchAll(/<[^<>\s][^<>]*>/g)) {
    if (m[0].length > MAX_BLOCK || isMarkup(m[0])) continue;
    const first = m[0].split(/\r?\n/)[0].trimEnd();
    found.push({ line: lineAt(m.index), text: first === m[0] ? m[0] : `${first} …` });
  }
  for (const m of src.matchAll(/\[Insert[^\]\r\n]*\]?/gi)) found.push({ line: lineAt(m.index), text: m[0] });
  for (const m of src.matchAll(/\bTODO\b/g)) found.push({ line: lineAt(m.index), text: m[0] });
  return found.sort((x, y) => x.line - y.line);
}

const problemsOf = (ctx) => ctx.configError?.problems ?? [];
const keyIs = (re) => (p) => re.test(p.key ?? '');
const SLUG_KEY = keyIs(/^slug$/);
const VERSION_KEY = keyIs(/^version$/);
const KEYMAP_KEY = keyIs(/^keymap(\.|$)/);
const NAMES_KEY = keyIs(/^names(\.|$)|^targets\.[^.]+\.names(\.|$)/);
const DESKTOP_KEY = keyIs(/^desktop(\.|$)|^targets\.[^.]+\.desktop(\.|$)/);
// the desktop keys fixed forever once a desktop build ships (electron.md E4); background is not one of them
const FIXED_DESKTOP_KEYS = Object.freeze(['scheme', 'appName', 'appId']);
const problemLines = (ps) => ps.map((p) => p.message);

function listingProblems(ctx, codes) {
  return (ctx.listingError?.problems ?? []).filter((p) => codes.includes(p.code));
}

// ---- the boot, run once (gatherContext) and read by the two checks that need it

// Boots romBytes in a fresh adapter from createAdapter() (which may return a promise, and so may adapter.load()) and runs it
// headless: at least BOOT_FRAMES frames, on to BOOT_MAX_FRAMES until a frame that is not one flat colour shows up.
// → { frames, threw: { frame, message } | null, varied }
async function runBoot({ createAdapter, romBytes, skipColumns = 0 }) {
  const out = { frames: 0, threw: null, varied: false };
  const adapter = await createAdapter();
  try {
    await adapter.load(romBytes);
  } catch (err) {
    out.threw = { frame: 0, message: err.message };
    return out;
  }
  const width = adapter.constants.width;
  while (out.frames < BOOT_MAX_FRAMES && !(out.frames >= BOOT_FRAMES && out.varied)) {
    try { adapter.frame(); } catch (err) {
      out.threw = { frame: out.frames + 1, message: err.message };
      return out;
    }
    out.frames++;
    adapter.audioSamples();
    if (!out.varied && !isOneColour(adapter.pixels(), width, skipColumns)) out.varied = true;
  }
  return out;
}

const bootRom = (ctx) => ctx.boot ?? { frames: 0, threw: { frame: 0, message: 'the boot was not run (ctx.boot is missing)' }, varied: false };
const canBoot = (ctx) => ctx.romBytes && ctx.header && (ctx.supportedMappers ?? []).includes(ctx.kit.rom.variantOf(ctx.header));

// ---- the checks, in order

const checks = Object.freeze([
  // 1. environment
  {
    id: 'node-version', level: 'error', section: 'environment',
    describe: 'Node is at or above the floor in package.json',
    run(ctx) {
      const floor = ctx.nodeFloor ?? '20.11';
      return compareVersions(ctx.node, floor) >= 0
        ? ok(`Node ${ctx.node} (the floor is ${floor})`)
        : fail(`Node ${ctx.node} is older than ${floor}, which this kit needs`, ['install a newer Node (https://nodejs.org) and run the command again']);
    },
  },
  {
    id: 'dev-deps', level: 'error', section: 'environment',
    describe: 'the dev dependencies are installed',
    run(ctx) {
      const missing = ctx.depsMissing ?? [];
      return missing.length === 0
        ? ok('dev dependencies are installed')
        : fail(`not installed: ${missing.join(', ')}`, ['run `npm install` in the project folder']);
    },
  },
  {
    id: 'playwright-chromium', level: 'warn', section: 'environment',
    describe: 'Playwright\'s Chromium is installed (the icon, the itch images and the browser tests draw with it)',
    run(ctx) {
      if (ctx.chromiumPath === undefined) return ok('not checked');
      if (ctx.chromiumPath === null) return fail('Playwright is not installed, so there is no Chromium to find', ['run `npm install`, then `npx playwright install chromium`']);
      return ctx.chromiumFound
        ? ok(`found ${ctx.chromiumPath}`)
        : fail(`not found at ${ctx.chromiumPath}: build icon and itch images stop without it (build single does not need it)`, ['run `npx playwright install chromium`']);
    },
  },
  {
    id: 'free-disk', level: 'error', section: 'environment',
    describe: 'enough free disk for a build (the desktop apps are the big part)',
    run(ctx) {
      if (ctx.freeDiskBytes == null) return ok('not checked (this Node cannot read the free space)');
      const gb = (ctx.freeDiskBytes / (1024 * MB)).toFixed(1);
      const where = ctx.freeDiskDir ? ` in ${ctx.freeDiskDir}` : '';
      return ctx.freeDiskBytes >= MIN_FREE_BYTES
        ? ok(`${gb} GB free${where}`)
        : fail(`${gb} GB free${where}, a build wants at least ${MIN_FREE_BYTES / (1024 * MB)} GB`, ['free some space, the desktop build unpacks Electron']);
    },
  },

  // 2. game folder
  {
    id: 'game-folder', level: 'error', section: 'game folder',
    describe: 'the game folder is found (--game, or paths.game: itch-io-kit/game/ by default)',
    run(ctx) {
      if (ctx.gameError || !ctx.game) return fail(ctx.gameError?.message ?? 'no game folder found');
      const how = { flag: 'from --game', game: ctx.listing?.rom ? 'game/ has a ROM' : 'game/', example: 'game/ has no ROM, using the example' }[ctx.game.source] ?? ctx.game.source;
      return ok(`${ctx.game.dir} (${how})`);
    },
  },
  {
    id: 'game-listing', level: 'error', section: 'game folder',
    describe: 'the folder is listed and its files sorted by role',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      const l = ctx.listing;
      if (!l) {
        const hint = ctx.game.source === 'game' ? [`put a ROM in ${gameLabel(ctx.game.dir)}, or pass --game <dir>`] : undefined;
        return fail(ctx.listingError?.message ?? 'the folder could not be listed', hint);
      }
      const picked = ['rom', 'config', 'privacy', 'about', 'icon', 'itchListing'].filter((r) => l[r]).length;
      return ok(`${plural(picked, 'file')} picked up, ${plural(l.passThrough.length, 'file')} ride along, ${plural(l.ignored.length, 'file')} ignored`);
    },
  },

  // 3. ROM
  {
    id: 'rom-count', level: 'error', section: 'rom',
    describe: 'exactly one ROM, or `rom` in itch-io-kit.cfg names it',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      const bad = listingProblems(ctx, ['no-rom', 'two-roms', 'rom-missing']);
      if (bad.length) {
        const extra = problemLines(bad.slice(1));
        if (bad[0].code === 'no-rom') extra.push(`put a ROM in ${gameLabel(ctx.game.dir)}, or pass --game <dir>`);
        return fail(bad[0].message, extra.length ? extra : undefined);
      }
      if (!ctx.listing?.rom) return skip('the folder was not listed');
      return ok(ctx.listing.rom);
    },
  },
  {
    id: 'rom-header', level: 'error', section: 'rom',
    describe: (ctx) => `the ROM is readable and has a valid ${ctx.kit.rom.headerName} header`,
    run(ctx) {
      if (!ctx.listing?.rom) return skip('no ROM picked');
      if (ctx.romError) return fail(ctx.romError.message);
      if (!ctx.header) return skip('the ROM was not read');
      const h = ctx.header;
      return ok(ctx.kit.rom.describeHeader(h));
    },
  },
  {
    id: 'rom-size', level: 'warn', section: 'rom',
    describe: 'the file is as long as the header says',
    run(ctx) {
      if (!ctx.header) return skip('no readable header');
      const w = ctx.header.warnings;
      return w.length === 0
        ? ok(`${ctx.header.fileSize} bytes, as the header says`)
        : fail(w[0], w.slice(1));
    },
  },
  {
    id: 'rom-mapper', level: 'error', section: 'rom',
    describe: (ctx) => `the ROM's ${ctx.kit.rom.variantWord} is one the emulator runs`,
    run(ctx) {
      if (!ctx.header) return skip('no readable header');
      const { kit } = ctx;
      const m = kit.rom.variantOf(ctx.header);
      const list = ctx.supportedMappers ?? [];
      return list.includes(m)
        ? ok(`${variantLabel(kit, m)} is supported`)
        : fail(`${variantLabel(kit, m)} is not one ${kit.emulator.name} runs, the game cannot play`, [`${kit.emulator.name} runs ${kit.rom.variantWord}s ${list.join(', ')}`]);
    },
  },

  // 4. boot
  {
    id: 'rom-boot', level: 'error', section: 'boot',
    describe: `the ROM runs ${BOOT_FRAMES} frames headless without the emulator throwing`,
    run(ctx) {
      if (!canBoot(ctx)) return skip('no ROM the emulator can run');
      const b = bootRom(ctx);
      return b.threw
        ? fail(b.threw.frame === 0 ? `the emulator refused the ROM: ${b.threw.message}` : `the emulator stopped on frame ${b.threw.frame}: ${b.threw.message}`)
        : ok(`ran ${b.frames} frames with no emulator error`);
    },
  },
  {
    id: 'rom-picture', level: 'warn', section: 'boot',
    describe: `the screen is not one flat colour in the first ${BOOT_MAX_FRAMES} frames`,
    run(ctx) {
      if (!canBoot(ctx)) return skip('no ROM the emulator can run');
      const b = bootRom(ctx);
      if (b.threw) return skip('the boot failed (see rom-boot)');
      return b.varied
        ? ok('the picture changes')
        : fail(`every one of the first ${b.frames} frames is one flat colour`, ['the ROM ran but drew nothing visible yet; run `npm run check-rom` to see later frames']);
    },
  },

  // 5. config
  {
    id: 'config-valid', level: 'error', section: 'config',
    describe: 'itch-io-kit.cfg parses, every key is known, every value is valid',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      if (!ctx.configError) return ok(ctx.config?.exists ? `${CONFIG_FILE} is valid` : `no ${CONFIG_FILE}, so every setting uses its default`);
      const rest = problemsOf(ctx).filter((p) => !(SLUG_KEY(p) || VERSION_KEY(p) || KEYMAP_KEY(p) || NAMES_KEY(p) || DESKTOP_KEY(p)));
      if (problemsOf(ctx).length === 0) return fail(ctx.configError.message);
      if (rest.length === 0) return ok('every other key is valid');
      return fail(rest[0].message, problemLines(rest.slice(1)));
    },
  },
  {
    id: 'config-slug', level: 'error', section: 'config',
    describe: 'the slug is kebab-case',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      const bad = problemsOf(ctx).filter(SLUG_KEY);
      if (bad.length) return fail(bad[0].message);
      if (!ctx.config) return ctx.configError && problemsOf(ctx).length === 0 ? skip('the config did not parse') : ok('slug is valid');
      return ctx.config.config.slug ? ok(ctx.config.config.slug) : skip('no slug yet (no title, and no single ROM to name it after)');
    },
  },
  {
    id: 'config-version', level: 'error', section: 'config',
    describe: 'the game version is semver',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      const bad = problemsOf(ctx).filter(VERSION_KEY);
      if (bad.length) return fail(bad[0].message);
      if (!ctx.config) return ctx.configError && problemsOf(ctx).length === 0 ? skip('the config did not parse') : ok('version is valid');
      return ok(`game ${ctx.config.gameVersion}, kit ${ctx.config.harnessVersion}`);
    },
  },
  {
    id: 'config-keymap', level: 'error', section: 'config',
    describe: 'the key map is complete and no key is used twice',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      if (ctx.configError && problemsOf(ctx).length === 0) return skip('the config did not parse');
      const bad = problemsOf(ctx).filter(KEYMAP_KEY);
      // the loader skips cross-key checks while another key is bad, so ask for the clashes directly
      const seen = new Set(bad.map((p) => p.message));
      if (ctx.configRaw) for (const p of configFor(ctx.kit).crossProblems(ctx.configRaw)) if (!seen.has(p.message)) { seen.add(p.message); bad.push(p); }
      return bad.length === 0
        ? ok(`all ${ctx.kit.schema.BUTTONS.length} buttons and the four hotkeys are mapped, none to the same key`)
        : fail(bad[0].message, problemLines(bad.slice(1)));
    },
  },
  {
    id: 'config-names', level: 'warn', section: 'config',
    describe: 'the desktop name templates keep {version}, {os} and {arch}',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      if (ctx.configError && problemsOf(ctx).length === 0) return skip('the config did not parse');
      const bad = problemsOf(ctx).filter(NAMES_KEY);
      if (bad.length) return fail(bad[0].message, problemLines(bad.slice(1)), { level: 'error' });
      if (!ctx.config) return ok('name templates are valid');
      const warns = checkNameTemplates(ctx.config.config.names);
      return warns.length === 0
        ? ok('the name templates keep {version}')
        : fail(warns[0].message, problemLines(warns.slice(1)));
    },
  },

  {
    id: 'config-desktop', level: 'warn', section: 'config',
    describe: 'the desktop app\'s scheme, name and appId are set (fixed forever once a desktop build ships)',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      if (ctx.configError && problemsOf(ctx).length === 0) return skip('the config did not parse');
      const bad = problemsOf(ctx).filter(DESKTOP_KEY);
      if (bad.length) return fail(bad[0].message, problemLines(bad.slice(1)), { level: 'error' });
      if (!ctx.config) return ok('desktop keys are valid');
      const raw = ctx.configRaw?.desktop ?? {};
      const unset = FIXED_DESKTOP_KEYS.filter((k) => raw[k] === undefined || raw[k] === null);
      const d = ctx.config?.config?.desktop ?? {};
      const now = (k) => `desktop.${k} is ${d[k] === undefined ? 'not derived yet' : JSON.stringify(d[k])}`;
      if (unset.length === 0) return ok(`${d.scheme}://app, "${d.appName}", ${d.appId}`);
      return fail(`${unset.map((k) => `desktop.${k}`).join(', ')} ${unset.length === 1 ? 'is' : 'are'} left to the default: set ${unset.length === 1 ? 'it' : 'them'} before the first desktop release, ${unset.length === 1 ? 'it' : 'they'} can never change after (the save lives behind ${unset.length === 1 ? 'it' : 'them'})`,
        [...unset.map(now), `${ctx.kit.command} config set desktop.<key>=<value> writes the value you want to keep (the current one is fine)`]);
    },
  },

  {
    id: 'config-features', level: 'warn', section: 'config',
    describe: 'no feature switch that nothing reads yet (the v1.1 ones) is turned on',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      if (!ctx.config) return skip('the config did not load');
      const on = v11Features(ctx.kit).filter((k) => ctx.config.config?.features?.[k] === true);
      return on.length === 0
        ? ok('no v1.1 feature switch is on')
        : fail(`${on.map((k) => `features.${k}`).join(', ')} ${on.length === 1 ? 'is' : 'are'} on, and nothing in this version reads ${on.length === 1 ? 'it' : 'them'}: the game will behave as if ${on.length === 1 ? 'it were' : 'they were'} off`,
          [`${ctx.kit.command} config set ${on.map((k) => `features.${k}=false`).join(' ')} turns ${on.length === 1 ? 'it' : 'them'} off (the switches are reserved for v1.1)`]);
    },
  },

  {
    id: 'config-legacy-file', level: 'warn', section: 'config',
    describe: `the settings come from ${CFG_FILE}, not the old ${CONFIG_FILE}`,
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      if (isKitExample(ctx)) return ok('the kit\'s own example folder, not a project of yours');
      const legacy = ctx.config?.legacyFile ?? ctx.legacyFile;
      return legacy
        ? fail(`the settings are read from the old ${CONFIG_FILE} (${legacy}); ${CFG_FILE} replaces it`, [`move the settings into ${CFG_FILE} at the project root (${ctx.kit.command} config set <key>=<value> writes it), then remove ${CONFIG_FILE}; until then the build still reads it`])
        : ok(ctx.config?.exists ? `${CFG_FILE} is the settings file` : `no ${CFG_FILE}, so every setting uses its default`);
    },
  },
  {
    id: 'paths-legacy-layout', level: 'warn', section: 'config',
    describe: 'the game is in paths.game, not the old game/ folder at the project root',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      if (isKitExample(ctx)) return ok('the kit\'s own example folder, not a project of yours');
      return ctx.game.legacy
        ? fail(`the game is in ${ctx.game.dir}, the old layout; the kit now looks in ${ctx.paths?.game} first and writes builds under ${ctx.paths?.dist}`, [`move the game folder to ${ctx.paths?.game}, or point paths.game at it: ${ctx.kit.command} config set paths.game=./game`])
        : ok('the game folder is where paths.game says');
    },
  },

  // 6. texts
  {
    id: 'privacy-policy', level: 'warn', section: 'texts',
    describe: 'a privacy policy is in the game folder (privacy-policy.txt or .md)',
    run(ctx) {
      if (!ctx.listing) return skip('the folder was not listed');
      const two = listingProblems(ctx, ['two-privacy']);
      if (two.length) return fail(two[0].message, undefined, { level: 'error' });
      return ctx.listing.privacy
        ? ok(ctx.listing.privacy)
        : fail('no privacy-policy.txt or privacy-policy.md; the about screen and the zips will have no policy to show', [`${ctx.kit.command} init writes a starter privacy-policy.txt, or write your own in the game folder`]);
    },
  },
  {
    id: 'about-text', level: 'warn', section: 'texts',
    describe: 'an about text is in the game folder (about.md)',
    run(ctx) {
      if (!ctx.listing) return skip('the folder was not listed');
      return ctx.listing.about ? ok(ctx.listing.about) : fail('no about.md; the about screen will show only the title, version and licences');
    },
  },
  {
    id: 'itch-listing', level: 'warn', section: 'texts',
    describe: "the game has its own itch page text (itch-listing.md) with no template placeholders left in it",
    run(ctx) {
      if (!ctx.listing) return skip('the folder was not listed');
      if (!ctx.listing.itchListing) return fail(`no itch-listing.md; ${ctx.kit.command} itch listing --init writes a first draft from the config (the itch zip does not need it, the itch page does)`);
      const text = ctx.texts?.itchListing;
      if (!text) return fail(`${ctx.listing.itchListing} could not be read`);
      const left = findPlaceholders(text.text);
      return left.length === 0
        ? ok(`${text.file} has no placeholders left`)
        : fail(`${plural(left.length, 'placeholder')} left in ${text.file}`, left.slice(0, 10).map((h) => `${text.file} line ${h.line}: ${h.text}`));
    },
  },
  {
    id: 'title-set', level: 'warn', section: 'texts',
    describe: 'the game has a real title',
    run(ctx) {
      if (!ctx.config) return skip('no valid config');
      const v = ctx.config.config.title;
      return isSet(v)
        ? ok(v)
        : fail(v ? `title is still the placeholder ${v}` : 'title is not set; the build is named after it and refuses a placeholder', [`set it: ${ctx.kit.command} config set title="Your Game"`]);
    },
  },
  {
    id: 'contact-email', level: 'warn', section: 'texts',
    describe: 'a contact email is set',
    run(ctx) {
      if (!ctx.config) return skip('no valid config');
      const v = ctx.config.config.contactEmail;
      return isSet(v)
        ? ok(v)
        : fail(v ? `contactEmail is still the placeholder ${v}` : 'contactEmail is not set; the about screen and the README leave the contact line out', [`set it: ${ctx.kit.command} config set contactEmail=you@example.com`]);
    },
  },
  {
    id: 'copyright-set', level: 'warn', section: 'texts',
    describe: 'a copyright line is set',
    run(ctx) {
      if (!ctx.config) return skip('no valid config');
      const v = ctx.config.config.copyright;
      return isSet(v)
        ? ok(v)
        : fail(v ? `copyright is still the placeholder ${v}` : 'copyright is not set; the about screen and the README leave the copyright line out', [`set it: ${ctx.kit.command} config set copyright="Copyright 2026, Your Name"`]);
    },
  },
  {
    id: 'share-url-set', level: 'warn', section: 'texts',
    describe: 'the game\'s page address (shareUrl) is set',
    run(ctx) {
      if (!ctx.config) return skip('no valid config');
      if (isKitExample(ctx)) return ok('the kit\'s own example folder, which has no page of its own');
      const v = ctx.config.config.shareUrl;
      return isSet(v)
        ? ok(v)
        : fail(v ? `shareUrl is still the placeholder ${v}` : 'shareUrl is not set; the about screen and the README leave the "Game page" line out', [`set it once the page exists: ${ctx.kit.command} config set shareUrl=https://your-name.itch.io/your-game`]);
    },
  },
  {
    id: 'text-placeholders', level: 'warn', section: 'texts',
    describe: 'no template placeholders (<…>, [Insert, TODO) left in the privacy policy or about text',
    run(ctx) {
      const files = [ctx.texts?.privacy, ctx.texts?.about].filter(Boolean);
      if (files.length === 0) return ok('no texts to scan');
      const detail = [];
      for (const f of files) for (const h of findPlaceholders(f.text)) detail.push(`${f.file} line ${h.line}: ${h.text}`);
      return detail.length === 0
        ? ok(`${files.map((f) => f.file).join(' and ')} have no placeholders left`)
        : fail(`${plural(detail.length, 'placeholder')} left in the texts`, detail);
    },
  },

  // 7. icon
  {
    id: 'icon-present', level: 'warn', section: 'icon',
    describe: 'an icon is in the game folder (icon.png or icon.svg)',
    run(ctx) {
      if (!ctx.listing) return skip('the folder was not listed');
      const two = listingProblems(ctx, ['two-icon']);
      if (two.length) return fail(two[0].message, undefined, { level: 'error' });
      return ctx.listing.icon
        ? ok(ctx.listing.icon)
        : fail('no icon.png or icon.svg; the build falls back to the kit\'s own icon', [`a ${ICON_SIZE} × ${ICON_SIZE} PNG, or an SVG, named icon.png or icon.svg`]);
    },
  },
  {
    id: 'icon-format', level: 'warn', section: 'icon',
    describe: `the icon is a ${ICON_SIZE} × ${ICON_SIZE} PNG or an SVG`,
    run(ctx) {
      if (!ctx.icon) return skip('no icon');
      const info = readImage(ctx.icon.file, ctx.icon.bytes);
      if (info.kind === null) return fail(`${ctx.icon.file}: ${info.problem}; the build falls back to the kit's own icon`);
      if (info.kind === 'svg') return ok(`${ctx.icon.file} is an SVG`);
      return info.width === ICON_SIZE && info.height === ICON_SIZE
        ? ok(`${ctx.icon.file} is ${info.width} × ${info.height}`)
        : fail(`${ctx.icon.file} is ${info.width} × ${info.height}, it should be ${ICON_SIZE} × ${ICON_SIZE}; the build falls back to the kit's own icon`);
    },
  },

  // 8. pass-through files
  {
    id: 'passthrough-reserved', level: 'error', section: 'pass-through',
    describe: 'no file uses a name the build writes itself (README.txt, index.html, NOTICE.txt, OFL.txt, …)',
    run(ctx) {
      if (!ctx.game) return skip('no game folder');
      const bad = listingProblems(ctx, ['reserved']).map((p) => p.message);
      // a game licence is shipped as LICENSE.game.txt (or .md); a file already called that would be dropped
      const names = new Set((ctx.listing?.passThrough ?? []).map((f) => f.toLowerCase()));
      for (const r of gameLicenceRenames(ctx.listing?.passThrough)) {
        if (names.has(r.to.toLowerCase())) bad.push(`${r.from} and ${r.to} are both here, and the build ships ${r.from} as ${r.to}; rename or remove one`);
      }
      return bad.length === 0 ? ok('no reserved names') : fail(bad[0], bad.slice(1));
    },
  },
  {
    id: 'passthrough-limits', level: 'error', section: 'pass-through',
    describe: "the files are inside itch's limits (1,000 files, 500 MB, 200 MB each, 240-character paths)",
    run(ctx) {
      if (!ctx.listing) return skip('the folder was not listed');
      const files = ctx.files ?? [];
      const total = files.reduce((n, f) => n + f.size, 0);
      const problems = [];
      if (files.length > LIMITS.files) problems.push(`${files.length} files, itch allows ${LIMITS.files}`);
      if (total > LIMITS.totalBytes) problems.push(`${(total / MB).toFixed(0)} MB in all, itch allows ${LIMITS.totalBytes / MB} MB extracted`);
      for (const f of files) {
        if (f.size > LIMITS.fileBytes) problems.push(`${f.file} is ${(f.size / MB).toFixed(0)} MB, itch allows ${LIMITS.fileBytes / MB} MB per file`);
        if (f.file.length > LIMITS.pathChars) problems.push(`${f.file.slice(0, 40)}… has a ${f.file.length}-character path, itch allows ${LIMITS.pathChars}`);
      }
      return problems.length === 0
        ? ok(`${plural(files.length, 'file')}, ${(total / MB).toFixed(1)} MB`)
        : fail(problems[0], problems.slice(1, 11));
    },
  },
  {
    id: 'passthrough-names', level: 'warn', section: 'pass-through',
    describe: 'pass-through file names are lowercase ASCII without spaces (recommended)',
    run(ctx) {
      if (!ctx.listing) return skip('the folder was not listed');
      const odd = ctx.listing.passThrough.filter((f) => !/^[a-z0-9._/-]+$/.test(f) && !CONVENTIONAL.test(f));
      return odd.length === 0
        ? ok('names are lowercase ASCII')
        : fail(`${plural(odd.length, 'name')} with capitals, spaces or non-ASCII characters (they work, but links to them break easily)`, odd.slice(0, 10));
    },
  },
]);

// ---- the runner

// a check's description: a string, or a function of the context for the ones that name the kit's console words
const describeOf = (check, ctx) => (typeof check.describe === 'function' ? check.describe(ctx) : check.describe);

function runDoctor(ctx, { only = null } = {}) {
  const results = [];
  for (const check of checks) {
    if (only && !only.includes(check.section)) continue;
    let r;
    try {
      r = check.run(ctx);
    } catch (err) {
      r = fail(`the check itself failed: ${err.message}`, undefined, { level: 'error' });
    }
    const level = r.level ?? check.level;
    results.push({
      id: check.id, section: check.section, level, describe: describeOf(check, ctx),
      status: r.skipped ? 'skip' : r.ok ? 'ok' : level,
      message: r.message, detail: r.detail ?? [],
    });
  }
  return {
    results,
    errors: results.filter((r) => r.status === 'error'),
    warnings: results.filter((r) => r.status === 'warn'),
  };
}

// ---- the report

const MARK = { ok: 'ok ✓', warn: 'warn !', error: 'error ✗', skip: 'skip -' };
const sourceText = (ctx) => ({ flag: '--game', game: 'game/', example: `example/, because game/ has no ${ctx.kit.romExtensions.join(' or ')} file` })[ctx.game.source] ?? ctx.game.source;

function renderDoctor(ctx, outcome) {
  const lines = [];
  for (const r of outcome.results) {
    lines.push(`${MARK[r.status].padEnd(7)}  ${r.id.padEnd(21)} ${r.message}`);
    if (r.status === 'warn' || r.status === 'error') for (const d of r.detail) lines.push(`${' '.repeat(31)}${d}`);
  }
  const l = ctx.listing;
  if (ctx.game && l) {
    const rel = ctx.cwd ? path.relative(ctx.cwd, ctx.game.dir) : '';
    const shown = rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : ctx.game.dir;
    lines.push('', `Game folder: ${shown} (${sourceText(ctx)})`);
    lines.push('  picked up:');
    for (const role of ['rom', 'config', 'privacy', 'about', 'icon', 'itchListing']) lines.push(`    ${role.padEnd(12)}${l[role] ?? '(none)'}`);
    const names = l.passThrough.slice(0, 8).join(', ') + (l.passThrough.length > 8 ? `, and ${l.passThrough.length - 8} more` : '');
    lines.push(`  rides along (${l.passThrough.length}): ${l.passThrough.length ? names : 'nothing'}`);
    if (l.ignored.length) lines.push(`  ignored (${l.ignored.length}): ${l.ignored.slice(0, 8).map((i) => `${i.file} (${i.reason})`).join(', ')}${l.ignored.length > 8 ? ', …' : ''}`);
  }
  const n = (s) => outcome.results.filter((r) => r.status === s).length;
  const skipped = n('skip') ? `, ${n('skip')} skipped` : '';
  lines.push('', `${n('ok')} ok, ${plural(outcome.warnings.length, 'warning')}, ${plural(outcome.errors.length, 'error')}${skipped}. ${
    outcome.errors.length ? 'Fix the errors before building.' : outcome.warnings.length ? 'No errors; the warnings do not stop a build.' : 'All clear.'}`);
  return `${lines.join('\n')}\n`;
}

function doctorJson(ctx, outcome) {
  const n = (s) => outcome.results.filter((r) => r.status === s).length;
  return {
    game: ctx.game ? { dir: ctx.game.dir, source: ctx.game.source } : null,
    listing: ctx.listing ?? null,
    results: outcome.results.map(({ id, section, level, status, message, detail }) => ({ id, section, level, status, message, detail })),
    summary: { ok: n('ok'), warn: n('warn'), error: n('error'), skip: n('skip') },
  };
}

// ---- the context, read from the disk

// Free bytes on the disk holding `dir`, or null when this Node cannot say.
function freeBytes(dir) {
  try {
    const s = fs.statfsSync(dir);
    return Number(s.bavail) * Number(s.bsize);
  } catch { return null; }
}

function readPackage(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); } catch { return {}; }
}

function canResolveFrom(roots, name) {
  for (const dir of roots) {
    if (!dir) continue;
    if (fs.existsSync(path.join(dir, 'node_modules', name, 'package.json'))) return true;
    const req = createRequire(path.join(dir, 'package.json'));
    try { req.resolve(`${name}/package.json`); return true; } catch { /* package.json may not be exported */ }
    try { req.resolve(name); return true; } catch { /* not resolvable from this root */ }
  }
  return false;
}

function missingDevDeps(root, pkg, projectRoot = root) {
  const external = path.resolve(projectRoot) !== path.resolve(root);
  const searchRoots = external ? [projectRoot, root] : [root];
  const wanted = [];
  for (const [name, spec] of Object.entries(pkg.dependencies ?? {})) wanted.push([name, spec]);
  if (external) {
    // In an external ROM repo, check required peerDependencies too, but never the kit's own devDependencies
    for (const [name, spec] of Object.entries(pkg.peerDependencies ?? {})) {
      if (!pkg.peerDependenciesMeta?.[name]?.optional) wanted.push([name, spec]);
    }
  } else {
    for (const [name, spec] of Object.entries(pkg.devDependencies ?? {})) wanted.push([name, spec]);
  }
  const seen = new Set();
  const missing = [];
  // `file:` dependencies are the author's own tooling links, not something a build needs
  for (const [name, spec] of wanted) {
    if (seen.has(name)) continue;
    seen.add(name);
    if (String(spec).startsWith('file:')) continue;
    if (!canResolveFrom(searchRoots, name)) missing.push(name);
  }
  return missing;
}

// where Playwright keeps the Chromium for the @playwright/test this project pins; null when Playwright itself is missing
async function findChromium(root, kit, { projectRoot = root } = {}) {
  try {
    const { chromium } = await importFromKit({ ...kit, root }, '@playwright/test', { projectRoot });
    const exe = chromium.executablePath();
    return { chromiumPath: exe || null, chromiumFound: Boolean(exe) && fs.existsSync(exe) };
  } catch { return { chromiumPath: null, chromiumFound: false }; }
}

function readText(dir, file) {
  if (!file) return null;
  try { return { file, text: fs.readFileSync(path.join(dir, file), 'utf8') }; } catch { return null; }
}

async function gatherContext({ root, projectRoot = root, cwd = process.cwd(), game = null, node = process.versions.node, kit, createAdapter = kit.createAdapter, freeDisk = freeBytes, chromium = findChromium } = {}) {
  const pkg = readPackage(root);
  // build scratch goes to os.tmpdir(), so that is the disk that has to have room (the project folder may be a share)
  let scratchDir = os.tmpdir();   // source-audit: allow (measures the free disk where scratch goes; nothing is written here)
  try { scratchDir = fs.realpathSync(scratchDir); } catch { /* keep the unresolved path */ }
  const ctx = {
    cwd, root, projectRoot, node,
    nodeFloor: String(pkg.engines?.node ?? '>=20.11').replace(/^[^\d]*/, ''),
    freeDiskBytes: freeDisk(scratchDir), freeDiskDir: scratchDir,
    depsMissing: missingDevDeps(root, pkg, projectRoot),
    ...(await chromium(root, kit, { projectRoot })),
    game: null, gameError: null, listing: null, listingError: null,
    config: null, configError: null, configRaw: null, paths: null, legacyFile: null,
    romFile: null, romBytes: null, header: null, romError: null,
    kit, boot: null,
    supportedMappers: kit.rom.supportedVariants(),
    texts: { privacy: null, about: null, itchListing: null }, icon: null, files: [],
    createAdapter,
  };
  ctx.paths = resolvePaths({ projectRoot });
  try {
    const r = resolveRawConfig({ projectRoot, schema: extendSchema(kit.schema), kitDefaults: kit.configDefaults, legacyFiles: [path.join(projectRoot, CONFIG_FILE)] });
    ctx.paths = resolvePaths({ projectRoot, raw: r.raw });
    ctx.legacyFile = r.legacyFile;
  } catch (err) {
    if (err?.name !== 'ConfigError') throw err;
    ctx.configError = err;   // a bad itch-io-kit.cfg, or both it and build-config.json: reported by config-valid
  }
  try {
    ctx.game = resolveGameFolder({ cwd, root, projectRoot, game, kit, paths: ctx.paths });
  } catch (err) {
    if (!(err instanceof GameFolderError)) throw err;
    ctx.gameError = err;
    return ctx;
  }
  const dir = ctx.game.dir;
  try {
    ctx.listing = listGameFolder(dir, { kit });
  } catch (err) {
    if (!(err instanceof GameFolderError)) throw err;
    ctx.listingError = err;
    ctx.listing = err.listing ?? null;
  }
  try { ctx.configRaw = JSON.parse(fs.readFileSync(path.join(dir, CONFIG_FILE), 'utf8')); } catch { ctx.configRaw = null; }
  try {
    ctx.config = configFor(kit).loadConfig(dir, { harnessRoot: root, projectRoot });
  } catch (err) {
    if (err?.name !== 'ConfigError') throw err;
    ctx.configError = err;
  }
  const l = ctx.listing;
  if (l?.rom) {
    ctx.romFile = l.rom;
    try {
      ctx.romBytes = new Uint8Array(fs.readFileSync(path.join(dir, l.rom)));
      ctx.header = kit.rom.readHeader(ctx.romBytes);
    } catch (err) {
      ctx.romError = err;
    }
  }
  if (ctx.romBytes && ctx.header && ctx.supportedMappers.includes(kit.rom.variantOf(ctx.header))) {
    try { ctx.boot = await runBoot({ createAdapter, romBytes: ctx.romBytes, skipColumns: kit.romCheck.skipColumns }); } catch (err) { ctx.boot = { frames: 0, threw: { frame: 0, message: err.message }, varied: false }; }
  }
  if (l) {
    ctx.texts = { privacy: readText(dir, l.privacy), about: readText(dir, l.about), itchListing: readText(dir, l.itchListing) };
    if (l.icon) {
      try { ctx.icon = { file: l.icon, bytes: new Uint8Array(fs.readFileSync(path.join(dir, l.icon))) }; } catch { ctx.icon = null; }
    }
    // what the itch zip holds, the same list itch-zip.mjs counts: index.html (the single file, about the size of the
    // ROM plus the shell, so the ROM's size stands in), README.txt, the kit's licence files, the privacy text and the
    // pass-through files (the game's own licence among them, renamed in the zip)
    const rom = (() => { try { return fs.statSync(path.join(dir, l.rom)).size; } catch { return 0; } })();
    ctx.files.push({ file: 'index.html', size: rom }, { file: 'README.txt', size: 0 });
    for (const f of kitFiles(kit)) {
      try { ctx.files.push({ file: licencePath(f.name), size: fs.statSync(f.abs ?? path.join(root, f.file)).size }); } catch { ctx.files.push({ file: licencePath(f.name), size: 0 }); }
    }
    for (const file of [l.privacy, ...l.passThrough].filter(Boolean)) {
      try { ctx.files.push({ file, size: fs.statSync(path.join(dir, file)).size }); } catch { /* vanished while we looked */ }
    }
  }
  return ctx;
}

async function doctorReport({ root, projectRoot = root, cwd = process.cwd(), game = null, json = false, only = null, node, createAdapter, freeDisk, chromium, kit } = {}) {
  const ctx = await gatherContext({ root, projectRoot, cwd, game, kit, ...(node ? { node } : {}), ...(createAdapter ? { createAdapter } : {}), ...(freeDisk ? { freeDisk } : {}), ...(chromium ? { chromium } : {}) });
  const outcome = runDoctor(ctx, { only });
  const text = json ? `${JSON.stringify(doctorJson(ctx, outcome), null, 2)}\n` : renderDoctor(ctx, outcome);
  return { code: outcome.errors.length ? 1 : 0, text, outcome, ctx };
}
