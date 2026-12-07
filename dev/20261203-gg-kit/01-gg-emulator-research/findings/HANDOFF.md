# HANDOFF: 01-gg-emulator-research (researcher r1, 2026-12-03)

## What was done

- Surveyed 20 Game Gear and Master System emulators (GitHub and npm search, licence files read from source tarballs, npm tarballs or raw GitHub). Survey: [emulator-survey.md](emulator-survey.md).
- Probed the top two permissive cores headless in Node on both squares ROMs in Game Gear mode, plus a generated tone ROM and sverx's GG Test Suite, with Genesis Plus GX as an independent reference. Log: [probe-log.md](probe-log.md). Raw: `probe-output/`.
- Ran mastersystem's own test suite and ZEXDOC/ZEXALL in a scratch copy: all pass.
- Folded the mastersystem bundle with the SDK's `foldModules` and ran the folded code in a bare `vm` context.

## The answer

- **Recommended: mohrt/mastersystem** at `f283b3cfc37afc6e748dc8a203c0c04dc46c27fb`, MIT, tier A. Pure TypeScript, bundled to one 87,935-byte ES module, folds like jsnes does in the NES kit. No wasm, no glue, synchronous.
- **Runner-up: Sandopolis** 0.1.0-alpha.11 (`64edacdd84f2a945a96fd4b3659ea395e5e34072`), MIT plus MIT/BSD/public-domain libraries, tier A. 5,991,938-byte wasm (about 8.1 MB base64), C ABI, WASI stubs, async.
- Both ran both ROMs, input changed the picture, and their RGBA output was identical on every checkpoint and on 2,501 frames compared one by one. A permissive core is workable, so the train does not have to stop on licence.

## What the build phase must know

1. **Vendor a bundle, not the repo.** `tools/build-mastersystem-bundle.mjs` is the recipe: esbuild over `sms.ts`, `cart/cartridge.ts`, `cart/detect.ts`, `io/controllers.ts` and `vdp/vdp.ts` exports. Pin the commit and the bundle's sha256 (`b115fab9...5657` with esbuild 0.28.2. A different esbuild version may change the bytes). Ship the upstream `LICENSE` beside it. `kit.vendor` is `null` (no npm package), like the Game Boy kit.
2. **Validate the ROM in `rom.mjs` before `load`.** mastersystem loads anything, 0 bytes included, without an error.
3. **Picture:** read the 160 x 144 window at x 48 and y `(lines - 144) >> 1` of the 256-wide 12-bit framebuffer in `onFrame`, channel n to n x 17. Keep the last finished frame, black before the first.
4. **Power cycle is `machine.powerOn()`**, not `pressReset()` (on a Game Gear that one restarts without clearing RAM).
5. **Audio:** `machine.audio.setRates(machine.clockHz, rate)` once, then `takeSamples()` each frame gives interleaved Float32 stereo, already DC-blocked and within -1..1. The buffer grows forever if nobody drains it, so the adapter caps it.
6. **Buttons:** pad bits `Up 0x01, Down 0x02, Left 0x04, Right 0x08, One 0x10, Two 0x20, Start 0x40` through `controllers.inputs[0].set(source, { buttons })`. The kit names the two buttons (`'1'` as a config key segment, `keymap.player1.1`, may be awkward).
7. **Constants:** 160 x 144, fps 59.9227 (3,579,545 / 228 / 262). Pixel aspect is a kit decision: mastersystem treats Game Gear pixels as square, crater's README says 8:7 (unverified).
8. **The game wants `itch.titleFrame` and `romCheck.presses` of its own.** On 100-squares a button press at frame 400 shows nothing by 465. The press at 470 opens the play menu. Start does nothing on the menus. The lab opens its fx lab with button 2.
9. **No crash signal** exists in mastersystem: the adapter's "throws if the program crashes" maps only to an exception from the core.

## Unverified (with the procedure)

- **No browser run** of either core. Build a throwaway page per core and run it through `startCrossOrigin({ sandbox: 'allow-scripts' })` from the SDK's tests in Chromium. For Sandopolis also time `build single` and boot with an 8 MB block.
- **No Gearsystem comparison.** On the Mac, take Gearsystem screenshots at the probe's checkpoint frames through console-ai-toolkit and compare 12-bit hashes with `probe-output/comparison.json`.
- **Why GPGX's lab boards differ during `all`** (a seed taken one frame apart is my guess) and **why GPGX drew black for the GG Test Suite**. Neither affects the two candidates, which agree with each other.
- **Timing headroom on the heaviest lab pages and ripple mode.** No red flash anywhere I ran. The detector was checked only on synthetic frames.
- **Sandopolis provenance:** 41 comments cite jgenesis (GPL-3.0) or Genesis Plus GX (non-commercial) as behaviour references. No copied code found, no line-by-line comparison done.
- **A Master System only Sandopolis build** and its size: needs Zig 0.17.1 and an upstream build option that does not exist today.
- **mastersystem as AI-written:** inferred from the package name `cursor-mastersystem` and the author's 15 same-day emulator repos, not stated anywhere.

## Scratch left behind

`$TMPDIR/itch-io-console-kit/gg-research/` (117 MB: the tarballs, `ms-tests/node_modules` 67 MB, esbuild 10 MB, the 6 MB wasm, the GPGX package). Safe to delete; `probe-log.md` says how to rebuild every part of it.
