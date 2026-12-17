/**
 * notices.mjs — the one place that decides the README.txt text and the licence files of every zip (L11).
 *
 * buildNotices({ root, gameDir, listing, config, harnessVersion, target, os, arch, builtOn, aiStatement, kit })
 *   → { readme, notices, licenceFiles, passThrough, collisions }
 *   root            the kit's project root (LICENSE, NOTICE, the vendored emulator's licence); the SDK's NOTICE and the
 *                   font licence come from the SDK folder
 *   kit             the kit manifest: the emulator, the pad and buttons for the controls text, the repo URL, the sentences
 *   gameDir         the game folder (absolute); listing is listGameFolder's result for it
 *   config          the resolved config object (loadConfig(...).config); harnessVersion the kit's version
 *   target          'itch' (the HTML5 zip) or 'electron' (one desktop zip: `os` 'mac' | 'win' and `arch` too)
 *   builtOn         optional 'YYYY-MM-DD'; the README carries a build date only when it is given, so a build
 *                   that passes nothing is byte-identical on a second run (L5)
 *   aiStatement     the paragraph for the "How this was made" section; when omitted it is the statement in
 *                   kit paragraph + the game's own from its itch-listing.md (shell-texts.mjs readAiStatement)
 *   readme          the README.txt text for that zip (\n line ends, the template's wording)
 *   notices         the NOTICES block alone (version to credits), the part both targets share
 *   licenceFiles    [{ name, zipPath, source, owner }] in zip order (`zipPath` is `licenses/<name>`: every licence file ships in that subfolder, never loose in the root): LICENSE.txt, NOTICE.txt, NOTICE.console-kit.txt (the SDK's),
 *                   the emulator's licence (kit.emulator.licenceName), OFL.txt,
 *                   then the game's own licence renamed LICENSE.game.<ext>, then for electron ELECTRON_ONLY_FILES.
 *                   `source` is an absolute path (null for Electron's own, whose bytes the staging step takes from
 *                   the Electron release zip's `fromDist` file); `owner` is 'kit' | 'game' | 'electron'; Electron's
 *                   entries also carry `insideApp` (true on Windows: their `licenses/` folder is inside the app folder next to the exe, not next to the README).
 *   config.credits.{kit,emulator,claude} (default true) hide credit TEXT only, in the README: `kit` the kit's licenceSentence (which
 *   names the kit and the emulator together), `emulator` the emulator's name when `kit` is also off, `claude` the "How this was made"
 *   section. Unset or <placeholder> copyright, shareUrl, contactEmail and privacyUrl are left out. licenceFiles is never gated.
 *   The electron README names the app by desktop.appName (the .app / .exe), the title everywhere else.
 *   passThrough     [{ name, source }] every other file of the game folder, riding along at its own name
 *                   (the game's licence is not here: it is in licenceFiles under its new name)
 *   collisions      [] normally; a pass-through name that equals a name the build writes (the doctor refuses these
 *                   earlier, this is the second wall)
 * The licence collision rule: a game's own `LICENSE`, `LICENCE` or `COPYING` (bare, .txt or .md) would land beside the
 * kit's LICENSE.txt, so it never keeps its name. It is renamed `LICENSE.game.txt` (or `.md`); with several such files
 * each becomes `LICENSE.game.<its own name, lower-cased>` (ending .txt or .md). Names the build writes (`buildNames(kit)`)
 * are refused by the doctor in the game folder.
 *
 * The licence data (names, versions, texts) comes from shell-texts.mjs, the same list the about screen shows.
 * Pure apart from reading files; writes nothing, prints nothing.
 */
import path from 'node:path';
import { collectTexts, gameLicenceFiles, FONT_NAME } from './shell-texts.mjs';
import { hotkeyList, keyLabel } from '../shell/screens/markup.mjs';
import { sdkPath, FONT_LICENCE } from './layout.mjs';
import { isSet } from '../shell/placeholder.mjs';

export { TARGETS, kitFiles, ELECTRON_ONLY_FILES, buildNames, buildNotices, gameLicenceRenames, controlsLines, SDK_NOTICE_NAME, LICENSES_DIR, licencePath, ROM_ZIP_LICENCE_NAMES };

