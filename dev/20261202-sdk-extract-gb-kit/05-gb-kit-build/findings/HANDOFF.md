# HANDOFF, 05-gb-kit-build

## Planner r1 (2026-12-02)

**TLDR.** `findings/build-plan.md` is the plan: kit file list, adapter design against binjgb's real exports, Game Boy header rules, manifest, schema deltas, theme and pad, vendoring, numbered SDK changes, tests per suite, build order with checks, risks. The four step-1 questions are settled by experiment (details in the plan, section 1). `../itch-io-gb-kit` is untouched and empty.

**Settled.**
- (a) Chromium would allow a synchronous compile of the 88,652-byte wasm, but the glue is an `async function`, so `createAdapter` is async regardless. (observed, headless Chromium from `file://`)
- (b) The SDK's Electron app sets no CSP, so wasm is allowed. A CSP would need `'wasm-unsafe-eval'` (observed in Chromium). No real Electron launch (unverified; `npm run build:electron:mac && npm run test:electron` in the kit settles it).
- (c) The single-file shape runs in an iframe with no sandbox, `allow-scripts`, `allow-scripts allow-same-origin` and the long itch-style list: same frame hash in all.
- (d) Node reads `binjgb.js` as text, evaluates it with `new Function(text + ';return Binjgb;')()` and passes the wasm bytes through the `instantiateWasm` hook; the page does the same with the glue as a `script` asset and the wasm as a `binary` asset.

**Things that will bite (all observed, all in the plan):**
1. binjgb frees the ROM buffer you give it; reuse it for `reset()` and the picture differs from a fresh load. Copy the ROM into a fresh `malloc` on every power-on.
2. The prebuilt wasm has swapped stereo channels (fixed upstream after it was built). The adapter swaps; a panned-tone test pins it. Decision for the owner: question 1.
3. The frame buffer has alpha 0 until the first finished frame; return a black alpha-255 buffer until then.
4. binjgb accepts nearly any bytes; header validation (checksum, sizes) is the kit's `rom.mjs`.
5. Both squares ROMs ignore Start until about frame 390; `itch.titleFrame: 500`.
6. Page and Node produce identical pixels (FNV-1a `ea0f8e41` after 300 frames of `squares.gbc`), so the parity row is achievable.
7. A generated 46-byte ROM makes sound; the sound tests need no sibling ROM.

**SDK changes expected** (plan section 9): S1 pin that the Electron app has no CSP or allows wasm (test only), S2 optional integer scale in `itch/frame.html` for 160 x 144 (decide by looking at the images), S3 doc updates, S4 cosmetic doctor text (probably skip), S5 and S6 checks, S7 optional sandbox argument for the cross-origin test helper. None was needed to make the wasm run.

**Not done / unverified:** real Electron launch, Safari and Firefox, itch's real sandbox list, sound by ear, any cart type except 0x00 and 0x01, any Color game other than squares. Phase 03's verdict file did not exist yet.

**Files.** `findings/build-plan.md`, `findings/questions.md`, this file, `tools/planning-r1/` (prototype adapter and 11 experiment scripts; usage in each header; scratch in `<tmpdir>/gb-plan-r1/`, about 1.5 MB, safe to clear). Phase 04's `<tmpdir>/gbres/` (126 MB) is still there.

**Caveats.** Experiments ran in headless Chromium on a VM with the verifier active; timings are rough. The theme colours and pad coordinates in the plan are drafts to be viewed and adjusted. No git, no `rm`; nothing written outside this folder and `os.tmpdir()`.

## Builder r1 (2026-12-02)

**TLDR.** The Game Boy kit is built at `../itch-io-gb-kit` (absolute `/Volumes/My Shared Files/claude/console-workspace/itch-io-gb-kit`), command `gb-itch`, on binjgb 666cb0c. Both squares ROMs build to a single file, boot, play, respond to a button press and draw the same pictures in Chromium as the adapter does headless in Node. The itch zip verifies 5 of 5 and builds to the same hash twice. The unsigned Mac app was launched for real and plays (first launch of a WebAssembly kit under Electron: it works, the app sets no CSP). Three SDK changes (S1 test, S7 helper option, S8 start-screen focus), all tested, all three SDK suites and the NES copy green afterwards. Not done: the documentarian's `docs/` (only the generated `config-guide.md`), the test-writer's deepening, battery saves.

