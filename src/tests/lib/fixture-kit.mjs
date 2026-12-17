/**
 * fixture-kit.mjs — test helper: the fixture console kit, loaded in place or copied to a scratch folder.
 *
 *   fixtureKit()           → Promise<kit>   the manifest of the in-repo fixture, validated (kit.root is the in-repo folder; read-only use).
 *   copyFixtureKit(dir?)   → Promise<{ dir, kit, cleanup() }>   copies the fixture (a few KB) to a fresh folder under
 *                          os.tmpdir()/itch-io-console-kit/ (with the example game also copied to itch-io-kit/game/, where a project's game lives), links node_modules/@jbaker-code/itch-io-console-kit to this repo (the real
 *                          shape of a kit that depends on the SDK), and loads its manifest from the copy so kit.root is the copy.
 * Tests that build, write dist/ or tmp/, or run the CLI use the copy so the repo never accumulates output.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadKit } from '../../kit/load-kit.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';

export { FIXTURE_DIR, fixtureKit, copyFixtureKit, TMP_BASE };

const FIXTURE_DIR = path.join(SDK_ROOT, 'src/tests/fixtures/console');
const TMP_BASE = path.join(scratchRoot(SDK_ROOT), 'fixture-kits');

async function fixtureKit() {
  const { kit } = await loadKit({ kitFile: path.join(FIXTURE_DIR, 'src/kit.mjs'), command: 'fixture-itch' });
  return kit;
}

async function copyFixtureKit() {
  fs.mkdirSync(TMP_BASE, { recursive: true });
  const dir = fs.mkdtempSync(path.join(TMP_BASE, 'fixture-kit-'));
  fs.cpSync(FIXTURE_DIR, dir, { recursive: true });
  // a developer's game lives in itch-io-kit/game/ (resolveGameFolder never falls back to example/: M8), so the copy gets the example game there
  fs.cpSync(path.join(dir, 'example'), path.join(dir, 'itch-io-kit/game'), { recursive: true });
  const nm = path.join(dir, 'node_modules/@jbaker-code');
  fs.mkdirSync(nm, { recursive: true });
  fs.symlinkSync(SDK_ROOT, path.join(nm, 'itch-io-console-kit'), 'dir');
  const { kit } = await loadKit({ kitFile: path.join(dir, 'src/kit.mjs'), command: 'fixture-itch' });
  return { dir, kit, cleanup: () => { if (dir.startsWith(TMP_BASE + path.sep)) fs.rmSync(dir, { recursive: true, force: true }); } };
}
