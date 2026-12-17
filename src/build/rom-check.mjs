/**
 * rom-check.mjs — the headless boot behind `<command> rom check`: parse a press list, drive an adapter
 * through it, hand back the frames to save. Pure: takes an adapter and bytes, prints and writes nothing. The adapter's
 * load() may be asynchronous, so runRomCheck is.
 *
 * Press list: "start@180,start@76,a@76,a@136" (the default). Each entry is <button>@<frames>, where <frames> counts from the
 * previous press (from power-on for the first). At each press the frame on screen is captured, then the
 * button is held for `hold` frames and released. After the last press the console runs on to `frames`
 * in total and that last frame is captured too. Buttons are the adapter's names (a, b, select, start,
 * up, down, left, right), player 1.
 *
 *   parsePresses(text, { buttons, hold }) → [{ button, after, at }]   (`at` = absolute frame number)
 *   defaultFrames(presses) → total frames when none is given: last press + 120, at least 180
 *   runRomCheck({ adapter, bytes, presses, frames, hold, skipColumns }) → Promise<{ shots: [{ frame, rgba, colours, blank, label }] }>
 *     Throws RomCheckError({ frame }) when the emulator throws, with the frame it threw on.
 *   countColours(rgba) → number of distinct RGB colours in a frame
 *   isOneColour(rgba, width, skipColumns = 0) → true when the frame is one flat colour, not counting the `skipColumns`
 *     leftmost columns. A console whose hardware blanks the left edge while rendering is off (some consoles do, by a fixed number of columns) has
 *     its kit set kit.romCheck.skipColumns, so a game that never turns rendering on still counts as "nothing drawn".
 */

export { DEFAULT_PRESSES, defaultPresses, DEFAULT_HOLD, RomCheckError, parsePresses, defaultFrames, runRomCheck, countColours, isOneColour };

// The fallback shape of the default schedule: wait a second, tap Start, wait, tap an action button. Kept exported for the
// kits that import it; `rom check` itself uses defaultPresses(), which reads the adapter's buttons. A kit sets its own in
// kit.romCheck.presses (a game's menus decide how long to wait and which buttons start play).
const DEFAULT_PRESSES = 'start@60,a@60';
const DIRECTIONS = new Set(['up', 'down', 'left', 'right']);

// The default schedule for a console: tap `start` when the adapter has it, then the first action button, that is the first
// name of `readmeOrder` (the pad's order, falling back to the adapter's own) that is neither a direction nor `start`.
// No `start` gives only the action tap; no action button gives '' (no presses).
function defaultPresses({ buttons, readmeOrder = [] }) {
  const has = new Set(buttons);
  const action = [...readmeOrder.filter((b) => has.has(b)), ...buttons].find((b) => !DIRECTIONS.has(b) && b !== 'start');
  return [has.has('start') ? 'start@60' : null, action ? `${action}@60` : null].filter(Boolean).join(',');
}
const DEFAULT_HOLD = 4;

class RomCheckError extends Error {
  constructor(message, { frame = null, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'RomCheckError';
    this.frame = frame;
  }
}

function parsePresses(text, { buttons, hold = DEFAULT_HOLD }) {
  const presses = [];
  const src = String(text ?? '').trim();
  if (src === '') return presses;
  let at = 0;
  for (const raw of src.split(',')) {
    const entry = raw.trim();
    const m = /^([a-z]+)@(\d+)$/i.exec(entry);
    if (!m) throw new RangeError(`press "${entry}": expected <button>@<frames>, like start@180`);
    const button = m[1].toLowerCase();
    const after = Number(m[2]);
    if (!buttons.includes(button)) throw new RangeError(`press "${entry}": unknown button "${m[1]}", expected one of ${buttons.join(', ')}`);
    if (presses.length === 0 && after < 1) throw new RangeError(`press "${entry}": the first press needs at least 1 frame after power-on`);
    if (presses.length > 0 && after < hold) throw new RangeError(`press "${entry}": ${after} frames is shorter than the ${hold}-frame hold of the press before it`);
    at += after;
    presses.push({ button, after, at });
  }
  return presses;
}

function defaultFrames(presses) {
  return presses.length ? Math.max(180, presses[presses.length - 1].at + 120) : 180;
}

function countColours(rgba) {
  const seen = new Set();
  for (let i = 0; i < rgba.length; i += 4) seen.add((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]);
  return seen.size;
}

function isOneColour(rgba, width, skipColumns = 0) {
  const first = skipColumns * 4;   // the first counted pixel of row 0
  const r = rgba[first], g = rgba[first + 1], b = rgba[first + 2];
  for (let i = 0; i < rgba.length; i += 4) {
    if ((i / 4) % width < skipColumns) continue;
    if (rgba[i] !== r || rgba[i + 1] !== g || rgba[i + 2] !== b) return false;
  }
  return true;
}

async function runRomCheck({ adapter, bytes, presses, frames, hold = DEFAULT_HOLD, skipColumns = 0 }) {
  const last = presses.length ? presses[presses.length - 1].at + hold : 0;
  if (!(Number.isInteger(frames) && frames > last && frames > 0)) {
    throw new RangeError(`frames must be a whole number past the last press and its hold (more than ${last}), got ${frames}`);
  }
  await adapter.load(bytes);
  let n = 0;
  const shots = [];
  const capture = (label) => {
    const rgba = new Uint8ClampedArray(adapter.pixels());
    shots.push({ frame: n, rgba, colours: countColours(rgba), blank: isOneColour(rgba, adapter.constants.width, skipColumns), label });
  };
  const run = (until) => {
    while (n < until) {
      try { adapter.frame(); } catch (err) {
        throw new RomCheckError(`the emulator stopped on frame ${n + 1}: ${err.message}`, { frame: n + 1, cause: err });
      }
      n++;
      adapter.audioSamples();   // drained and dropped: rom check has no audio output
    }
  };
  for (const p of presses) {
    run(p.at);
    capture(`before ${p.button}`);
    adapter.button(1, p.button, true);
    run(p.at + hold);
    adapter.button(1, p.button, false);
  }
  run(frames);
  capture('end');
  return { shots };
}