**Counts, verbatim, and the commands that gave them (all exit 0).**

| Where | Command | Result |
| --- | --- | --- |
| kit unit | `npm test` in `../itch-io-gb-kit` | `ℹ tests 62`, `ℹ pass 62`, `ℹ fail 0` (pretest `build:check`: `fresh dist/single-file/one-hundred-squares.html: matches a rebuild from example/`) |
| kit browser | `npm run test:browser` | `44 passed (1.3m)` |
| kit electron | `npm run build:electron:mac` then `npm run test:electron` | `8 passed (4.7m)`, `2 skipped` (zip win-x64, zip win-arm64, by name) |
| SDK unit | `npm test` at the project root | `ℹ tests 512`, `ℹ pass 512`, `ℹ fail 0`, duration 314.6 s (was 508) |
| SDK browser | `npm run test:browser` | `43 passed (33.5s)` (was 41) |
| SDK electron | `npm run test:electron` | `6 passed (1.9m)`, `3 skipped` (mac-x64, win-x64, win-arm64, by name) |
| NES copy unit | `npm test` in `tmp/nes-kit-copy` | `ℹ tests 108`, `ℹ pass 108`, `ℹ fail 0` |
| NES copy browser | `npm run test:browser` in `tmp/nes-kit-copy` | `37 passed (1.3m)` |
| untouched NES kit | `node ../01-nes-copy-baseline/tools/manifest.mjs ../../../itch-io-nes-kit <out>` then `cmp` with `../01-nes-copy-baseline/findings/nes-kit-original-manifest.txt` | `IDENTICAL` |
| doctor | `node bin/gb-itch doctor` and `doctor --game src/tests/fixtures/game-dmg` | `29 ok, 0 warnings, 0 errors. All clear.` both |
| itch | `npm run build:itch`, `node bin/gb-itch itch verify` | `5 of 5 checks passed`; zip sha256 `f694172a8f0288929aa19e7c584ceb201c22bfc76d7711e45bc64c0639f650c2` on two builds in a row |

The kit's 62 unit tests by file: emulator 15, kit 9, kit-build 4, rom 9, rom-check 7, schema 10, theme 2, vendor 6. The kit's 44 browser tests by spec: audio 3, boot 6 (both ROMs: boot, press, page-vs-Node parity), config 7, dev 2, itch 7, keyboard 1, layout 3, runtime 2, screens 6, wiring 7. Single file: `node bin/gb-itch build single` twice reports `unchanged`; the kit's own `kit-build.test` builds twice in memory and compares sha256.

**NES copy's single-file sha256 changed**, from `661b3c7d0d349d915dd115fbbf431ce400d27eebcfc3ae018d8dd8af555f9ece` (1,057,267 bytes) to `12157315c40d605b25da2f380617c852151e1bf618def7017b9d1eb13b02a217` (1,057,734 bytes, +467). The cause is S8 (start-screen focus), the only SDK change that reaches the page. Before I rebuilt it the copy's `build check` said `stale ... differs from a rebuild from example/ at byte 625343`. I ran `nes-itch build single` there (the old file went to `tmp/safe-to-delete/single-file/`). The copy's four Electron zips in `dist/electron/` still hold the old page; I did not rebuild them or run the copy's Electron suite after S8 (unverified; `cd tmp/nes-kit-copy && npm run build:electron:mac && npm run test:electron` settles it).

**What was built** (file list is `findings/build-plan.md` section 2, unchanged except where marked): `package.json`, `LICENSE` (byte-identical to the NES copy's), `NOTICE`, `.gitignore`, `bin/gb-itch`, `src/kit.mjs`, `src/console.mjs`, `src/emulator/{gb,binjgb-core,binjgb-page,binjgb-node}.mjs`, `src/build/{schema,rom}.mjs`, `src/shell/entry.mjs`, `src/shell/styles/theme-gb.css`, `src/vendor/binjgb/` (`binjgb.js`, `binjgb.wasm`, `LICENSE`, `VERSION`), `scripts/vendor-binjgb.mjs`, `example/` (squares.gbc, config, texts, icon copied from the NES example, README rewritten), `game/README.md`, `src/tests/fixtures/game-dmg/` (squares.gb plus the example's texts), `src/tests/fixtures/make-rom.mjs`, the unit, browser and Electron suites, `README.md`, `CLAUDE.md`, `docs/config-guide.md` (generated).

