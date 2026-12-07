/**
 * driver-sandopolis.mjs: drives the Sandopolis WebAssembly build (sandopolis.wasm from pixel-clover.github.io/sandopolis,
 * a wasm32-wasi module with a C ABI, src/wasm.zig upstream) as a probe driver (see probe-lib.mjs). No DOM, no glue file:
 * the WASI imports are stubs, as the project's own web/sandopolis.js does it.
 *
 *   createSandopolisDriver({ wasmBytes, rom, systemHint }) -> Promise<driver>
 *     wasmBytes   the .wasm file's bytes
 *     rom         Uint8Array of the ROM file
 *     systemHint  0 auto, 1 SMS, 2 Game Gear, 3 SG-1000 (sandopolis_create's argument); 2 for a .gg
 *
 * Buttons: the core maps its Genesis-style button masks onto the Game Gear pad in src/system_machine.zig setButton:
 * A or B -> button 1, C -> button 2, Start -> Start. The framebuffer is 0xAARRGGBB words, `stride` words a row.
 * Audio: sandopolis_audio_render copies the frame's interleaved stereo int16 samples into a buffer and returns the count.
 */
export { createSandopolisDriver };

const ERRNO_NOSYS = 52;
const ERRNO_BADF = 8;

async function createSandopolisDriver({ wasmBytes, rom, systemHint = 2 }) {
  let memory = null;
  const view = () => new DataView(memory.buffer);
  const stubs = {
    fd_write: () => 0, fd_read: () => 0, fd_close: () => 0, fd_seek: () => 0, fd_sync: () => 0,
    fd_fdstat_get: () => 0, fd_fdstat_set_flags: () => 0, fd_filestat_get: () => 0, fd_filestat_set_size: () => 0,
    fd_filestat_set_times: () => 0, fd_prestat_get: () => ERRNO_BADF, fd_prestat_dir_name: () => ERRNO_BADF,
    clock_time_get: (_id, _precision, ptr) => { view().setBigUint64(ptr, 0n, true); return 0; },
    clock_res_get: (_id, ptr) => { view().setBigUint64(ptr, 1n, true); return 0; },
    random_get: (ptr, len) => { new Uint8Array(memory.buffer, ptr, len).fill(4); return 0; },
    proc_exit: () => { throw new Error('sandopolis called proc_exit'); },
  };
  const wasi = new Proxy(stubs, { get: (target, name) => target[name] ?? (() => ERRNO_NOSYS) });
  const chd = { read: () => 0, close: () => {} };
  const { instance } = await WebAssembly.instantiate(wasmBytes, { wasi_snapshot_preview1: wasi, chd });
  const e = instance.exports;
  memory = e.memory;

  const romPtr = e.sandopolis_alloc(rom.length);
  new Uint8Array(memory.buffer, romPtr, rom.length).set(rom);
  const emu = e.sandopolis_create(romPtr, rom.length, systemHint);
  e.sandopolis_free(romPtr, rom.length);
  if (!emu) throw new Error('sandopolis_create returned null');

  const masks = {
    up: e.sandopolis_button_up(), down: e.sandopolis_button_down(), left: e.sandopolis_button_left(), right: e.sandopolis_button_right(),
    1: e.sandopolis_button_a(), 2: e.sandopolis_button_c(), start: e.sandopolis_button_start(),
  };
  const width = () => e.sandopolis_screen_width(emu);
  const height = () => e.sandopolis_screen_height(emu);
  let rgba = new Uint8Array(160 * 144 * 4);
  const sampleRate = e.sandopolis_audio_sample_rate();
  let pendingLeft = [];
  let pendingRight = [];

  return {
    systemType: e.sandopolis_system_type(emu),
    size: () => [width(), height(), e.sandopolis_framebuffer_stride(emu)],
    frame() {
      e.sandopolis_run_frame(emu);
      const n = e.sandopolis_audio_render(emu);
      const samples = new Int16Array(memory.buffer, e.sandopolis_audio_buffer_ptr(emu), n);
      for (let i = 0; i < n; i += 2) {
        pendingLeft.push(samples[i] / 32768);
        pendingRight.push(samples[i + 1] / 32768);
      }
    },
    pixels() {
      const w = width();
      const h = height();
      const stride = e.sandopolis_framebuffer_stride(emu);
      if (rgba.length !== w * h * 4) rgba = new Uint8Array(w * h * 4);
      const fb = new Uint32Array(memory.buffer, e.sandopolis_framebuffer_ptr(emu), e.sandopolis_framebuffer_len(emu));
      let o = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const argb = fb[y * stride + x];
          rgba[o++] = (argb >>> 16) & 255;
          rgba[o++] = (argb >>> 8) & 255;
          rgba[o++] = argb & 255;
          rgba[o++] = 255;
        }
      }
      return rgba;
    },
    button(name, down) {
      if (!(name in masks)) throw new Error(`unknown button ${name}`);
      e.sandopolis_set_button(emu, 0, masks[name], down);
    },
    audio() {
      const out = { left: pendingLeft, right: pendingRight, sampleRate };
      pendingLeft = [];
      pendingRight = [];
      return out;
    },
    reset: () => e.sandopolis_reset(emu),
  };
}