const TARGETS = Object.freeze(['itch', 'electron']);
const SDK_NOTICE_NAME = 'NOTICE.console-kit.txt';
// every licence and notice file ships in this subfolder of each output (the itch zip, the desktop zip's folder, the ROM zip), never loose in the root (#1019)
const LICENSES_DIR = 'licenses';
const licencePath = (name) => `${LICENSES_DIR}/${name}`;
// the ROM zip holds no font, so it carries the kit's files but not the font licence
const ROM_ZIP_LICENCE_NAMES = Object.freeze(['LICENSE.txt', 'NOTICE.txt', SDK_NOTICE_NAME]);
// the licence files every zip carries: name in the zip, and `abs` (a file in the SDK) or `file` (relative to the kit root)
const kitFiles = (kit) => Object.freeze([
  { name: 'LICENSE.txt', file: 'LICENSE' },
  { name: 'NOTICE.txt', file: 'NOTICE' },
  { name: SDK_NOTICE_NAME, abs: sdkPath('NOTICE') },
  { name: kit.emulator.licenceName, file: kit.emulator.licenceFile },
  { name: 'OFL.txt', abs: FONT_LICENCE },
]);
// Electron's own licences. `source: null`: the bytes come from the Electron distribution the app is built from, not
// from the kit. `fromDist` is the file's name at the root of Electron's release zip (src/build/electron-package.mjs
// reads it from there). On Windows electron-builder already puts both next to the exe, so the staging step moves them into the app folder's
// licenses/ (or copies them there if missing); on macOS it leaves them out of the .app, so the staging step copies them into licenses/ beside the README.
const ELECTRON_ONLY_FILES = Object.freeze([
  Object.freeze({ name: 'LICENSE.electron.txt', source: null, fromDist: 'LICENSE' }),
  Object.freeze({ name: 'LICENSES.chromium.html', source: null, fromDist: 'LICENSES.chromium.html' }),
]);
// every name the build writes into a zip root itself; a game folder may not use one (the doctor refuses them),
// except LICENSE.txt, where the game's file is renamed instead (see the collision rule above)
const buildNames = (kit) => Object.freeze([
  'README.txt', 'index.html', ...kitFiles(kit).map((f) => f.name), ...ELECTRON_ONLY_FILES.map((f) => f.name),
]);
const FONT_COPYRIGHT = 'Copyright 2012 The Press Start 2P Project Authors';

const lc = (s) => s.toLowerCase();
// the desktop app's name (the .app, the .exe and its folder): desktop.appName, which the loader fills from the title
const productName = (config) => config.desktop?.appName || config.title || 'This game';

// ---- text helpers

function wrap(text, width = 84) {
  const out = [];
  for (const para of String(text).split(/\n{2,}/)) {
    let line = '';
    for (const word of para.trim().split(/\s+/)) {
      if (line && line.length + 1 + word.length > width) { out.push(line); line = word; } else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
  }
  return out.join('\n');
}
const underline = (title, ch) => `${title}\n${ch.repeat(title.length)}`;
const section = (title, body) => `${underline(title, '-')}\n${body.trim()}`;

// The key map as plain lines: the D-pad, then the other buttons in pad.readmeOrder (those the console has), for player 1
// (and player 2 when mapped), then the hotkeys. `buttons` is the schema's button list, `pad` the kit's pad object.
function controlsLines(config, { pad, buttons }) {
  const lines = [];
  const dpad = ['up', 'down', 'left', 'right'].filter((b) => buttons.includes(b));
  const others = pad.readmeOrder.filter((b) => buttons.includes(b));
  const nameOf = (b) => pad.names[b] ?? b;
  const block = (label, map) => {
    lines.push(`${label}:`, `  D-pad (${dpad.join(', ')}): ${dpad.map((b) => keyLabel(map[b])).join(' ')}`);
    if (others.length) lines.push(`  ${others.map((b) => `${nameOf(b)}: ${keyLabel(map[b])}`).join(', ')}`);
  };
  const km = config.keymap ?? {};
  const complete = (m) => m && buttons.every((b) => typeof m[b] === 'string');
  if (complete(km.player1)) block(km.player2 ? 'Player 1' : 'Controller', km.player1);
  if (complete(km.player2)) block('Player 2', km.player2);
  const hot = hotkeyList(config);
  if (hot.length) lines.push(`Other keys: ${hot.map((h) => `${h.label} ${h.name.toLowerCase()}`).join(', ')}`);
  return lines;
}

// "what the game is and how you play it": the first paragraph of the game's about.md, flattened to one line
function aboutLead(aboutText) {
  if (!aboutText) return null;
  const first = aboutText.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !p.startsWith('#'));
  return first ? first.replace(/\s+/g, ' ') : null;
}

// ---- the licence files and the pass-through renames

