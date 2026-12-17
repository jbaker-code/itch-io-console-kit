/**
 * inline.test.mjs — the import-graph inliner (src/build/inline.mjs).
 *
 * Guards: small fixture graphs under src/tests/fixtures/inline/ (diamond, re-exports, every default and named
 * form, a namespace import, a file full of import/export look-alikes in strings, comments, regexes and
 * templates) fold into one script that runs in node:vm with no module loader and returns the values native
 * modules would; each module appears once, dependencies first; a kit-shaped fixture entry folds across the
 * package boundary (its bare import of the SDK resolves through the package's exports map) and the output
 * is the same wherever the SDK and the kit live; every refusal names the file and the specifier or form;
 * expandTemplate's token and banner rules.
 *
 * Run: node --test src/tests/unit/inline.test.mjs
 */

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { foldModules, expandTemplate, tokenize, stripJsComments, InlineError, CSS_TOKEN, APP_TOKEN, TITLE_TOKEN } from '../../build/inline.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { FIXTURE_DIR, copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const FIX = path.join(ROOT, 'src/tests/fixtures/inline');

// Folds a fixture graph and runs it as a plain script (no import/export may survive), returning globalThis.result.
function foldAndRun(name, { entry = 'entry.mjs', boundary = name } = {}) {
  const folded = foldModules({ entry: path.join(FIX, name, entry), roots: [path.join(FIX, boundary)], root: ROOT });
  const ctx = vm.createContext({});
  vm.runInContext(`'use strict';\n${folded.code}`, ctx, { filename: `${name}.folded.js` });
  return { result: ctx.result, folded };
}

const refuse = (name, entry = 'entry.mjs', boundary = `refuse/${name}`) => () => foldModules({ entry: path.join(FIX, 'refuse', name, entry), roots: [path.join(FIX, boundary)], root: ROOT });

test('diamond: the shared module runs once, before both importers, and values flow through', () => {
  const { result, folded } = foldAndRun('diamond');
  assert.equal(result.order, 'd,b,c,entry');
  assert.equal(result.sum, 23);
  const rel = (f) => `src/tests/fixtures/inline/diamond/${f}`;
  assert.deepEqual(folded.modules, [rel('log.mjs'), rel('d.mjs'), rel('b.mjs'), rel('c.mjs'), rel('entry.mjs')]);
  assert.equal(folded.code.split('// ── module ').length - 1, 5, 'each module emitted exactly once');
});

test('re-exports: export *, export { b as y } from, export * as ns, a local export beats a star', () => {
  const { result } = foldAndRun('reexport');
  assert.deepEqual({ ...result }, {
    x: 'ax', why: 'bee', nsX: 'ax', nsDefault: 'a-default', shared: 'hub-wins',
    hubKeys: 'aNs,shared,x,y', hubHasDefault: false,
  });
});

test('default and named exports: named and anonymous function/class/generator defaults, expressions, renames, async', () => {
  const { result } = foldAndRun('defaults');
  assert.deepEqual({ ...result }, {
    double: 8, triple: 12, dbl: 10, addHundred: 101, anon: 'anon-class', crate: 7, crateIsBox: true, one: 1,
    renamed: 'renamed-default', alsoThis: 'other', gen: '1,2', laterIsPromise: true,
  });
});

test('import * as: a frozen namespace that reads live through getters', () => {
  const { result } = foldAndRun('namespace');
  assert.deepEqual({ ...result }, { n: 2, frozen: true, keys: 'box,bump' });
});

test('import * as reads a reassigned export live, directly and through export *, the same as native modules', async () => {
  const { result } = foldAndRun('live');
  delete globalThis.result;
  await import(pathToFileURL(path.join(FIX, 'live/entry.mjs')).href);
  const native = { ...globalThis.result };
  delete globalThis.result;
  assert.deepEqual(native, { before: 0, after: 4, star: 4, name: 'n4' }, 'native modules see every reassignment');
  assert.deepEqual({ ...result }, native, 'the fold reads the namespace live, as native does');
});

