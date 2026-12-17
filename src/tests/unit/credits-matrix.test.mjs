/**
 * credits-matrix.test.mjs — src/build/notices.mjs: the credit flags (credits.kit, credits.emulator) against the licence sentence, split and combined,
 * on every target the README is written for (itch, Electron mac, Electron win). The sentence has one site (noticesBlock), so this holds all of them.
 * Run: node --test src/tests/unit/credits-matrix.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { buildNotices } from '../../build/notices.mjs';
import { listGameFolder } from '../../build/game-folder.mjs';
import { configFor } from '../../build/config.mjs';
import { fixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';

const kit = await fixtureKit();
const EXAMPLE = path.join(FIXTURE_DIR, 'example');
const split = { ...kit, texts: { ...kit.texts, licenceSentenceKit: () => 'KITHALF.', licenceSentenceEmulator: ({ emulatorLabel }) => `EMUHALF ${emulatorLabel}.` } };
const TARGETS = [{ target: 'itch' }, { target: 'electron', os: 'mac', arch: 'arm64' }, { target: 'electron', os: 'win', arch: 'x64' }];
const FLAGS = [{ kit: true, emulator: true }, { kit: true, emulator: false }, { kit: false, emulator: true }, { kit: false, emulator: false }];

function readme(k, credits, t) {
  const listing = listGameFolder(EXAMPLE, { kit });
  const { config, harnessVersion } = configFor(kit).loadConfig(EXAMPLE, { harnessRoot: FIXTURE_DIR });
  const text = buildNotices({ root: FIXTURE_DIR, gameDir: EXAMPLE, listing, harnessVersion, kit: k, config: { ...config, credits: { claude: true, ...credits } }, ...t }).readme;
  return text.replace(/\s+/g, ' ');
}

for (const t of TARGETS) {
  const label = `${t.target}${t.os ? `/${t.os}` : ''}`;
  test(`credit flags x split pair on ${label}: each half shows under its own flag, so credits.emulator works on its own`, () => {
    for (const f of FLAGS) {
      const r = readme(split, f, t);
      assert.equal(r.includes('KITHALF.'), f.kit, `kit=${f.kit} emulator=${f.emulator}: kit half`);
      assert.equal(r.includes('EMUHALF fakecore 0.0.1.'), f.emulator, `kit=${f.kit} emulator=${f.emulator}: emulator half`);
      assert.match(r, new RegExp(`${f.kit || f.emulator ? 'Their' : 'The'} licences are in `), 'the pointer to the licence files always stays');
    }
  });

  test(`credit flags x combined sentence on ${label}: the one sentence follows credits.kit, the neutral line follows credits.emulator alone`, () => {
    for (const f of FLAGS) {
      const r = readme(kit, f, t);
      assert.equal(/built with itch-io-fixture-kit/.test(r), f.kit, `kit=${f.kit} emulator=${f.emulator}: combined sentence`);
      assert.equal(r.includes('This game runs on fakecore 0.0.1.'), !f.kit && f.emulator, `kit=${f.kit} emulator=${f.emulator}: neutral emulator line`);
      assert.doesNotMatch(r, /KITHALF|EMUHALF/);
    }
  });
}

test('the claude flag is independent of the sentence flags', () => {
  const r = readme(split, { kit: false, emulator: false, claude: true }, { target: 'itch' });
  assert.match(r, /How this was made/);
  assert.doesNotMatch(r, /KITHALF|EMUHALF/);
});
