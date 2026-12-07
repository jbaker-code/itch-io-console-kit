# Build plan: the Game Gear kit (planner r1, 2026-12-03)

The plan for `../itch-io-game-gear-kit`, the third kit on `@codercowboy/console-kit`. The emulator is mohrt/mastersystem at `f283b3cfc37afc6e748dc8a203c0c04dc46c27fb` (MIT, decision d4). The owner's choices this plan rests on are in [decisions.md](decisions.md), the ones only he can make are in [questions.md](questions.md) with the default the plan proceeds on. What was observed versus inferred is marked: **observed** means I ran it in this round (scripts in `tmp/planning-r1/`, outputs in `$TMPDIR/itch-io-console-kit/gg-planner/`); **read** means I read it in source; **unverified** means nobody has run it, with the check that would settle it.

## 0. What the experiments settled before the build

| Question | Answer | How |
| --- | --- | --- |
| Does the bundle fold and run in a page inside an itch-style sandboxed frame? (phase 01 left it unverified) | **Yes, observed.** The SDK's `foldModules` folded the bundle plus a probe into 92,103 bytes of module code; served through the SDK's `startCrossOrigin({ sandbox: 'allow-scripts' })` in Playwright's Chromium it ran 900 frames of `100-squares.gg` with three presses and its eight window hashes equal Node's exactly. Same for `square-lab.gg`. The game page made no request but its own (`parent /`, `game /game.html`). The only console message was the helper's parent page's `Allow attribute will take precedence over 'allowfullscreen'`, not the game's | `tmp/planning-r1/run-fold-probe.mjs` (output `gg-planner/fold-100.json`, `fold-lab.json`) |
| Is it fast enough? | **Yes, observed.** 0.59 ms a frame on 100-squares and 0.82 ms on the lab in Chromium, 0.75 ms in Node. A frame has 16.7 ms | same |
| Is the vendored bundle reproducible? | **Not the phase 01 one.** Its 87,935 bytes (sha256 `b115fab9...5657`) embed absolute scratch paths in esbuild's `// <path>` comments (`// ../../../../../private/var/folders/rb/.../src/io/controllers.ts`), so nobody else can rebuild those bytes, and it leaks the VM's temp path. **Fixed recipe, observed:** write the entry inside the extracted repo root and run esbuild 0.28.2 with that root as cwd. Two builds from two different scratch folders gave the same 85,775 bytes, sha256 `e2fbc95817d6c84a2aac1c027aed3e6ac0fdee02ebf787507a59ebe669ea94ba`, with comments like `// src/io/controllers.ts`, and the same eight frame hashes as phase 01's bundle | section 6 |
| The checksum makesms writes | **Observed:** the 16-bit sum of bytes 0 to the declared size, skipping `0x7FF0`-`0x7FFF`, reproduces the stored checksum of both squares ROMs (`0x6D00`, `0x027D`; size code `E`, 64 KB) and of phase 01's 32 KB tone ROM. Summing only the first 32 KB does not (`0x4183`, `0x28B9`) | `tmp/planning-r1/node-facts.mjs` |
| Stereo | **Observed:** the phase 01 tone ROM (channel 0 on the left only through port `0x06`) gives a left peak of 0.125 and a right peak of exactly 0 | same |
| Do the squares ROMs use cartridge RAM (battery saves)? | **Observed: no.** After 1,500 frames with presses, `cartridge.ramUsed` is false on both | same |
| Does Start reach a Game Gear game? | **Observed: yes.** On the lab, a Start press at frame 800 changes the picture at 1000 | same |
| A Master System ROM through the same path | **Observed:** a region code 4 ROM named `.gg` is detected as `gg-sms`, the VDP is in Master System mode and draws 256 x 192, not the 160 x 144 window. The kit's fixed 160 x 144 picture cannot show it | same |
| `1` and `2` as button names | **Read and observed: they break things.** JavaScript orders integer-like keys first (`Object.keys({up, '1', start})` is `['1', 'up', 'start']`), so `pad.names` would list 1 and 2 before the d-pad on the controls overlay and the spoken label, and `build-config.json` would be written with `"1"` and `"2"` first. Worse, the SDK's `parsePresses` (`src/build/rom-check.mjs`) matches `/^([a-z]+)@(\d+)$/`, so `romCheck.presses` cannot name a button called `1` at all. The kit uses `one` and `two`, labelled `1` and `2` | [decisions.md](decisions.md) D2 |
| When does Start act on 100-squares? (itch verify check 3) | **Observed:** the intro animates from about frame 150 to 450. Start (and button 1) skip it for a press anywhere from frame 60 to 390; a press at 400 to 420 is eaten; from about 450 the title menu is still and only buttons 1 and 2 act, Start does nothing. On the lab Start changes the picture at every frame I tried (100 to 800) | `tmp/planning-r1/title-check.mjs` |

