# Probe log: Game Gear emulators driven headless in Node

Round 01 of `dev/20261203-gg-kit`, researcher r1, 2026-12-03. Node v26.13.0, macOS (Darwin 25.6.0, arm64). Everything here was observed on this machine unless marked inferred or unverified.

Scratch: `$TMPDIR/itch-io-console-kit/gg-research/` (`$TMPDIR` is `/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/`). It holds the source tarballs (`src/`), the Sandopolis web build (`sando-web/`), esbuild (`tooling/`), the mastersystem bundle (`build/`), the npm tarball of GPGX (`pk/`), a copy of the mastersystem repo with its test dependencies (`ms-tests/`), the ROM copies (`roms/`), PNGs (`png/`) and raw outputs (`out/`, `probe-output/`). Nothing was written outside the phase folder and that scratch.

## ROMs

| File | Source | sha256 | Notes |
| --- | --- | --- | --- |
| `100-squares.gg` | `../../squares-workspace/squares-game-gear/dist/100-squares.gg`, copied read-only | `2069c240d19a8ec586ca5f4c93b909cc040b697b7f1d85f794c26a80bbca4cfe` | 65,536 bytes, Sega mapper |
| `square-lab.gg` | `.../dist/square-lab.gg`, copied read-only | `39ae2de1b25ac5ca322eb99cf9d3092f66661132286bc19758af23a5e62ab534` | 65,536 bytes, Sega mapper |
| `tone-440-left.gg` | generated: `node tools/make-tone-rom.mjs --out <file>` | `b9107d0d0ce73ff8deb476e39ef2874419e1a8f75e1179302b867b2956a8bbdb` | 32 KB, one PSG tone, period $0FE (440.4 Hz), routed to the LEFT speaker only by the Game Gear stereo port $06 = $10. Header `TMR SEGA`, region/size $7C, checksum set |
| `GGTestSuite.gg` | sverx's GG Test Suite v0.13, as embedded in anisse/gears `web/resources/` at `0d576c3` | not recorded | 32,768 bytes, used read-only for a visual check |

The squares ROMs make no sound ("No sound, no saving" in their README. Every run below shows 0 non-zero samples), so the audio path was proven on the generated tone ROM.

## The emulators as run

| Label | What exactly | How it was obtained |
| --- | --- | --- |
| mastersystem | mohrt/mastersystem `f283b3cfc37afc6e748dc8a203c0c04dc46c27fb`, its console bundled by `tools/build-mastersystem-bundle.mjs` with esbuild 0.28.2 into `build/mastersystem.mjs`: 87,935 bytes, gzip 22,951, sha256 `b115fab9f4f365d678e07ffee2ce7aa356e8b38b5ba9a290a5c969a79d9b5657` | `curl -sL https://codeload.github.com/mohrt/mastersystem/tar.gz/f283b3c...`. Esbuild via `npm install esbuild` in scratch |
| sandopolis | `https://pixel-clover.github.io/sandopolis/sandopolis.wasm`: 5,991,938 bytes, sha256 `15ada8f236a6a904d0a7e6b9db5042aa241828c43c4f3a7635f386c1c8233619`, Last-Modified 2026-11-29 12:45:07 GMT. Its own exports report `0.1.0-alpha.11`, `develop@64eda`, built 2026-11-29 12:41 UTC, Zig 0.17.1 | `curl` |
| gpgx (reference only) | npm `romdev-core-gpgx` 0.15.2, `wasm/genesis_plus_gx_libretro.js` + `.wasm` (2,866,947 bytes), driven through the libretro API by `tools/driver-gpgx.mjs` | `npm pack romdev-core-gpgx@0.15.2` |

## The scripted runs

`tools/probe-lib.mjs` holds the schedules. Every press is held 4 frames. Button names: `up down left right 1 2 start`.