test('a named import is refused only when the exporter assigns to the binding: comparisons and arrows are not assignments', () => {
  const ok = ['x == 1', 'x === 1', 'x != 1', 'x <= 1', 'x >= 1', '(x) => 1', 'x => 1', 'o.x = 1', 'const y = x', 'x ?? 1', 'x ? 1 : 2'];
  for (const use of ok) {
    const dir = graph({ 'lib.mjs': `let x = 0;\nexport function f(o) { return ${use}; }\nexport { x };\n`, 'entry.mjs': `import { x } from './lib.mjs';\nglobalThis.result = x;\n` });
    assert.doesNotThrow(() => foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir }), `"${use}" is not an assignment to x`);
  }
  const bad = ['x = 1', 'x=-1', 'x += 1', 'x -= 1', 'x **= 2', 'x <<= 1', 'x >>>= 1', 'x &&= 1', 'x ||= 1', 'x ??= 1', 'x++', '++x', 'x--', '--x'];
  for (const use of bad) {
    const dir = graph({ 'lib.mjs': `let x = 0;\nexport function f() { ${use}; }\nexport { x };\n`, 'entry.mjs': `import { x } from './lib.mjs';\nglobalThis.result = x;\n` });
    assert.throws(() => foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir }), /imports "x" by name from "\.\/lib\.mjs", but lib\.mjs:2 reassigns the binding "x"/, `"${use}" assigns to x`);
  }
});

test('destructuring assignment and for…of / for…in to an exported binding are refused by name, and native modules do see them live', async () => {
  const forms = ['[x] = [5]', '[, x] = [0, 5]', '[a, [x]] = [1, [5]]', '({ x } = { x: 5 })', '({ k: x } = { k: 5 })', '({ x = 9 } = { x: 5 })', 'for (x of [5]) ;', 'for (x in { k: 1 }) ;', 'for ([x] of [[5]]) ;', 'for ({ x } of [{ x: 5 }]) ;'];
  for (const use of forms) {
    const lib = `let x = 0;\nlet a;\nexport function f() { ${use} }\nexport { x };\n`;
    const dir = graph({ 'lib.mjs': lib, 'entry.mjs': `import { x } from './lib.mjs';\nglobalThis.result = x;\n`, 'live.mjs': `import * as ns from './lib.mjs';\nns.f();\nglobalThis.result = ns.x;\n` });
    assert.throws(() => foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir }), /imports "x" by name from "\.\/lib\.mjs", but lib\.mjs:3 reassigns the binding "x"/, `"${use}" assigns to x`);
    delete globalThis.result;
    await import(pathToFileURL(path.join(dir, 'live.mjs')).href);
    assert.notEqual(globalThis.result, 0, `native modules see "${use}" change x`);
    delete globalThis.result;
    const folded = foldModules({ entry: path.join(dir, 'live.mjs'), roots: [dir], root: dir });
    const ctx = vm.createContext({});
    vm.runInContext(folded.code, ctx);
    assert.equal(ctx.result, native(use), `the namespace import of "${use}" reads the same live value`);
  }
  function native(use) { return use.includes('in {') ? 'k' : 5; }
});

test('names that look assigned but are not: later declarators, parameter defaults, defaults inside patterns, declarations', () => {
  const ok = [
    'const a = 1, b = 2;\nexport { b };',
    'let b = 2;\nexport function g(b = 1) { return b; }\nexport { b };',
    'let b = 2;\nexport const g = (b = 1) => b;\nexport { b };',
    'let b = 2;\nexport function g(q, b = 1) { return b; }\nexport { b };',
    'let b = 2;\nexport function g({ q } = {}, [r] = []) { return q + r; }\nexport { b };',
    'let b = 2, c = 3;\nexport { b };',
    'let b = 2;\nexport function g() { const [b2] = [1]; const { b: c } = { b: 1 }; for (const b3 of [1]) ; return b2 + c; }\nexport { b };',
    'let b = 2;\nexport function g(o) { return { b: 1 }.b + o.b + o[b]; }\nexport { b };',
    'let b = 2;\nexport function g() { let [q = b] = []; ({ q = b } = {}); return q; }\nexport { b };',
  ];
  for (const body of ok) {
    const dir = graph({ 'lib.mjs': `${body}\n`, 'entry.mjs': `import { b } from './lib.mjs';\nglobalThis.result = b;\n` });
    assert.doesNotThrow(() => foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir }), body);
  }
});

