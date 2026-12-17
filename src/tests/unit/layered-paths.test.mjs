/**
 * layered-paths.test.mjs — layeredPaths (src/tools/lib/router-kit.mjs), the one call that turns a project's layered itch-io-kit.cfg
 * into { root, game, dist, releases }. The Electron spec has no router, so it calls this helper; before it did, `electron test`
 * ignored a rung-3 paths.game and looked in the default itch-io-kit/game/.
 *
 * Guards: no config gives the defaults; a rung-3 itch-io-kit/itch-io-kit.cfg paths.game is honoured; the ITCH_IO_KIT_PATHS_GAME env var
 * beats it; the Electron spec passes the helper's result as `paths` (a source check: the spec cannot run without Electron).
 * Scratch: os.tmpdir()/<copy of the fixture kit>/, removed in after().
 * Run: node --test src/tests/unit/layered-paths.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { layeredPaths } from '../../tools/lib/router-kit.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';

const copy = await copyFixtureKit();
after(() => copy.cleanup());
const only = (env = {}) => ({ HOME: copy.dir, ...env });   // a home with no ~/.itch-io-kit, so no real user rung
// each test gets its own project folder inside the copy, which cleanup() removes
let n = 0;
const project = () => { const dir = path.join(copy.dir, `project-${n++}`); fs.mkdirSync(dir); return dir; };

test('layeredPaths: no config gives the default itch-io-kit/ folders', () => {
  const dir = project();
  const p = layeredPaths({ kit: copy.kit, projectRoot: dir, env: only() });
  assert.equal(p.game, path.join(dir, 'itch-io-kit/game'));
  assert.equal(p.dist, path.join(dir, 'itch-io-kit/dist'));
});

test('layeredPaths: a rung-3 paths.game is honoured, and the env var beats it', () => {
  const dir = project();
  fs.mkdirSync(path.join(dir, 'itch-io-kit'));
  fs.writeFileSync(path.join(dir, 'itch-io-kit/itch-io-kit.cfg'), JSON.stringify({ paths: { game: 'my-games/one' } }));
  assert.equal(layeredPaths({ kit: copy.kit, projectRoot: dir, env: only() }).game, path.join(dir, 'my-games/one'));
  assert.equal(layeredPaths({ kit: copy.kit, projectRoot: dir, env: only({ ITCH_IO_KIT_PATHS_GAME: 'from-env' }) }).game, path.join(dir, 'from-env'));
});

test('the Electron spec hands layeredPaths to resolveGameFolder, so `electron test` needs no --game for a configured folder', () => {
  const spec = fs.readFileSync(path.join(SDK_ROOT, 'src/tests/electron/electron.spec.mjs'), 'utf8');
  assert.match(spec, /resolveGameFolder\(\{[^}]*paths: layeredPaths\(\{ kit, projectRoot: PROJECT_ROOT, env: process\.env \}\)/);
});
