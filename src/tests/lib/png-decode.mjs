/**
 * png-decode.mjs — a small reference PNG decoder for the tests, written apart from src/build/png.mjs so a
 * test can check the encoder against something that does not share its code. Uses zlib.inflateSync and
 * zlib.crc32 (Node 22.2+) rather than png.mjs's own CRC table.
 *
 * decodePng(buf) → { width, height, rgba: Uint8Array, chunks: [{ type, data, crcOk }] }
 *   8-bit, non-interlaced, colour type 2 (RGB) or 6 (RGBA); all five row filters. Throws on anything else,
 *   on a bad signature or a bad chunk CRC.
 * Not a test file: imported by src/tests/unit/*.test.mjs.
 */
import zlib from 'node:zlib';

export { decodePng, rgbaAt };

function decodePng(buf) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!sig.every((b, i) => buf[i] === b)) throw new Error('not a PNG: bad signature');
  const chunks = [];
  let at = 8;
  while (at < buf.length) {
    const len = buf.readUInt32BE(at);
    const type = buf.toString('latin1', at + 4, at + 8);
    const data = buf.subarray(at + 8, at + 8 + len);
    const crc = buf.readUInt32BE(at + 8 + len);
    const crcOk = zlib.crc32(buf.subarray(at + 4, at + 8 + len)) === crc;
    if (!crcOk) throw new Error(`chunk ${type} at ${at}: bad CRC`);
    chunks.push({ type, data, crcOk });
    at += 12 + len;
    if (type === 'IEND') break;
  }
  const ihdr = chunks.find((c) => c.type === 'IHDR');
  if (!ihdr || chunks[0] !== ihdr) throw new Error('IHDR must come first');
  const width = ihdr.data.readUInt32BE(0);
  const height = ihdr.data.readUInt32BE(4);
  const [depth, colour, , , interlace] = ihdr.data.subarray(8);
  if (depth !== 8 || interlace !== 0 || (colour !== 2 && colour !== 6)) throw new Error(`unsupported PNG: depth ${depth}, colour ${colour}, interlace ${interlace}`);
  if (chunks[chunks.length - 1].type !== 'IEND') throw new Error('no IEND');
  const bpp = colour === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(chunks.filter((c) => c.type === 'IDAT').map((c) => c.data)));
  const stride = width * bpp;
  if (raw.length !== (stride + 1) * height) throw new Error(`IDAT inflates to ${raw.length} bytes, expected ${(stride + 1) * height}`);
  const px = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= bpp ? px[y * stride + x - bpp] : 0;
      const b = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y > 0 ? px[(y - 1) * stride + x - bpp] : 0;
      let pred;
      if (f === 0) pred = 0;
      else if (f === 1) pred = a;
      else if (f === 2) pred = b;
      else if (f === 3) pred = (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else throw new Error(`row ${y}: unknown filter ${f}`);
      px[y * stride + x] = (v + pred) & 0xff;
    }
  }
  let rgba = px;
  if (bpp === 3) {
    rgba = new Uint8Array(width * height * 4);
    for (let i = 0, j = 0; i < px.length; i += 3, j += 4) { rgba[j] = px[i]; rgba[j + 1] = px[i + 1]; rgba[j + 2] = px[i + 2]; rgba[j + 3] = 255; }
  }
  return { width, height, rgba, chunks };
}

// [r, g, b, a] at (x, y) of a decoded RGBA buffer of the given width
function rgbaAt(rgba, width, x, y) {
  const i = (y * width + x) * 4;
  return [rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]];
}
