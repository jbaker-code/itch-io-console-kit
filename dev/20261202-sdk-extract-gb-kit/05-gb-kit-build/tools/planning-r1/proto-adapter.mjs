/** proto-adapter.mjs — PLANNING PROTOTYPE (scratch, not the kit's code): binjgb behind the console-kit adapter shape,
 *  pure (no I/O): createBinjgbAdapter({ Binjgb, wasm }) where Binjgb is the glue factory and wasm a Uint8Array. */
export async function createBinjgbAdapter({ Binjgb, wasm, sampleRate = 48000, audioFrames = 800 }) {
  const m = await Binjgb({ print() {}, printErr() {}, instantiateWasm(imports, done) { WebAssembly.instantiate(wasm, imports).then((r) => done(r.instance)); return {}; } });
  const W = 160, H = 144, EV_FRAME = 1, EV_AUDIO = 2;
  const names = ['up', 'down', 'left', 'right', 'a', 'b', 'select', 'start'];
  const set = { up: m._set_joyp_up, down: m._set_joyp_down, left: m._set_joyp_left, right: m._set_joyp_right, a: m._set_joyp_A, b: m._set_joyp_B, select: m._set_joyp_select, start: m._set_joyp_start };
  const held = new Set();
  let rom = null, size = 0, e = 0, joyp = 0, fb = 0, aud = 0, crashed = null;
  const out = new Uint8ClampedArray(W * H * 4); for (let i = 3; i < out.length; i += 4) out[i] = 255;
  let qL = [], qR = [];
  const teardown = () => { if (e) { m._emulator_delete(e); e = 0; } if (joyp) { m._joypad_delete(joyp); joyp = 0; } };
  const start = () => {
    teardown();
    // the emulator OWNS the ROM buffer (emulator_delete frees it), so every start copies the bytes into a fresh malloc
    const romPtr = m._malloc(size); m.HEAPU8.fill(0, romPtr, romPtr + size); m.HEAPU8.set(rom, romPtr);
    e = m._emulator_new_simple(romPtr, size, sampleRate, audioFrames, 2);
    if (!e) throw new Error('binjgb refused the ROM');
    joyp = m._joypad_new(); m._emulator_set_default_joypad_callback(e, joyp);
    fb = m._get_frame_buffer_ptr(e); aud = m._get_audio_buffer_ptr(e);
    for (const n of names) set[n](e, held.has(n) ? 1 : 0);
    crashed = null; qL = []; qR = [];
  };
  return {
    m,
    constants: Object.freeze({ width: W, height: H, pixelAspect: Object.freeze({ x: 1, y: 1, ratio: 1 }), fps: 4194304 / 70224, buttons: names, mappers: [0, 1, 2, 3] }),
    load(bytes) { rom = Uint8Array.from(bytes); size = (bytes.length + 0x7fff) & ~0x7fff; start(); },
    reset() { if (!rom) throw new Error('no ROM loaded'); start(); },
    frame() {
      if (!e) throw new Error('no ROM loaded'); if (crashed) throw crashed;
      for (;;) {
        const ev = m._emulator_run_until_f64(e, m._emulator_get_ticks_f64(e) + 70224 * 4);
        if (ev & EV_AUDIO) { const a = new Uint8Array(m.HEAPU8.buffer, aud, audioFrames * 2); for (let i = 0; i < audioFrames; i++) { qL.push(a[2 * i] / 255); qR.push(a[2 * i + 1] / 255); } }
        if (ev & EV_FRAME) break;
      }
    },
    pixels(o) { const t = o && o.length === out.length ? o : out; if (e) t.set(new Uint8Array(m.HEAPU8.buffer, fb, W * H * 4)); return t; },
    audioSamples() { const r = { left: Float32Array.from(qL), right: Float32Array.from(qR), sampleRate }; qL = []; qR = []; return r; },
    button(p, n, down) { if (p !== 1) throw new Error('one player'); if (!set[n]) throw new Error('bad button'); down ? held.add(n) : held.delete(n); if (e) set[n](e, down ? 1 : 0); },
  };
}