- **game** (100-squares.gg, 1,600 frames): button 1 at 400 and 470 (front menu `play`, then the play menu), then twelve cursor moves 70 frames apart (right, down, right, down, left, up, left, down, right, right, down, left) each followed 30 frames later by a button 1 knock, Start at 1450, Down at 1520.
- **lab** (square-lab.gg, 1,200 frames): button 2 at 300 (open the fx lab), Right at 450 and 480, button 2 at 520, Left at 900, button 2 at 930, Down at 1150.
- **lab-all** (square-lab.gg, 2,400 frames): button 2 at 300, Right at 450, 480 and 510 (to `all`), button 2 at 540 and at 1500 (the whole board knocked, twice).
- **none**: no input (the tone ROM, and every control run).
- **ggts** (GGTestSuite.gg, 1,400 frames): button 1 at 100 and 200, Start 500, Down 560, button 1 600, Start 900, Down 960 and 1000, button 1 1040.

`tools/probe.mjs` runs each ROM twice from power-on on a fresh instance, once scripted and once with no input (the control), and records at fixed checkpoints the sha256 of the RGBA bytes, a `gg12` hash (each pixel rounded to its 12-bit Game Gear colour, so GPGX's RGB565 output compares), the distinct colours and whether alpha is 255 everywhere. It counts every frame in which more than 20% of the pixels are the ROM's dropped-frame flash colour, RGB12(15, 6, 6). It collects all audio and reports count, peak, rms, mean, non-zero share and the frequency from rising zero crossings.

## Commands (exact)

```
S=$TMPDIR/itch-io-console-kit/gg-research
P=<this phase folder>
node $P/tools/build-mastersystem-bundle.mjs --src $S/src/mohrt_mastersystem/mastersystem-f283b3cfc37afc6e748dc8a203c0c04dc46c27fb/src \
  --esbuild $S/tooling/node_modules/.bin/esbuild --out $S/build/mastersystem.mjs
node $P/tools/make-tone-rom.mjs --out $S/roms/tone-440-left.gg
node $P/tools/run-probes.mjs --mastersystem $S/build/mastersystem.mjs --sandopolis $S/sando-web/sandopolis.wasm \
  --gpgx $S/pk/package/wasm/genesis_plus_gx_libretro.js --roms $S/roms --out-dir $S/probe-output
node $P/tools/check-adapter-fit.mjs --mastersystem $S/build/mastersystem.mjs --sandopolis $S/sando-web/sandopolis.wasm --rom $S/roms/100-squares.gg
node $P/tools/phase-compare.mjs --rom $S/roms/100-squares.gg --schedule game --from 560 --to 1599 --mastersystem ... --sandopolis ... --gpgx ...
node $P/tools/phase-compare.mjs --rom $S/roms/square-lab.gg --schedule lab-all --from 540 --to 2000 --mastersystem ... --sandopolis ... --gpgx ...
# the core's own tests, in a scratch copy of the repo:
cd $S/ms-tests && npm install && node scripts/fetch-zex.mjs && node scripts/fetch-test-roms.mjs && npx --no-install vitest run
ZEX=1 npx --no-install vitest run tests/zex.test.ts
```

Single runs with PNGs: `node $P/tools/probe.mjs --emulator <name> --core <file> --rom <rom> --schedule <s> --frames <n> --png-dir <dir>`.

Raw output: `probe-output/<emulator>-<run>.json` (15 files), `probe-output/comparison.json` (the table below as JSON), `probe-output/adapter-fit.json`, and ten PNGs in `probe-output/png/`.

## Results: both ROMs, Game Gear mode

The `gg12` hash of each checkpoint frame of the scripted run (from `comparison.json`):

| Run | Frame | mastersystem | Sandopolis | GPGX | All three agree |
| --- | --- | --- | --- | --- | --- |
| 100-squares game | 30 | fd8cc07954e9 | fd8cc07954e9 | fd8cc07954e9 | yes |
| | 200 | 137f89a6b8d7 | 137f89a6b8d7 | 137f89a6b8d7 | yes |
| | 399 | 50d0c1e4f860 | 50d0c1e4f860 | 50d0c1e4f860 | yes |
| | 465 | b349c62e4bd0 | b349c62e4bd0 | b349c62e4bd0 | yes |
| | 555 | 71a51b16ef98 | 71a51b16ef98 | 71a51b16ef98 | yes |
| | 700 | cff570c74d65 | cff570c74d65 | a2634b77406c | no (GPGX one frame ahead, below) |
| | 1000 | 876690bbd69b | 876690bbd69b | 876690bbd69b | yes |
| | 1400 | acd8a09d902e | acd8a09d902e | acd8a09d902e | yes |
| | 1500 | cf30d3b30ba2 | cf30d3b30ba2 | cf30d3b30ba2 | yes |
| | 1599 | b6e588853f33 | b6e588853f33 | b6e588853f33 | yes |
| square-lab lab | 30 | fd8cc07954e9 | fd8cc07954e9 | fd8cc07954e9 | yes |
| | 299 | d58fa8e4c92f | d58fa8e4c92f | d58fa8e4c92f | yes |
| | 449 | 979dc0f7ffbf | 979dc0f7ffbf | 979dc0f7ffbf | yes |
| | 519 | b2e63f8607cd | b2e63f8607cd | b2e63f8607cd | yes |
| | 600 | f4ba0dd60b53 | f4ba0dd60b53 | d693f4e6ffec | no (fx in progress) |
| | 800 | b2e63f8607cd | b2e63f8607cd | b2e63f8607cd | yes |
| | 1000 | 168b6c03aa9d | 168b6c03aa9d | 9fcc72e0e270 | no (fx in progress) |
| | 1199 | 98adb8f06393 | 98adb8f06393 | 54b081374789 | no |
| square-lab lab-all | 539 | 8b9839d0d651 | 8b9839d0d651 | 8b9839d0d651 | yes |
| | 600, 700 | d7f0..., 803e... | same | 4c87..., e1bd... | no (fx in progress) |
| | 900, 1200, 1499 | 8b9839d0d651 | same | same | yes |
| | 1600, 1800 | 1390..., 1a40... | same | f5d1..., 83fe... | no (fx in progress) |
| | 2399 | 8b9839d0d651 | same | same | yes |

mastersystem and Sandopolis agree at every checkpoint of every run, and the RGBA bytes are identical too, not only the 12-bit hash (both expand a channel as n x 17). The RGBA sha256 at the game's final frame is `0eae050177fa5823` in both.

Per run (scripted):

| Emulator | Run | Input changed the picture at checkpoints | Flash frames | ms/frame | Distinct colours, final frame |
| --- | --- | --- | --- | --- | --- |
| mastersystem | 100-squares game | 555, 700, 1000, 1400, 1500, 1599 | 0 | 0.87 to 1.06 | 4 |
| Sandopolis | 100-squares game | 555, 700, 1000, 1400, 1500, 1599 | 0 | 0.76 to 1.05 | 4 |
| GPGX | 100-squares game | 555, 700, 1000, 1400, 1500, 1599 | 0 | 0.81 | 4 |
| mastersystem | square-lab lab | 449, 519, 600, 800, 1000, 1199 | 0 | 0.76 to 0.99 | 4 |
| Sandopolis | square-lab lab | 449, 519, 600, 800, 1000, 1199 | 0 | 0.81 to 1.15 | 4 |
| mastersystem | square-lab lab-all | all 9 checkpoints | 0 | 0.83 to 1.09 | 4 to 5 |
| Sandopolis | square-lab lab-all | all 9 checkpoints | 0 | 0.89 to 1.14 | 4 to 5 |
| GPGX | square-lab lab-all | all 9 checkpoints | 0 | 0.49 | 4 to 5 |

"Input changed the picture" compares the scripted run with the no-input control at the same frame. The first press (button 1 at 400) lands while the title is still settling and shows nothing by 465 in any emulator. The second (470) opens the play menu, and from there every checkpoint differs from the control. The ms/frame figures include the probe's own per-frame work (a flash scan and audio copying), so treat them as an upper bound and an order of magnitude.

What the pictures show (viewed, PNGs in `probe-output/png/`): frame 465 the front menu ("one hundred squares", `play`, `about`); 555 the play menu (`calm`, `fun`, `ripple`, `back`); 1400 a calm board of green and yellow squares with cleared squares and the cursor; 1599 the `exit? yes no` prompt after Start. The lab at 600 shows `f001 gentle fade` with `all` underlined and the board fading out.

### Where GPGX differs, and why (partly inferred)

`tools/phase-compare.mjs` recorded the `gg12` hash of every frame in a window for all three and looked, for each mastersystem frame, for the same picture in the others within plus or minus 6 frames:

| Window | Sandopolis offset | GPGX offset |
| --- | --- | --- |
| 100-squares game, frames 560 to 1599 (1,040 frames) | 0 on all 1,040 | 0 on 860, -1 on 180 |
| square-lab lab-all, frames 540 to 2000 (1,461 frames) | 0 on all 1,461 | 0 on 923, -1 on 30, not found on 508 |

On the game, GPGX shows every picture the candidates show, sometimes one frame earlier. That fits a different point at which each core ends its frame (GPGX's `retro_run` versus the candidates' frame-complete callback). Inferred, not traced. On the lab's `all`, 508 GPGX frames have no match nearby: the PNGs at 600 show the same board and fx with a different set of squares fading. My guess is that the lab seeds its knock order from something that depends on that one-frame difference (it shows a `seed` on the page), which would make the boards diverge for good once the press lands on a different frame relative to the game's loop (inferred, not checked in the lab source). Between the two candidates there is no difference at all to explain.

## Audio: the tone ROM

| Emulator | Rate | Samples (300 frames) | Left peak / rms / Hz | Right |
| --- | --- | --- | --- | --- |
| mastersystem | 48,000 | 240,098 per channel | 0.125 / 0.0621 / 440.2 | all zero |
| Sandopolis | 48,000 | 240,277 | 0.0854 / 0.0831 / 440.3 | all zero |
| GPGX | 44,100 | 220,784 | 0.1271 / 0.0632 / 439.4 | all zero |

All three play the 440 Hz tone on the left channel only, as port $06 asked. The squares ROMs gave 0 non-zero samples in all three (silent, as their README says). Not checked: noise channel, volume steps, by ear.

## Adapter questions (`tools/check-adapter-fit.mjs`, output `probe-output/adapter-fit.json`)

| Check | mastersystem | Sandopolis |
| --- | --- | --- |
| Picture before the first frame | all black, alpha 255 (the adapter's own buffer) | all black. The framebuffer's alpha is not used (the driver writes 255) |
| Reset after a menu press, then 450 frames, vs a fresh load's 450 frames | same hash `3ab8f5fb876f8708` (`machine.powerOn()`) | same hash `3ab8f5fb876f8708` (`sandopolis_reset`) |
| Two instances, one pressed at 470, both run 560 frames | different (`16ee8928...` pressed, `082e44dd...` idle) | the same two hashes |
| 0-byte ROM | loads and runs | `sandopolis_alloc(0)` gave a pointer my driver could not use (a JS RangeError in the driver) |
| 100 bytes of junk | loads and runs 60 frames | loads and runs 60 frames |

## The core's own tests (mastersystem only)

In a scratch copy of the repo at `f283b3c`: `npm install` (vitest 5.0.5, 67 MB of `node_modules`), `fetch-zex.mjs` (ZEXDOC and ZEXALL from agn453/ZEXALL), `fetch-test-roms.mjs` (sverx's `SMSTestSuite.sms`). `npx vitest run`: 8 files passed, 1 skipped; 61 tests passed, 2 skipped. `ZEX=1 npx vitest run tests/zex.test.ts`: 2 tests passed in 207 s (ZEXDOC and ZEXALL). Sandopolis's own suite was not run (it needs Zig).

## GG Test Suite (visual only)

mastersystem and Sandopolis drew the same frames at all seven checkpoints (menus, PLUGE, a stripe test). GPGX drew a flat black frame at every checkpoint (`gpgx-GGTestSuite-99.png`) and the presses changed nothing. Not investigated (see the survey's risks).

## What I did not do

- Open a browser (Chromium or itch's frame) with either core.
- Run Gearsystem, the emulator the game was tuned in, for a comparison. It runs on the Mac host, outside this VM.
- Build anything from source with Zig or Rust (no toolchain here; `which zig cargo emcc` found none). A Master System only Sandopolis build, and its size, are unverified.
- Show the flash detector a real flash. It only ever counted 0 in the runs. On synthetic frames it gives 1 for a frame filled with (255, 102, 102) and 0 for a white one (checked with `flashShare` from `probe-lib.mjs`), so the logic works, but no emulator was seen flashing. A positive check: run a ROM that sets the backdrop to RGB12(15, 6, 6), or the lab's stress pages at a forced rate, and confirm the count goes up.
- Probe gears, crater, jsmoo or vibe-sms (reasons in the survey).
