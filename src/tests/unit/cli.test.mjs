/**
 * cli.test.mjs — seam 3c: the dispatcher factory (src/tools/dispatcher.mjs), the nine routers' help, and the tools ledger.
 *
 * A fixture `bin` (src/tests/fixtures/console/bin/fixture-itch, run from a scratch copy of the fixture kit) prints its help under its own command name, lists
 * exactly the nine suites and the flat aliases, dispatches a real verb (config get) and propagates exit codes; unknown suite
 * and verb exit 2 with one line; `<suite> <verb> --help` prints that verb's usage without running it; the environment
 * handed to a router is CONSOLE_KIT_KIT / CONSOLE_KIT_COMMAND / CONSOLE_KIT_BIN; a router run without the kit says so
 * readably; the factory refuses bad arguments; a kit may add or drop a suite; and src/tools/README.md names every tool file.
 * Run: node --test src/tests/unit/cli.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createDispatcher, SUITE_TABLE } from '../../tools/dispatcher.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';

const SUITES = ['init', 'build', 'doctor', 'config', 'rom', 'itch', 'electron', 'dev', 'vendor', 'release', 'sample'];
// init and sample are single verbs with flags (`<command> init --dry-run`), no sub-verbs
const FLAG_SUITES = ['init', 'sample'];
const VERB_SUITES = SUITES.filter((s) => !FLAG_SUITES.includes(s));
const VERBS = {
  build: ['all', 'single', 'itch', 'electron', 'check', 'icon'], doctor: ['run', 'list'], config: ['walk', 'init', 'get', 'set', 'schema', 'docs', 'sync-version'],
  rom: ['info', 'check'], itch: ['zip', 'images', 'listing', 'verify'], electron: ['build', 'stage', 'zip', 'test'], dev: ['serve', 'shots'], vendor: ['update', 'verify'], release: ['snapshot'],
};

const copy = await copyFixtureKit();
after(() => copy.cleanup());
const BIN = path.join(copy.dir, 'bin/fixture-itch');
const fx = (...args) => spawnSync(process.execPath, [BIN, ...args], { cwd: copy.dir, encoding: 'utf8' });
const rows = (text) => text.split('\n').filter((l) => /^ {2}\S/.test(l)).map((l) => l.trim().split(/\s+/)[0]);

test('the fixture bin prints its help under its own command name, lists exactly the eleven suites and the flat aliases, exit 0', () => {
  for (const args of [[], ['--help'], ['-h'], ['help']]) {
    const r = fx(...args);
    assert.equal(r.status, 0, args.join(' '));
    assert.match(r.stdout, /^fixture-itch — wrap a Fixture Pocket ROM/);
    assert.deepEqual(rows(r.stdout.split('Flat aliases:')[0]).filter((x) => SUITES.includes(x)), SUITES);
    assert.match(r.stdout, /fixture-itch <suite> <verb>/);
    assert.doesNotMatch(r.stdout, /nes-itch|gb-itch/);
  }
});

test('the bin dispatches a real verb across the process boundary: config get reads the fixture example', () => {
  const r = fx('config', 'get', 'title', '--game', 'example');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, 'Fixture Demo\n');
  assert.equal(fx('config', 'get', 'display.aspect', '--game', 'example').stdout, '3:2\n', 'the fixture\'s own aspect vocabulary, from its schema');
  const bad = fx('config', 'get', 'nope.key', '--game', 'example');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /fixture-itch config get: unknown key "nope\.key" \(fixture-itch config schema lists them\)/);
});

test('every router prints help under the fixture command; <suite> <verb> --help (and -h) prints that verb\'s usage and runs nothing', () => {
  for (const suite of FLAG_SUITES) {
    for (const flag of ['--help', '-h']) {
      const r = fx(suite, flag);
      assert.equal(r.status, 0, `${suite} ${flag}`);
      assert.match(r.stdout, new RegExp(`^fixture-itch ${suite}`), suite);
    }
  }
  for (const suite of VERB_SUITES) {
    const r = fx(suite, '--help');
    assert.equal(r.status, 0, suite);
    assert.match(r.stdout, new RegExp(`^fixture-itch ${suite} — `), suite);
    for (const verb of VERBS[suite]) {
      for (const flag of ['--help', '-h']) {
        const v = fx(suite, verb, flag);
        assert.equal(v.status, 0, `${suite} ${verb} ${flag}: ${v.stderr}`);
        assert.match(v.stdout, new RegExp(`^fixture-itch ${suite} ${verb} — `), `${suite} ${verb}`);
        assert.match(v.stdout, /Usage:\n/, `${suite} ${verb} shows a usage line`);
        assert.doesNotMatch(v.stdout + v.stderr, /nes-itch|jsnes|\bNES\b/, `${suite} ${verb} names no other console`);
      }
    }
  }
  assert.equal(fs.existsSync(path.join(copy.dir, 'itch-io-kit/dist')), false, '--help built nothing');
});

test('unknown suite and unknown verb: one line on stderr, exit 2, in the dispatcher and in every router', () => {
  const a = fx('nope');
  assert.equal(a.status, 2);
  assert.equal(a.stderr, "fixture-itch: unknown suite 'nope' (try fixture-itch --help)\n");
  for (const suite of VERB_SUITES) {
    const r = fx(suite, 'frobnicate');
    assert.equal(r.status, 2, suite);
    assert.equal(r.stderr, `fixture-itch ${suite}: unknown verb 'frobnicate' (try fixture-itch ${suite} --help)\n`, suite);
  }
});

test('a bare suite without a default verb prints its help; doctor and config take their default verb on a leading flag', () => {
  for (const suite of ['build', 'rom', 'itch', 'electron', 'dev', 'vendor', 'release']) {
    const r = fx(suite);
    assert.equal(r.status, 0, suite);
    assert.match(r.stdout, new RegExp(`^fixture-itch ${suite} — `));
  }
  const d = fx('doctor', '--json', '--game', 'example');
  assert.equal(d.status, 0, d.stderr);
  assert.ok(JSON.parse(d.stdout).results.length >= 20, 'doctor --json ran `doctor run`');
  const c = fx('config', '--bogus');
  assert.equal(c.status, 2, 'config with a leading flag runs its default verb (walk), which refuses the flag');
  assert.match(c.stderr, /fixture-itch config walk: unknown option --bogus/);
});

test('the factory forwards everything after the suite verbatim, hands the kit over in the environment and returns the child\'s exit code', () => {
  const calls = [];
  const out = []; const err = [];
  const d = createDispatcher({ command: 'x-itch', tagline: 't', kitFile: '/abs/kit.mjs', bin: '/abs/bin/x-itch',
    spawn: (exe, args, opts) => { calls.push({ exe, args, opts }); return { status: 7 }; }, stdout: { write: (s) => out.push(s) }, stderr: { write: (s) => err.push(s) } });
  assert.equal(d.run(['config', 'get', 'a.b', '--json', '--game', 'my dir']), 7);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].exe, process.execPath);
  assert.equal(calls[0].args[0], path.join(SDK_ROOT, 'src/tools/config/config-router.mjs'));
  assert.deepEqual(calls[0].args.slice(1), ['get', 'a.b', '--json', '--game', 'my dir']);
  assert.equal(calls[0].opts.stdio, 'inherit');
  assert.deepEqual({ k: calls[0].opts.env.CONSOLE_KIT_KIT, c: calls[0].opts.env.CONSOLE_KIT_COMMAND, b: calls[0].opts.env.CONSOLE_KIT_BIN }, { k: '/abs/kit.mjs', c: 'x-itch', b: '/abs/bin/x-itch' });
  assert.equal(d.run(['nope']), 2);
  assert.deepEqual(err, ["x-itch: unknown suite 'nope' (try x-itch --help)\n"]);
  assert.equal(d.run([]), 0);
  assert.match(out.join(''), /^x-itch — t\n/);
  const failing = createDispatcher({ command: 'x-itch', tagline: 't', kitFile: '/abs/kit.mjs', spawn: () => ({ error: new Error('boom') }), stdout: { write() {} }, stderr: { write: (s) => err.push(s) } });
  assert.equal(failing.run(['build']), 1);
  assert.match(err.at(-1), /x-itch: could not run build router: boom/);
  assert.equal(createDispatcher({ command: 'x-itch', tagline: 't', kitFile: '/k', spawn: () => ({ status: null }), stdout: { write() {} }, stderr: { write() {} } }).run(['build']), 1, 'a signal is a failure');
});

test('a kit may add or drop a suite; the factory refuses a bad command or a relative kit file', () => {
  const d = createDispatcher({ command: 'x-itch', tagline: 't', kitFile: '/k', suites: { build: SUITE_TABLE.build, extra: ['../../elsewhere/extra-router.mjs', 'a kit suite'] }, stdout: { write() {} }, stderr: { write() {} } });
  assert.match(d.help(), /build {5}build the single file/);
  assert.match(d.help(), /extra {5}a kit suite/);
  assert.doesNotMatch(d.help(), /\n {2}rom /);
  assert.equal(d.run(['rom']), 2, 'a dropped suite is unknown');
  assert.throws(() => createDispatcher({ command: 'Bad Name', tagline: 't', kitFile: '/k' }), /command must be a name/);
  assert.throws(() => createDispatcher({ command: 'x-itch', tagline: 't', kitFile: 'rel/kit.mjs' }), /kitFile must be the absolute path/);
  assert.deepEqual(Object.keys(SUITE_TABLE), SUITES);
  assert.ok(Object.isFrozen(SUITE_TABLE));
});

test('a router run without the kit environment says so readably, exit 1, and names no path to guess', () => {
  const r = spawnSync(process.execPath, [path.join(SDK_ROOT, 'src/tools/config/config-router.mjs'), 'get', 'title'], { cwd: copy.dir, encoding: 'utf8', env: { ...process.env, CONSOLE_KIT_KIT: '', CONSOLE_KIT_COMMAND: '', CONSOLE_KIT_BIN: '' } });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no kit manifest: CONSOLE_KIT_KIT is not set/);
});

test('a router that runs the command again uses CONSOLE_KIT_BIN: `build itch` reaches `itch zip` through the fixture bin', () => {
  const r = fx('build', 'itch', '--game', 'example');
  // the single file is not built yet in this scratch copy, so the zip stops there: the point is that the nested call ran under the fixture command
  assert.match(r.stdout, /== fixture-itch itch zip/);
  assert.match(r.stderr, /fixture-itch itch zip: .*(does not exist|build it first)/);
  assert.match(r.stderr, /fixture-itch build itch: itch zip failed \(exit 1\), stopping/);
});

test('the ledger names every .js/.mjs under src/tools/ with a Run: and Doc: pointer, and nothing that is missing', () => {
  const toolsDir = path.join(SDK_ROOT, 'src/tools');
  const ledger = fs.readFileSync(path.join(toolsDir, 'README.md'), 'utf8');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(m?js)$/.test(e.name) ? [path.join(d, e.name)] : []));
  const files = walk(toolsDir).map((f) => path.relative(toolsDir, f).split(path.sep).join('/'));
  assert.ok(files.length >= 11, `found only ${files.length} tool files`);
  const bullets = ledger.split('\n').filter((l) => l.startsWith('- '));
  for (const f of files) {
    const bullet = bullets.find((b) => b.includes(`\`${f}\``));
    assert.ok(bullet, `${f} not in the ledger`);
    assert.match(bullet, /Run: /, `${f} has no Run:`);
    assert.match(bullet, /Doc: /, `${f} has no Doc:`);
  }
  for (const b of bullets) {
    const m = b.match(/^- \*\*`([^`]+)`\*\*/);
    if (m && /\.(m?js)$/.test(m[1])) assert.ok(files.includes(m[1]), `ledger lists missing file ${m[1]}`);
  }
});
