/**
 * load-kit.test.mjs — src/kit/load-kit.mjs: discovery by environment variable, the CONSOLE_KIT_ROOT override,
 * the command, and the readable errors.
 * Run: node --test src/tests/unit/load-kit.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadKit } from '../../kit/load-kit.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { scratchRoot, scratchDir } from '../../build/scratch-root.mjs';
import { FIXTURE_DIR } from '../lib/fixture-kit.mjs';

const KIT_FILE = path.join(FIXTURE_DIR, 'src/kit.mjs');

test('the kit comes from CONSOLE_KIT_KIT, with the command and bin from the environment', async () => {
  const out = await loadKit({ env: { CONSOLE_KIT_KIT: KIT_FILE, CONSOLE_KIT_COMMAND: 'my-itch', CONSOLE_KIT_BIN: '/x/bin/my-itch' } });
  assert.equal(out.kit.id, 'fixture');
  assert.equal(out.command, 'my-itch');
  assert.equal(out.kit.command, 'my-itch', 'engines read kit.command, so it carries the real command');
  assert.equal(out.bin, '/x/bin/my-itch');
  assert.equal(out.root, FIXTURE_DIR, 'root defaults to kit.root');
});

test('CONSOLE_KIT_ROOT aims the routers at another project folder, and kit.root agrees', async () => {
  const dir = fs.mkdtempSync(path.join(scratchDir(SDK_ROOT, 'load-kit'), 'run-'));
  try {
    const out = await loadKit({ env: { CONSOLE_KIT_KIT: KIT_FILE, CONSOLE_KIT_ROOT: dir } });
    assert.equal(out.root, fs.realpathSync(dir) === dir ? dir : path.resolve(dir));
    assert.equal(out.kit.root, out.root);
  } finally { if (dir.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(dir, { recursive: true, force: true }); }
});

test('arguments win over the environment; the command defaults to <id>-itch; bin to null', async () => {
  const out = await loadKit({ kitFile: KIT_FILE, command: 'arg-itch', env: { CONSOLE_KIT_KIT: '/nope', CONSOLE_KIT_COMMAND: 'env-itch' } });
  assert.equal(out.command, 'arg-itch');
  const plain = await loadKit({ kitFile: KIT_FILE, env: {} });
  assert.equal(plain.command, 'fixture-itch');
  assert.equal(plain.bin, null);
});

test('errors are readable: nothing set, a relative path, a missing file, no default export, an invalid manifest', async () => {
  await assert.rejects(loadKit({ env: {} }), /CONSOLE_KIT_KIT is not set/);
  await assert.rejects(loadKit({ kitFile: 'rel/kit.mjs', env: {} }), /must be absolute/);
  await assert.rejects(loadKit({ kitFile: path.join(scratchRoot(SDK_ROOT), 'does-not-exist', 'kit.mjs'), env: {} }), /could not load the kit manifest/);
  const dir = fs.mkdtempSync(path.join(scratchDir(SDK_ROOT, 'load-kit'), 'run-'));
  try {
    const none = path.join(dir, 'none.mjs'); fs.writeFileSync(none, 'export const x = 1;');
    await assert.rejects(loadKit({ kitFile: none, env: {} }), /no default export/);
    const bad = path.join(dir, 'bad.mjs'); fs.writeFileSync(bad, 'export default { id: "x" };');
    await assert.rejects(loadKit({ kitFile: bad, env: {} }), /the kit manifest is not valid/);
  } finally { if (dir.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(dir, { recursive: true, force: true }); }
});
