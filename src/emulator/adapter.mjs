/**
 * adapter.mjs — the one interface between the shell (and `rom check`) and whatever emulates the console.
 *
 * The shell never imports an emulator. It gets an adapter object, made by a kit's factory (the kit's own
 * `createAdapter`), and calls only these members. The factory may return the adapter or a promise of it, and
 * load() may return undefined or a promise; the shell awaits only when it is handed a thenable.
 *
 *   load(bytes)                 bytes: Uint8Array of a whole ROM file. Loads it and powers on. Throws an
 *                               Error naming the problem (bad header, unsupported cartridge type…).
 *   reset()                     power-cycles the loaded ROM. Throws if nothing is loaded.
 *   frame()                     runs the console for one video frame (one frame of console time).
 *                               Throws if the emulated program crashes, and on every call after that
 *                               until load() or reset().
 *   pixels(out?)                the last finished frame as RGBA, width × height × 4 bytes, row-major,
 *                               alpha 255. Returns a Uint8ClampedArray: `out` when one of the right length
 *                               is passed, otherwise a buffer owned by the adapter that the next pixels()
 *                               call overwrites (copy it to keep it). Black before the first frame.
 *   audioSamples()              drains the samples made since the last call: { left: Float32Array,
 *                               right: Float32Array, sampleRate } with equal lengths, values in -1…1.
 *                               Samples nobody drains are capped (oldest dropped) so memory stays flat.
 *   button(player, name, down)  player 1 or 2; name one of constants.buttons; down true to press, false
 *                               to release. Throws on an unknown player or button.
 *   constants                   { width, height, pixelAspect: { x, y, ratio }, fps, buttons: [names],
 *                               mappers: [integers: the cartridge or ROM variants the emulator implements] }, frozen.
 *
 * validateAdapter(adapter) throws a TypeError naming the first missing or wrong member, and returns the
 * adapter when it conforms. It checks shape, not behaviour: the adapter's own tests check behaviour.
 */

export { ADAPTER_METHODS, ADAPTER_CONSTANTS, validateAdapter };

const ADAPTER_METHODS = Object.freeze(['load', 'reset', 'frame', 'pixels', 'audioSamples', 'button']);
const ADAPTER_CONSTANTS = Object.freeze(['width', 'height', 'pixelAspect', 'fps', 'buttons', 'mappers']);

function validateAdapter(adapter) {
  if (adapter === null || typeof adapter !== 'object') throw new TypeError(`adapter: expected an object, got ${adapter === null ? 'null' : typeof adapter}`);
  for (const name of ADAPTER_METHODS) {
    if (typeof adapter[name] !== 'function') throw new TypeError(`adapter: missing method ${name}()`);
  }
  const c = adapter.constants;
  if (c === null || typeof c !== 'object') throw new TypeError('adapter: missing constants');
  for (const name of ADAPTER_CONSTANTS) {
    if (!(name in c)) throw new TypeError(`adapter: missing constants.${name}`);
  }
  for (const name of ['width', 'height', 'fps']) {
    if (!(typeof c[name] === 'number' && c[name] > 0)) throw new TypeError(`adapter: constants.${name} must be a positive number, got ${JSON.stringify(c[name])}`);
  }
  if (!(typeof c.pixelAspect?.ratio === 'number' && c.pixelAspect.ratio > 0)) throw new TypeError('adapter: constants.pixelAspect.ratio must be a positive number');
  if (!Array.isArray(c.buttons) || c.buttons.length === 0 || !c.buttons.every((b) => typeof b === 'string')) throw new TypeError('adapter: constants.buttons must be a non-empty array of names');
  if (!Array.isArray(c.mappers) || !c.mappers.every(Number.isInteger)) throw new TypeError('adapter: constants.mappers must be an array of mapper numbers');
  return adapter;
}
