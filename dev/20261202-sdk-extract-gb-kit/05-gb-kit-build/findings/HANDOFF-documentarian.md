# HANDOFF, documentarian r1, 05-gb-kit-build (2026-12-02)

**TLDR.** The Game Boy kit at `../itch-io-gb-kit` now has a README, `CLAUDE.md` and a `docs/` set (technical, source-layout, testing, licensing, emulators, publishing, alternatives, and the generated `config-guide.md` untouched), plus checked `game/README.md`, `example/README.md`, `LICENSE` and `NOTICE`. The SDK's `docs/kit-contract.md`, `docs/technical.md`, `docs/source-layout.md`, `docs/testing.md`, `README.md` and `CLAUDE.md` are updated for S1, S7 and S8 and for what a second kit author needed, with a new kit-contract section 16 "A WebAssembly kit" pointing at the Game Boy kit. The one broken link in `tmp/nes-kit-copy/docs/technical.md` is fixed. Every command in the kit README ran from a clean copy. No source or test file was edited.

## What I ran, and what came out

All on 2026-12-02, Node 26.13.0, Mac arm64, in the VM.

| Claim | Command (in a clean copy of the kit under `os.tmpdir()`, no `node_modules`, no `dist/`, the SDK, claude-tpm and jason-code symlinked at the same relative paths) | Result |
| --- | --- | --- |
| install | `npm install` | `added 363 packages, and audited 367 packages in 6s`, exit 0, 16 vulnerabilities reported in dev deps (4 moderate, 11 high, 1 critical) |
| Chromium | `npx playwright install chromium` | exit 0 (already cached) |
| full build | `npm run build` | 7 stages ok, `built in 40.9s`, outputs: single file 525.7 KB (538,331 bytes), itch zip 198,443 bytes with 8 files, cover 1260 x 1000, three 1920 x 1080 screenshots, 1200 x 630 social image, 512 x 512 favicon, `mac-arm64.zip` 115.0 MB, `mac-x64.zip` 119.2 MB |
| itch checks | `node bin/gb-itch itch verify` | `5 of 5 checks passed` |
| release | `node bin/gb-itch release snapshot` | `release 1.0.0: 11 files in releases/1.0.0/ with MANIFEST.txt` |
| version check | `node bin/gb-itch config sync-version` | `all 4 built artifacts are version 1.0.0` |
| dev shots | `node bin/gb-itch dev shots` | four PNGs in `tmp/shots/` |
| dev serve | `node bin/gb-itch dev serve --port 18087`, fetched from Node | `GET /` 200, `/__console-kit/assets.json` listed `binjgb-glue` (script) and `binjgb-wasm` (binary). I started it, fetched and killed it |
| doctor, in the kit | `node bin/gb-itch doctor` | `29 ok, 0 warnings, 0 errors. All clear.` |
| doctor, ROM only | `doctor --game <folder with squares.gbc>` | `22 ok, 6 warnings, 0 errors, 1 skipped` |
| bad header | flip byte 0x14D, `rom info` and `doctor --game` | `rom info` exit 1 with the checksum message, doctor `error rom-header`, boot checks skipped |
| HuC3 | type byte 0xFE with a good checksum | `rom info` exit 0 naming HuC3, doctor `error rom-mapper ... not one binjgb runs` |
| rom check | `rom check --game <ROM folder>` | 5 PNGs, colour counts 2, 2, 2, 4, 4, `ran 588 frames with no emulator error` |
| config | `config init`, `config set title="My Game"`, `config get title`, `config set display.aspect=4:3`, `itch listing --init` | wrote file, set, got `My Game`, aspect set exit 1 `expected one of "10:9"`, listing draft left 35 placeholders (the doctor listed them) |
| vendor suite | `vendor verify`, `vendor update` | both exit 1, `this kit has no vendored emulator (kit.vendor is null)` |
| npx | `npx gb-itch --help`, `npx gb-itch rom info example/squares.gbc` | both work from the kit folder and from `src/` |
| deterministic | `build single` twice in the kit | `unchanged`; `build check` says `fresh`; itch zip `f694172a...50c2` on two builds |
| licences | `unzip` the itch zip and the mac arm64 zip, `cmp` | `LICENSE.txt`, `NOTICE.txt`, `LICENSE.binjgb.txt` and `NOTICE.console-kit.txt` (itch zip) are byte for byte the repo's `LICENSE`, `NOTICE`, `src/vendor/binjgb/LICENSE` and the SDK's `NOTICE`. The mac zip has the same files plus `LICENSE.electron.txt` and `LICENSES.chromium.html`. The about screen's `console-kit-texts` block has four licence entries (harness, sdk, binjgb, font) |
| vendored hashes | `shasum -a 256 src/vendor/binjgb/*` | equal to `VERSION` and `scripts/vendor-binjgb.mjs` |
| embed sizes | `tmp/documentarian-r1/measure-embed.mjs` on the single file at 640x360, 512x432, 640x576, 768x720, 800x720, 960x864 | canvases 320x288, 480x432, 640x576, 640x576, 800x720, 960x864, no page scroll on the start or about screen, 0 console errors. Screenshots at 640x360 and 800x720 looked right (looked at them) |
| reserved names | SDK `reservedFor(kit)` against `game/README.md` | the eight names match |
| SDK README "Try it" | the six fixture lines in a scratch copy | all run; the build line says `286606 bytes, 21 modules` and sha256 `19ddf33f...02b0` now (was `285811` and `20179b22...` before S8), README updated |
| link check | `../03-nes-copy-consume/tools/check-links.mjs` over every doc I touched | see the last section |
| suites | see "Counts" below | |

