# Probe log: GB emulators driven headless in Node

Round 04, researcher r1, 2026-12-02. Node v26.13.0, macOS (Darwin 25.6.0, arm64 host). Everything here was observed on this machine; "inferred" is marked.

Scratch (clear when done): `/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gbres/` (126 MB; `os.tmpdir()` is `/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T`). It holds the npm installs (`pk-*`), the binjgb source tarball (`binjgb/binjgb-main`, commit 666cb0c), the boytacean source tarball (`bt-src/`, commit 29b98de) and read-only copies of the ROMs (`roms/`). Nothing was written to any repo except this phase folder.

## ROMs

| File | Source (read-only, copied to scratch) | Facts read from the header |
| --- | --- | --- |
| `squares.gb` | `/Volumes/My Shared Files/claude/squares-workspace/squares-gb/dist/squares.gb` | 65536 bytes, cart type 0x01 (MBC1), CGB flag 0x00 (DMG only), title SQUARES |
| `squares.gbc` | `.../squares-gb/dist/squares.gbc` | 65536 bytes, MBC1, CGB flag 0x80 (works on both) |
| `gb-sounds.gbc` | `/Volumes/My Shared Files/claude/console-workspace/gb-sounds/dist/prototypes/prototype-0/dist/gb-sounds.gbc` | 32768 bytes, CGB flag 0x80. Added as an extra, see below |

**Squares is silent.** The plan asks for non-silent audio from `squares.gb(c)`. In every emulator below, squares produced all-zero (or, in WasmBoy, constant 129) audio, while the same code path produced loud audio for `gb-sounds.gbc` (a ROM that plays a beat on Start). A scan of the squares ROM finds only 3 byte pairs that could be a write to the sound registers (`E0 10..26`), against 28 in gb-sounds. I read that as: squares has no sound by design (inferred; not checked against its source). So audio is proven on `gb-sounds.gbc`, which is a sibling project's ROM and was used read-only.

## The scripted run (same for every probe)

`tools/probe-lib.mjs` holds the schedule: Start for 4 frames at frame 60; from frame 100, every 40 frames a 4-frame A press, and 20 frames after each A a 4-frame d-pad press (right, down, right, down, ...). 700 frames. Each probe records the frame at 30, 100, 200, 300, 400, 500, 600 and 699 as `sha256(RGBA)[:16]/structHash`, where structHash replaces every pixel by the luminance rank of its colour in that frame, so two emulators drawing the same picture in different colours still compare equal. A frame is "non-blank" when it has more than one distinct colour.

## Commands (exact)

```
S=/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/gbres
P=<this phase folder>/tools
for r in squares.gbc squares.gb gb-sounds.gbc; do
  node $P/probe-binjgb.mjs    $S/binjgb/binjgb-main/docs                      $S/roms/$r 700
  node $P/probe-boytacean.mjs $S/pk-boytacean/node_modules/boytacean          $S/roms/$r 700
  node $P/probe-prismboy.mjs  $S/pk-_slurrps_prismboy/node_modules/@slurrps/prismboy $S/roms/$r 700 0
  node $P/probe-wasmboy.cjs   $S/pk-wasmboy/node_modules/wasmboy              $S/roms/$r 700
done
```

Full JSON per run: `findings/probe-output/<emulator>-<rom>.txt` (binjgb also prints the ROM header to stdout before the JSON; that is its own `console.log`). To rebuild the scratch: `node tools/install-candidates.mjs <scratchDir> wasmboy boytacean @slurrps/prismboy ...` for the npm ones; binjgb from `https://codeload.github.com/binji/binjgb/tar.gz/refs/heads/main` (I used commit 666cb0c8, 2026-12-02).

## Results

Final frame (frame 699), colours and per-frame cost. `ms/frame` is wall time per emulated frame, including my probe's own stat gathering on 8 frames, on this Mac; treat as order of magnitude.