test('look-alikes in strings, comments, regexes and templates are left alone; a multi-line import is read', () => {
  const { result, folded } = foldAndRun('tricky');
  assert.equal(result.quote, "import z from './nope.mjs'; export let q");
  assert.equal(result.single, 'say "</script>" safely');
  assert.equal(result.tmpl, "a bc 2 import('./nope.mjs') }");
  assert.equal(result.reSource, '["\'`]\\/{2}import\\(');
  assert.equal(result.half, 5);
  assert.equal(result.props, 6);
  assert.equal(result.arrow, 'none');
  assert.equal(folded.modules.length, 2);
  assert.doesNotMatch(folded.code, /<\/script/i, 'a "</script" in a module is escaped so it cannot close the inline tag');
});

// Scratch folders for one-off graphs, under the OS temp folder (test-design T19), removed in after().
const scratch = [];
after(() => { for (const d of scratch) if (d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(d, { recursive: true, force: true }); });
function graph(files) {
  fs.mkdirSync(path.join(scratchRoot(SDK_ROOT), 't2-01'), { recursive: true });
  const made = fs.mkdtempSync(path.join(scratchRoot(SDK_ROOT), 't2-01', 'inline-'));
  scratch.push(made);                   // the os.tmpdir() spelling, which the after() guard checks
  const dir = fs.realpathSync(made);    // /var → /private/var on macOS, so the boundary compare sees real paths
  for (const [name, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true }); fs.writeFileSync(path.join(dir, name), text); }
  return dir;
}

test('a property named __consoleKit… (window.__consoleKit, the test hooks) is allowed; only a binding is reserved', () => {
  const dir = graph({ 'entry.mjs': 'const host = {};\nhost.__consoleKit = 1;\nglobalThis.result = host?.__consoleKit;\n' });
  const folded = foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir });
  const ctx = vm.createContext({});
  vm.runInContext(folded.code, ctx);
  assert.equal(ctx.result, 1);
});

test('await is refused at module top level (any form) but fine inside an async function, as a property, or in a braceless async arrow', () => {
  const refused = (src) => {
    const dir = graph({ 'entry.mjs': src });
    return () => foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir });
  };
  for (const src of [
    'export const x = await Promise.resolve(1);\n',
    'await Promise.resolve(1);\nexport const x = 1;\n',
    'const rows = [];\nfor await (const r of rows) { void r; }\nexport const x = 1;\n',
    'async function f() { return 1; }\nawait f();\nexport const x = 1;\n',
    'const f = async () => 1;\nawait f();\nexport const x = 1;\n',
  ]) assert.throws(refused(src), (e) => e instanceof InlineError && /top-level await is not supported/.test(e.message), src);
  for (const src of [
    'export async function f() { return await Promise.resolve(1); }\n',
    'export const f = async () => await Promise.resolve(1);\n',
    'export const f = async () => { for await (const r of []) { void r; } };\n',
    'const o = { await: 1 };\nexport const x = o.await;\n',
  ]) assert.doesNotThrow(refused(src), src);
});

test('the folded code of a top-level await would not parse, which is why the fold refuses it first', () => {
  assert.throws(() => new vm.Script('(function () { const x = await Promise.resolve(1); })'), SyntaxError);
});

test('import.meta is allowed (it is not an import statement) and kept verbatim', () => {
  const dir = graph({ 'entry.mjs': 'export const where = import.meta.url;\n' });
  const folded = foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir });
  assert.match(folded.code, /const where = import\.meta\.url;/);
});

// ── across the package boundary (seam 3b) ──

const SDK_PKG = { '@jbaker-code/itch-io-console-kit': { dir: SDK_ROOT, exports: JSON.parse(fs.readFileSync(path.join(SDK_ROOT, 'package.json'), 'utf8')).exports } };

