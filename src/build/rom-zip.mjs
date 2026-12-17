/**
 * rom-zip.mjs — the ROM zip: the raw ROM plus its licences and a short how-to-run note, for a plain download on itch.io (#1018).
 *
 * howToRunText({ config, kit, rom }) → string
 *   The HOW-TO-RUN.txt text (\n line ends, no date, so a second build is byte-identical). The SDK writes the neutral default: this zip holds a
 *   ROM file, not an app; play it on real hardware or in an emulator for the console the kit names (kit.name). A kit MAY add a console-specific
 *   blurb through the optional `texts.romHowToRun` (a non-empty string); it is placed after the default text, verbatim. No console fact lives here.
 *
 * planRomZip({ root, projectRoot, gameDir, kit, listing?, config? }) → { slug, zipRel, rom, entries, howTo }
 *   entries  [{ name, source?, bytes? }] in zip order: HOW-TO-RUN.txt, the ROM at its own name, then licenses/<file> for the kit's LICENSE.txt,
 *            NOTICE.txt, NOTICE.console-kit.txt (the SDK's, so it ships here too), the emulator's licence, and the game's own licence when it has one.
 *            Not the font licence (OFL.txt): the ROM zip holds no font. Throws RomZipError when the game folder has no ROM or a licence source is missing.
 *
 * writeRomZip({ root, plan, outDir, moveAside }) → { zipFile, bytes, names, unchanged, aside }
 *   dist/rom/<slug>-rom.zip through the same stage-and-zip writer as the itch zip (itch-zip.mjs writeZipEntries): fixed modification times,
 *   system `zip -X -D`, an older different zip moved aside, never deleted. itch's HTML5 limits do not apply to this download.
 */
import fs from 'node:fs';
import path from 'node:path';
import { listGameFolder } from './game-folder.mjs';
import { configFor } from './config.mjs';
import { namesFor } from './names.mjs';
import { buildNotices, ROM_ZIP_LICENCE_NAMES } from './notices.mjs';
import { writeZipEntries } from './itch-zip.mjs';
import { isSet } from '../shell/placeholder.mjs';

export { RomZipError, HOW_TO_RUN_NAME, howToRunText, planRomZip, writeRomZip };

class RomZipError extends Error {}
const HOW_TO_RUN_NAME = 'HOW-TO-RUN.txt';

function howToRunText({ config, kit, rom }) {
  const title = `${config.title} v${config.version} (ROM)`;
  const lines = [
    title, '='.repeat(title.length), '',
    `This zip holds the game as a plain ${kit.name} ROM file, ${rom}. It is not an app and it does not run by itself.`, '',
    'To play it:',
    `  - On an emulator: open ${rom} in any ${kit.name} emulator.`,
    `  - On real hardware: put ${rom} on a flash cartridge or a ROM loader that takes ${kit.name} ROM files, and start it from there.`,
    ...(isSet(config.copyright) ? ['', config.copyright] : []),
    '', `The licences of the game, this kit and the emulator it was made with are in the licenses folder next to this file.`,
  ];
  if (typeof kit.texts.romHowToRun === 'string' && kit.texts.romHowToRun.trim()) lines.push('', kit.texts.romHowToRun.trim());
  return `${lines.join('\n')}\n`;
}

function planRomZip({ root, projectRoot = root, gameDir, kit, listing = listGameFolder(gameDir, { kit }), config: given = null }) {
  const { loadConfig } = configFor(kit);
  const { config, harnessVersion } = given ? { config: given, harnessVersion: loadConfig(gameDir, { harnessRoot: root, projectRoot }).harnessVersion } : loadConfig(gameDir, { harnessRoot: root, projectRoot });
  if (!listing.rom) throw new RomZipError('the game folder has no ROM to put in the ROM zip');
  const names = namesFor(kit).outputNames(config, { projectRoot });
  const notices = buildNotices({ root, gameDir, listing, config, harnessVersion, target: 'itch', kit });
  const keep = new Set([...ROM_ZIP_LICENCE_NAMES, kit.emulator.licenceName]);
  const entries = [{ name: HOW_TO_RUN_NAME, bytes: Buffer.from(howToRunText({ config, kit, rom: listing.rom }), 'utf8') }, { name: listing.rom, source: path.join(gameDir, listing.rom) }];
  for (const f of notices.licenceFiles) {
    if (!(keep.has(f.name) || f.owner === 'game')) continue;
    if (!f.source || !fs.existsSync(f.source)) throw new RomZipError(`licence file ${f.name} has no source file (${f.source ?? 'none'})`);
    entries.push({ name: f.zipPath, source: f.source });
  }
  return { slug: config.slug, zipRel: names.romZip, rom: listing.rom, entries, howTo: entries[0].bytes.toString('utf8') };
}

const writeRomZip = ({ root, plan, outDir, moveAside }) => writeZipEntries({ root, entries: plan.entries, zipRel: plan.zipRel, outDir, moveAside, limits: false, scratchName: 'rom-zip' });