// The game's own licence files (top level, bare or .txt/.md) and what each becomes in the zip.
function gameLicenceRenames(passThrough = []) {
  const own = gameLicenceFiles(passThrough);
  const extOf = (f) => (/\.md$/i.test(f) ? '.md' : '.txt');
  if (own.length === 1) return [{ from: own[0], to: `LICENSE.game${extOf(own[0])}` }];
  return own.map((f) => ({ from: f, to: `LICENSE.game.${lc(f)}${/\.(txt|md)$/i.test(f) ? '' : '.txt'}` }));
}

function fileLists({ root, gameDir, listing, target, os, kit }) {
  const licenceFiles = kitFiles(kit).map((f) => ({ name: f.name, zipPath: licencePath(f.name), source: f.abs ?? path.join(root, f.file), owner: 'kit' }));
  const renames = gameLicenceRenames(listing?.passThrough);
  for (const r of renames) licenceFiles.push({ name: r.to, zipPath: licencePath(r.to), source: path.join(gameDir, r.from), owner: 'game' });
  if (target === 'electron') {
    for (const f of ELECTRON_ONLY_FILES) licenceFiles.push({ name: f.name, zipPath: licencePath(f.name), source: f.source, owner: 'electron', fromDist: f.fromDist, insideApp: os === 'win' });
  }
  const renamed = new Set(renames.map((r) => r.from));
  const taken = new Set(licenceFiles.map((f) => lc(f.name)).concat(['readme.txt', 'index.html', LICENSES_DIR]));
  const passThrough = [];
  const collisions = [];
  for (const f of listing?.passThrough ?? []) {
    if (renamed.has(f)) continue;
    if (taken.has(lc(f))) { collisions.push(f); continue; }
    passThrough.push({ name: f, source: path.join(gameDir, f) });
  }
  return { licenceFiles, passThrough, collisions, renames };
}

// ---- the NOTICES block (both targets)

function noticesBlock({ listing, config, harnessVersion, target, os, builtOn, texts, renames, aiStatement, kit }) {
  const version = config.version;
  const parts = [];
  parts.push(section('Version', `${version}${builtOn ? ` (built ${builtOn})` : ''}`));
  if (isSet(config.copyright)) parts.push(section('Copyright', config.copyright));
  const emulatorLabel = texts.licences.find((l) => l.id === kit.emulator.id)?.name ?? kit.emulator.name;
  const names = kitFiles(kit).filter((f) => f.name !== 'OFL.txt').map((f) => f.name);
  // credits.kit / credits.emulator hide the credit sentence; the pointer to the licence files stays (the files always ship)
  const credit = { kit: config.credits?.kit !== false, emulator: config.credits?.emulator !== false, claude: config.credits?.claude !== false };
  const where = `${credit.kit || credit.emulator ? 'Their' : 'The'} licences are in ${names.slice(0, -1).join(', ')} and ${names.at(-1)}, in the ${LICENSES_DIR} folder next to this README.`;
  // a kit that supplies the split pair gets each half under its own credit flag; otherwise the kit's one sentence names the kit and the
  // emulator together, so it shows while the kit credit is on, and with only the emulator credit on a neutral line names the emulator
  const split = kit.texts.licenceSentenceKit && kit.texts.licenceSentenceEmulator;
  const sentence = split
    ? [credit.kit ? kit.texts.licenceSentenceKit({ harnessVersion }) : '', credit.emulator ? kit.texts.licenceSentenceEmulator({ emulatorLabel }) : ''].filter(Boolean).join(' ')
    : credit.kit ? kit.texts.licenceSentence({ harnessVersion, emulatorLabel })
      : credit.emulator ? `This game runs on ${emulatorLabel}.` : '';
  parts.push(section('Built with', wrap(`${sentence} ${where}`.trim())));
  parts.push(section('Font credit', wrap(
    `${FONT_NAME} is ${FONT_COPYRIGHT}, used under the SIL Open Font License, Version 1.1. The full license text is in OFL.txt, in the ${LICENSES_DIR} folder next to this README.`)));
  if (renames.length) {
    parts.push(section('This game\'s licence', wrap(`The game's own licence is in ${renames.map((r) => r.to).join(' and ')}, in the ${LICENSES_DIR} folder next to this README.`)));
  }
  if (target === 'electron') {
    const where = os === 'mac' ? `in the ${LICENSES_DIR} folder next to this README` : `in the ${LICENSES_DIR} folder inside the "${productName(config)}" folder, next to the exe`;
    parts.push(section('Electron and Chromium', wrap(
      `This desktop app is built on Electron and Chromium. Their licenses and the licenses of the open-source components they include are in LICENSE.electron.txt and LICENSES.chromium.html, ${where}.`)));
  }
  parts.push(section('Privacy', [
    wrap('This game collects nothing and sends nothing anywhere. There are no accounts, no analytics, no ads, and it works fully offline.'),
    ...(isSet(config.privacyUrl) ? [`Privacy policy: ${config.privacyUrl}`] : []),
    ...(listing?.privacy ? [wrap(`The full policy is on the about screen inside the game, and in ${listing.privacy} next to this README.`)] : []),
  ].join('\n')));
  if (isSet(config.shareUrl)) parts.push(section('Get the game', `Latest version and updates: ${config.shareUrl}`));
  if (isSet(config.contactEmail)) parts.push(section('Contact', config.contactEmail));
  if (credit.claude && aiStatement) parts.push(section('How this was made', wrap(aiStatement)));
  return parts.join('\n\n');
}