test('a kit-shaped entry that imports the SDK by its package name folds, with SDK files labelled by package', () => {
  const folded = foldModules({ entry: path.join(FIXTURE_DIR, 'src/shell/entry.mjs'), roots: [path.join(FIXTURE_DIR, 'src'), path.join(SDK_ROOT, 'src')], packages: SDK_PKG, root: FIXTURE_DIR });
  assert.ok(folded.modules.includes('@jbaker-code/itch-io-console-kit/src/shell/boot.mjs'), folded.modules.join(', '));
  assert.ok(folded.modules.includes('@jbaker-code/itch-io-console-kit/src/shell/runtime/display.mjs'), 'the SDK\'s own relative imports follow');
  assert.ok(folded.modules.includes('src/emulator/fixture-adapter.mjs'), 'the kit\'s own files are labelled from the kit root');
  assert.equal(folded.modules.at(-1), 'src/shell/entry.mjs');
  assert.equal(new Set(folded.modules).size, folded.modules.length, 'no module twice');
  assert.ok(folded.modules.indexOf('@jbaker-code/itch-io-console-kit/src/shell/boot.mjs') < folded.modules.indexOf('src/shell/entry.mjs'), 'dependencies first');
  assert.doesNotMatch(folded.code, /^\s*(import|export)\s/m, 'no import or export statement survives');
  assert.ok(!folded.code.includes(SDK_ROOT) && !folded.code.includes(FIXTURE_DIR), 'no machine path in the output');
});

test('the fold is byte-identical wherever the SDK is reached from: in place, or through a node_modules symlink in a copied kit', async () => {
  const inPlace = foldModules({ entry: path.join(FIXTURE_DIR, 'src/shell/entry.mjs'), roots: [path.join(FIXTURE_DIR, 'src'), path.join(SDK_ROOT, 'src')], packages: SDK_PKG, root: FIXTURE_DIR });
  const copy = await copyFixtureKit();
  try {
    const linked = foldModules({ entry: path.join(copy.dir, 'src/shell/entry.mjs'), roots: [path.join(copy.dir, 'src'), path.join(SDK_ROOT, 'src')], packages: SDK_PKG, root: copy.dir });
    assert.equal(linked.code, inPlace.code);
    assert.deepEqual(linked.modules, inPlace.modules);
  } finally { copy.cleanup(); }
});

test('refuses: a package subpath its exports map does not list, naming the package', () => {
  const dir = graph({ 'entry.mjs': "import x from '@jbaker-code/itch-io-console-kit/nope/x.mjs';\n" });
  assert.throws(() => foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir, path.join(SDK_ROOT, 'src')], packages: SDK_PKG, root: dir }),
    /entry\.mjs: import "@jbaker-code\/itch-io-console-kit\/nope\/x\.mjs" is not exported by @jbaker-code\/itch-io-console-kit/);
});

test('refuses: any other bare specifier, naming the packages that are allowed', () => {
  const dir = graph({ 'entry.mjs': "import x from 'left-pad';\n" });
  assert.throws(() => foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], packages: SDK_PKG, root: dir }),
    /entry\.mjs: import "left-pad" is a bare specifier; .*or the packages @jbaker-code\/itch-io-console-kit/);
  assert.throws(() => foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir }), /is a bare specifier; the single file can only fold relative imports of files under/);
});

test('exports map forms: exact keys and a * pattern resolve; a conditions object or an array is refused', () => {
  const dir = graph({ 'entry.mjs': "import { a } from 'pkg/lib/a.mjs';\nimport { b } from 'pkg';\nglobalThis.result = a + b;\n" });
  const pkgDir = graph({ 'src/lib/a.mjs': 'export const a = 1;\n', 'src/main.mjs': 'export const b = 2;\n' });
  const base = { entry: path.join(dir, 'entry.mjs'), roots: [dir, path.join(pkgDir, 'src')], root: dir };
  const ok = foldModules({ ...base, packages: { pkg: { dir: pkgDir, exports: { '.': './src/main.mjs', './lib/*': './src/lib/*' } } } });
  const ctx = vm.createContext({}); vm.runInContext(`'use strict';\n${ok.code}`, ctx);
  assert.equal(ctx.result, 3);
  assert.throws(() => foldModules({ ...base, packages: { pkg: { dir: pkgDir, exports: { '.': { import: './src/main.mjs' }, './lib/*': './src/lib/*' } } } }), /not a plain string target/);
  assert.throws(() => foldModules({ ...base, packages: { pkg: { dir: pkgDir, exports: { '.': ['./src/main.mjs'], './lib/*': './src/lib/*' } } } }), /not a plain string target/);
});

