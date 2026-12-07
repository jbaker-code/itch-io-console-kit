/**
 * variants.mjs — build the example with a changed config into a scratch single file, for the specs where a config
 * value has to differ (the key map, the hotkeys, the display shape, pauseOnBlur).
 *
 * buildVariant(name, { config, rom, entry }) → file:// URL of the built page
 *   Copies ROOT's example/ (its ROM, or `rom`) into scratch(name)/game, applies `config(cfg)` to a parsed copy of its
 *   build-config.json (mutate it, or return a new object), builds with the SDK's own buildSingleFile (the same code
 *   `build single` runs) against the kit at ROOT/src/kit.mjs, and writes the page next to the game folder. `entry`
 *   (a path relative to ROOT) swaps the kit's inliner entry for another module, e.g. the fixture's async-adapter
 *   entry. The doctor is not run; the config loader still validates what it is given, so an invalid value fails
 *   here, loudly.
 */

import fs from 'node:fs';
import path from 'node:path';
import { loadKit } from '../../../kit/load-kit.mjs';
import { buildSingleFile } from '../../../build/single-file.mjs';
import { ROOT, SLUG, scratch } from './env.mjs';

export { buildVariant };

async function buildVariant(name, { config = () => {}, rom = null, entry = null } = {}) {
  const { kit: loaded } = await loadKit({ kitFile: path.join(ROOT, 'src/kit.mjs'), root: ROOT });
  const kit = entry ? { ...loaded, shell: { ...loaded.shell, entry } } : loaded;
  const game = path.join(scratch(name), 'game');
  fs.mkdirSync(game, { recursive: true });
  const example = path.join(ROOT, 'example');
  const cfg = JSON.parse(fs.readFileSync(path.join(example, 'build-config.json'), 'utf8'));
  cfg.rom = null;
  const changed = config(cfg) ?? cfg;
  fs.writeFileSync(path.join(game, 'build-config.json'), JSON.stringify(changed, null, 2));
  const romFile = rom ?? path.join(example, fs.readdirSync(example).find((f) => kit.romExtensions.some((e) => f.toLowerCase().endsWith(e))));
  fs.copyFileSync(romFile, path.join(game, path.basename(romFile)));
  const built = buildSingleFile({ root: ROOT, gameDir: game, kit });
  const out = path.join(scratch(name), `${SLUG}.html`);
  fs.writeFileSync(out, built.html);
  return `file://${out}`;
}