| Emulator | ROM | final frame hash | distinct colours | non-black | ms/frame | audio |
| --- | --- | --- | --- | --- | --- | --- |
| binjgb (wasm, docs/ prebuilt) | squares.gbc | 673020b7de811b40 | 5 | 100% | 0.29 | silent (0 of 585600 samples non-zero) |
| binjgb | squares.gb | f18867a291e7ed4c | 4 | 95.7% | 0.39 | silent |
| binjgb | gb-sounds.gbc | 53e4e45639d80585 | 2 | 84.1% | 0.20 | L and R peak 0.784, rms 0.199, 82.8% non-zero (unipolar: mean 0.154, swing 0.631) |
| boytacean 0.15.0 (wasm) | squares.gbc | 887f5011537ed961 | 6 | 100% | 0.27 | no samples at all: the APU queue stayed empty (0 samples) while the game never switched sound on |
| boytacean | squares.gb | cbb2f808d3ab0e9d | 4 | 94.4% | 0.26 | no samples at all (0) |
| boytacean | gb-sounds.gbc | b5b8ede0b6060c4b | 2 | 84.1% | 0.33 | peak 0.0012 (raw int16 -19..36), 80.8% non-zero, 739 samples/frame at 44100 Hz |
| @slurrps/prismboy 1.1.0 (pure JS) | squares.gbc | d5114c558a2fab2b | 7 | 100% | 0.66 | silent (530107 samples, all zero) |
| prismboy | squares.gb | 12c733d4cf33627a | 3 | 100% (its DMG palette has no pure black) | 0.60 | silent |
| prismboy | gb-sounds.gbc | 067e5c5943cbc706 | 2 | 84.1% | 0.69 | mono, peak 0.867, rms 0.195, 87.7% non-zero, 743 samples/frame at 44100 Hz |
| WasmBoy 0.7.1 raw core (wasm) | squares.gbc | 9d3267b6586df7c2 | 6 | 100% | 0.51 | silent (raw byte constant 129 in 517440 samples) |
| WasmBoy | squares.gb | 1396d080f7d46dc7 | 4 | 100% | 0.52 | silent |
| WasmBoy | gb-sounds.gbc | 53e4e45639d80585 | 2 | 84.1% | 0.54 | raw bytes 50..234 around 129, 740 samples/frame |

Both ROMs ran headless on all four, with a rendered (multi-colour, changing) picture. Viewed PNGs of the frames (written with `PNG_DIR`, in `tmp/researcher-r1/png/`): squares.gbc shows the title "one hundred squares", then the board with the green (binjgb) or purple (boytacean) square grid and a cursor; squares.gb shows the same screens in black and white.

### Cross-checks between independent implementations (observed)

structHash agreement of the checkpoint frames (full table in `findings/probe-output/`):

- `gb-sounds.gbc`: binjgb and prismboy agree at all 8 checkpoints; WasmBoy agrees at 6 of 8 (differs at 300 and 400); boytacean agrees at 30 and then differs, because its CGB path needs a boot ROM pre-roll (below) that shifts game time.
- `squares.gb`: all four agree at 30, 100 and 300; binjgb differs from the others at 200 (it is one input-latency step off), and the four diverge from 400 as button timing accumulates. That is expected: they poll the joypad at slightly different moments, and these probes press buttons by frame count, not by game state.
- `squares.gbc`: binjgb, prismboy and WasmBoy agree at 30 and 100 (blank, then title); prismboy and WasmBoy agree at 200, 300 and 400.
- Hash equality worth noting: the DMG `squares.gb` frames at 30, 100 and 300 are byte-identical (RGBA hash, not just structure) between binjgb and boytacean, and `gb-sounds.gbc` frame 699 RGBA hash `53e4e45639d80585` is identical between binjgb and WasmBoy.

What this does and does not show: independent code bases draw the same picture on these two small homebrew ROMs. It is not an accuracy test suite result. Neither ROM exercises hard timing; squares is a menu-and-board game.

## Per-emulator notes from running them

### binjgb (docs/binjgb.js + docs/binjgb.wasm, upstream commit 666cb0c; the prebuilt wasm is from f7af6ea, 2026-11-13)