test('refuses: an exports target whose file is outside every root', () => {
  const dir = graph({ 'entry.mjs': "import x from 'pkg';\n" });
  const pkgDir = graph({ 'src/main.mjs': 'export default 1;\n' });
  assert.throws(() => foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], packages: { pkg: { dir: pkgDir, exports: { '.': './src/main.mjs' } } }, root: dir }), /entry\.mjs: import "pkg" resolves outside/);
});

test('folding is deterministic: two folds of the same graph are identical strings', () => {
  const a = foldModules({ entry: path.join(ROOT, 'src/shell/boot.mjs'), roots: [path.join(ROOT, 'src')], root: ROOT });
  const b = foldModules({ entry: path.join(ROOT, 'src/shell/boot.mjs'), roots: [path.join(ROOT, 'src')], root: ROOT });
  assert.equal(a.code, b.code);
  assert.ok(!a.code.includes(ROOT), 'no machine path in the output');
});

// ── refusals: each names the file and what was wrong ──

const refusals = [
  // names the specifier when it is a string literal (phase T2-02, verifier C3 of T2-01)
  ['dynamic', /refuse\/dynamic\/entry\.mjs:1: dynamic import\('\.\/other\.mjs'\) is not allowed/],
  ['live-named', /refuse\/live-named\/entry\.mjs: imports "count" by name from "\.\/counter\.mjs", but src\/tests\/fixtures\/inline\/refuse\/live-named\/counter\.mjs:3 reassigns the binding "count"/],
  ['live-reexport', /refuse\/live-reexport\/entry\.mjs: imports "current" by name from "\.\/hub\.mjs", but src\/tests\/fixtures\/inline\/refuse\/live-reexport\/state\.mjs:2 reassigns the binding "mode"/],
  ['ambiguous', /refuse\/ambiguous\/entry\.mjs: imports "shared" from "\.\/hub\.mjs", which does not export it: "shared" is ambiguous there, provided by both export \* from "\.\/a\.mjs" and export \* from "\.\/b\.mjs"/],
  ['bare', /refuse\/bare\/entry\.mjs: import "some-package" is a bare specifier/],
  ['cycle', /import cycle: src\/tests\/fixtures\/inline\/refuse\/cycle\/a\.mjs → src\/tests\/fixtures\/inline\/refuse\/cycle\/b\.mjs → src\/tests\/fixtures\/inline\/refuse\/cycle\/a\.mjs/],
  ['missing-name', /refuse\/missing-name\/entry\.mjs: imports "nothere" from "\.\/lib\.mjs", which does not export it \(it exports: here\)/],
  ['export-let', /refuse\/export-let\/entry\.mjs:1: export let is not supported/],
  ['missing-file', /refuse\/missing-file\/entry\.mjs: import "\.\/gone\.mjs": no such file/],
  ['multi-const', /refuse\/multi-const\/entry\.mjs:1: export const with several declarators is not supported/],
  ['not-js', /refuse\/not-js\/entry\.mjs: import "\.\/data\.json" is not a \.js or \.mjs file/],
  ['attributes', /refuse\/attributes\/entry\.mjs:1: import attributes \(with \{ … \}\) are not supported: '\.\/lib\.mjs'/],
  ['html-comment', /refuse\/html-comment\/entry\.mjs:1: "<!--" cannot appear inside an inline <script>/],
  ['reserved', /refuse\/reserved\/entry\.mjs:1: the name __consoleKitM0 is reserved for the inliner/],
  ['toplevel-await', /refuse\/toplevel-await\/entry\.mjs:1: top-level await is not supported in the single file/],
  ['dup-export', /refuse\/dup-export\/entry\.mjs: "a" is exported twice/],
];
for (const [name, message] of refusals) {
  test(`refuses: ${name}`, () => {
    assert.throws(refuse(name), (err) => {
      assert.ok(err instanceof InlineError, `an InlineError, got ${err?.name}: ${err?.message}`);
      assert.match(err.message, message);
      return true;
    });
  });
}

