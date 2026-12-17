/**
 * shell-texts.mjs — the texts the about screen shows and the licence comment at the top of the page, read from
 * the harness and the game folder at build time.
 *
 * collectTexts({ root, gameDir, listing, config, kit }) → { about, privacy, ai, licences: [{ id, name, licence, file, text }] }
 *   root     the kit's project root (LICENSE, NOTICE, the vendored emulator's licence and VERSION files); the SDK's own
 *            NOTICE, LICENSE and font licence are read from the SDK folder (build/layout.mjs)
 *   gameDir  the game folder (absolute); listing is listGameFolder's result for it.
 *   about    the game's about.md, or null when the folder has none.
 *   privacy  its privacy-policy.txt / .md, or null.
 *   ai       the AI-usage statement: the kit's paragraph (kit.texts.aiStatement) followed by
 *            the game's own, read from the game folder's itch-listing.md (readAiStatement(gameDir)); the about screen's
 *            credits, every README.txt and the itch page show the same text. A game without a listing gets the kit's paragraph alone.
 *            null when config.credits.claude is false (the credit text is hidden; the licence list below is never gated).
 *   licences, in this order: the kit (id 'harness': NOTICE, then LICENSE), the SDK (id 'sdk': its NOTICE, then LICENSE),
 *            the emulator (id kit.emulator.id: kit.emulator.licenceFile, version from kit.emulator.versionFile), the font (the SDK's OFL.txt), and the game's own licence file when the
 *            folder has one at its top level (LICENSE, LICENCE or COPYING, optionally .txt or .md). A file that
 *            can't be read gives text: null, which the about screen shows as "missing".
 *   Line endings are normalised to \n so a Windows checkout builds the same bytes.
 *
 * licenceComment({ root, kit }) → string
 *   One HTML comment holding kit.texts.licenceCommentIntro, the kit's NOTICE, the SDK's NOTICE and the emulator's LICENSE
 *   (Apache-2.0 asks that the licence travel with redistributed source; the single file carries all three).
 *   Throws if any text holds "--", which would end an HTML comment early.
 *
 * gameLicenceFiles(passThrough) → every such file name, sorted; gameLicenceFile → the first or null   (exported for the tests)
 * The about screen lists one licence entry per file (ids game, game-2, …), the same files the zips ship.
 * Reads files only when called; prints nothing.
 */

import fs from 'node:fs';
import path from 'node:path';
import { sdkPath, FONT_LICENCE } from './layout.mjs';

export { collectTexts, licenceComment, gameLicenceFile, gameLicenceFiles, readAiStatement, readGameAiStatement, combineAiStatement, parseAiStatement, LISTING_FILE, GAME_LICENCE, FONT_NAME };

const FONT_NAME = 'Press Start 2P';
// the game's own itch page text, in the game folder (never shipped in a zip)
const LISTING_FILE = 'itch-listing.md';
// The kit's half of the AI statement is kit.texts.aiStatement (the kit's own code, whatever game it plays); the game's half comes from
// its itch-listing.md. Every statement shown is the kit's paragraph, then the game's.
const GAME_LICENCE = /^(licen[cs]e|copying)(\.(txt|md))?$/i;