// ---- the README.txt, per target

const MAC_RUN = (title, arch) => [
  underline(`${title} (macOS, ${arch})`, '-'),
  'Run it',
  '  1. Unzip this folder.',
  `  2. Drag "${title}.app" anywhere you like (Applications is fine).`,
  '  3. Double-click it. It shows up in the Dock like any normal app.',
  '  (Pick the zip that matches your Mac: arm64 = Apple Silicon M-series, x64 = Intel.',
  '   Not sure? Apple menu -> About This Mac: "Chip: Apple M..." means arm64.)',
  '',
  'It is UNSIGNED on purpose (no paid Apple developer certificate). The first time,',
  'macOS will say it can\'t verify the developer. To open it anyway, once:',
  '  - macOS 15 Sequoia and later: try to open it, then go to',
  '    System Settings -> Privacy & Security, scroll down, and click "Open Anyway".',
  '  - Older macOS: right-click the app -> Open, then confirm.',
  `  - Or in Terminal:  xattr -dr com.apple.quarantine "${title}.app"`,
].join('\n');

const WIN_RUN = (title, arch) => [
  underline(`${title} (Windows, ${arch})`, '-'),
  'Run it',
  '  1. Unzip this folder (right-click -> Extract All).',
  `  2. Open the "${title}" folder and double-click "${title}.exe".`,
  '     Keep the exe together with the other files in that folder. It shows in the taskbar.',
  '  (Pick the zip that matches your PC: x64 = most PCs, arm64 = Windows on ARM.)',
  '',
  'It is UNSIGNED on purpose (no paid code-signing certificate). If Windows SmartScreen',
  'says "Windows protected your PC": click "More info" -> "Run anyway", once.',
  '(You can also right-click the downloaded zip -> Properties -> Unblock, before extracting.)',
].join('\n');

const ITCH_RUN = [
  'Run it',
  '  Play it on the itch.io page, nothing to install. To play offline, unzip this folder',
  '  and open index.html in a browser.',
].join('\n');

function buildNotices({ root, gameDir, listing, config, harnessVersion = '0.0.0', target, os = null, arch = null, builtOn = null, aiStatement, kit }) {
  if (!TARGETS.includes(target)) throw new Error(`notices: unknown target "${target}" (one of ${TARGETS.join(', ')})`);
  if (target === 'electron' && !(['mac', 'win'].includes(os) && arch)) throw new Error('notices: the electron target needs os ("mac" or "win") and arch');
  const texts = collectTexts({ root, gameDir, listing, config, kit });
  if (aiStatement === undefined) aiStatement = texts.ai;   // the listing's paragraph, the one the about screen shows
  const { licenceFiles, passThrough, collisions, renames } = fileLists({ root, gameDir, listing, target, os, kit });
  const notices = noticesBlock({ listing, config, harnessVersion, target, os, builtOn, texts, renames, aiStatement, kit });
  const title = config.title || 'This game';
  const lead = aboutLead(texts.about);
  const how = [
    ...(lead ? [wrap(lead)] : []),
    controlsLines(config, { pad: kit.pad, buttons: kit.schema.BUTTONS }).join('\n'),
  ].join('\n\n');
  const head = [
    underline(`${title} v${config.version}`, '='),
    how,
    target === 'itch'
      ? 'Your sound setting is remembered between visits, in this browser only.'
      : 'Your settings (the sound level) are remembered between launches, on this computer only.',
  ].join('\n\n');
  const run = target === 'itch' ? ITCH_RUN : (os === 'mac' ? MAC_RUN : WIN_RUN)(productName(config), arch);
  const readme = `${[head, run, notices].join('\n\n')}\n`;
  return { readme, notices, licenceFiles, passThrough, collisions };
}
