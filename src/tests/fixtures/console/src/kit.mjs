/**
 * kit.mjs — the Fixture Pocket kit manifest: everything the SDK needs to know about this console, in one plain
 * object. Plain on purpose: it imports nothing from the SDK, so it loads from any copy of the kit.
 */
import path from 'node:path';
import * as schema from './build/schema.mjs';
import * as rom from './build/rom.mjs';
import { createAdapter } from './emulator/fixture-adapter.mjs';
import { DISPLAY, PAD, THEME_DEFAULT } from './console.mjs';

export default {
  id: 'fixture',
  name: 'Fixture Pocket',
  kitName: 'itch-io-fixture-kit',
  repoUrl: 'https://example.invalid/itch-io-fixture-kit',
  root: path.resolve(import.meta.dirname, '..'),
  romExtensions: ['.fix'],
  schema,
  rom,
  display: DISPLAY,
  theme: { default: THEME_DEFAULT },
  pad: PAD,
  createAdapter,
  emulator: {
    id: 'fakecore',
    name: 'fakecore',
    licence: 'Apache-2.0',
    licenceFile: 'src/vendor/fakecore/LICENSE',
    versionFile: 'src/vendor/fakecore/VERSION',
    licenceName: 'LICENSE.fakecore.txt',
  },
  texts: {
    aiStatement: 'Parts of this kit were written with the help of an AI model and reviewed by its author.',
    licenceSentence: ({ harnessVersion, emulatorLabel }) =>
      `This game was built with itch-io-fixture-kit ${harnessVersion}, which is Apache-2.0, and runs on ${emulatorLabel}.`,
    licenceCommentIntro: [
      'LICENCES. This file was built with itch-io-fixture-kit and carries the licences of what it contains.',
      'Each licence below is quoted in full.',
    ],
  },
  shell: {
    entry: 'src/shell/entry.mjs',
    styleDirs: ['src/shell/styles'],
    assets: [],
  },
  vendor: null,
};