## 1. The kit's files

Shape of the Game Boy kit, minus its wasm split: mastersystem is plain JavaScript, synchronous and has no files to read, so one adapter module serves the page and Node, as `jsnes-adapter.mjs` does in the NES kit. No `shell.assets`.

```
package.json            name itch-io-game-gear-kit, version 0.1.0, "type": "module", licence Apache-2.0, bin gg-itch,
                        dependency "@codercowboy/console-kit": "file:../itch-io-console-kit", devDependencies as the GB kit's
                        (@playwright/test 1.65.0, electron 45.0.0, electron-builder 25.1.8, the two file: tooling deps),
                        engines.node ">=20.11", scripts as the GB kit's with vendor:mastersystem in place of vendor:binjgb
package-lock.json       from npm install
LICENSE                 Apache-2.0 verbatim (copy the GB kit's)
NOTICE                  kit copyright; mastersystem (MIT, commit, bundled with esbuild 0.28.2); the example ROM's licence (D10)
.gitignore              as the GB kit's
CLAUDE.md  README.md    documentarian
docs/                   alternatives, config-guide (generated), emulators, licensing, publishing, source-layout, technical, testing
bin/gg-itch             the dispatcher, three lines (tagline: wrap a homebrew Game Gear ROM in mastersystem; ...)
scripts/vendor-mastersystem.mjs   section 6
example/                100-squares.gg (copied from squares-workspace), build-config.json (slug one-hundred-squares), about.md,
                        itch-listing.md, privacy-policy.txt, icon.svg (+ icon.png from build icon), README.md
game/                   .gitkeep, README.md (the file-name table; reserved names = reservedFor(kit))
src/kit.mjs             the manifest, section 2
src/console.mjs         DISPLAY, PAD, THEME_DEFAULT (browser-safe; imported by kit.mjs and the entry)
src/emulator/gg.mjs     console facts: WIDTH 160, HEIGHT 144, PIXEL_ASPECT, CPU_HZ 3579545, CYCLES_PER_LINE 228,
                        LINES_PER_FRAME 262, FPS, BUTTONS, MAPPERS (variant table), supportedMappers(), mapperName()
src/emulator/mastersystem-adapter.mjs   createMastersystemAdapter(opts), section 3; imported by kit.mjs AND the entry
src/build/schema.mjs    the 13 SCHEMA_EXPORTS, copied from the GB kit, values changed (section 5)
src/build/rom.mjs       the header reader, section 4
src/shell/entry.mjs     boot({ createAdapter: createMastersystemAdapter, aspects, pad, defaultTheme: 'gg', storagePrefix: 'gg-itch' })
src/shell/styles/theme-gg.css
src/vendor/mastersystem/mastersystem.mjs   the bundle (85,775 bytes expected)
src/vendor/mastersystem/LICENSE            upstream MIT text verbatim
src/vendor/mastersystem/VERSION            JSON: version "f283b3c", commit, upstream URL, esbuild "0.28.2", entry exports, why a
                                           bundle, sha256 + bytes of the bundle and the LICENSE, sha256 of each bundled .ts file
src/tests/unit/  src/tests/browser/  src/tests/electron/  src/tests/fixtures/   section 7
```

