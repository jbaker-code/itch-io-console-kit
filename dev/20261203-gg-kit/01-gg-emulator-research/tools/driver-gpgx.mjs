/**
 * driver-gpgx.mjs: drives Genesis Plus GX as a probe driver, as a REFERENCE only. GPGX's licence is non-commercial
 * (tier B at best), so it is not a candidate for the kit; it is here because it is a mature, widely used Game Gear core
 * that is independent of the two candidates, so agreement with it says more than agreement between the candidates.
 *
 * The build is the libretro core from the npm package romdev-core-gpgx 0.15.2 (wasm/genesis_plus_gx_libretro.js, an
 * Emscripten ES module factory for Node, plus its .wasm), driven through the libretro C API:
 * retro_set_* callbacks made with addFunction, retro_init, retro_load_game with the ROM written to the Emscripten file
 * system as /game.gg (GPGX picks Game Gear mode from the extension), retro_run once per frame.
 *
 *   createGpgxDriver({ glue, rom }) -> Promise<driver>
 *     glue  absolute path of genesis_plus_gx_libretro.js (its .wasm is found beside it)
 *
 * Buttons: libretro joypad ids, B -> button 1, A -> button 2, START -> Start (the usual RetroArch Game Gear layout;
 * if a press does nothing the mapping is the first thing to check).
 */
import { pathToFileURL } from 'node:url';

export { createGpgxDriver };

const ENV_GET_SYSTEM_DIRECTORY = 9;
const ENV_SET_PIXEL_FORMAT = 10;
const ENV_GET_SAVE_DIRECTORY = 31;
const IDS = { 1: 0, 2: 8, start: 3, up: 4, down: 5, left: 6, right: 7 };

async function createGpgxDriver({ glue, rom }) {
  const factory = (await import(pathToFileURL(glue).href)).default;
  const M = await factory({ print: () => {}, printErr: () => {} });
  let pixelFormat = 0;
  const rgba = new Uint8Array(160 * 144 * 4).fill(0);
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  let lastSize = [0, 0];
  const held = new Set();
  let left = [];
  let right = [];
  const dirPtr = M.stringToNewUTF8 ? M.stringToNewUTF8('/') : null;

  const env = M.addFunction((cmd, data) => {
    if (cmd === ENV_SET_PIXEL_FORMAT) { pixelFormat = M.getValue(data, 'i32'); return 1; }
    if ((cmd === ENV_GET_SYSTEM_DIRECTORY || cmd === ENV_GET_SAVE_DIRECTORY) && dirPtr) { M.setValue(data, dirPtr, 'i32'); return 1; }
    return 0;
  }, 'iii');
  const video = M.addFunction((data, width, height, pitch) => {
    if (!data) return;
    lastSize = [width, height];
    if (width !== 160 || height !== 144) return;
    const heap = M.HEAPU8;
    let o = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (pixelFormat === 2) {
          const p = heap[data + y * pitch + x * 2] | (heap[data + y * pitch + x * 2 + 1] << 8);
          rgba[o] = (((p >> 11) & 31) * 255 + 15) / 31 | 0;
          rgba[o + 1] = (((p >> 5) & 63) * 255 + 31) / 63 | 0;
          rgba[o + 2] = ((p & 31) * 255 + 15) / 31 | 0;
        } else if (pixelFormat === 1) {
          const b = data + y * pitch + x * 4;
          rgba[o] = heap[b + 2]; rgba[o + 1] = heap[b + 1]; rgba[o + 2] = heap[b];
        } else {
          const p = heap[data + y * pitch + x * 2] | (heap[data + y * pitch + x * 2 + 1] << 8);
          rgba[o] = ((p >> 10) & 31) * 255 / 31 | 0; rgba[o + 1] = ((p >> 5) & 31) * 255 / 31 | 0; rgba[o + 2] = (p & 31) * 255 / 31 | 0;
        }
        o += 4;
      }
    }
  }, 'viiii');
  const sample = M.addFunction((l, r) => { left.push(((l << 16) >> 16) / 32768); right.push(((r << 16) >> 16) / 32768); }, 'vii');
  const batch = M.addFunction((data, frames) => {
    for (let i = 0; i < frames; i++) {
      left.push(M.getValue(data + i * 4, 'i16') / 32768);
      right.push(M.getValue(data + i * 4 + 2, 'i16') / 32768);
    }
    return frames;
  }, 'iii');
  const poll = M.addFunction(() => {}, 'v');
  const state = M.addFunction((port, device, index, id) => (port === 0 && device === 1 && held.has(id) ? 1 : 0), 'iiiii');

  M._retro_set_environment(env);
  M._retro_set_video_refresh(video);
  M._retro_set_audio_sample(sample);
  M._retro_set_audio_sample_batch(batch);
  M._retro_set_input_poll(poll);
  M._retro_set_input_state(state);
  M._retro_init();

  M.FS.writeFile('/game.gg', rom);
  const path = M.stringToNewUTF8 ? M.stringToNewUTF8('/game.gg') : allocString(M, '/game.gg');
  const romPtr = M._malloc(rom.length);
  M.HEAPU8.set(rom, romPtr);
  const info = M._malloc(16);
  M.setValue(info, path, 'i32');
  M.setValue(info + 4, romPtr, 'i32');
  M.setValue(info + 8, rom.length, 'i32');
  M.setValue(info + 12, 0, 'i32');
  if (!M._retro_load_game(info)) throw new Error('retro_load_game failed');
  const av = M._malloc(64);
  M._retro_get_system_av_info(av);
  const sampleRate = M.getValue(av + 32, 'double');
  const fps = M.getValue(av + 24, 'double');

  return {
    fps,
    lastSize: () => lastSize,
    frame: () => M._retro_run(),
    pixels: () => rgba,
    button(name, down) {
      if (!(name in IDS)) throw new Error(`unknown button ${name}`);
      if (down) held.add(IDS[name]); else held.delete(IDS[name]);
    },
    audio() {
      const out = { left, right, sampleRate };
      left = [];
      right = [];
      return out;
    },
    reset: () => M._retro_reset(),
  };
}

function allocString(M, text) {
  const bytes = new TextEncoder().encode(text + '\0');
  const ptr = M._malloc(bytes.length);
  M.HEAPU8.set(bytes, ptr);
  return ptr;
}
