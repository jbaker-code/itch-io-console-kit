#!/usr/bin/env node
/**
 * make-rom.mjs — regenerates every ROM the SDK's tests use, so none of them is an opaque blob.
 *
 * node src/tests/fixtures/console/make-rom.mjs
 *
 * A Fixture Pocket ROM is "FIXT", cart type, flags, seed, then payload (see src/build/rom.mjs). The ROMs are a
 * few dozen bytes; the output is committed. Re-running changes nothing unless this file changes.
 *   console/example/game.fix            cart 2, seed 7 (the passing game)
 *   <folder>/*.fix in the sibling fixture folders (good, two-roms, ...), each a valid ROM with its own seed,
 *   except bad-mapper/game.fix (cart type 9: valid header, unsupported) and bad-header/broken.fix (not a ROM,
 *   written by hand).
 */
import fs from 'node:fs';
import path from 'node:path';

export { makeRom };

const here = import.meta.dirname;
const fixtures = path.resolve(here, '..');

function makeRom({ cart = 1, flags = 0, seed = 0, payload = 16 } = {}) {
  const out = new Uint8Array(7 + payload);
  out.set([0x46, 0x49, 0x58, 0x54, cart, flags, seed]);
  for (let i = 0; i < payload; i++) out[7 + i] = (seed * 31 + i * 7) & 0xff;
  return out;
}

const jobs = [
  [path.join(here, 'example/game.fix'), makeRom({ cart: 2, seed: 7 })],
  [path.join(fixtures, 'good/game.fix'), makeRom({ cart: 1, seed: 1 })],
  [path.join(fixtures, 'bad-mapper/game.fix'), makeRom({ cart: 9, seed: 2 })],
  [path.join(fixtures, 'big-icon/game.fix'), makeRom({ cart: 1, seed: 3 })],
  [path.join(fixtures, 'dup-keys/game.fix'), makeRom({ cart: 1, seed: 4 })],
  [path.join(fixtures, 'placeholder-text/game.fix'), makeRom({ cart: 1, seed: 5 })],
  [path.join(fixtures, 'reserved-name/game.fix'), makeRom({ cart: 1, seed: 6 })],
  [path.join(fixtures, 'two-roms/first.fix'), makeRom({ cart: 1, seed: 8 })],
  [path.join(fixtures, 'two-roms/second.fix'), makeRom({ cart: 1, seed: 9 })],
  [path.join(fixtures, 'roms/crash.fix'), makeRom({ cart: 1, flags: 1, seed: 10 })],
  [path.join(fixtures, 'roms/flat.fix'), makeRom({ cart: 1, flags: 2, seed: 11 })],
  [path.join(fixtures, 'roms/slow-start.fix'), makeRom({ cart: 1, flags: 4, seed: 12 })],
];
if (import.meta.filename === process.argv[1]) {
  for (const [file, bytes] of jobs) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, bytes);
    console.log(`${path.relative(fixtures, file)}  ${bytes.length} bytes`);
  }
}
