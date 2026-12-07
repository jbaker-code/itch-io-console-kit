/**
 * theme-contract.test.mjs — the theme contract (build-plan 2.5): a kit's `theme-<id>.css` must set every `--ui-*`
 * custom property the SDK's own sheets and screens read, on `.stage[data-theme="<id>"]`.
 *
 * Guards: the list below is derived from the SDK source (every `var(--ui-…)` under src/shell and src/build; 11 of the 16 listed
 * properties are read by the SDK's own sheets, the other 5 are the kit theme's own dialog and button look, but the contract
 * asks a theme for all 16), so a new property the SDK starts reading fails here until the contract list gains it; the fixture theme sets
 * every one of them with a value (not empty); a theme with one property removed is reported by name, which is how a
 * kit's own check would catch it; the SDK ships no theme of its own (themes belong to kits).
 *
 * Run: node --test src/tests/unit/theme-contract.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { FIXTURE_DIR } from '../lib/fixture-kit.mjs';

// The contract as written in build-plan 2.5 and docs/kit-contract.md.
const CONTRACT = ['--ui-accent', '--ui-accent-hover', '--ui-backdrop', '--ui-border', '--ui-focus', '--ui-font', '--ui-light', '--ui-muted',
  '--ui-panel', '--ui-raised', '--ui-raised-hover', '--ui-read-font', '--ui-size-l', '--ui-size-m', '--ui-size-s', '--ui-text'];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

// every --ui-* custom property the SDK reads: var(--ui-x) in a stylesheet or in markup built by a screen module
function readByTheSdk() {
  const found = new Set();
  for (const base of ['src/shell', 'src/build']) {
    for (const f of walk(path.join(SDK_ROOT, base))) {
      if (!/\.(css|mjs)$/.test(f)) continue;
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/var\((--ui-[a-z0-9-]+)/g)) found.add(m[1]);
    }
  }
  return [...found].sort();
}

const themeText = fs.readFileSync(path.join(FIXTURE_DIR, 'src/shell/styles/theme-fixture.css'), 'utf8');
// the properties a theme sets: `--ui-x: value;` declarations inside its .stage[data-theme="id"] block
function setBy(css) {
  const out = new Map();
  for (const m of css.matchAll(/(--ui-[a-z0-9-]+)\s*:\s*([^;}]+)[;}]/g)) out.set(m[1], m[2].trim());
  return out;
}
const missing = (css) => CONTRACT.filter((p) => !(setBy(css).get(p)));

test('every --ui-* property the SDK reads is on the contract list (a new one must be added to the contract and to every theme)', () => {
  const unlisted = readByTheSdk().filter((p) => !CONTRACT.includes(p));
  assert.deepEqual(unlisted, []);
  assert.ok(readByTheSdk().length >= 11, 'the scan found the SDK\'s reads (it is not scanning nothing)');
});

test('the fixture theme sets every contract property, each to a non-empty value, on its .stage[data-theme] block', () => {
  assert.deepEqual(missing(themeText), []);
  assert.match(themeText, /\.stage\[data-theme="fixture"\]\s*\{[^}]*--ui-font:/);
});

test('a theme missing one property is reported by name (the check can fail)', () => {
  for (const p of CONTRACT) {
    const broken = themeText.replace(new RegExp(`\\s*${p}\\s*:[^;]+;`), '');
    assert.deepEqual(missing(broken), [p], `removing ${p}`);
  }
  assert.deepEqual(missing(themeText.replace(/--ui-text:\s*[^;]+;/, '--ui-text: ;')), ['--ui-text'], 'an empty value does not count');
});

test('the SDK ships no theme of its own: no theme-*.css under src/shell/styles (themes are the kit\'s)', () => {
  const sheets = fs.readdirSync(path.join(SDK_ROOT, 'src/shell/styles'));
  assert.deepEqual(sheets.filter((f) => /^theme-/.test(f)), []);
});

test('the SDK does not declare the --ui-* properties itself outside a theme (a theme must be what sets them)', () => {
  for (const f of fs.readdirSync(path.join(SDK_ROOT, 'src/shell/styles'))) {
    const css = fs.readFileSync(path.join(SDK_ROOT, 'src/shell/styles', f), 'utf8');
    assert.deepEqual([...setBy(css).keys()], [], `${f} declares ${[...setBy(css).keys()].join(', ')}`);
  }
});
