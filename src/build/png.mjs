/**
 * png.mjs — a small PNG encoder with no dependency beyond node:zlib.
 *
 * encodePng({ width, height, data }) → Buffer
 *   data: RGBA bytes, row-major, width × height × 4 (Uint8Array, Uint8ClampedArray or Buffer).
 *   Writes an 8-bit RGBA PNG (colour type 6, no interlace): signature, IHDR, one IDAT (every row with
 *   filter 0, deflated by zlib at level 9), IEND. The same pixels give the same bytes on the same zlib.
 *
 * crc32(bytes) → unsigned 32-bit CRC as PNG chunks use it (ISO 3309, polynomial 0xEDB88320).
 *
 * Pure: takes bytes, returns bytes, writes no file.
 */

import zlib from 'node:zlib';

export { encodePng, crc32, PNG_SIGNATURE };

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;   // a constant table: never written after this
})();

function crc32(bytes, start = 0, end = bytes.length) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// length (4) + type (4) + data + CRC over type and data (4)
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  Buffer.from(data.buffer, data.byteOffset, data.length).copy(out, 8);
  out.writeUInt32BE(crc32(out, 4, 8 + data.length), 8 + data.length);
  return out;
}

function encodePng({ width, height, data }) {
  if (!(Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0)) {
    throw new RangeError(`encodePng: width and height must be positive integers, got ${width} × ${height}`);
  }
  if (!data || data.length !== width * height * 4) {
    throw new RangeError(`encodePng: data must hold width × height × 4 = ${width * height * 4} bytes, got ${data ? data.length : 'none'}`);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;    // bit depth
  ihdr[9] = 6;    // colour type: RGBA
  ihdr[10] = 0;   // compression: deflate
  ihdr[11] = 0;   // filter method 0
  ihdr[12] = 0;   // no interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;   // filter type None
    Buffer.from(data.buffer, data.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([PNG_SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}
