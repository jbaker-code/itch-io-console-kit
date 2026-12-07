/**
 * probe-lib.mjs — shared helpers for the GB emulator probes: frame statistics (sha256 of the RGBA pixels,
 * distinct colour count, non-black share) and audio statistics (sample count, peak, rms, mean, AC swing,
 * non-zero share), plus the scripted button schedule used by every probe so results compare.
 * Imported by probe-*.mjs; not run directly. Inputs: an RGBA byte array / a Float32Array of samples.
 */
import { createHash } from 'node:crypto';

export function frameStats(rgba) {
  const bytes = Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  const colours = new Set();
  let nonBlack = 0;
  const px = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) {
    colours.add((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]);
    if (rgba[i] | rgba[i + 1] | rgba[i + 2]) nonBlack++;
  }
  // structHash: hash of each pixel replaced by the luminance rank of its colour within the frame, so two emulators that
  // draw the same picture in different colours (different DMG palette, colour correction) still compare equal
  const lum = (c) => ((c >> 16) & 255) * 0.299 + ((c >> 8) & 255) * 0.587 + (c & 255) * 0.114;
  const ranked = [...colours].sort((a, b) => lum(a) - lum(b));
  const rank = new Map(ranked.map((c, i) => [c, i]));
  const idx = Buffer.alloc(px);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j++) idx[j] = rank.get((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]);
  const structHash = createHash('sha256').update(idx).digest('hex').slice(0, 12);
  return { hash, structHash, distinct: colours.size, nonBlackPct: +(100 * nonBlack / px).toFixed(1), palette: [...colours].slice(0, 8).map((c) => c.toString(16).padStart(6, '0')) };
}

export function audioStats(samples) {
  let peak = 0, sum = 0, sq = 0, nz = 0;
  for (const s of samples) { const a = Math.abs(s); if (a > peak) peak = a; sum += s; sq += s * s; if (s !== 0) nz++; }
  const n = samples.length || 1;
  const mean = sum / n;
  let swing = 0; // peak |s - mean|: AC content independent of a constant offset
  for (const s of samples) { const a = Math.abs(s - mean); if (a > swing) swing = a; }
  return { n: samples.length, peak: +peak.toFixed(4), rms: +Math.sqrt(sq / n).toFixed(4), mean: +mean.toFixed(4), swing: +swing.toFixed(4), nonZeroPct: +(100 * nz / n).toFixed(1) };
}

/**
 * Frame -> [button, down] events applied before running that frame. Same for every emulator.
 * Start at 60; then from 100 every 40 frames a 4-frame A press, and 20 frames after each A a 4-frame d-pad press
 * (right, down, right, down ...), so a game that needs a few presses to get from title to play gets there.
 */
export const SCHEDULE = new Map();
function press(frame, button) { SCHEDULE.set(frame, [[button, true]]); SCHEDULE.set(frame + 4, [[button, false]]); }
press(60, 'start');
for (let f = 100, i = 0; f < 700; f += 40, i++) { press(f, 'a'); press(f + 20, i % 2 ? 'down' : 'right'); }
export const FRAMES = 700;

/** Writes an RGBA frame as a PNG (zlib deflate, no filters) when PNG_DIR is set; returns the path or null. */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
export function maybePng(name, rgba, w, h) {
  const dir = process.env.PNG_DIR;
  if (!dir) return null;
  mkdirSync(dir, { recursive: true });
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  const p = join(dir, name + '.png');
  writeFileSync(p, png);
  return p;
}