## Counts (taken at the time I wrote `docs/testing.md`; they may need one more refresh, the test-writer was still adding tests)

| Suite | Command | Result |
| --- | --- | --- |
| kit unit | `npm test` in `../itch-io-gb-kit` | `ℹ tests 149`, `ℹ pass 149`, `ℹ fail 0`, 13 files, 33 s |
| kit browser | `npm run test:browser` | `54 passed (1.9m)`, 13 specs |
| kit Electron | not run by me | builder's `8 passed (4.7m)`, `2 skipped` quoted with its date |
| SDK unit | `node --test src/tests/unit/` at the project root | `ℹ tests 514`, `ℹ pass 513`, `ℹ fail 1`, 195 s. The failure is `cleanup-guards.test.mjs` flagging two `rmSync(g.dir, ...)` lines in the test-writer's new, unfinished `itch-title-frame.test.mjs` |
| SDK browser | `npm run test:browser` | `43 passed (1.5m)` |
| SDK Electron | not run by me | builder's `6 passed`, `3 skipped` |

The SDK unit count and the kit counts need one more refresh after the test-writer finishes.

## What changed where

**In the kit (`../itch-io-gb-kit`)**: `README.md` (rewritten), `CLAUDE.md` (status, docs rules), `docs/technical.md`, `docs/source-layout.md`, `docs/testing.md`, `docs/licensing.md`, `docs/emulators.md`, `docs/publishing.md`, `docs/alternatives.md` (all new), `example/itch-listing.md` (zip row and embed table, see below), `example/README.md` (shareUrl and icon notes). `game/README.md`, `LICENSE`, `NOTICE` and `docs/config-guide.md` I checked and left alone. I did not copy the NES kit's prd or delivery plan, nor its `evidence/` folder (it holds NES colour comparisons).

**In the SDK**: `docs/kit-contract.md` (intro, sections 2, 4, 5, 6, 9, 10, 11, 12 and a new section 16 with the table of what a second kit needed), `docs/technical.md` (observed async boot and assets with a real core, a new "The start screen in a framed page" section for S8, the licence trail observed again), `docs/source-layout.md` (a Game Boy kit section, test libs), `docs/testing.md`, `README.md` (the Game Boy kit is the second customer, a WebAssembly step in "How a kit consumes it", S8 in the gotchas, the fixture byte count and hash), `CLAUDE.md` (status line, the phase 05 pointers, one more rule).