test('refuses: a relative import that leaves the boundary, naming the file, the specifier and where it went', () => {
  assert.throws(refuse('outside', 'inner/entry.mjs', 'refuse/outside/inner'), (err) => {
    assert.ok(err instanceof InlineError);
    assert.match(err.message, /refuse\/outside\/inner\/entry\.mjs: import "\.\.\/outside\.mjs" resolves outside src\/tests\/fixtures\/inline\/refuse\/outside\/inner\/ \(src\/tests\/fixtures\/inline\/refuse\/outside\/outside\.mjs\)/);
    assert.equal(err.specifier, '../outside.mjs');
    return true;
  });
});

test('refuses: absolute specifiers and URLs as well as bare ones', () => {
  for (const spec of ['/etc/passwd.js', 'https://example.com/x.mjs', 'node:fs']) {
    const dir = graph({ 'entry.mjs': `import x from '${spec}';\n` });
    assert.throws(() => foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir }), new RegExp(`entry\\.mjs: import "${spec.replace(/[./]/g, '\\$&')}" is (an absolute path or URL|a bare specifier)`));
  }
});

test('refuses: an entry outside the boundary', () => {
  assert.throws(() => foldModules({ entry: path.join(FIX, 'diamond/entry.mjs'), roots: [path.join(FIX, 'reexport')], root: ROOT }), /entry src\/tests\/fixtures\/inline\/diamond\/entry\.mjs is outside/);
});

// ── the scanner ──

