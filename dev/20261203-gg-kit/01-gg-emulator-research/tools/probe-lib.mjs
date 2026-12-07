/**
 * probe-lib.mjs: what every Game Gear probe shares, so the emulators are measured the same way.
 *
 *   SCHEDULES       frame -> button presses for each ROM: 'game' (100-squares.gg), 'lab' (square-lab.gg), 'none'
 *   runProbe(opts)  runs a driver through a schedule and returns the numbers as plain data
 *   frameStats, audioStats, flashShare, writePng   the measurements
 *
 * A driver is a plain object made fresh for each run: { frame(), pixels() -> Uint8Array RGBA 160 x 144,
 * button(name, down), audio() -> { left: number[], right: number[] } of the samples made since the last call, sampleRate }.
 * Button names are the ones a Game Gear kit would use: up down left right 1 2 start.
 *
 * Imported by the probe-*.mjs scripts; not run directly. Writes nothing unless writePng is called.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

export { SCHEDULES, CHECKPOINTS, runProbe, frameStats, audioStats, flashShare, writePng, WIDTH, HEIGHT };

const WIDTH = 160;
const HEIGHT = 144;
const HOLD = 4; // frames a scripted press is held

/** The cursor walk used in calm mode: a direction, then a knock 20 frames later. */
const WALK = ['right', 'down', 'right', 'down', 'left', 'up', 'left', 'down', 'right', 'right', 'down', 'left'];

const SCHEDULES = {
  none: new Map(),
  // 100-squares.gg: the title intro, button 1 on `play`, button 1 on `calm`, a walk with knocks, Start back to the menu,
  // Down on the menu. README.md of squares-game-gear: menus take Up/Down and button 1 or 2; calm takes the d-pad,
  // button 1 knocks, Start goes back.
  game: buildSchedule([[400, '1'], [470, '1'], ...WALK.flatMap((dir, i) => [[560 + i * 70, dir], [590 + i * 70, '1']]), [1450, 'start'], [1520, 'down']]),
  // square-lab.gg: button 2 opens the fx lab on the front menu, Right twice along the page's list, button 2 runs it,
  // then Left and button 2 again (src/lab/README.md: "Right and Left move along it ... Button 2 does it").
  lab: buildSchedule([[300, '2'], [450, 'right'], [480, 'right'], [520, '2'], [900, 'left'], [930, '2'], [1150, 'down']]),
  // square-lab.gg under load: Right three times to `all` and button 2, which knocks the whole board with the fx, twice.
  // The lab README says a dropped frame flashes the backdrop red, so flash frames here are a timing signal.
  'lab-all': buildSchedule([[300, '2'], [450, 'right'], [480, 'right'], [510, 'right'], [540, '2'], [1500, '2']]),
  // sverx's GG Test Suite (GGTestSuite.gg, read from anisse/gears web/resources): button 1 opens Video Tests, then
  // button 1 on each of its first items in turn, Start between them to go back.
  ggts: buildSchedule([[100, '1'], [200, '1'], [500, 'start'], [560, 'down'], [600, '1'], [900, 'start'], [960, 'down'], [1000, 'down'], [1040, '1']]),
};

/** Frames at which every probe records the picture (the frame index after which it is read). */
const CHECKPOINTS = {
  none: [30, 200, 400, 800, 1199],
  game: [30, 200, 399, 465, 555, 700, 1000, 1400, 1500, 1599],
  lab: [30, 299, 449, 519, 600, 800, 1000, 1199],
  'lab-all': [539, 600, 700, 900, 1200, 1499, 1600, 1800, 2399],
  ggts: [99, 199, 499, 599, 899, 1039, 1300],
};

function buildSchedule(presses) {
  const schedule = new Map();
  const add = (frame, event) => schedule.set(frame, [...(schedule.get(frame) ?? []), event]);
  for (const [frame, button] of presses) {
    add(frame, [button, true]);
    add(frame + HOLD, [button, false]);
  }
  return schedule;
}

/**
 * Runs `frames` frames of a fresh driver from makeDriver(), pressing what `schedule` says, and returns
 * { checkpoints: { [frame]: frameStats }, flashFrames, firstFlash, audio, msPerFrame }.
 * pngPrefix: when set (and pngDir), each checkpoint is also written as <pngDir>/<pngPrefix>-<frame>.png.
 */