`src/emulator/gg.mjs` holds the console facts so `rom.mjs`, the schema and the adapter share them (the GB kit's `gb.mjs` pattern). The adapter is the only file that imports the vendored bundle.

## 2. The manifest (`src/kit.mjs`)

| Field | Value |
| --- | --- |
| `id` | `'gg'` |
| `name` | `'Game Gear'` |
| `kitName` | `'itch-io-game-gear-kit'` |
| `repoUrl` | `'https://github.com/jbaker-code/itch-io-game-gear-kit'` (a guess, D9, question 3) |
| `root` | `path.resolve(import.meta.dirname, '..')` |
| `romExtensions` | `['.gg']` (D5: no `.sms`) |
| `schema`, `rom` | the two modules |
| `display` | `DISPLAY` from `console.mjs`: `{ width: 160, height: 144, aspects: { '10:9': null, '4:3': 4 / 3 }, defaultAspect: '10:9' }` (D1) |
| `theme` | `{ default: 'gg' }` |
| `pad` | `PAD` (section 5) |
| `createAdapter` | `createMastersystemAdapter` (synchronous; Node calls it with no argument and gets an adapter, not a promise) |
| `emulator` | `{ id: 'mastersystem', name: 'mastersystem', licence: 'MIT', licenceFile: 'src/vendor/mastersystem/LICENSE', versionFile: 'src/vendor/mastersystem/VERSION', licenceName: 'LICENSE.mastersystem.txt' }` |
| `texts` | the GB kit's three, with Game Gear, mastersystem and the kit's name swapped in |
| `shell` | `{ entry: 'src/shell/entry.mjs', styleDirs: ['src/shell/styles'] }`, no `assets` |
| `romCheck` | `{ presses: 'one@470,one@120,right@60,one@60', skipColumns: 0 }` (front menu Play, Calm, move, clear; the builder checks the colour counts at the captures change, section 9 risk R6) |
| `itch` | `{ scenes: { 'one-hundred-squares': ... }, titleFrame: 100 }` (D11; scenes use `one`, `two`, the d-pad, and start with a `['wait', 500]`) |
| `vendor` | `null` (no npm package; `scripts/vendor-mastersystem.mjs` is the record) |

The manifest imports nothing from the SDK, like the GB kit's (TAP written out locally).

## 3. The adapter, member by member

`createMastersystemAdapter({ sampleRate = 48000, maxBufferedSamples = sampleRate } = {})` returns the adapter. It imports `MasterSystem`, `Cartridge`, `Button`, `GG_WIDTH`, `GG_HEIGHT`, `GG_LEFT`, `SCREEN_WIDTH` from `../vendor/mastersystem/mastersystem.mjs` and `readHeader` from `../build/rom.mjs`. It does not use mastersystem's `detectRom`: `rom.mjs` is the one place a ROM is judged, and the adapter maps its integer variant to mastersystem's mapper string. Every instance holds its own machine and buffers (phase 01's twin test showed two instances stay independent).

| Member | Contract | mastersystem mapping |
| --- | --- | --- |
| `constants` | frozen `{ width, height, pixelAspect, fps, buttons, mappers }` | `width: 160, height: 144` (`GG_WIDTH`, `GG_HEIGHT`); `pixelAspect: { x: 6, y: 5, ratio: 1.2 }` (the LCD's shape if the panel is 4:3, D1; unverified, the SDK only validates it); `fps: 3579545 / 228 / 262` = 59.9227; `buttons: ['up', 'down', 'left', 'right', 'one', 'two', 'start']`; `mappers: [0, 1]` (D6) |
| `load(bytes)` | loads and powers on, throws an `Error` naming the problem | `const h = readHeader(bytes)` (throws `RomError`), then refuse an unsupported variant by name (Codemasters, Korean). Keep a private copy `Uint8Array.from(bytes)`. Then `start()`: `m = new MasterSystem(); m.setSystem('gg'); m.setRegion(h.regionCode === 5 ? 'japan' : 'export'); m.setTv('ntsc'); m.setFm(false); m.insertCartridge(new Cartridge(rom, MAPPER_KIND[h.variant])); m.audio.setRates(m.clockHz, sampleRate); m.onFrame = copyWindow;` re-apply held buttons; clear the frame (`framed = false`), the audio ring and the crash latch. No BIOS (`setBios` never called), so the core starts the game as the BIOS would |
| `reset()` | power-cycle, throws if nothing is loaded | `start()` again: a fresh `MasterSystem` and a fresh `Cartridge`, so reset equals a fresh load byte for byte (cartridge RAM included). `machine.powerOn()` is the in-place equivalent (it clears work RAM; `pressReset()` does not and is wrong here, phase 01), but it keeps cartridge RAM, which a fresh load does not, so the plan rebuilds. Cost is negligible (a constructor) |
| `frame()` | one video frame; throws on a crash and every call after until `load`/`reset` | `try { m.runFrame(); } catch (e) { crashed = new Error('the game crashed: ...'); throw crashed; }`, then drain `m.audio.takeSamples()` into the ring (every frame, so mastersystem's own buffer, which doubles forever when nobody drains it, never grows: observed 480,619 stereo samples piled up after 600 undrained frames). There is no crash signal in mastersystem other than an exception (phase 01) |
| `pixels(out?)` | last finished frame, RGBA `Uint8ClampedArray`, alpha 255, black before the first frame | `onFrame(fb, lines)` copies the window: `top = (lines - 144) >> 1` (24 at 192 lines), `x` from `GG_LEFT` (48), stride `SCREEN_WIDTH` (256); channel n (12-bit, `c & 15`, `c >> 4 & 15`, `c >> 8 & 15`) to n x 17. Copy into `out` when it is the right length, else into the adapter's own buffer. Before the first `onFrame` after a power-on, black with alpha 255 |
| `audioSamples()` | drain `{ left, right, sampleRate }`, equal lengths, -1..1, capped | split the interleaved Float32 pairs from `takeSamples()` into two rings of `maxBufferedSamples` each, oldest dropped (the NES adapter's ring). mastersystem's mixer already DC-blocks and keeps within -1..1 (peak 0.125 for one full-volume channel, observed) |
| `button(player, name, down)` | player 1 or 2, a known button; throws otherwise | player 2 throws `the Game Gear has one pad: player 1 only` (GB kit wording). Map `up down left right one two start` to `Button.Up ... Button.One, Button.Two, Button.Start`, keep `held` bits, `m.controllers.inputs[0].set('kit', { buttons: held })`. mastersystem drops opposite directions itself. Start is read from port `0x00` in Game Gear mode (read in `bus.ts`) |

Quirks that live in the adapter, each with a test before anything else is built (the GB kit's lesson): no ROM validation in the core (rom.mjs first, a 0-byte and a junk file throw); black before the first frame; reset equals a fresh load; the audio buffer has no cap of its own; the window position (`lines` from `onFrame`, not a constant).

## 4. `src/build/rom.mjs`

Exports every name in `ROM_EXPORTS` plus `isSupportedVariant` and `infoRows`. `readHeader(bytes)` returns `{ fileSize, headerOffset, checksum, computedChecksum, productCode, version, regionCode, regionName, sizeCode, expectedSize, variant, warnings[] }`.

Refused with `RomError` and a plain message, in this order (the D4 rules):

1. Not a `Uint8Array`, or 0 bytes: `the file is empty`.
2. Size % 16,384 is 512: `the file starts with a 512-byte copier header; remove it` (D4; mastersystem would strip it silently).
3. Smaller than 8,192 bytes: too small to hold a Sega header. Larger than 4 MB (4,194,304 bytes): too big for a cartridge (the limit mastersystem's own page loader uses, `MAX_IMAGE_SIZE` in `cart/load.ts`, read; it says the biggest licensed games are 1 MB and leaves room for homebrew). Between 1 MB and 4 MB is a warning, below.
4. No `TMR SEGA` at `0x7FF0`, `0x3FF0` or `0x1FF0` (searched in that order, as mastersystem does): `no "TMR SEGA" header at 0x7FF0, so this is not a Game Gear ROM the kit can check`.
5. Region code (high nibble of header byte 15) 3 or 4: `the header says Master System (region code N), not Game Gear; this kit runs Game Gear ROMs only` (D5). Any other code than 5, 6, 7: `unknown region code N`.
6. Variant not supported: the Codemasters header (checksum at `0x7FE6` plus its complement at `0x7FE8` summing to 0 mod 65,536, nonzero, ROM at least 32 KB) gives variant 2 and is refused by name (D6).

Warnings (the ROM still loads; the doctor's `rom-size` check prints them):

- the checksum does not match. Algorithm: 16-bit sum of bytes `0` to `expectedSize - 1`, skipping `0x7FF0`-`0x7FFF` (observed to reproduce makesms on all three ROMs, 32 and 64 KB). Not a refusal because the Game Gear BIOS checks only `TMR SEGA` and SMS Power says Game Gear releases often carry a wrong checksum ([smspower.org ROMHeader](https://www.smspower.org/Development/ROMHeader)). Size codes `D` (48 KB) and `2` (1 MB) are marked "buggy" there: for those, warn "the header's size code is one some BIOSes checksum wrongly" and skip the comparison (**unverified** for anything but 32 and 64 KB; a generated ROM per code in `rom.test.mjs` pins what the kit does, not what hardware does);
- the size code is not one of `A B C D E F 0 1 2`: unknown, no checksum compared;
- the file size differs from the size code's: `the header says 64 KB, the file is 32 KB`;
- the file size is not a multiple of 16 KB;
- the file is larger than 1 MB, more than any licensed Game Gear cartridge.

Variants (`variantWord: 'mapper'`, `headerName: 'has a valid TMR SEGA header'`): 0 `No mapper` (48 KB or less), 1 `Sega mapper` (larger), 2 `Codemasters mapper` (refused), 3 `Korean mapper` (named, never detected, refused). Detection is mastersystem's `detectMapper` rule (read in `cart/detect.ts`) so the kit and the core cannot disagree. `supportedVariants()` is `[0, 1]`. `describeHeader`: `TMR SEGA at 0x7FF0, Game Gear international, 64 KB, Sega mapper, product 9999 v0, checksum ok`. `infoRows`: header offset, region, declared size, mapper, product code and version, checksum (stored and computed). `formatSize` as the GB kit's.

## 5. Schema, console facts, theme and pad

Schema: copy the GB kit's `schema.mjs` and change the values only. `keymap.player1.<button>` for the seven buttons, defaults `ArrowUp ArrowDown ArrowLeft ArrowRight`, `one: 'KeyZ'` (the left button on the left key), `two: 'KeyX'`, `start: 'Enter'` (itch verify check 3 presses Enter, so Start must stay on Enter). `keymap.player2` accepts only `null`. `display.aspect` enum `['10:9', '4:3']`. `shell.theme` enum `['gg']`. `rom` validator wants `.gg`. Blurbs say 160 x 144 and Game Gear. `desktop.scheme` fallback from the slug as the GB kit does.

Pad (`console.mjs`), a landscape Game Gear on a 420 x 260 canvas: the body a wide rounded rectangle, the screen in the middle, the d-pad on the left, buttons 1 and 2 on the right (2 higher and further right, as on the unit), Start a small button above them on the right. Keycaps: the four direction caps around a d-pad icon at the far left (the GB pattern), `one`, `two` and `start` hung below on leads. `className: 'gg-pad'`, `title: 'Game Gear controller'`, `names: { up: 'Up', down: 'Down', left: 'Left', right: 'Right', one: '1', two: '2', start: 'Start' }`, `readmeOrder: ['one', 'two', 'start']`. Colours: near-black body, dark grey buttons, a blue Start (from memory of the unit, **unverified**, cosmetic). The theme's pad width rule starts from the GB kit's `min(400px, 60vh)` and is checked by the layout spec at 512 x 480; a landscape pad is shorter, so it should fit with room.

Theme `theme-gg.css`: copy `theme-gb.css`, rename the selector to `.stage[data-theme="gg"]`, set every custom property the contract lists, colours from the Game Gear (black, dark grey, the blue Start as the accent). `theme.test.mjs` checks every required property is set.

Layout numbers: the picture is 160 x 144 like the Game Boy's, so the GB kit's `layout.spec` and `config.spec` scale numbers hold for `10:9` (4x in 768 x 720, 5x in 800 x 720). For `4:3` the shown width is `round(144 * 4 / 3)` = 192: in 768 x 720, `min(768 / 192, 720 / 144)` = 4, so 768 x 576. Work any other viewport out on paper before writing a spec.

## 6. The vendor script (`scripts/vendor-mastersystem.mjs`)

Modelled on `scripts/vendor-binjgb.mjs`. Run by hand, never by build, test or doctor.

1. Scratch: `scratchDir(ROOT, 'gg-vendor', runId)` from `@codercowboy/console-kit/build/scratch-root.mjs`.
2. Fetch `https://codeload.github.com/mohrt/mastersystem/tar.gz/f283b3cfc37afc6e748dc8a203c0c04dc46c27fb` with `curl -fsSL -o` (child process, argv array), extract with `tar -xzf` into scratch. `--from <dir>` uses an existing checkout of the commit instead (no network). Do not pin the tarball's own sha256: GitHub does not promise byte-stable archives. Pin instead the sha256 of each `.ts` file the bundle includes (listed in `VERSION`) and of `LICENSE`, and check them after extraction.
3. Write `kit-entry.ts` **inside the extracted repo root** with relative imports (`export { MasterSystem, CPU_HZ, CYCLES_PER_LINE } from './src/sms.ts'`, `Cartridge`, `detectRom`, `Button`, `GG_WIDTH, GG_HEIGHT, GG_LEFT, GG_TOP, SCREEN_WIDTH, LINES_PER_FRAME`: phase 01's list), then run `npx --yes esbuild@0.28.2 kit-entry.ts --bundle --format=esm --platform=neutral --target=es2022 --outfile=<scratch>/mastersystem.mjs --log-level=warning` with **cwd = the repo root** and `npm_config_cache` pointing into scratch (so npx's install stays out of the kit). This cwd is what makes the bytes reproducible (section 0). `--esbuild <path>` takes an existing binary instead of npx (offline).
4. Check the bundle's sha256 equals the pinned `e2fbc958...94ba` and its size 85,775, that it contains no `</script` and no `<!--` (the inliner refuses both), and no `import(`. Refuse and leave the kit alone on any mismatch.
5. Move the old `src/vendor/mastersystem/` files aside (`tmp/safe-to-delete/vendor-<run>/` in the kit), copy the bundle and `LICENSE` in, write `VERSION`.

`vendor.test.mjs` then checks sizes, hashes, the licence text and the `VERSION` record without the network.

## 7. Tests

Modelled file for file on the GB kit's (counts there: 150 unit, 54 browser, Electron 8 + 2 skipped). The builder writes the ones that prove its own steps; the test-writer brings the rest up. Every name below is a file under the kit's `src/tests/`.

**Fixtures.** `fixtures/make-rom.mjs`: Game Gear ROMs from bytes (header with region, size code and a correct checksum, plus a few Z80 opcodes): the panned tone (phase 01's `make-tone-rom.mjs` program, left only, and a mirrored right-only one), a flat picture, a bank-switch probe for the Sega mapper (writes `0xFFFF` and reads a marker from bank 2 into the picture), a Codemasters-header ROM, Master System region codes, a copier-headered file, each size code. `fixtures/game-lab/`: `square-lab.gg` (copied from squares-workspace), `build-config.json` (slug `square-lab`), `about.md`, `itch-listing.md`, `privacy-policy.txt`, `icon.svg`: the second buildable game.

**Unit** (`node --test src/tests/unit/`):

| File | What it holds |
| --- | --- |
| `emulator.test.mjs` | `validateAdapter` passes; constants (160, 144, fps 59.9227 to 4 places, seven buttons, mappers `[0, 1]`); black with alpha 255 before the first frame and after `reset`; reset equals a fresh load (hashes after N frames); two instances stay independent; golden sha256 hashes at fixed frames on both ROMs with a fixed press list (record them as soon as Node and the page agree; as a cross-check the FNV-1a values in `gg-planner/fold-100.json` are `60 fbefe5c5, 300 9c731755, 465 a9ace874, 480 a1d009e6, 600 a1d009e6, 700 7370aea4, 800 7da52a32, 900 77524642` with presses one@470, down@600, one@700 held 4 frames); the panned tones (left-only ROM: right channel exactly 0, left non-zero, and the mirror); samples are within -1..1 and equal length; the audio cap drops the oldest; unknown button, player 2 and `reset` before `load` throw; `load` of empty, junk and a Master System ROM throws the `rom.mjs` message; a crash latches (drive it with a stub: replace the machine's `runFrame` through a test-only option, or a ROM that makes the core throw if one is found; if neither, say so) |
| `mappers.test.mjs` | the GB `cart-types` pattern: a generated ROM per variant; no-mapper and Sega-mapper probes read bank 2 through the picture, with a control that proves the probe can fail; Codemasters and Korean refused by name |
| `rom.test.mjs` | every refusal and warning in section 4 on generated bytes; both squares ROMs read clean (`0x6D00`, `0x027D`, 64 KB, Sega mapper, Game Gear international, product 9999 and 9899); checksum algorithm on 32 and 64 KB; `formatSize`; `ROM_EXPORTS` all present |
| `schema.test.mjs` | the 13 exports, `SDK_REQUIRED_KEYS` all present, one keymap key per button, player 2 only `null`, two aspects matching `DISPLAY.aspects`, no NES or Game Boy word or size in the schema or the generated guide |
| `kit.test.mjs` | `verifyKit` returns `[]`; every SDK import goes through the `exports` map; the entry's import walk has no `node:` import; no kit file is a byte copy of an SDK file; the `gg-itch:` storage prefix; the SDK dependency is `file:../itch-io-console-kit` |
| `scratch-rule.test.mjs` | the scratch rule over `src/`, `scripts/` and `bin/`, through the SDK audit of S1 (section 8); shown red on the verifier's M3 and M4 mutations from the NES port |
| `vendor.test.mjs` | bundle and `LICENSE` sizes and sha256 against `VERSION`; MIT text verbatim; no `</script` or `<!--` in the bundle; no network call in the kit's own sources (the GB regex, `vendor/` excluded: the bundle has a Z80 method `this.fetch()` that a naive `\bfetch\s*\(` scan of the bundle would flag; if the bundle is scanned, use `(?<![.\w$])fetch\s*\(`); `NOTICE` names the commit and the esbuild version |
| `rom-check.test.mjs`, `cli.test.mjs`, `config-cli.test.mjs`, `game-folder.test.mjs`, `kit-build.test.mjs`, `package.test.mjs`, `theme.test.mjs` | as the GB kit's, with `gg-itch`, `.gg` and the lab fixture; `package.test` builds the single file and the itch zip twice and compares hashes |

**Browser** (`playwright test --config src/tests/browser/playwright.config.mjs`, each spec as the GB kit's): `boot` (both ROMs boot, start, non-blank picture that changes, a press changes it; the page's hashes at fixed frame counts equal the Node adapter's on the same ROM and presses), `audio` (the tone ROM's samples reach the SDK audio path), `badrom` (refused ROMs show the plain message in `#console-kit-error`, a warnings-only ROM plays), `config`, `dev`, `itch` (imports `startCrossOrigin` from the SDK, sandboxed frame, no request but the page's own), `itch-images` (the picture at 10:9 in the cover and card), `itch-package` (`itch verify` 5 of 5, the unzipped page plays), `keyboard` (Z and X press `one` and `two`), `layout` (scale numbers from section 5), `runtime`, `screens` (the controls overlay lists Up, Down, Left, Right, 1, 2, Start in that order), `wiring`. `file://` with the network blocked: no request, plays.

**Electron**: the GB kit's `electron.spec.mjs` on the host Mac zip, the other zips skipped by name.

## 8. Expected SDK changes

| # | Change | Why | Test | Docs |
| --- | --- | --- | --- | --- |
| S1 (needed for the DoD) | Move the delete audit out of `src/tests/unit/cleanup-guards.test.mjs` into an exported helper, `src/tests/lib/source-audit.mjs` (reachable as `@codercowboy/console-kit/tests/lib/source-audit.mjs` through the existing `./tests/*` export), and add a second audit beside it: every `os.tmpdir()` in a project's sources is either inside a `fs.realpathSync(os.tmpdir())` guard or a comment, and no scratch path is built from the temp dir except through `scratchRoot`/`scratchDir`. The SDK's own test then calls the helper; the kit's `scratch-rule.test.mjs` calls it over the kit | the NES port's verifier showed no kit test catches a scratch path written straight to the temp dir (M3) or a `path.resolve(os.tmpdir())` cleanup guard (M4); the GB kit has the same gap. A helper in the SDK is the one place to keep the rule, instead of each kit copying 100 lines of audit | `cleanup-guards.test.mjs` unchanged in what it asserts, now through the helper; a new `source-audit.test.mjs` feeding good and bad strings (M3, M4 among them) to both audits | `docs/testing.md`, `docs/kit-contract.md` section 15 (the helper) and 16's table |
| S2 (optional, small) | `verifyKit` reports a problem when `romCheck.presses` is null and the SDK's default `start@60,a@60` names a button the adapter lacks | a kit without an `a` button and no presses of its own gets a `RangeError` from `rom check` and the doctor's boot check, found only at run time. The GG kit sets its own presses, so it does not hit this; the next kit might | `verify-kit` unit test with the fixture minus `a` | section 10 of the contract |
| S3 (contingent) | `itch.titleButton` (the button check 3 presses, default `start`), or check 3 comparing the pressed run with an unpressed run | 100-squares' title ignores Start once it is still (about frame 450 on), and check 3 compares the picture after the press with the picture before it, so it passes during the intro's animation whether or not the press did anything (the GB test-writer's question 13). Only if `titleFrame: 100` proves flaky in the page (D11, risk R1) | itch-verify unit test with the fixture's slow-start ROM | section 12 |

Not expected (checked): the fold of an esbuild ESM bundle (observed), a sandboxed frame for a JS core (observed with a probe page; the SDK shell itself was covered by S8 in phase 05), a one-pad kit, two aspects (the NES kit has two), a synchronous `createAdapter` used in both page and Node (the NES kit does it). No Game Gear fact goes into the SDK: S1 to S3 are console-neutral.

After the last SDK change: SDK `npm test`, `npm run test:browser` (and `test:electron` only if the change reaches the app; S1 does not), then `npm test` and `npm run test:browser` in the NES kit (109 / 37) and the GB kit (150 / 54).

## 9. Order and checkpoints for the builder

1. `npm install` in the empty kit with `package.json` only; check `node_modules/@codercowboy/console-kit` links to the SDK.
2. Vendor script, then the bundle in `src/vendor/mastersystem/`; Node smoke: import it, run 100-squares 900 frames, compare the FNV list in section 7.
3. `gg.mjs`, `rom.mjs`, `rom.test.mjs`, `make-rom.mjs`.
4. The adapter and `emulator.test.mjs` (quirks first, golden hashes last).
5. Schema, `console.mjs`, manifest, `kit.test.mjs` (`verifyKit` `[]`), `bin/gg-itch`, `gg-itch doctor` on `example/`.
6. Entry, theme, pad; `build:single` on both ROMs; `boot.spec` with page-Node parity; `itch.spec` sandboxed.
7. S1 in the SDK with its tests; `scratch-rule.test.mjs` in the kit.
8. `build:itch`, `itch verify` (check 3 with `titleFrame: 100`, R1), `itch images` scenes.
9. `build:electron:mac`, `test:electron` (alone; disk first).
10. The other kits' suites after the last SDK change.

## 10. Risks and collisions

| # | Risk | What to do |
| --- | --- | --- |
| R1 | `itch verify` check 3 on 100-squares. It presses Enter (Start) after `titleFrame` frames past the start screen; Start acts only from about frame 60 to 390 (observed in Node). Check 3 waits for `frames > 30` before it advances, and frames that run in real time between its calls are uncounted, so the press lands somewhere after `30 + titleFrame` (**unverified** how far after). With `titleFrame: 100` the press lands in the intro, where both Start and the animation change the picture, so it passes, but "plays" is only partly proven. 500 (the GB and NES value) would land on the still menu where Start is ignored and **fail**. Phase 01's "the game ignores early presses" is only true from about 400 to 450 | the builder prints `screen().frames` at the press in a scratch copy of check 3, confirms `titleFrame: 100` passes five times running, and falls back to S3 if it is flaky. Do not set 500 |
| R2 | The bundle hash depends on esbuild's version and the cwd (section 0). `npx --yes esbuild@0.28.2` needs the network and an npm cache; if npm resolves a different platform binary build of 0.28.2 the bytes should not change (**unverified** on another OS) | the script checks the pinned sha256 and stops on a mismatch; `--esbuild` and `--from` for offline runs |
| R3 | A one-month-old, single-author, probably AI-written core (d4's accepted risk). Nothing upstream pins its behaviour for this kit | the golden hashes, the tone tests and the mapper probes are the kit's pins; a future bundle update must keep them green or change them with a recorded reason |
| R4 | Licence of the example ROMs: squares-game-gear is MIT (its `LICENSE`, Copyright 2026 Jason Baker), not Apache-2.0 as the GB kit's example ROM is; the ROM also links devkitSMS's SMSlib (public domain) and startup code (GPL with a linking exception) and carries tiles drawn from the m5x7 font (CC0), as its README says | D10 and question 1: the NOTICE and `docs/licensing.md` say exactly that; the builder copies the ROMs, not the claim from the GB kit |
| R5 | `legacy.ts` in the bundle says "Ported from the ColecoVision emulator's TMS9918A" | read: that is the same author's `mohrt/colecovision`, MIT, created the day before (GitHub API, 2026-12-03), so the bundle stays under one copyright holder's MIT. The YM2413 instrument table is chip data and the kit runs with FM off. Recorded as D17; no stop needed |
| R6 | `romCheck.presses` I proposed is from the README's menus, not run | the builder runs `gg-itch rom check` on both ROMs and adjusts until the colour counts at the five captures change, as the GB kit's do |
| R7 | S1 touches an SDK test file that guards deletes; a refactor that weakens it would pass silently | the test-writer shows the old mutations of `cleanup-guards` still go red through the helper |
| R8 | Suite time and disk: the SDK unit suite is about 5 minutes, each Electron run about 4 minutes and about 500 MB under scratch. 7.3 GB free at the time of writing | one Playwright or Electron suite at a time; `df -h /System/Volumes/Data` before Electron; electron-builder output under scratch only |
| R9 | Codemasters games are refused although mastersystem implements the mapper (D6) | widen later with a probe test if the owner wants commercial-style ROMs |
| R10 | Audio is quiet: one full-volume channel peaks at 0.125, four at 0.5 (upstream gains) | leave it (the SDK's volume control and the player's own); nobody has listened (**unverified** by ear) |
| R11 | Phase 01's bundle in `$TMPDIR/.../gg-research/build/` must not be copied into the kit: it has the absolute-path comments | the vendor script is the only way the bundle reaches the kit |