const read = (file) => {
  try { return fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n'); } catch { return null; }
};

function gameLicenceFiles(passThrough = []) {
  return passThrough.filter((f) => !f.includes('/') && GAME_LICENCE.test(f)).sort();
}

function gameLicenceFile(passThrough = []) {
  return gameLicenceFiles(passThrough)[0] ?? null;
}

// The paragraph under "### Statement of AI usage" in an itch listing (up to the next heading or rule), or null.
// One source for the itch page, the about screen and every README.txt (conventions L11, I7).
function parseAiStatement(listingText) {
  const lines = String(listingText ?? '').replace(/\r\n?/g, '\n').split('\n');
  const at = lines.findIndex((l) => /^###\s+Statement of AI usage\b/.test(l));
  if (at < 0) return null;
  const body = [];
  for (const l of lines.slice(at + 1)) {
    if (/^#{1,6}\s/.test(l) || /^---+\s*$/.test(l)) break;
    body.push(l);
  }
  const text = body.join('\n').trim().replace(/\n+/g, ' ');
  return text === '' || /<[^<>\s][^<>]*>/.test(text) ? null : text;
}

// the game's own paragraph from <gameDir>/itch-listing.md, or null (no file, no heading, a placeholder left in it)
function readGameAiStatement(gameDir) {
  return parseAiStatement(read(path.join(gameDir, LISTING_FILE)));
}

// the kit's paragraph, then the game's when it has one
function combineAiStatement(gameStatement, kit) {
  return gameStatement ? `${kit.texts.aiStatement} ${gameStatement}` : kit.texts.aiStatement;
}

// what the about screen, every README.txt and the itch page show for this game
function readAiStatement(gameDir, kit) {
  return combineAiStatement(readGameAiStatement(gameDir), kit);
}

function emulatorVersion(root, kit) {
  if (!kit.emulator.versionFile) return null;
  try { return JSON.parse(fs.readFileSync(path.join(root, kit.emulator.versionFile), 'utf8')).version; } catch { return null; }
}

function collectTexts({ root, gameDir, listing, config = {}, kit }) {
  const notice = read(path.join(root, 'NOTICE'));
  const license = read(path.join(root, 'LICENSE'));
  const harnessText = notice && license ? `${notice.trim()}\n\n${license.trim()}\n` : (notice || license);
  const sdkNotice = read(sdkPath('NOTICE'));
  const sdkLicense = read(sdkPath('LICENSE'));
  const sdkText = sdkNotice && sdkLicense ? `${sdkNotice.trim()}\n\n${sdkLicense.trim()}\n` : (sdkNotice || sdkLicense);
  const ev = emulatorVersion(root, kit);
  const licences = [
    { id: 'harness', name: kit.kitName, licence: kit.licence, file: 'NOTICE, LICENSE', text: harnessText },
    { id: 'sdk', name: '@jbaker-code/itch-io-console-kit', licence: 'Apache-2.0', file: 'NOTICE, LICENSE', text: sdkText },
    { id: kit.emulator.id, name: `${kit.emulator.name}${ev ? ` ${ev}` : ''}`, licence: kit.emulator.licence, file: kit.emulator.licenceFile, text: read(path.join(root, kit.emulator.licenceFile)) },
    { id: 'font', name: `${FONT_NAME} font`, licence: 'SIL Open Font License 1.1', file: 'OFL.txt', text: read(FONT_LICENCE) },
  ];
  // every licence file the zip ships, not only the first
  gameLicenceFiles(listing?.passThrough).forEach((own, i) => {
    licences.push({ id: i === 0 ? 'game' : `game-${i + 1}`, name: config.title || 'This game', licence: own, file: own, text: read(path.join(gameDir, own)) });
  });
  return {
    about: listing?.about ? read(path.join(gameDir, listing.about)) : null,
    privacy: listing?.privacy ? read(path.join(gameDir, listing.privacy)) : null,
    ai: config.credits?.claude === false ? null : readAiStatement(gameDir, kit),   // credits.claude=false hides the paragraph, never the licences
    licences,
  };
}

function licenceComment({ root, kit }) {
  const notice = read(path.join(root, 'NOTICE'));
  const sdkNotice = read(sdkPath('NOTICE'));
  const emu = read(path.join(root, kit.emulator.licenceFile));
  if (notice === null || sdkNotice === null || emu === null) throw new Error(`licence comment: NOTICE, the SDK's NOTICE or ${kit.emulator.licenceFile} could not be read`);
  for (const [name, text] of [['NOTICE', notice], ['the SDK\'s NOTICE', sdkNotice], [kit.emulator.licenceFile, emu], ...kit.texts.licenceCommentIntro.map((l) => ['licenceCommentIntro', l])]) {
    if (text.includes('--')) throw new Error(`licence comment: ${name} contains "--", which would end the HTML comment early`);
  }
  const ev = emulatorVersion(root, kit);
  return [
    '<!--',
    ...kit.texts.licenceCommentIntro,
    '',
    `==== ${kit.kitName} NOTICE ====`,
    notice.trim(),
    '',
    '==== @jbaker-code/itch-io-console-kit NOTICE ====',
    sdkNotice.trim(),
    '',
    `==== ${kit.emulator.name}${ev ? ` ${ev}` : ''} LICENSE ====`,
    emu.replace(/^\n+/, '').trimEnd(),
    '-->',
  ].join('\n');
}
