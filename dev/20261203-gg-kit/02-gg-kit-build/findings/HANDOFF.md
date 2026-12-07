# HANDOFF: 02-gg-kit-build

## Planner r1 (2026-12-03)

**What I did.** Read the plan, the SDK contract and docs, the GB kit (manifest, console facts, adapter split, vendor script, tests), the GB phase 05 findings, the NES kit's adapter, phase 01's findings and tools, mastersystem's source (`sms.ts`, `bus.ts`, `cart/`, `io/controllers.ts`, `sound/mixer.ts`) and the squares-game-gear README and docs. Ran four cheap experiments (scripts in `tmp/planning-r1/`, outputs in `$TMPDIR/itch-io-console-kit/gg-planner/`). Wrote [build-plan.md](build-plan.md), [decisions.md](decisions.md) (D1 to D18) and [questions.md](questions.md) (5, none blocking). Did not touch the kit or the SDK.

**What the experiments showed (observed).**

- The mastersystem bundle folds with the SDK's `foldModules` and runs in Chromium inside a `sandbox="allow-scripts"` frame from `startCrossOrigin`: 900 frames of 100-squares and of the lab with presses, window hashes identical to Node's, no request but the page's own, 0.6 to 0.8 ms a frame. Phase 01's open item is closed for the core; the full SDK shell is the builder's `itch.spec`.
- Phase 01's bundle is not reproducible: esbuild wrote absolute temp paths into its comments. Running esbuild 0.28.2 with the extracted repo as cwd gives the same 85,775 bytes (sha256 `e2fbc95817d6c84a2aac1c027aed3e6ac0fdee02ebf787507a59ebe669ea94ba`) from two folders, and the same frames.
- The header checksum is the 16-bit sum over the declared size skipping `0x7FF0`-`0x7FFF` (matches both squares ROMs and the tone ROM).
- Stereo works (left-only tone: right exactly 0). Neither squares ROM uses cartridge RAM. Start reaches the game. A Master System ROM draws 256 x 192, which the kit cannot show.
- Button names `1`/`2` break the SDK's press parser and object ordering: the kit uses `one`/`two`.
- On 100-squares, Start acts only during the intro (about frames 60 to 390). `itch.titleFrame` 500 would fail `itch verify` check 3; the plan sets 100 (D11, risk R1).

**What the builder must watch** (full list in build-plan section 10): R1 check 3 timing in the page; R2 the vendor hash depends on esbuild version and cwd; R4 the example ROM is MIT, not Apache; R6 the proposed `romCheck.presses` were not run; S1 (an exported scratch/cleanup source audit in the SDK) is the one SDK change the DoD needs; S2 optional; S3 only if R1 bites.

**Not verified.** Pixel shape on a real unit; the GG BIOS's checksum behaviour beyond SMS Power's wording; checksum rules for size codes other than `C` and `E`; esbuild output on another OS; the proposed presses and scenes; sound by ear.

**Scratch.** `$TMPDIR/itch-io-console-kit/gg-planner/` (two folded pages, two bundle builds with source copies, the tone ROM, JSON outputs; about 2 MB). Safe to delete. Phase 01's `gg-research/` scratch is still there and the builder may reuse its esbuild 0.28.2 (`gg-research/tooling/node_modules/.bin/esbuild`) through the vendor script's `--esbuild`.

## Builder r1 (2026-12-03)

**What landed.** The Game Gear kit at `../itch-io-game-gear-kit`, built to `build-plan.md` with D1 to D18 and the rulings, and the SDK change S1 (details and evidence in [sdk-changes.md](sdk-changes.md)). S2 skipped, S3 not needed (check 3 passes with `titleFrame: 100`, measured: [sdk-changes.md](sdk-changes.md) section S3).

