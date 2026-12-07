/**
 * png.test.mjs — src/build/png.mjs: the CRC, the 2 × 2 fixture, and round trips through the reference
 * decoder in src/tests/lib/png-decode.mjs (separate code: zlib.inflateSync + zlib.crc32).
 *
 * The fixture src/tests/fixtures/png/rgba-2x2.png holds red, green / blue, white at alpha 128. It was
 * written by encodePng on 2026-11-30 and checked outside this code: `file` reads it as "PNG image data,
 * 2 x 2, 8-bit/color RGBA", and macOS `sips -s format bmp` converts it to a BMP with those four pixels.
 * Every chunk is compared byte for byte except the compressed IDAT payload, which is compared after
 * inflating it: deflate output may differ between zlib builds while the image is the same.
 * Run: node --test src/tests/unit/png.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { encodePng, crc32, PNG_SIGNATURE } from '../../build/png.mjs';
import { decodePng, rgbaAt } from '../lib/png-decode.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const FIXTURE = path.join(ROOT, 'src/tests/fixtures/png/rgba-2x2.png');
const PIXELS_2X2 = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 128]);

test('crc32: the standard check value and agreement with zlib.crc32', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
  assert.equal(crc32(Buffer.from('IEND')), 0xae426082);
  const bytes = Buffer.alloc(4096);
  for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 131 + 7) & 0xff;
  assert.equal(crc32(bytes), zlib.crc32(bytes));
});

test('the 2 × 2 RGBA image matches the checked-in fixture', () => {
  const ours = decodePng(encodePng({ width: 2, height: 2, data: PIXELS_2X2 }));
  const fixture = decodePng(fs.readFileSync(FIXTURE));
  assert.deepEqual(ours.chunks.map((c) => c.type), ['IHDR', 'IDAT', 'IEND']);
  assert.deepEqual(ours.chunks.map((c) => c.type), fixture.chunks.map((c) => c.type));
  assert.deepEqual(ours.chunks[0].data, fixture.chunks[0].data, 'IHDR bytes');
  assert.deepEqual(ours.chunks[2].data, fixture.chunks[2].data, 'IEND bytes');
  assert.deepEqual(zlib.inflateSync(ours.chunks[1].data), zlib.inflateSync(fixture.chunks[1].data), 'IDAT after inflating');
  assert.deepEqual(fixture.rgba, PIXELS_2X2);
  assert.deepEqual(ours.rgba, PIXELS_2X2);
});

test('the 2 × 2 file: signature, IHDR fields, filter byte 0 on each row', () => {
  const buf = encodePng({ width: 2, height: 2, data: PIXELS_2X2 });
  assert.deepEqual(buf.subarray(0, 8), PNG_SIGNATURE);
  const { width, height, chunks } = decodePng(buf);
  assert.equal(width, 2);
  assert.equal(height, 2);
  assert.deepEqual([...chunks[0].data.subarray(8)], [8, 6, 0, 0, 0]);   // depth 8, RGBA, deflate, filter 0, no interlace
  const raw = zlib.inflateSync(chunks[1].data);
  assert.equal(raw.length, 2 * (1 + 8));
  assert.equal(raw[0], 0);
  assert.equal(raw[9], 0);
});

test('a 256 × 240 frame round-trips pixel for pixel, from a Uint8ClampedArray view too', () => {
  const w = 256, h = 240;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    const p = i / 4, x = p % w, y = (p - x) / w;
    data[i] = x; data[i + 1] = y; data[i + 2] = (x * y) & 0xff; data[i + 3] = 255 - (x & 0x0f);
  }
  const d = decodePng(encodePng({ width: w, height: h, data }));
  assert.equal(d.width, w);
  assert.equal(d.height, h);
  assert.deepEqual(rgbaAt(d.rgba, w, 0, 0), [0, 0, 0, 255]);
  assert.deepEqual(rgbaAt(d.rgba, w, 255, 239), [255, 239, (255 * 239) & 0xff, 255 - 15]);
  assert.ok(Buffer.from(d.rgba).equals(Buffer.from(data.buffer)), 'every pixel the same');

  // a view into a bigger buffer, at an offset: only the view's bytes are encoded
  const big = new Uint8Array(16 + 16);
  big.set(PIXELS_2X2, 16);
  assert.deepEqual(decodePng(encodePng({ width: 2, height: 2, data: big.subarray(16) })).rgba, PIXELS_2X2);
});

test('bad sizes are refused with the numbers in the message', () => {
  assert.throws(() => encodePng({ width: 2, height: 2, data: new Uint8Array(15) }), /16 bytes, got 15/);
  assert.throws(() => encodePng({ width: 0, height: 2, data: new Uint8Array(0) }), /positive integers, got 0 × 2/);
  assert.throws(() => encodePng({ width: 1.5, height: 2, data: new Uint8Array(12) }), RangeError);
});