- Node load works with **no DOM**, but the Emscripten glue ignores `Module.wasmBinary` (it declares its own `var wasmBinary`), so passing the bytes that way fails with "both async and sync fetching of the wasm failed". The standard `instantiateWasm(imports, done)` hook works and fetches nothing: `Binjgb({ instantiateWasm(i, d) { WebAssembly.instantiate(bytes, i).then(r => d(r.instance)); return {}; } })`. (Observed.)
- The glue exports as CommonJS (`module.exports = Binjgb`) and as a global `var Binjgb` in a classic script. Factory returns a Promise.
- **Buttons do nothing until a joypad callback is installed**: `m._emulator_set_default_joypad_callback(e, m._joypad_new())`. Without it every `_set_joyp_*` call is ignored (my first run, which pressed Start and heard no sound, showed this). `simple.js` does this inside its Rewind class. (Observed; the first probe's silent gb-sounds result was this mistake.)
- Frame loop: `_emulator_run_until_f64(e, ticks)` returns event flags; run until `EVENT_NEW_FRAME` (1); `EVENT_AUDIO_BUFFER_FULL` (2) fires every `audio_frames` frames of audio (I used 800 at 48000 Hz) and the buffer must be copied out then (it is reset on the next run call).
- Audio is interleaved unsigned 8-bit stereo (0 is silence, so it is unipolar: mean 0.154 on the beat ROM). A kit adapter has to subtract a DC level or high-pass it, as the NES shell does for jsnes.
- Frame buffer is 160 x 144 RGBA (`get_frame_buffer_size` = 92160), alpha always 255 (checked over the whole frame).
- Two wasm instances run side by side independently (checked: different tick counts). The C code keeps one emulator in a static per wasm instance, so one adapter = one wasm instance.
- No boot ROM is used at all; the core starts in the post-boot state for DMG and CGB (inferred from the source: `emulator_new` takes no boot ROM, and the CGB run showed a game picture from frame 0).
- `_get_audio_buffer_size` exists in `src/emscripten/wrapper.c` but is not in the prebuilt export list (66 exports counted), so the partial-buffer fill level at a frame boundary is not readable; the adapter would drain only on AUDIO_BUFFER_FULL, so audio arrives in chunks of `audio_frames`, not per video frame. Rebuilding with emscripten could export it (emscripten is not installed here: `which emcc` returned nothing; not attempted).
- The audio L/R swap fix landed 2026-12-02 (commit 666cb0c, after the prebuilt wasm's commit f7af6ea), so the prebuilt wasm very likely still has swapped left/right channels (inferred from the commit message and dates; not tested by ear or by a probe).

### boytacean 0.15.0 (npm `boytacean`)

- ES module (`export` and `import.meta.url` in the default init path) plus `boytacean_bg.wasm`; `initSync({ module: bytes })` works in Node and takes the wasm bytes, no fetch.
- **The wasm calls host functions on `window`** (`window.panic`, `loggerCallback`, `printerCallback`, `rumbleCallback`, `speedCallback`, seen in `boytacean.js` lines ~3349-3370). In Node, and also in a browser page where nothing defined them, the first emulation call fails with `window is not defined` or `window.panic is not a function`, hidden behind a bare `RuntimeError: unreachable`. The probe installs stubs. (Observed.)
- Memory must be allocated before loading: `gb.load_unsafe(false)` then `gb.load_rom_wa(bytes)`; calling `load_rom_wa` first panics at `src/mmu.rs:560` (index out of bounds, len 0). (Observed.)
- DMG: `gb.boot()` after loading skips the boot ROM and works. **CGB: `boot()` leaves a black screen** (the docs say `load_boot_state` is DMG-only). The working CGB path is `load_unsafe(true)`, which loads the bundled CGB boot ROM (default is "CGB Boytacean", a SameBoy fork), then a pre-roll of about 450 frames before the game's first picture (observed: frames 200 and 300 of a 600-frame run were one identical picture, the game appeared by 420). The pre-roll costs about 120 ms headless here, but a player would see the boot animation unless the shell hides it by running it unseen.
- `next_frame()` runs one video frame. `frame_buffer_eager()` is RGB (69120 bytes, 3 per pixel), needs an RGBA expansion. `audio_buffer_eager(true)` returns an interleaved stereo Int16Array drained per call at a fixed 44100 Hz (about 739 frames of audio per video frame). The values are tiny (observed -19..36 on the beat ROM, peak 0.0012 if divided by 32768), so a kit would apply its own normalisation; the right scale factor is not documented (unverified; the upstream web front end does its own scaling).
- The default boot ROMs are Bootix (DMG) and Boytacean's own (CGB), see the licence evidence in the survey; the wasm still contains the Nintendo DMG boot ROM bytes.
- `PadKey` has Up, Down, Left, Right, Start, Select, A, B (plus L and R for the GBA core that shares this build).

### @slurrps/prismboy 1.1.0 (npm)

- One 96,920-byte minified ES module `dist/gameboy.js` (webpack bundle), `export { Button, CGB_BOOT, DMG_BOOT, GameBoy, VirtualPadMapping }`. No wasm.
- Runs in Node with one shim: a global `ImageData` (the PPU allocates its frame buffer with it). The bundle also touches `document`, `window`, `localStorage`, `AudioContext` and `AudioWorkletNode`, but only inside `attach*`, `enableSound` and auto-save paths that the probe never calls (the bundle's strings were counted; the paths were not individually exercised).
- `gb.loadRom(Uint8Array)`, `gb.stepFrame()` (synchronous, one video frame), `gb.getFrameBuffer()` (a live 160x144 `ImageData`, RGBA), `gb.pressButton(Button.X)` / `releaseButton`. `new GameBoy({ useBootRom })`: with `false` it skips to cartridge entry for both DMG and CGB and the picture is right (CGB colours showed: 7 colours on squares.gbc).
- Audio: there is no public sample accessor; sound is built for Web Audio. The probe calls `gb.enableSound()` (in Node this only sets `soundEnabled`) and then drains the private ring buffer with `gb.apu.popSample()` while `gb.apu.bufCount > 0`. Mono, 44100 Hz (apu constant 44100 in the bundle), ring of 8192 samples that drops the oldest when full. That is a use of internal fields: it could break on any update.
- With `useBootRom: true` the bundled boots run first; the Start press at frame 60 then lands inside the boot sequence and the beat ROM never starts its sound (boot beep only, peak 0.25, 6.5% non-zero). Not an emulator fault, a probe-timing consequence.
- Package provenance: npm shows 2 versions, 1.0.0 and 1.1.0, both published on 2026-08-05/06 within about 2 hours, nothing since, and `package.json` has no `repository` field, so there is no public source to review next to the minified dist (checked via `npm view`; a repo may exist unlinked, not searched beyond the package).

### WasmBoy 0.7.1 (npm `wasmboy`)

- The documented lib (`dist/wasmboy.wasm.cjs.js`) runs headless in Node using worker threads: `WasmBoy.config({ headless: true, ... })`, `loadROM` and `play` work (observed, 1.5 s of play, no error). But everything is an `await`ed message to a worker: `_runWasmExport('executeFrame')` returns a promise, memory reads return promises, so a synchronous `frame()` and `pixels()` cannot be built on the lib. My first lib-based probe also stopped on an export-name mistake.
- The raw core is easy to drive synchronously, which is what `tools/probe-wasmboy.cjs` does: `dist/core/core.untouched.wasm`, 44,973 bytes, imports only `env.abort`, exports `config`, `executeFrame`, `getNumberOfSamplesInAudioBuffer`, `clearAudioBuffer`, `setJoypadState(up,right,down,left,a,b,select,start)`, `memory`, and the location globals (`FRAME_LOCATION` 91264, `AUDIO_BUFFER_LOCATION` 1068160, `CARTRIDGE_ROM_LOCATION` 1332864; memory 9,699,328 bytes). `FRAME_SIZE` is 93184 (padded); the picture is the first 160 x 144 x 3 bytes. Audio is stereo unsigned bytes with 129 as silence (min 50, max 234 on the beat ROM), about 740 stereo frames per video frame.
- `config(0, gbc, 0,0,0,0,0,0,0,0)` was my reading of the lib's own config call (`WasmBoyMemory.loadedCartridgeMemoryState.BOOT ? 1 : 0, isGbcEnabled, audioBatchProcessing, graphicsBatchProcessing, timersBatchProcessing, graphicsDisableScanlineRendering, audioAccumulateSamples, tileRendering, tileCaching, enableAudioDebugging`) with everything off; the output matched binjgb on 6 of 8 checkpoints of the beat ROM, so the call is right in effect.
- Last npm publish 2022-05-24; upstream repo last pushed 2023-03-04.

### serverboy 0.0.7 (npm; probed last, GPL-2, pure JavaScript, derived from GameBoy-Online)

- `new Gameboy()`, `loadRom(Buffer)`, `doFrame()` (synchronous, one frame), `pressKeys([names])` (a key is held for ONE `doFrame` only, so a held button must be re-pressed every frame), `getScreen()` (160 x 144 RGBA, 92160 bytes), `getAudio()` (a Float32Array of about 706 samples per frame; silence reads as constant -1, not 0). No globals, no DOM, no deps. 0.10 to 0.25 ms/frame.
- Runs both ROMs. `gb-sounds.gbc`: audio max 0.733 (min -1, so a -1 floor offset), picture 2 colours. `squares.gb`: 2 colours at the final frame (4 in binjgb). `squares.gbc`: **2 colours** where binjgb, boytacean, prismboy and WasmBoy show 5 to 7, so Color rendering was not on by default for this ROM (observed; whether a setting turns it on was not checked). Frames 30 to 300 of squares.gbc have the same RGBA hash (bff899319e337b9f) as the binjgb and WasmBoy frame 30.
- The README calls itself alpha software and says sound is "pretty glitchy and awful to listen to". GPL-2 puts it in tier B in any case. Output: `findings/probe-output/serverboy-*.txt`; script `tools/probe-serverboy.cjs`.

## What I did not probe

- mGBA-wasm (`@thenick775/mgba-wasm` 2.6.0, `@wasm-gaming/mgba-wasm` 0.3.1): installed and inspected, not run. It is an Emscripten application module that takes a `canvas`, uses the Emscripten file system and its own main loop, with a 1.85 MB wasm; there is no per-frame step API in its published typings that I looked for beyond the README (unverified; procedure: read `mgba.d.ts`, try `Module.loadGame` then step in Node).
- Browser behaviour of any candidate (Chromium or an itch iframe). In particular the claim that Chrome refuses a synchronous `new WebAssembly.Module(bytes)` for a module over 4 KB on the main thread is from memory and unverified here; the probes use async `WebAssembly.instantiate`, which is allowed. Procedure to settle it: open a page in Chromium and call `new WebAssembly.Module(bytes)` on the 88 KB binjgb wasm.
- Audio by ear. Only sample statistics.
