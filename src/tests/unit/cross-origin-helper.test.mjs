/**
 * cross-origin-helper.test.mjs — src/tests/browser/lib/cross-origin.mjs, the two-origin itch situation the browser suites
 * (the SDK's and a kit's) frame a built page with: its iframe gets the `sandbox` attribute and the game its extra response
 * headers only when asked, the two origins differ, and every request is recorded. Plain HTTP, no browser.
 * Scratch: os.tmpdir()/itch-io-console-kit/cross-origin-helper/, removed in after().
 * Run: node --test src/tests/unit/cross-origin-helper.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startCrossOrigin } from '../browser/lib/cross-origin.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { scratchDir } from '../../build/scratch-root.mjs';

const dir = fs.mkdtempSync(path.join(scratchDir(SDK_ROOT, 'cross-origin-helper'), 'run-'));
after(() => { if (dir.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(dir, { recursive: true, force: true }); });
const file = path.join(dir, 'game.html');
fs.writeFileSync(file, '<!doctype html><title>game</title>');

async function get(url) { const r = await fetch(url); return { status: r.status, headers: r.headers, text: await r.text() }; }

test('by default the iframe has no sandbox attribute and the game page carries no extra headers', async () => {
  const pair = await startCrossOrigin({ file });
  try {
    const parent = await get(pair.parentUrl);
    assert.match(parent.text, /<iframe id="game" src="http:\/\/127\.0\.0\.1:\d+\/game\.html"/);
    assert.doesNotMatch(parent.text, /sandbox/);
    const game = await get(pair.gameUrl);
    assert.equal(game.text, '<!doctype html><title>game</title>');
    assert.equal(game.headers.get('content-security-policy'), null);
    assert.notEqual(pair.parentOrigin, pair.gameOrigin);
    assert.deepEqual(pair.requests, ['parent /', 'game /game.html']);
  } finally { await pair.close(); }
});

test('sandbox is written onto the iframe as given, an empty string included, and gameHeaders reach the game page', async () => {
  for (const sandbox of ['allow-scripts', 'allow-scripts allow-same-origin allow-popups', '']) {
    const pair = await startCrossOrigin({ file, sandbox, gameHeaders: { 'x-itch-test': 'yes' } });
    try {
      const parent = await get(pair.parentUrl);
      assert.ok(parent.text.includes(` sandbox="${sandbox}" `), `sandbox="${sandbox}" is on the iframe`);
      assert.equal((await get(pair.gameUrl)).headers.get('x-itch-test'), 'yes');
      assert.equal((await get(`${pair.parentOrigin}/game.html`)).status, 404, 'the parent serves only /');
    } finally { await pair.close(); }
  }
});