**Vendoring.** `node scripts/vendor-binjgb.mjs` downloaded `docs/binjgb.js`, `docs/binjgb.wasm` and `LICENSE` from `https://raw.githubusercontent.com/binji/binjgb/666cb0c8cd52b9a34fcea8f4b3ff00f26dcba447/` (network on, once); the three sha256 values equal the ones in the build plan section 8 (`85a2dd96...`, `53115a4b...`, `5a7b61a5...`), so the planning scratch copy and the pinned commit are byte-identical. The script checks them before copying, so it is the repeatable record. `VERSION` says the wasm was built at f7af6ea and why the swap exists (ruling 1). `vendor.test.mjs` checks sizes, hashes, the MIT text and that `src/` has no `fetch(` or `XMLHttpRequest`. The glue contains no `</script` or `<!--`.

**Deviations from the build plan, with reasons.**
1. `load()` refuses a cartridge type that is named but unsupported (HuC3, MMM01, ...) with `the cartridge type 0x.. (name) is not one this kit runs`, on top of `readHeader`'s errors. The doctor already gates it; the page's own `load` is the only gate in a browser, and binjgb would trap on TAMA5 and HuC3.
2. The `rom info` label is `checksum`, not `header checksum`: the SDK pads labels to the longest-but-one and `header checksum` ran into its value.
3. S8, a new SDK change the plan did not list (below).
4. The kit imports `startCrossOrigin` from the SDK instead of carrying a copy (the phase 03 verdict's V3), and its `pretest:browser` runs the SDK's `check-chromium.mjs` through `node_modules/@codercowboy/console-kit/src/tests/browser/lib/check-chromium.mjs`. The two copies and the unused `png-decode.mjs` went to `tmp/safe-to-delete/gb-kit-builder/` at the project root. The kit still carries `env.mjs`, `page.mjs`, `variants.mjs` (kit-specific constants: slug, TITLE_FRAME, ROM name).
5. The parity check is a spec (`boot.spec.mjs`, third test per ROM), not a standalone `tools/gb-frame-parity.mjs`. It runs a script of advance and tap steps through the page's hooks and the same script through the Node adapter and compares the FNV-1a hash and the frame count at eight checkpoints; both ROMs pass, and the run reaches at least 4 distinct pictures. The verifier can re-run it with `npx playwright test --config src/tests/browser/playwright.config.mjs boot.spec` in the kit.
6. The pad geometry is the plan's draft with one change: the B caption moved above its button (it sat on the lead line). The theme colours are the draft with `--ui-accent-hover` changed to `#e5709f` and the primary button's hover text black: the section headings used `--ui-accent-hover` on the panel at 2.33:1, now 4.61:1. `theme.test.mjs` pins 4.5:1 for the text pairs. I looked at the start screen, the overlay and the about screen at 1024 x 900 and 512 x 480 in Chromium.
7. The theme's pad width is `min(400px, 60vh)` (and `min(800px, 62vh)` on large windows): the Game Boy pad is taller than the NES one (a 420 x 300 box) and at 512 x 480 the start screen overflowed with the NES rule of a fixed 400 px.
8. The example's `icon.svg` and `icon.png` are the NES example's (the Squares art), not redrawn for the Game Boy.
9. S2 (integer scale in the itch frame) not made: see `findings/sdk-changes.md` (pitches of 38 and 39 px for an 8-px tile at 4.9x on the cover, not visibly uneven, the 7x screenshots are exact).

**SDK changes** (full table in `findings/sdk-changes.md`): S1 an Electron CSP test (test only); S7 `startCrossOrigin({ sandbox, gameHeaders })` plus 2 unit tests and 2 SDK browser tests (`I8-2b`); S8 `start-screen.mjs` stops focusing the Start button in a framed page that has had no user activation, with a unit test. S8 was found by the sandbox test: Chromium logs `Permissions policy violation: focus-without-user-activation is not allowed in this document.` on every boot of a sandboxed frame, which is itch's embed, so every kit had it (the NES kit too). The browser test failed with exactly that message before the fix and passes after. `docs/testing.md` in the SDK has the new counts (512 in 46 files, 43 browser). No `docs/kit-contract.md` text changed (the unverified marks in sections 6 and 9 are for the documentarian to lift: this phase ran the async `createAdapter`, the no-argument Node call and a real `shell.assets` wasm and glue).

**Observed facts worth keeping.**
- Golden hash: 300 frames of `squares.gbc`, FNV-1a over RGBA, `ea0f8e41`, in Node, in Chromium (`boot.spec`) and through the page factory with a fake `assets`.
- The panning swap is real and pinned: a generated ROM with NR51 0x10 gives sound only in `left`, 0x01 only in `right` (50,058 non-zero samples in 120 frames, 0 on the other side). Mutation check: setting `WASM_SWAPS_STEREO` false fails the stereo test.
- Mutation checks run (each went red, then restored): `WASM_SWAPS_STEREO = false` (stereo test), a ROM pointer malloc'd once and reused across power-ons (pixels, golden, reset tests), the header checksum check disabled (rom and emulator tests), the black-before-first-frame line removed (the black test).
- `squares.gbc` is silent (0 non-zero samples in 120 frames), the tone ROM peaks above 0.1. In Chromium the tone reaches the page's audio path (`audio.spec`: peak above 0.02, 96 kHz context sizing). Sound by ear: unverified (no listening here).
- The Electron app: `WebAssembly.instantiate` works, frames advance and a Start press changes the picture in the packaged app (the new `game:` test, 46.9 s), no console errors. `build:electron:mac` took 37.8 s. Both Mac zips were built (arm64 115.0 MB, x64 119.2 MB) and then moved to `tmp/safe-to-delete/gb-kit-builder/electron-zips/` (not left in the kit). `dist/electron/build/` (icons) remains.
- `gb-itch rom check` on `squares.gb` shows colour counts 2, 2, 2, 3, 3 and on `squares.gbc` 2, 2, 2, 4, 4: the picture changes on both. The default `romCheck.presses` set from the NES kit works for the Game Boy builds, and the itch scenes (`play`, `mode`) land on the fun board and the ripple board (looked at the generated `screenshot-2-fun-board-mid-play.png` and `screenshot-3-ripple-board.png`).
- Start is ignored until about frame 390 on both ROMs (E7 re-confirmed through `itch verify` passing with `titleFrame: 500`).
- The itch zip is 198,071 bytes, 8 files: `index.html`, `README.txt`, `LICENSE.txt`, `NOTICE.txt`, `NOTICE.console-kit.txt`, `LICENSE.binjgb.txt`, `OFL.txt`, `privacy-policy.txt`.
- binjgb prints on `console.log` through the glue; the adapter passes `print() {}` and `printErr() {}`.
- A `<script>` glue asset plus a base64 wasm asset embed and run exactly as `docs/kit-contract.md` section 9 says; the built page has the glue before the module script and no `src=` or `href=` of its own. The page names six URLs, all licence or about links (pinned in `kit-build.test.mjs`).

**Not done, and why.** (a) `docs/` (documentarian). (b) Tests the test-writer owns per the plan: `game-folder.test`, `cli.test`, `config-cli.test`, a `.gitignore` test, a test that the `game/README.md` file table equals `reservedFor(kit)`, per-MBC-family cartridge-type tests (only 0x00 and 0x01 were run; the other 17 supported types are read from binjgb's source, not run), and the `rom check` unsupported-type test beyond HuC3. (c) Battery saves and the MBC3 clock (ruling 3): see "Future SDK feature" below. (d) HuC1 stays unsupported (ruling 6). (e) The kit has no git repo; the real repo URL is a guess (question 5). (f) The kit's `docs/` links (the README says the full docs are to come).

**Not verified, with the command that would settle it.**
- Safari and Firefox: only Chromium (Playwright 1.65.0, revision 1254) was run. Add a `webkit` or `firefox` project to `src/tests/browser/playwright.config.mjs`.
- itch's real sandbox attribute list (the long list in `itch.spec` is from memory): view source of a published itch game page.
- The Windows zips: `npm run build:electron:win` builds them; they were not built or run here.
- The mac-x64 zip was built and passes its zip check; the app was launched only as arm64 (the host).
- Sound by ear and the audible click at note starts (unipolar output into the SDK's 90 Hz high-pass): `npm run dev` on an unlocked screen with the tone ROM, `node -e "..."` to write it (`toneRom()` from `src/tests/fixtures/make-rom.mjs`).
- CGB colour curve: the adapter uses binjgb's Gambatte curve (2), the one the phase 04 probes ran with. I did not compare the three by eye (unverified which looks best).
- Any Color game other than squares, and any MBC other than 0x01.
- That the kit installs from a clean clone (`npm install` ran in place once, exit 0, 363 packages; Playwright and Electron are in `node_modules`, 305 MB).

**Future SDK feature (ruling 3): cartridge saves.** The adapter contract has no hook for persistent RAM or the MBC3 clock. binjgb has what a hook would need: `_emulator_read_ext_ram(e, ptr)` / `_emulator_write_ext_ram(e, ptr)` (read and write the cartridge RAM image), `_emulator_was_ext_ram_updated(e)` (a dirty flag to poll after a frame), and for the clock `_emulator_read_rtc` / `_emulator_write_rtc` (names to check in `binjgb.js`, unverified). A hook would be `saveData() -> Uint8Array | null` and `loadSave(bytes)` on the adapter, written to the SDK's storage under `<prefix>:<slug>:save:v1`. `rom info` already prints `battery` and `timer` rows so a player can see whether a ROM has them.

**Questions for the owner** (also in `findings/questions.md`): the kit's repo URL; whether the example icon should be redrawn for the Game Boy; whether the sandbox change (S8) should go to the NES kit's real repo too (it will when the SDK is released; the copy was rebuilt only).

**What the Game Gear kit should expect.**
- Most of what the contract says is right, and a wasm kit really needs the three-file adapter split (pure core, page factory reading `shell.assets`, Node factory reading disk) because `createAdapter` is called with no argument in Node by the doctor, `rom check`, `verifyKit` and `itch verify`, and the page must never import `node:fs`. Put a test on the entry's import walk (kit.test) from day one.
- Read the phase 03 verdict's list before the contract: `boot`'s `assetsPrefix` and `win` options exist but a kit rarely needs them; the manifest's `shell.assets` is the key field; there is no SDK helper to read the wasm in Node (a ten-line cached read in `binjgb-node.mjs`, evaluating the glue with `new Function(text + ';return Binjgb;')()`); `itch.titleFrame` defaults to 64 and most real games ignore Start for longer.
- The emulator's own quirks cost the most time and none is in a doc: ownership of the ROM buffer, alpha 0 before the first frame, no header validation, a stale prebuilt wasm. Find them with a reset-equals-fresh-load test, a black-before-first-frame test, a golden hash and a panned-tone test before writing anything else. Write the golden hash down as soon as Node and the page agree.
- Make test ROMs from bytes (`make-rom.mjs`: header with a correct checksum plus a few opcodes). A 26-byte program makes a tone; the doctor's `rom-picture` warning fires on it, which is a free test of the flat-picture path.
- A console with a different picture shape moves more than the theme: the pad, the pad width rule, the layout spec's scale numbers and the config spec's fit numbers all need recomputing; do these on paper first (`min(viewport/width, viewport/height)` floored).
- A one-aspect, one-pad kit needs no SDK change; the SDK's `keymap.player2` and `display.aspect` just need the schema to say `null` and one value.
- Chromium's console is part of the contract on itch: run the kit in a sandboxed frame (`startCrossOrigin({ sandbox })`) early, the S8 message appears there and nowhere else.
- The SDK suites are long (unit 5 minutes, Electron 2 to 5 minutes each) and one Electron suite at a time: plan the SDK-change tail of the phase (npm test, browser, electron, then the NES copy) as 15 minutes of waiting.
- The Game Gear (Z80, 160 x 144 viewport inside a 256 x 224 picture, SMS-style cartridges) is not a Game Boy variant: the doctor's `rom-mapper` id and the `mappers` word will look odd again, the header is `TMR SEGA` at 0x7FF0 rather than a Nintendo header, and there is no second pad on the unit but a Pause key on the console itself that is not on the pad: decide early where it goes.

**Scratch left in `os.tmpdir()`** (`/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/`): `console-kit/t2-04/` (Playwright output and variant builds; the specs clean their own variant folders), `console-kit/gb-vendor/<run>/` (the three downloaded files, about 100 KB), `console-kit/gb-rom-check/`, `console-kit/electron/run-*/` (electron-builder's runs, about 500 MB each until the cache is cleared), `gb-builder-shots/` (four PNGs), `gb-nes-manifest-now.txt`. An empty stray file `/tmp/x` came from a typo of mine (`cat > /tmp/x`), harmless. In this phase folder: `tmp/builder-r1/` (smoke, hold and screenshot scripts, the mutation backups `core.orig` and `rom.orig`, and the suite logs under `logs/`).

## Test-writer r1 (2026-12-02)

**TLDR.** The kit's suites went from 62 unit / 44 browser to **150 unit / 54 browser**, Electron 8 passed + 2 skipped; the SDK's from 512 to **514 unit**, browser 43. One real declaration bug found and fixed (cart types 0x08 and 0x09), one SDK test gap closed (`itch.titleFrame`), every SDK change S1, S7, S8 shown to fail without its change. Questions 12 to 16 are in `findings/questions.md`.

**Final runs, verbatim (all exit 0).**

| Where | Command | Result |
| --- | --- | --- |
| kit unit | `npm test` (`../itch-io-gb-kit`) | `ℹ tests 150`, `ℹ pass 150`, `ℹ fail 0`, `ℹ skipped 0`; pretest: `fresh dist/single-file/one-hundred-squares.html: matches a rebuild from example/` |
| kit browser | `npm run test:browser` | `54 passed (1.6m)` |
| kit electron | `npm run build:electron:mac` then `npm run test:electron` | `8 passed (3.2m)`, `2 skipped` (win-x64, win-arm64 zips) |
| SDK unit | `npm test` (project root) | `ℹ tests 514`, `ℹ pass 514`, `ℹ fail 0`, `ℹ skipped 0`, 179.7 s (47 files) |
| SDK browser | `npm run test:browser` | `43 passed (1.1m)` |
| SDK electron | not re-run: my SDK edits are test-only (fixture adapter flag, one new test file), nothing the Electron app loads | |
| itch | `npm run build:itch` after the NOTICE change | `dist/itch-io/itch-page.md` regenerated, images unchanged; `itch verify` 5 of 5 inside `itch-package.spec` |

NES copy not re-run (no SDK `src/` outside `src/tests/` changed in my round).

**Tests added (kit).** `cart-types.test.mjs` (43: a generated ROM per supported cartridge type, each probed by the picture: a ROM bank switch to bank 2 and a cartridge-RAM round trip, with controls that prove the probes can fail; every unsupported type is read and refused by name; every RAM and ROM size code loads); `game-folder.test.mjs` (6: README table both ways, `.gitignore`, two extensions, reserved names); `cli.test.mjs` (25: suites and verbs, exit 2, symlinked shim, the npm-script table against `docs/source-layout.md` both ways with the check shown to go red, an explicit script table, every `npm run` and `gb-itch` command in the READMEs exists); `config-cli.test.mjs` (7: config docs, rom info on both ROMs and bad input, config get/set refusals for 4:3 and a second pad, vendor refusal); `package.test.mjs` (6: single file and itch zip reproducible and equal to the committed ones, `build check` fresh and stale, zip contents, kit folder completeness); `vendor.test.mjs` +1 (NOTICE names both commits); `schema.test.mjs` tightened (any NES word or number, any size not 160 x 144, also in the generated guide). Browser: `itch-package.spec` (2: `itch verify` 5 of 5 on a fresh zip, unzipped page plays), `itch-images.spec` (2: picture at 10:9 in the cover and social card), `badrom.spec` (6: five refused ROMs show the plain message in `#console-kit-error`, a warnings-only ROM plays). `src/tests/browser/TESTS.md` updated.

**Tests added (SDK).** `src/tests/unit/itch-title-frame.test.mjs` (2) with a new fixture ROM `src/tests/fixtures/roms/slow-start.fix` (fixture adapter flag bit 2: still title, Start ignored until frame 400; `make-rom.mjs` and the fixture `rom.mjs` comment updated).

**Fixes made.** (1) `src/emulator/gb.mjs`: 0x08 and 0x09 now `supported: false` (question 12), supported count 17; `rom.test.mjs` count updated; single file, zip and `dist/` rebuilt. (2) `src/build/schema.mjs` line 25 said "256 × 240": now 160 × 144, `docs/config-guide.md` regenerated. (3) Kit `NOTICE` reworded: files copied from commit 666cb0c, the wasm built earlier at f7af6ea. (4) `itch-title-frame.test.mjs` cleans up through one guarded per-pid folder (the `cleanup-guards` test was red on it). (5) `vendor` verbs: by design, see question 16, not changed.

**Mutation evidence** (each in a scratch copy under `os.tmpdir()`, restored from the original after, the real `src/` never edited): SDK: check 3 hard-wired to the default titleFrame, `itch-title-frame` second test red; S8 guard removed, `screens.test` red and the SDK browser `I8-2b` red with `Permissions policy violation: focus-without-user-activation`; S7 sandbox attribute dropped and `gameHeaders` dropped, `cross-origin-helper.test` red; S1 a CSP string added without `wasm-unsafe-eval`, `electron.test` red (and green with it, the control). Kit: fps constant, storage prefix `nes-itch`, vendored-file hash, `.gbc` extension dropped, `titleFrame` changed, bin renamed, a second aspect added, header checksum check off (unit and `badrom.spec` red), ROM-size code 9 allowed, `.gitignore` rule removed, reserved name dropped from the README, HuC3 made supported, a doctor-script alias changed, a stretched cover (`itch-images.spec` red), NES size in the schema blurb. Each went red; the baseline of the scratch copy's own unrelated failures (path-relative tests) was subtracted.

**Findings.** Question 12 (0x08/0x09), 13 (`itch verify` check 3 passes on One Hundred Squares with no `titleFrame` because its title animates; the kit setting is right but unproven by that check), 14 and 16 (vendor verbs exit 1), 15 (shared fixture-kit link when probing a second SDK checkout).

**What the docs should say.** Counts above (kit 150 / 54 / 8+2, SDK 514 / 43), already put into both `docs/testing.md`; the SDK doc should list `itch-title-frame.test.mjs` and the `slow-start.fix` fixture; the kit's `docs/testing.md` per-file table (done: cart-types 43, cli 25, config-cli 7, emulator 15, game-folder 6, kit-build 4, kit 9, package 6, rom-check 7, rom 9, schema 10, theme 2, vendor 7) and the three new browser specs (`itch-package`, `itch-images`, `badrom`; `TESTS.md` has them).

**Not verified.** Safari/Firefox, sound by ear, real itch sandbox list, Windows zips, any Color game besides squares. HuC1 untested by design.

**Scratch left in `os.tmpdir()`** (`/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/`): `sdk-mut-*/` (a scratch SDK copy, about 5 MB, with a node_modules symlink), `gbk-*/` (a scratch kit copy, about 2 MB, with symlink), `console-kit/fixture-kit-*/` copies, `sdk-test*.log`, `el.log`, `p.mjs`, `stretch.mjs`, `mut.sh`, plus Playwright output under `console-kit/t2-04/`. All safe to clear. In the kit: `tmp/safe-to-delete/` holds the moved-aside old single files, zips and `itch-page.md`; the Mac Electron zips are in the kit's `dist/electron/` (about 235 MB, not committed, move aside before shipping).
