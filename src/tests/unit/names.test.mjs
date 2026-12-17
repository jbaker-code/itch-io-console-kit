/**
 * names.test.mjs — src/build/names.mjs against the L8 table in conventions/build-and-ship/layout-and-artifact.md,
 * using the schema's default `names` templates and One Hundred Squares 1.0.0.
 * Run: node --test src/tests/unit/names.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { namesFor, checkNameTemplates, DESKTOP_TARGETS, nameVars } from '../../build/names.mjs';
import { fixtureKit } from '../lib/fixture-kit.mjs';

const kit = await fixtureKit();
const { renderName, outputNames } = namesFor(kit);
const { defaultsObject } = kit.schema;

const config = { ...defaultsObject(), title: 'One Hundred Squares', slug: 'one-hundred-squares', version: '1.0.0' };

test('L8: single file, itch zip and release folder', () => {
  const n = outputNames(config);
  assert.equal(n.singleFile, 'itch-io-kit/dist/single-file/one-hundred-squares.html');
  assert.equal(n.itchZip, 'itch-io-kit/dist/itch-io/one-hundred-squares-html5.zip');
  assert.equal(n.releaseDir, 'itch-io-kit/releases/1.0.0/');
  assert.equal(n.desktopZip, undefined);
});

test('L8: the four desktop zips and the folder inside each', () => {
  const got = DESKTOP_TARGETS.map((t) => outputNames(config, t)).map((n) => [n.desktopZip, n.desktopFolder]);
  assert.deepEqual(got, [
    ['itch-io-kit/dist/electron/one-hundred-squares-1.0.0-mac-arm64.zip', 'One Hundred Squares 1.0.0 (macOS arm64)'],
    ['itch-io-kit/dist/electron/one-hundred-squares-1.0.0-mac-x64.zip', 'One Hundred Squares 1.0.0 (macOS x64)'],
    ['itch-io-kit/dist/electron/one-hundred-squares-1.0.0-win-x64.zip', 'One Hundred Squares 1.0.0 (Windows x64)'],
    ['itch-io-kit/dist/electron/one-hundred-squares-1.0.0-win-arm64.zip', 'One Hundred Squares 1.0.0 (Windows arm64)'],
  ]);
});

test('every placeholder renders; an unknown or empty one throws', () => {
  const vars = nameVars({ slug: 's', version: '2.0.0', title: 'T', os: 'win', arch: 'x64' });
  assert.equal(renderName('{slug}|{version}|{os}|{arch}|{osName}|{title}', vars), 's|2.0.0|win|x64|Windows|T');
  assert.throws(() => renderName('{nope}', vars), /unknown placeholder \{nope\}/);
  assert.throws(() => renderName('{os}.zip', nameVars({ slug: 's' })), /needs \{os\}/);
});

test('custom templates from the config are used', () => {
  const custom = { ...config, names: { itchZip: '{slug}-web.zip', desktopZip: '{slug}_{version}_{osName}_{arch}.zip', desktopFolder: '{title}' } };
  const n = outputNames(custom, { os: 'mac', arch: 'arm64' });
  assert.equal(n.itchZip, 'itch-io-kit/dist/itch-io/one-hundred-squares-web.zip');
  assert.equal(n.desktopZip, 'itch-io-kit/dist/electron/one-hundred-squares_1.0.0_macOS_arm64.zip');
});

test('a desktop template without {version} is reported; the defaults are clean', () => {
  assert.deepEqual(checkNameTemplates(config.names), []);
  const w = checkNameTemplates({ ...config.names, desktopZip: '{slug}-{os}-{arch}.zip', desktopFolder: '{title}' });
  assert.deepEqual(w.map((x) => x.key), ['names.desktopZip', 'names.desktopFolder']);
  assert.match(w[0].message, /has no \{version\}/);
  const noArch = checkNameTemplates({ ...config.names, desktopZip: '{slug}-{version}.zip' });
  assert.match(noArch[0].message, /no \{os\} or \{arch\}/);
  assert.deepEqual(checkNameTemplates({ ...config.names, desktopZip: '{slug}-{version}-{osName}-{arch}.zip' }), []);
});