test('tokenize: depth, strings, templates with nested ${ }, regex versus division', () => {
  const toks = tokenize('a = `x${ {b: `y${c}`} }z` / 2; r = /}/g; d = e / f / g;');
  const regex = toks.filter((t) => t.type === 'regex').map((t) => t.value);
  assert.deepEqual(regex, ['/}/g']);
  assert.equal(toks.filter((t) => t.value === '/').length, 3, 'three divisions');
  assert.ok(toks.every((t) => t.depth >= 0));
  assert.equal(toks.at(-1).depth, 0);
  assert.throws(() => tokenize('x = "open', 'f.mjs'), /f\.mjs:1: unterminated string/);
  assert.throws(() => tokenize('x = (1', 'f.mjs'), /unclosed \(/);
});

test('tokenize: a slash right after a block-closing } starts a regular expression, after ) it is division', () => {
  const toks = tokenize('if (a) {}\n/x+/.test(s); y = (b) / 2;');
  assert.deepEqual(toks.filter((t) => t.type === 'regex').map((t) => t.value), ['/x+/']);
  assert.equal(toks.filter((t) => t.value === '/').length, 1, 'the slash after ) is one division');
});

// ── the template ──

const TEMPLATE = `<!doctype html>\n<html><head><title>${TITLE_TOKEN}</title>${CSS_TOKEN}</head><body><canvas></canvas>${APP_TOKEN}</body></html>\n`;
const BANNER = '<!-- GENERATED by console-kit build single from example/ (s 1.0.0, harness 0.1.0), do not edit -->';

test('expandTemplate: tokens expanded once each, the banner right after the doctype, $ patterns kept literally', () => {
  const html = expandTemplate({ template: TEMPLATE, css: '<style>a{}</style>', app: '<script type="module">x = "$&$1";</script>', banner: BANNER, title: 'Tom & "Jerry" <3 $&' });
  assert.equal(html, `<!doctype html>\n${BANNER}\n<html><head><title>Tom &amp; &quot;Jerry&quot; &lt;3 $&amp;</title><style>a{}</style></head><body><canvas></canvas><script type="module">x = "$&$1";</script></body></html>\n`);
  const noticed = expandTemplate({ template: TEMPLATE, css: '', app: '', banner: BANNER, title: 't', notice: '<!--\nLICENCE TEXT\n-->' });
  assert.ok(noticed.startsWith(`<!doctype html>\n${BANNER}\n<!--\nLICENCE TEXT\n-->\n<html>`), 'without a <meta charset> the notice comment follows the banner');
  const withMeta = `<!doctype html>\n<html><head>\n<meta charset="utf-8">\n<title>${TITLE_TOKEN}</title>${CSS_TOKEN}</head><body>${APP_TOKEN}</body></html>\n`;
  const big = expandTemplate({ template: withMeta, css: '', app: '', banner: BANNER, title: 't', notice: `<!--\n${'x'.repeat(5000)}\n-->` });
  assert.ok(big.indexOf('<meta charset="utf-8">') < 1024, 'the charset stays in the first 1,024 bytes');
  assert.ok(big.indexOf('<meta charset="utf-8">') < big.indexOf('xxxxx'), 'the notice comes after the charset, inside <head>');
});

test('expandTemplate: refuses a missing, doubled or unknown token, no doctype, a bad banner', () => {
  const run = (template, banner = BANNER) => () => expandTemplate({ template, css: '', app: '', banner });
  assert.throws(run(TEMPLATE.replace(CSS_TOKEN, '')), /<<console-kit:css>> must appear exactly once, found 0/);
  assert.throws(run(TEMPLATE.replace(APP_TOKEN, APP_TOKEN + APP_TOKEN)), /<<console-kit:app>> must appear exactly once, found 2/);
  assert.throws(run(TEMPLATE.replace('<canvas>', '<<console-kit:title>><canvas>')), /<<console-kit:title>> must appear exactly once, found 2/);
  assert.throws(run(TEMPLATE.replace(TITLE_TOKEN, '')), /<<console-kit:title>> must appear exactly once, found 0/);
  assert.throws(run(TEMPLATE.replace('<canvas>', '<<console-kit:font>><canvas>')), /unknown token <<console-kit:font>>/);
  const withNotice = (notice) => () => expandTemplate({ template: TEMPLATE, css: '', app: '', banner: BANNER, notice });
  assert.throws(withNotice('<!-- one line -->'), /notice must be one HTML comment/);
  assert.throws(withNotice('<!--\nhas -- inside\n-->'), /without "--" inside/);
  assert.throws(run(TEMPLATE.replace('<!doctype html>\n', '')), /must start with <!doctype html>/);
  assert.throws(run(TEMPLATE, '<!-- has -- inside -->'), /banner must be one HTML comment line/);
});

test('stripJsComments: line and block comments go, literals keep their comment-looking text, separators and newlines survive', () => {
  const src = [
    '// docblock <placeholder>',
    'const a = 1; // trailing',
    '/* block',
    '   over lines */',
    'const s = "// not a comment /* nor this */";',
    'const t = `line // kept',
    '  /* kept */ ${ /* gone */ 1 + 1 }`;',
    'const r = /\\/\\*/.test("/*");',
    'const x = a/*x*/+/*y*/a;',
    'function f() { return /*',
    '*/ 5; }',
    '',
    '',
    '',
    '/*! keep me */',
    '/** @license MIT */',
    'const end = 2;',
  ].join('\n');
  const out = stripJsComments(src, 'sample.mjs');
  assert.doesNotMatch(out, /docblock|trailing|block\n|gone/);
  assert.ok(out.includes('"// not a comment /* nor this */"'), 'a string is untouched');
  assert.ok(out.includes('line // kept\n  /* kept */ ${'), 'a template is untouched byte for byte');
  assert.ok(out.includes('/\\/\\*/'), 'a regex literal is untouched');
  assert.ok(/a \+ ?a|a\s\+\sa/.test(out), 'a block comment between tokens leaves a separator');
  assert.match(out, /return\n\s*5/, 'a block comment holding a newline keeps the newline (ASI)');
  assert.ok(out.includes('/*! keep me */') && out.includes('@license MIT'), '/*! and @license survive');
  assert.doesNotMatch(out, /\n\n\n\n/, 'at most one blank line survives');
  assert.deepEqual(tokenize(out).map((t) => t.value), tokenize(src).map((t) => t.value), 'same tokens');
});

test('stripJsComments: the token-equality safety net throws InlineError when stripping would change the code', () => {
  // A hashbang line is skipped by the tokenizer, but the gap scan sees its `/*` as a block comment and eats on to a `*/` on a
  // later line that the tokenizer had read as part of a `//` comment. Stripping would leave `a` as live code, so it must refuse.
  const hostile = '#!/*x\n//*/a';
  assert.deepEqual(tokenize(hostile, 'hostile.mjs'), [], 'the original has no code tokens');
  assert.throws(() => stripJsComments(hostile, 'hostile.mjs'), (err) => err instanceof InlineError && err.file === 'hostile.mjs' && /hostile\.mjs: comment strip changed the code; the inliner refuses to ship it/.test(err.message));
  // the same shape with no hashbang is ordinary source and strips cleanly (the guard fires on the mismatch, not on the comment)
  assert.doesNotThrow(() => stripJsComments('/*x\n//*/\nconst a = 1;\n', 'fine.mjs'));
});

test('stripJsComments: a banner, a @preserve block and every comment-looking literal survive; sentinel docblocks and trailing comments do not', () => {
  const src = [
    '/*! (c) banner <contact-email> */',
    '/**',
    ' * docblock: console-kit:one-hundred-squares, <contact-email>, https://<itch-user>.itch.io/<game>',
    ' */',
    '/* @preserve keep this one */',
    'const a = 8, b = 2, c = 2;',
    'const d = a / b / c; // <contact-email>',
    'const e = "x" + `// <itch-user> ${ a /* one-hundred-squares */ } /* <placeholder> */`;',
    "const f = /<contact-email>\\/\\*[/]/g; // done",
    "const g = '// one-hundred-squares';",
    '',
  ].join('\n');
  const out = stripJsComments(src, 'sentinels.mjs');
  assert.ok(out.includes('/*! (c) banner <contact-email> */'), '/*! survives, even holding a placeholder');
  assert.ok(out.includes('/* @preserve keep this one */'), '@preserve survives');
  assert.ok(!out.includes('docblock') && !out.includes('console-kit:one-hundred-squares') && !out.includes('https://<itch-user>') && !out.includes('// done'), 'docblock and line comments are gone');
  assert.ok(out.includes('`// <itch-user> ${ a  } /* <placeholder> */`') || out.includes('`// <itch-user> ${ a   } /* <placeholder> */`'), 'template text survives; a comment inside ${ } goes');
  assert.ok(out.includes('/<contact-email>\\/\\*[/]/g'), 'a regex literal survives untouched');
  assert.ok(out.includes("'// one-hundred-squares'"), 'a string survives untouched');
  assert.ok(out.includes('a / b / c'), 'division is not mistaken for a regex');
  assert.deepEqual(tokenize(out).map((t) => t.value), tokenize(src).map((t) => t.value), 'same tokens');
});

test('foldModules strips comments from folded modules but keeps its own module markers, and the page still runs', () => {
  const dir = fs.mkdtempSync(path.join(scratchRoot(ROOT), 'strip-'));
  fs.writeFileSync(path.join(dir, 'entry.mjs'), [
    '/**',
    ' * docblock with <placeholder>, https://<itch-user>.itch.io/<game> and console-kit:one-hundred-squares:',
    ' */',
    'globalThis.result = 40 + 2; // <contact-email>',
    '',
  ].join('\n'));
  const folded = foldModules({ entry: path.join(dir, 'entry.mjs'), roots: [dir], root: dir });
  for (const word of ['<placeholder>', '<itch-user>', 'one-hundred-squares', '<contact-email>']) assert.ok(!folded.code.includes(word), word);
  assert.equal(folded.code.split('// ── module ').length - 1, 1, 'the generated marker stays');
  const ctx = vm.createContext({});
  vm.runInContext(`'use strict';\n${folded.code}`, ctx);
  assert.equal(ctx.result, 42);
});