Kit files (all written this round): `package.json` (SDK `file:../itch-io-console-kit`, bin `gg-itch`, Apache-2.0, the GB kit's pinned dev deps, `vendor:mastersystem`), `package-lock.json`, `LICENSE` (Apache, copied), `NOTICE` (kit, mastersystem MIT at the commit with esbuild 0.28.2, the example ROMs MIT with devkitSMS and m5x7 named: D10), `.gitignore`, `bin/gg-itch`, `scripts/vendor-mastersystem.mjs`, `src/kit.mjs`, `src/console.mjs` (DISPLAY with `10:9` and `4:3`, the landscape pad, theme `gg`), `src/emulator/gg.mjs`, `src/emulator/mastersystem-adapter.mjs` (one module for page and Node, `core` injectable for the crash test), `src/build/rom.mjs`, `src/build/schema.mjs`, `src/shell/entry.mjs`, `src/shell/styles/theme-gg.css`, `src/vendor/mastersystem/` (bundle 85,775 bytes sha256 `e2fbc958...94ba`, LICENSE, VERSION), `example/` (`100-squares.gg` copied, config, about, listing, privacy, icon), `game/` (`.gitkeep`, README), `src/tests/fixtures/` (`make-rom.mjs`, `game-lab/` with `square-lab.gg` copied), `src/tests/unit/` (14 files), `src/tests/browser/` (13 specs, lib, playwright config, TESTS.md not yet rewritten), `src/tests/electron/`, `docs/config-guide.md` (generated), `docs/source-layout.md` and `README.md` (builder drafts so the CLI tests that read them have something true to read; the documentarian rewrites both).

**The vendor script ran for real twice:** once over the network (`curl` of the codeload tarball, `npx --yes esbuild@0.28.2` with its cache in scratch), once offline (`--from` phase 01's extracted checkout, `--esbuild` phase 01's binary), which moved the first copy aside to the kit's `tmp/safe-to-delete/vendor-<run>/`. Both gave the pinned sha256.

**Commands run, with results (final state).**

| Where | Command | Result |
| --- | --- | --- |
| kit | `npm install` | exit 0; `node_modules/@codercowboy/console-kit` links `../../../itch-io-console-kit` |
| kit | `node bin/gg-itch doctor` | `29 ok, 0 warnings, 0 errors. All clear.` |
| kit | `npm run build:single`, `npm run build:check` | `wrote dist/single-file/one-hundred-squares.html (492552 bytes, 23 modules, ROM 100-squares.gg)`, sha256 `01ca6ed5...7ebf`; `fresh` |
| kit | `npm run build:itch` | zip 174,897 bytes, 8 files, sha256 `48d772f7...4ad2`; three screenshots, cover, social, favicon, `itch-page.md` |
| kit | `node bin/gg-itch itch verify` (three times) | `5 of 5 checks passed` each time |
| kit | `node bin/gg-itch rom check` on both ROMs | `ran 830 frames with no emulator error`; colour counts 3,3,3,3,4 (game) and 3,4,4,4,4 (lab) |
| kit | `npm test` | `ℹ tests 127`, `ℹ pass 127`, `ℹ fail 0`, `ℹ skipped 0` |
| kit | `npm run test:browser` | `56 passed (1.6m)` |
| kit | `npm run build:electron:mac` | two zips, arm64 115.0 MB and x64 119.2 MB, `checked: 12 paths, app.asar ok`; 37.5 s |
| kit | `npm run test:electron` | `8 passed, 2 skipped (3.0m)` (the skips are the two Windows zips, by name). The two Mac zips were then moved out of the kit to `$TMPDIR/itch-io-game-gear-kit/electron-zips-builder-r1/` |
| SDK | `npm test` / `npm run test:browser` / `npm run test:electron` | `528 / 528 pass, 0 fail` / `43 passed (59.8s)` / `6 passed, 3 skipped (2.4m)` |
| NES kit | `npm test` / `npm run test:browser` | `109 / 109 pass` / `37 passed (1.2m)` (run only) |
| GB kit | `npm test` / `npm run test:browser` | `150 / 150 pass` / `54 passed (1.5m)` (run only) |

**Facts measured on the built kit.** Node and the folded page draw the same frames on both ROMs (`boot.spec` parity, and the unit golden hashes equal the planner's `fold-100.json` FNV list on 100-squares). The planner's FNV list reproduced exactly from the vendored bundle (8 of 8). Stereo: a left-only tone gives right exactly 0 and the mirror ROM the reverse; one full-volume channel peaks at 0.125. A Codemasters header is refused by name; the Sega mapper probe shows bank 3 after a write to `0xFFFF` and bank 2 without one. `square-lab.gg` is a plain white page until button 2 after about frame 450 (questions.md 7). Start is read in Game Gear mode: on the lab every one of the seven buttons changes the picture.

**Mutation proofs done** (scratch copies, never the kit): `tools/kit-mutations.mjs` (log `builder-r1-evidence/kit-mut.log`): the window offset, the stereo order, reset without a fresh power-on, the audio cap, the checksum range, the Master System refusal and the Codemasters refusal each turn their test file red, the clean copy is green. `tools/s1-mutations.mjs` (log `builder-r1-evidence/s1-mut.log`): M3 and M4.

**Left for the test-writer.**

- `src/tests/browser/TESTS.md` still describes the Game Boy suite in places; it has a banner saying so. Rewrite it for these specs.
- The GB kit has 150 unit tests, this kit 127. Files the GB kit has that this one covers differently: `cart-types` is `mappers.test.mjs` here (6 tests: no mapper, Sega with two controls, Codemasters). Not written yet and worth adding: a `rom.test` case per size code against a generated ROM of that size with a wrong checksum (only the trusted codes are compared), an `emulator.test` case on a ROM with region code 5 (Japan) proving the region is set, a browser `audio.spec` check that a left-only tone reaches only the left output (the page's `audioStats` has no per-channel peak, so this may need an SDK hook: if so, it is an SDK change with its own test, or leave it to the Node test), `itch-package.spec` over the lab's zip, and the `file://` plays-with-the-network-blocked claim as its own named test (today it is the `boot.spec` boot test, whose `openGame` aborts and records any non-file request).
- Seen-red notes for the browser specs: none done by the builder.
- The scratch-rule test is shown red on M3 and M4 (above); the test-writer may add the delete-audit side (a kit file with an unguarded remove) to the same proof.
- `kit.test.mjs` pins `titleFrame: 100`; if questions.md 6 changes it, that pin moves with it.

**Left for the documentarian.** The kit's `README.md` and `docs/source-layout.md` are builder drafts (true as written, not in Jason's voice, no measured timings for `npm run build`); `CLAUDE.md`, `docs/alternatives.md`, `docs/emulators.md`, `docs/licensing.md`, `docs/publishing.md`, `docs/technical.md`, `docs/testing.md` are not written. `example/itch-listing.md`'s embed table is the Game Boy kit's measurement, marked **(unverified)** for this kit. The SDK's `CLAUDE.md` status line and `docs/kit-contract.md`'s opening still name the Game Boy kit as the newest; section 17 (S1) is written.

**Not verified.** Pixel shape on a real unit; sound by ear; Safari and Firefox; the Windows zips; `npm run build` (the whole pipeline in one command) was not run, its steps were run one by one; esbuild 0.28.2 output on another OS.

**Scratch.** `$TMPDIR/itch-io-console-kit/builder-r1/` (probes, the S1 and kit mutation copies, about 3 MB), `$TMPDIR/itch-io-game-gear-kit/` (the kit's own scratch: Electron run folders and the two moved Mac zips, about 470 MB, safe to delete), `$TMPDIR/itch-io-console-kit/` SDK test scratch. In the kit, `tmp/safe-to-delete/` holds the first vendored copy and old `rom-check`/`itch-page.md` outputs (small). In the SDK, `tmp/safe-to-delete/builder-gg-r1/` holds the pre-S1 `cleanup-guards.test.mjs`.

## What the next kit should expect (builder's part)

- A JavaScript or TypeScript emulator with no npm package vendors cleanly as one esbuild bundle, if esbuild runs with the extracted repo as its working folder (else its `// path` comments carry the build machine's scratch path and the hash moves). Pin each source file's sha256, not the tarball's.
- A synchronous core needs no adapter split: one module serves the page and Node, and `shell.assets` stays empty.
- Button names must be letters (`one`, not `1`): the SDK's press parser and object key order both depend on it.
- Expect the example game to ignore early or late presses; measure `itch.titleFrame` and `romCheck.presses` in Node before trusting a default, and check where check 3's press actually lands in the page.
- Run the SDK's `scratchAudit` and `deleteAudit` over the kit from its first test file (kit-contract section 17).

## Test-writer r1 (2026-12-03)

**What I changed in the kit.** (1) `itch.titleFrame` 100 to 80 in `src/kit.mjs`, pin and reason moved in `kit.test.mjs` line 71, comment in `itch-package.spec.mjs`. Measured with `tools/r1-check3-window.mjs --title-frame 80` (output `findings/test-writer-r1-check3.json`): in Chromium check 3 starts advancing at frame 31 in 5 of 5 runs, so its Start press lands at frame 111; in Node a Start press at any frame from 60 to 130 changes the picture 60 frames later while the picture without a press does not move (`pictureMovesAnyway: false`), and it first moves by itself at 140. So the press lands about 25 frames inside the still window and `itch verify` passes 5 of 5 (rebuilt zip with `build:itch`, then `itch verify`). Questions item 6 is settled at 80; S3 still not needed. (2) New tests, 4 new in unit and 5 in browser: `emulator.test.mjs` the header region (5 sets japan, 6 and 7 export, Game Gear mode, NTSC, no FM, kept across reset) through an injected recording core; `rom.test.mjs` a wrong checksum is caught on every size code and not on the two untrusted ones (D, 2); `selfcontained.spec.mjs` (3 tests) the file:// page held offline makes no request and loads no resource but file:, data: and blob: (Playwright's request event and an in-page PerformanceObserver), for both ROMs, plus a control that both watchers see an http fetch; `itch-package.spec.mjs` the lab's zip (built with `build single --game`, then `itch zip --game`, holds index.html and no .gg, boots offline, button 2 opens the lab). (3) `src/tests/browser/TESTS.md` rewritten for the Game Gear specs (banner gone). No source bug found; no other kit source changed.

**Counts (final runs, this order).** Kit `npm test`: `ℹ tests 129 / pass 129 / fail 0 / skipped 0` (was 127). Kit `npm run test:browser`: `60 passed (1.8m)` (was 56: +3 selfcontained, +1 lab zip). `npm run build:electron:mac`: two zips (arm64 115.0 MB, x64 119.2 MB, `checked: 12 paths, app.asar ok`); `npm run test:electron`: `8 passed, 2 skipped (4.5m)` (the two Windows zips, by name). The zips are moved to `$TMPDIR/itch-io-game-gear-kit/electron-zips-test-writer-r1/`; `dist/electron/` holds only `build/` (three small icon PNGs, as the builder left it). SDK `npm test`: `ℹ tests 528 / pass 528 / fail 0 / skipped 0` (covers the builder's later comment-only edits); SDK `npm run test:browser`: `43 passed (1.1m)`. SDK `test:electron` not run (no SDK source changed this round).

**Walk of the Definition of Done, with the test that pins each row.** Contract and doctor: `kit.test` (verifyKit, SDK imports through the exports map, no SDK file copied) and `rom-check.test` (doctor). Vendoring: `vendor.test` (sha256, VERSION, licence, relative paths). Console facts: `emulator.test` constants and `kit.test` pad/aspect. ROM module: `rom.test`, now with the per-size-code checksum case. Both ROMs build and play: `boot.spec` (boot, press changes picture, page versus Node parity at every checkpoint, both ROMs). Self-contained: new `selfcontained.spec`, plus the `openGame` request abort in every spec. Sound: `emulator.test` (silent squares, tone ROM non-zero, stereo both ways, cap) and `audio.spec` (tone reaches the page's audio path, 96 kHz ring). Deterministic: `package.test` (two single builds, two zips, committed zip equals a rebuild; the lab too). Itch: `itch.spec` (cross-origin frames with sandbox `allow-scripts` and the long list), `itch-package.spec` (five checks, now with titleFrame 80), `itch-images.spec` (frame boxes). Electron: `electron.spec`. Storage prefix `gg-itch`: `kit.test` (the entry's token) and `screens.spec` (the stored key `gg-itch:one-hundred-squares:ui:v1`). ROM rejections: `badrom.spec` (page), `emulator.test` and `rom-check.test` (load, doctor). Scratch rule: `scratch-rule.test` through the SDK's `source-audit.mjs`.

**Gaps I could not close.** Stereo panning is proven in Node only, not in the browser: the page's `audioStats` reports one peak, not one per speaker. Closing it needs an SDK change (a per-channel peak in the audio stats, with an SDK test); I did not make it, it is **(unverified)** in the browser and the TESTS.md says so. Everything else in the table has a test.

**Seen red (scratch copies, never the kit).** Tools: `tools/tw-mutations.mjs` (kit; logs `findings/tw-mut1.log` for the unit cases, `findings/tw-mut2.log` for the browser cases) and `tools/tw-sdk-mutations.mjs` (SDK; log `findings/tw-sdk-mut.log`), after the builder's `kit-mutations.mjs` and `s1-mutations.mjs`. Clean copies green; every mutation red: the adapter always sets region export (the new region test fails); the Codemasters-style trust of size code D (`0xd: size(0xc000)`, the new checksum-per-size-code test fails with the size-code D test); the checksum never compared for untrusted codes (6 rom tests fail); `titleFrame: 100` (the kit.test pin fails; note that copy also fails the "link resolves to the SDK" test because the copy sits under the temp dir, which is noise, the pin is the first failure); a kit file with an unguarded `fs.rmSync` (delete side of `scratch-rule.test` fails, the builder only showed M3 and M4); a scratch path built straight on `os.tmpdir()` (scratch side fails); an http fetch injected into the built page (`selfcontained.spec` example test and the control fail); the lab replaced by a ROM that ignores button 2 (the lab-zip test fails, the other two itch-package tests stay green). SDK, weakening `source-audit.mjs` itself: `path.resolve(os.tmpdir())` allowed (M4 test fails), built-on-tmpdir ignored (M3 fails), bare `tmpdir()` ignored (4 fail), `process.env.TMPDIR` ignored (1 fails), the allow marker honoured on every line (4 fail); the clean copy is green. So S1 has discriminating tests on both sides, the audit's own and the kit's. Copy lessons: a mutation copy needs `NOTICE` and `LICENSE` beside `src/` (the licence comment reads them), and a Playwright file filter must not match the copy's folder name.

**For the orchestrator, what the docs must say about tests and counts.** Kit: unit 129, browser 60, Electron 8 passed and 2 skipped; SDK 528, 43, and Electron 6 + 3 skipped (builder's figure, not re-run). The kit's `docs/testing.md` should list `selfcontained.spec.mjs` and the lab-zip test, the stereo-in-Node-only limit, the two fixed facts about the ROMs (squares: button 1 on the still menu from about frame 450; lab: white until button 2), `itch.titleFrame` 80 with the 111 versus 135 window and why not 100 (the margin the builder measured) or 500, and the mutation tools. The README's test counts and `docs/testing.md` need these numbers. Questions 6 resolved (80); 7 and 8 unchanged.

**Scratch.** `$TMPDIR/itch-io-console-kit/test-writer-r1/` (mutation copies, a few MB) and the moved zips above (about 235 MB, safe to delete).

## Bug-fixer r1

Scope: verifier r1 concerns C1, C2, C4, C9 (rulings at the end of `plan.md`). All edits are in the Game Gear kit (`../itch-io-game-gear-kit`). C3, C5, C6, C7, C8 untouched.

- **C1a (lab "plain white page")**: untrue. I looked at `tmp/rom-check/square-lab/frame-0470.png` in the kit: white menu, "square lab", fx/pattern/color/dismissal/reveal lab, pink marker, "1 or 2: open". Reworded in kit `CLAUDE.md`, `docs/testing.md`, `src/tests/browser/TESTS.md`, and the comments in `boot.spec.mjs`. Questions item 7 is a historical record and was left.
- **C1b**: `docs/publishing.md` now says a button 1 press (what `electron.spec` presses).
- **C1c**: "about seven seconds" in `lib/page.mjs` and `TESTS.md` changed to "several seconds"; the 30 s is the budget (`LOOP_WAIT_MS`), which `docs/testing.md` and `CLAUDE.md` already stated as such.
- **C1d**: README build time now "roughly one to one and a half minutes on this VM"; `itch verify` "a few seconds on this VM" (README), `docs/publishing.md` "2 seconds on one run on this VM (an earlier run took 17)". `docs/technical.md`'s 60.6 s is an observed run, left.
- **C2**: `src/tests/fixtures/game-lab/itch-listing.md` line 58 now matches the Game Gear wording in `example/itch-listing.md` (no Game Boy pointer). `gb(...)` helper renamed `gg(...)` in `itch-package.spec.mjs`. "Menu button" in the privacy text is kept: the SDK shell has a corner Menu button (`layout.spec.mjs`, `screens.spec.mjs`), so it is true for this kit.
- **C4**: README prerequisites list now has a line on the two `file:` devDependencies that dangle for a stranger while install still exits 0.
- **C9**: kit `CLAUDE.md` now names this kit's `tmp/safe-to-delete/`. The doctor `rom-size` label and the `vendor verify` wording are SDK-owned; filed in `findings/questions.md`, not changed.

Evidence (kit): `npm test` `ℹ tests 129 / pass 129 / fail 0`; `npm run test:browser` `60 passed (1.9m)` (12 GB free first); link check `links 73, broken 0`. `cli.test.mjs` README rules passed (inside `npm test`).