async function runProbe({ makeDriver, schedule, checkpoints, frames, pngDir = null, pngPrefix = '' }) {
  const driver = await makeDriver();
  const left = [];
  const right = [];
  let sampleRate = 0;
  const result = { checkpoints: {}, flashFrames: 0, firstFlash: null };
  const marks = new Set(checkpoints);
  const t0 = performance.now();
  for (let f = 0; f < frames; f++) {
    for (const [button, down] of schedule.get(f) ?? []) driver.button(button, down);
    driver.frame();
    const audio = driver.audio();
    sampleRate = audio.sampleRate;
    for (const s of audio.left) left.push(s);
    for (const s of audio.right) right.push(s);
    const rgba = driver.pixels();
    if (flashShare(rgba) > 0.2) {
      result.flashFrames++;
      result.firstFlash ??= f;
    }
    if (marks.has(f)) {
      result.checkpoints[f] = frameStats(rgba);
      if (pngDir) writePng(join(pngDir, `${pngPrefix}-${f}.png`), rgba, WIDTH, HEIGHT);
    }
  }
  result.msPerFrame = +((performance.now() - t0) / frames).toFixed(3);
  result.audio = { sampleRate, left: audioStats(left, sampleRate), right: audioStats(right, sampleRate) };
  return result;
}

/** sha256 (16 hex) of the RGBA bytes, distinct colours, and the first few colours as 12-bit Game Gear values. */
function frameStats(rgba) {
  if (rgba.length !== WIDTH * HEIGHT * 4) throw new Error(`frame is ${rgba.length} bytes, expected ${WIDTH * HEIGHT * 4}`);
  const colours = new Map();
  let alphaOk = true;
  for (let i = 0; i < rgba.length; i += 4) {
    const key = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
    colours.set(key, (colours.get(key) ?? 0) + 1);
    if (rgba[i + 3] !== 255) alphaOk = false;
  }
  const top = [...colours.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  // gg12: every pixel as the 12-bit Game Gear colour it rounds to, so a core that outputs RGB565 (GPGX) compares too
  const gg = new Uint8Array(rgba.length / 4 * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4) for (let k = 0; k < 3; k++) gg[j++] = Math.round(rgba[i + k] / 17);
  return {
    hash: createHash('sha256').update(rgba).digest('hex').slice(0, 16),
    gg12: createHash('sha256').update(gg).digest('hex').slice(0, 12),
    distinct: colours.size,
    alpha255: alphaOk,
    top: top.map(([c, n]) => `${gg12(c)}x${n}`),
  };
}

/** A 24-bit colour as the 12-bit Game Gear value it came from (each channel n * 17), written rgb in hex digits. */
function gg12(c) {
  return [16, 8, 0].map((s) => Math.round(((c >> s) & 255) / 17).toString(16)).join('');
}

/** Share of the frame drawn in the ROM's dropped-frame flash colour, RGB12(15, 6, 6) (squares engine/src/pal.c). */
function flashShare(rgba) {
  let n = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (Math.round(rgba[i] / 17) === 15 && Math.round(rgba[i + 1] / 17) === 6 && Math.round(rgba[i + 2] / 17) === 6) n++;
  }
  return n / (rgba.length / 4);
}

/** Count, peak, rms, mean, and the tone's frequency from rising zero crossings of the signal minus its mean. */
function audioStats(samples, sampleRate) {
  let peak = 0;
  let sum = 0;
  let sq = 0;
  let nonZero = 0;
  for (const s of samples) {
    const a = Math.abs(s);
    if (a > peak) peak = a;
    sum += s;
    sq += s * s;
    if (s !== 0) nonZero++;
  }
  const n = samples.length || 1;
  const mean = sum / n;
  let crossings = 0;
  for (let i = 1; i < samples.length; i++) if (samples[i - 1] - mean < 0 && samples[i] - mean >= 0) crossings++;
  const seconds = samples.length / (sampleRate || 1);
  return {
    n: samples.length,
    peak: +peak.toFixed(4),
    rms: +Math.sqrt(sq / n).toFixed(4),
    mean: +mean.toFixed(4),
    nonZeroPct: +((100 * nonZero) / n).toFixed(1),
    hz: seconds > 0 ? +(crossings / seconds).toFixed(1) : 0,
  };
}

/** Writes an RGBA frame as a PNG (no filters, zlib). */
function writePng(path, rgba, w, h) {
  mkdirSync(join(path, '..'), { recursive: true });
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const table = new Int32Array(256).map((_, k) => {
    let c = k;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c;
  });
  const crc = (bytes) => {
    let c = -1;
    for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