**In `tmp/nes-kit-copy`**: `docs/technical.md` line 3, `../src/tools/README.md` to `../../../src/tools/README.md` (the SDK's ledger from where the copy sits).

## Discrepancies between the code, the handoff and the running artifact

1. The builder's HANDOFF gives the itch zip as 198,071 bytes. The same sha256 (`f694172a...50c2`) was 198,320 bytes when I ran it. After the test-writer's later edits to `gb.mjs` the single file changed and so did the zip (198,443 bytes from a clean build). I used 198,443 in `docs/publishing.md` and said sizes move.
2. `example/itch-listing.md` still held the NES embed advice (256 x 240, 768 x 720, "286,106 bytes, 7 files"). I rewrote it from a measurement (question 15). `dist/itch-io/itch-page.md` in the kit hasn't been regenerated, because the single file was stale at the time and a `build:itch` would have moved the test-writer's zip. It regenerates on the next `npm run build:itch`.
3. The schema's `display` section blurb says `256 × 240` (question 12). It is source, so I left it. The kit's `schema.test.mjs` has a test called "no NES or jsnes wording is left in the schema" that passes because it doesn't look for the numbers.
4. The kit's `NOTICE` says the wasm was copied "at the pinned commit", while the wasm was built at f7af6ea (question 13).
5. The kit's help menu lists a `vendor` suite whose verbs both exit 1 (question 17).
6. The SDK's contract section 10 said `romCheck.presses` frames were "frame numbers". They are relative to the previous press (`start@180,start@76` prints `start@180, start@256`). Fixed.
7. The SDK's `src/tools/dispatcher.mjs` uses `gb-itch` as its example command name in a comment and an error message (question 14). The SDK `CLAUDE.md` rule says neutral names only, so I said so in `CLAUDE.md` instead of claiming zero.
8. `npm install` in the kit reports 16 vulnerabilities in dev dependencies. Not triaged.

## What I didn't verify, with the command that settles it

- The Windows zips (`npm run build:electron:win`, then a Windows PC) and the mac-x64 app (an Intel Mac).
- Safari and Firefox (a `webkit` or `firefox` project in the kit's `playwright.config.mjs`).
- itch's real sandbox attribute list (view source of a published itch game page) and whether 800 x 720 fits under itch's header on a 13-inch laptop.
- Sound by ear (`npm run dev` on an unlocked screen, a ROM that makes sound).
- Any Color game other than squares (`node bin/gb-itch rom check <rom>`, then play it).
- The Electron suite: I didn't run it (the brief forbids it next to the test-writer), so the Electron counts are the builder's. I also didn't launch the Mac app myself; I built the zips from a clean copy and unzipped them.
- Node 20.11 (`npm test` under that Node).
- The kit's repo URL, a guess, and whether the NES kit's repo URL pattern holds.
- I did not touch `../itch-io-nes-kit` or `../../squares-workspace` (the one `ls` I started on the NES kit was refused and not retried), so every link from the Game Boy kit to the NES kit points at its GitHub URL, not at a path.

## Scratch left

Under `/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/`: `gb-doc-r1/` (a clean kit copy with `node_modules` (about 300 MB), `dist/` with the two Mac zips (about 245 MB) and `releases/` (the same zips again), the unzipped itch and Mac zips, a fixture-kit copy, two scratch game folders, a few PNGs), and electron-builder's run folders under `console-kit/electron/` from my `npm run build`. In the phase folder: `tmp/documentarian-r1/` (`measure-embed.mjs`, `shot.mjs`). Nothing in the kit or the SDK's `src/` was left behind except the docs. I never ran `git` or `rm`.
