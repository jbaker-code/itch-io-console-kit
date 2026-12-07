/**
 * dev-cli.test.mjs — the `dev` suite as a process: `dev serve` prints its URL, serves the game and stops on SIGTERM with
 * exit 0, and `dev serve` / `dev shots` refuse bad usage with exit 2 (a missing game folder exits 1). The server library is
 * tested in dev-server.test.mjs; this is the router around it, run against a scratch copy of the fixture kit.
 *
 * The serve test runs the dev router itself, with the kit environment the dispatcher would set (CONSOLE_KIT_KIT,
 * CONSOLE_KIT_COMMAND, CONSOLE_KIT_BIN), so the signal reaches the process that serves (a terminal's Ctrl-C reaches the
 * dispatcher and the router together, as one process group). Scratch is a copy of the fixture kit under os.tmpdir()/itch-io-console-kit/.
 * Run: node --test src/tests/unit/dev-cli.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';

const copy = await copyFixtureKit();
after(() => copy.cleanup());
const BIN = path.join(copy.dir, 'bin/fixture-itch');
const ROUTER = path.join(SDK_ROOT, 'src/tools/dev/dev-router.mjs');
const KIT_ENV = { ...process.env, CONSOLE_KIT_KIT: path.join(copy.dir, 'src/kit.mjs'), CONSOLE_KIT_COMMAND: 'fixture-itch', CONSOLE_KIT_BIN: BIN };

test('fixture-itch dev serve prints its URL, serves, and stops on SIGTERM with exit 0', async (t) => {
  const child = spawn(process.execPath, [ROUTER, 'serve', '--game', 'example', '--port', '0'], { cwd: copy.dir, env: KIT_ENV, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => { if (child.exitCode === null) child.kill('SIGKILL'); });
  let out = '';
  const url = await new Promise((resolve, reject) => {
    child.stdout.on('data', (d) => { out += d; const m = out.match(/(http:\/\/127\.0\.0\.1:\d+\/)/); if (m) resolve(m[1]); });
    child.on('exit', (code) => reject(new Error(`exited ${code} before printing a URL: ${out}`)));
  });
  assert.match(out, /game folder example/);
  const page = await fetch(url);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<title>Fixture Demo \(dev\)<\/title>/);
  const code = await new Promise((resolve) => { child.removeAllListeners('exit'); child.on('exit', resolve); child.kill('SIGTERM'); });
  assert.equal(code, 0);
});

test('fixture-itch dev serve and dev shots refuse bad usage with exit 2, and a missing game folder exits 1', async () => {
  const run = (...args) => new Promise((resolve) => {
    const c = spawn(process.execPath, [BIN, 'dev', ...args], { cwd: copy.dir });
    let err = '';
    c.stderr.on('data', (d) => { err += d; });
    c.on('exit', (code) => resolve({ code, err }));
  });
  assert.deepEqual(await run('serve', '--port', 'x'), { code: 2, err: 'fixture-itch dev serve: --port must be a whole number from 0 to 65535, got x\nusage:\n  fixture-itch dev serve [--game <dir>] [--port <n>]   (port 8080 by default, 0 picks a free one)\n' });
  assert.equal((await run('shots', '--nope', '1')).code, 2);
  assert.equal((await run('serve', '--game', path.join(scratchRoot(SDK_ROOT), 'no-such-folder'))).code, 1);
});
