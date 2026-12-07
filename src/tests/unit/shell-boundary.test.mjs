/**
 * shell-boundary.test.mjs — only src/shell/boot.mjs touches the real world (code-design C2, C5).
 *
 * Guards: no module under src/shell/ except boot.mjs names `document`, `window`, `localStorage`,
 * `sessionStorage`, `AudioContext`, `webkitAudioContext`, `performance`, `Date`, `requestAnimationFrame`,
 * `cancelAnimationFrame`, `navigator` or `globalThis` as a variable. This is a build rule enforced on purpose
 * (test-design T8 "where it stops"), so it reads the source, but through the inliner's own scanner: comments,
 * strings and property names (`event.target.ownerDocument`, `obj.window`) do not count, only identifiers
 * used as bindings. The names are the page, storage, audio, clock and rAF, the other names for the global object (self, top,
 * parent, frames), the ways to run text as code (Function, eval) and bare window members (timers, events, location,
 * fetch, Intl, innerWidth, atob…). EXCEPTIONS is a named list with a reason per entry; it holds one local variable named `frames`.
 * A self-check proves the scan sees a real use.
 *
 * Seam 3a: the shell imports no emulator or adapter implementation and nothing kit-owned. This is an ALLOW-LIST, not a list
 * of bad names: a file under src/shell/ may import only a relative file inside src/shell/ and emulator/adapter.mjs (the
 * interface). Any other import, an unknown bare specifier or a dynamic import included, turns the test red; the kit's
 * adapter reaches boot() as the createAdapter argument.
 *
 * Run: node --test src/tests/unit/shell-boundary.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tokenize } from '../../build/inline.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const SHELL = path.join(ROOT, 'src/shell');
const FORBIDDEN = new Set([
  // the page and its storage, audio, clock and frame timer
  'document', 'window', 'localStorage', 'sessionStorage', 'AudioContext', 'webkitAudioContext', 'performance', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame', 'navigator', 'globalThis',
  // other names for the global object (`self.localStorage`, `top.document`, `parent`, `frames`)
  'self', 'top', 'parent', 'frames',
  // ways to reach the global or run text as code (`Function('return this')()`, `(0, eval)('window')`)
  'Function', 'eval',
  // bare window members: timers, events, the address, the network, locale and screen size
  'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'queueMicrotask', 'addEventListener', 'removeEventListener', 'location', 'history', 'fetch', 'XMLHttpRequest', 'WebSocket', 'Intl', 'innerWidth', 'innerHeight', 'atob', 'btoa',
]);
// Named exceptions: file (relative to the project root) → { name: reason it is allowed there }. An entry without
// a reason fails the test below. platform.mjs and testhooks.mjs get the window from boot.mjs and need none.
const EXCEPTIONS = {
  'src/shell/runtime/loop.mjs': { frames: 'a getter named frames on the loop object (get frames()), not window.frames' },
};
const ENTRY = 'boot.mjs';

function shellModules(dir = SHELL) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...shellModules(full));
    else if (/\.m?js$/.test(entry.name)) out.push(full);
  }
  return out.sort();
}

// identifiers from the list, used as variables (not after `.` or `?.`, not an object key before `:`)
function worldUses(src, file, exceptions = EXCEPTIONS) {
  const toks = tokenize(src, file);
  const hits = [];
  toks.forEach((t, i) => {
    if (t.type !== 'id' || !FORBIDDEN.has(t.value)) return;
    const prev = toks[i - 1];
    if (prev && (prev.value === '.' || prev.value === '?.')) return;
    const next = toks[i + 1];
    if (next && next.value === ':' && prev && (prev.value === '{' || prev.value === ',')) return;   // { window: … } key
    if (exceptions[file]?.[t.value]) return;
    hits.push(`${file}:${src.slice(0, t.start).split('\n').length}: ${t.value}`);
  });
  return hits;
}

test('the scan sees a real use and ignores comments, strings and properties', () => {
  const src = '// document.title\nconst s = "window";\nconst o = { window: 1 };\nx.document = 1;\nconst n = performance.now();\n';
  assert.deepEqual(worldUses(src, 'probe.mjs'), ['probe.mjs:5: performance']);
});

test('every named exception states a reason, and the exception list can excuse a use', () => {
  for (const [file, names] of Object.entries(EXCEPTIONS)) for (const [name, reason] of Object.entries(names)) assert.ok(typeof reason === 'string' && reason.length > 10, `${file}: ${name} needs a reason`);
  assert.deepEqual(worldUses('self.x;', 'p.mjs', { 'p.mjs': { self: 'a reason' } }), []);
  assert.deepEqual(worldUses('self.x;', 'p.mjs', {}), ['p.mjs:1: self']);
});

test('the scan sees every escape: self, top, parent, frames, Function, indirect eval, bare timers, events, location, fetch, Intl', () => {
  const escapes = ['self.localStorage', 'top.document', 'parent.window', 'frames[0]', "Function('return this')()", "new Function('return Date.now()')", "(0, eval)('window')", 'setTimeout(f, 1)', 'setInterval(f, 1)', 'addEventListener("x", f)', 'location.href', 'fetch("x")', 'new Intl.DateTimeFormat()', 'navigator.language', 'innerWidth', 'atob("")', 'new self.AudioContext()'];
  for (const e of escapes) assert.equal(worldUses(`const v = ${e};`, 'p.mjs').length, 1, e);
  assert.deepEqual(worldUses('const o = { self: 1, top: 2 }; o.top = o.self.parent; const { f } = o;', 'p.mjs'), [], 'keys and properties are fine');
});

test('no shell module but boot.mjs touches document, window, storage, audio, the clock or rAF', () => {
  const files = shellModules();
  assert.ok(files.length >= 9, `found ${files.length} shell modules`);
  assert.ok(files.some((f) => f.endsWith(`${path.sep}${ENTRY}`)), 'boot.mjs is there');
  const hits = [];
  for (const file of files) {
    if (path.relative(SHELL, file) === ENTRY) continue;
    hits.push(...worldUses(fs.readFileSync(file, 'utf8'), path.relative(ROOT, file)));
  }
  assert.deepEqual(hits, [], `only ${ENTRY} may touch the real world:\n${hits.join('\n')}`);
});

test('boot.mjs is where the real world is wired (the scan would see it there)', () => {
  const uses = worldUses(fs.readFileSync(path.join(SHELL, ENTRY), 'utf8'), ENTRY).map((h) => h.split(': ')[1]);
  for (const name of ['document', 'window', 'performance']) assert.ok(uses.includes(name), `${name} used in boot.mjs`);
});

// ── seam 3a: the shell takes the adapter by injection ──

// every import specifier in a module: `import 'x'`, `import ... from 'x'`, `export ... from 'x'`, and dynamic `import('x')`.
// A dynamic import whose argument is not a plain string is reported as the marker DYNAMIC_UNKNOWN, which the allow-list refuses.
// (the inliner's scanner reads comments and strings correctly)
const DYNAMIC_UNKNOWN = '<dynamic import>';
function importSpecifiers(src, file) {
  const toks = tokenize(src, file);
  const out = [];
  toks.forEach((t, i) => {
    if (t.type !== 'id' || (t.value !== 'import' && t.value !== 'from')) return;
    const prev = toks[i - 1];
    if (prev && (prev.value === '.' || prev.value === '?.')) return;   // import.meta, obj.from
    const next = toks[i + 1];
    if (t.value === 'import' && next?.type === 'str') out.push(next.value.slice(1, -1));
    if (t.value === 'from' && next?.type === 'str') out.push(next.value.slice(1, -1));
    if (t.value === 'import' && next?.value === '(') {
      const arg = toks[i + 2];
      const close = toks[i + 3];
      out.push(arg?.type === 'str' && close?.value === ')' ? arg.value.slice(1, -1) : DYNAMIC_UNKNOWN);
    }
  });
  return out;
}

// The allow-list: a file under src/shell/ may import only a relative file inside src/shell/, or the adapter interface
// (src/emulator/adapter.mjs). Everything else, a bare specifier included, is a violation. `file` and the result use absolute paths.
const ADAPTER_INTERFACE = path.join(ROOT, 'src/emulator/adapter.mjs');
function disallowedImports(src, file, shellDir = SHELL, adapter = ADAPTER_INTERFACE) {
  const bad = [];
  for (const spec of importSpecifiers(src, file)) {
    if (!spec.startsWith('./') && !spec.startsWith('../')) { bad.push(`${file} imports ${spec}: only relative files inside src/shell/ and emulator/adapter.mjs are allowed`); continue; }
    const abs = path.resolve(path.dirname(file), spec);
    const inside = path.relative(shellDir, abs);
    const insideShell = inside !== '' && !inside.startsWith('..') && !path.isAbsolute(inside);
    if (!insideShell && abs !== adapter) bad.push(`${file} imports ${spec}: it resolves outside src/shell/ and is not emulator/adapter.mjs`);
  }
  return bad;
}

test('no shell module imports anything but a relative file inside src/shell/ or the adapter interface', () => {
  const files = shellModules();
  assert.ok(files.length >= 9, `found ${files.length} shell modules`);
  const bad = files.flatMap((file) => disallowedImports(fs.readFileSync(file, 'utf8'), file).map((m) => m.replace(`${ROOT}/`, '')));
  assert.deepEqual(bad, []);
});

test('the allow-list turns red on each way out of the shell: bare emulator packages, vendored trees, adapter implementations, the Node side, escapes from src/', () => {
  const at = path.join(SHELL, 'runtime/x.mjs');
  const refused = [
    "import { Gb } from 'binjgb';",                         // an unknown bare specifier
    "import NES from 'jsnes';",
    "import 'node:fs';",
    "import { a } from '@jbaker-code/itch-io-console-kit/shell/boot.mjs';",
    "import { a } from '../../vendor/gambatte/core.js';",
    "import { a } from '../../emulator/gb-adapter.mjs';",
    "import { a } from '../../emulator/jsnes-adapter.mjs';",
    "export { a } from '../../build/schema.mjs';",
    "import { a } from '../../kit/define-kit.mjs';",
    "import { a } from '../../../package.json';",           // out of src/ altogether
    "const m = await import('binjgb');",                    // dynamic, bare
    "const m = await import(name);",                        // dynamic, unknown
    "import { a } from '/abs/path/x.mjs';",
  ];
  for (const src of refused) assert.equal(disallowedImports(src, at).length, 1, src);
  const allowed = [
    "import { a } from './sibling.mjs';",
    "import { a } from '../screens/dialog.mjs';",
    "import { a } from '../../emulator/adapter.mjs';",
    "export { a } from './x.mjs';",
    "const here = import.meta.url;",
    "const o = { from: 1 }; o.from = 2;",
  ];
  for (const src of allowed) assert.deepEqual(disallowedImports(src, at), [], src);
  assert.equal(disallowedImports("import { a } from '../emulator/adapter.mjs';", path.join(SHELL, 'boot.mjs')).length, 0, 'boot.mjs reaches the interface as ../emulator/adapter.mjs');
});

test('the import scan sees a real adapter import', () => {
  assert.deepEqual(importSpecifiers("import { x } from '../emulator/jsnes-adapter.mjs';\n// import y from './nope.mjs';\nimport './side.mjs';", 'p.mjs'), ['../emulator/jsnes-adapter.mjs', './side.mjs']);
  assert.deepEqual(importSpecifiers("await import('a'); await import(b);", 'p.mjs'), ['a', DYNAMIC_UNKNOWN]);
});

test('boot() takes the adapter factory as an argument: createAdapter is a parameter, not an import', () => {
  const src = fs.readFileSync(path.join(SHELL, ENTRY), 'utf8');
  assert.match(src, /async function boot\(\{ createAdapter,/);
  assert.ok(importSpecifiers(src, ENTRY).includes('../emulator/adapter.mjs'), 'boot validates the injected adapter with the interface module');
});

test('boot.mjs is the only shell module that names an AudioContext, localStorage or requestAnimationFrame', () => {
  for (const file of shellModules()) {
    if (path.relative(SHELL, file) === ENTRY) continue;
    const uses = worldUses(fs.readFileSync(file, 'utf8'), path.relative(ROOT, file)).filter((h) => /AudioContext|localStorage|requestAnimationFrame/.test(h));
    assert.deepEqual(uses, [], file);
  }
});
