# Verdict, 03-nes-copy-consume, verifier round 1 (v1), 2026-12-02

**Overall: PASS**, with concerns (none blocking). Every Definition-of-Done row held when I ran it myself. Scratch is in `<tmpdir>/verif-v1/` (two single-file builds, a src copy used for the C1 probes, suite logs, about 15 MB plus the Electron runs' own temp folders). My sampling scripts are in `tmp/verifier-r1-v1/` of this phase folder.

## Per-row

| Row | Result | Command and observation |
| --- | --- | --- |
| Copy depends on the SDK | PASS | `package.json` has `"@codercowboy/console-kit": "file:../.."`; `npm install` in the copy exit 0; `node_modules/@codercowboy/console-kit` is a symlink to the project root. |
| Copy keeps only NES source | PASS with concern V3 | `src/` is `kit.mjs`, `console.mjs`, `build/{schema,rom}.mjs`, `emulator/{jsnes-adapter,nes}.mjs`, `shell/entry.mjs`, `shell/styles/theme-nes.css`, vendor, tests. No non-test file duplicates an SDK path. 173 files are in `tmp/safe-to-delete/nes-kit-copy-removed/`. Every SDK import in copy `src/`, `bin/` is `@codercowboy/console-kit/<exports path>` (grep); `kit.test.mjs` scans this too. |
| Follows the contract | PASS | `kit.test.mjs` runs `verifyKit`; copy `doctor` prints `29 ok, 0 warnings, 0 errors`. |
| Saved settings keep `nes-itch:` | PASS | `entry.mjs` passes `storagePrefix: 'nes-itch'`; pinned by `kit.test.mjs` (a token scan of the entry plus the SDK key rule), and at runtime by `screens.spec` and `electron.spec` (`nes-itch:<slug>:ui:v1`), both green. The unit pin is a source scan, not a runtime read. |
| Unit suite accounted for | PASS | Copy `npm test`: 108 tests, 108 pass, 0 fail. SDK `npm test`: 508 tests, 508 pass, 0 fail (293 s). Reconciliation has 392 SDK-covered rows; I sampled 31 across 31 files (name, assertion count and body length compared with the originals in `nes-kit-copy-removed/`): 24 are the same name with the same or near-identical bodies (e.g. `itch-zip` limits, `loop` pacing, `dev-server`, `inline`, `fullscreen`, `notices`), the rest are named adaptations to the fixture (`doctor` rom-size, `licenceComment`, `icon` rows) and the substitutions are what the table says. The 11 dropped tests are 9 "every unbuilt X verb is a stub", "every verb is built", "every phase a stub names exists": legitimate, the stub mechanism no longer exists. |
| Browser and Electron | PASS | Copy `npm run test:browser`: 37 passed (1.4m). SDK `test:browser`: 41 passed (1.2m). SDK `test:electron` (run by me after all SDK edits): 6 passed, 3 skipped by name (mac-x64, win-x64, win-arm64), 3.9m. Copy `test:electron`: 9 passed (4.0m). The copy's four zips are rebuilt (each contains `NOTICE.console-kit.txt`, dated 17:20-17:21, after the rewire); `kit.mjs` was edited later (only `itch.titleFrame`, which is not on the Electron path). Never ran two Electron suites together. |
| Built game is the same game | PASS | Built single file twice into two separate `--out` dirs (the plain `build single` only prints `unchanged`, which would be a weak determinism check): both `661b3c7d0d349d915dd115fbbf431ce400d27eebcfc3ae018d8dd8af555f9ece`, 1057267 bytes, matching the HANDOFF. `tools/output-diff.mjs` against the baseline: 75 segments, 13 "other", 0 unexplained, ROM byte-identical (349548 base64 chars), 37 jsnes modules identical. I read all 13: about-screen repo link, controller-diagram (pad as data), controls-overlay, start-screen (fallback title "NES" to "Game", unreachable since the schema requires a title), display (aspects injected), config `harness` keys, markup (`data-theme` and canvas size set by `boot()`), and the 5 new/removed modules (`app.mjs` replaced by `boot.mjs`, `entry.mjs`, `console.mjs`, `adapter.mjs`, `assets.mjs`). Each reason is true; none hides a gameplay change. |
| Game still plays | PASS, with concern V2 | `tools/frame-parity.mjs` rerun against the baseline artifact: `parity: 24 of 24 checkpoints identical`, DOM identical, 0 page problems, 16 distinct hashes across the run (the run walks title, menu, a board, and a held A stroke, so the hash is not flat). |
| Deterministic, zip builds | PASS | Single file twice, same sha (above). The itch zip was built and verified by the builder (not re-run by me; `build:itch` is exercised by SDK/itch tests). |
| SDK gaps fixed with tests | PASS with concern V1 | C1, G1, G2, G3, G5 have tests; G4 is doc-only; G6's field has a shape test but see V1. All three SDK suites green after the last edit (my runs). |
| Carried-over concerns closed | PASS | (1) In a scratch copy of the SDK under `os.tmpdir()` I put one probe file at a time in `src/shell/zz-probe.mjs`. Each turned `shell-boundary.test.mjs` red (1 fail of 10): `import 'binjgb'`, `../emulator/jsnes-adapter.mjs`, `node:fs`, `@codercowboy/console-kit/...`, `export * from 'zzz-unknown'`, dynamic `import('foo')`, `../../vendor/a.js`. An allowed pair (`./runtime/loop.mjs` plus `../emulator/adapter.mjs`) stayed green (10 pass). Baseline scratch copy was 10 of 10 green. (2) `docs/testing.md` says 508 / 41 / 6+3 skipped, 45 files: matches what I observed (45 `*.test.mjs` files counted). `check-links.mjs README.md CLAUDE.md docs/*.md`: `links 29, broken 0`. |
| Real NES kit untouched | PASS | `node ../01-nes-copy-baseline/tools/manifest.mjs ../itch-io-nes-kit <out>` then `cmp` against `nes-kit-original-manifest.txt`: identical. |

## SDK change judgement (e)

- C1: console-neutral, tested on the real tree plus 13 refused and 6 allowed snippets, mutation-confirmed by me. Fine.
- G1 (`./electron/*` export): documented in `kit-contract.md` (line 341), test in `package-exports.test.mjs`. Fine.
- G5 (`page.mjs` without Playwright): `itch-own-playwright.test.mjs` runs a fixture kit with its own Playwright copy; it passed in the 508. A real fix of a real gap. No concern beyond that the SDK `page.mjs` now has a hand-rolled poll (small).
- G6 `itch.titleFrame`: see V1.
- G2, G3, G4: documentation/test-file/comment changes, fine.
- Rules in `CLAUDE.md`: `grep -rlniE 'nes-itch|nesitch|jsnes|nes-harness' src/ package.json` lists only `shell-boundary`, `cli`, `vendor`, `package-exports` tests; `grep -rlE '\biNES\b|\bNES\b|\.nes\b' src/` outside `src/tests/` is empty. Rule holds.

## Concerns

- **V1 (test adequacy, as the builder said):** no SDK test fails if `itch-verify.mjs` stops passing `kit.itch.titleFrame` to check 3 (line 217: `titleFrame: kit.itch.titleFrame ?? TITLE_FRAME`). `grep titleFrame src/tests` shows only `define-kit.test.mjs` shape tests. I confirmed the plumbing by reading, not by a failing test. A real test needs a fixture ROM that ignores Start for its first N frames.
- **V2:** frame parity drives the game through test hooks (`advanceFrame`, `press`), not real key presses, and the hash is flat between frames 400 and 560 and again from 1212 on (the game idles on those screens). 24 checkpoints with 16 distinct hashes through title, menus, a board and a held stroke is a fair proof of the same emulation, plus identical ROM and identical jsnes modules; real key paths are covered by `screens`/`wiring`/`keyboard` specs in both builds (browser suite green).
- **V3:** the copy's `src/tests/` carries byte-identical copies of SDK test helpers (`tests/browser/lib/cross-origin.mjs`, `check-chromium.mjs`, `tests/lib/png-decode.mjs`) and near-copies of `page.mjs`, `env.mjs`, `variants.mjs`, `playwright.config.mjs` (each differing by 10 to 42 diff lines). Test infrastructure, not shipped source, but it is the "copy SDK source" pattern the plan warned about. Worth a note for the port back.
- **V4:** the copy's `docs/technical.md` line 3 links to `../src/tools/README.md`, which no longer exists (copy-wide link check: 57 links, 1 broken). The builder said that doc still describes the old tree; it is stale, not just historical.
- **V5:** the end-to-end "a truncated ROM makes the doctor warn" test is now only in the SDK against the fixture header (the SDK test itself says the fixture never says so); the kit's `rom.test.mjs` keeps the header-level `cut short` assertion, so the NES chain is covered in two halves, not end to end. Minor.

## "What a new console kit needs" (h): wrong or missing against the SDK code

Counts and statements I checked are right: 35 `SDK_REQUIRED_KEYS`, 13 `SCHEMA_EXPORTS`, 9 `ROM_EXPORTS` (readHeader, RomError, formatSize plus six; `infoRows` optional), `boot` takes `createAdapter({ assets })`, and the Node paths (`verifyKit`, doctor, `rom-router`, `itch-verify`) call `createAdapter()` with no argument. Gaps for a Game Boy (wasm) kit:

1. It says "Seven members were missing" while the hard-required list is six plus optional `infoRows`; harmless, but the number should be six plus one optional.
2. It omits `boot`'s `assetsPrefix` and `win` options and the manifest's `shell.assets` (the list a wasm kit must fill: the NES leaves it `[]`), the first things a wasm core needs; they are in `kit-contract.md`, but the new-kit list never points at them.
3. It states that a wasm `createAdapter` must read its file from disk in Node but does not say how (no SDK helper; `assets.mjs` is page-only) and that `doctor`, `rom check`, `verifyKit` and `itch verify` will all call it with no argument. Marked "unverified" by the builder, correctly.
4. `itch.titleFrame` (G6) is not in the list although any kit whose title ignores Start for a while needs it; the Game Boy kit should be told check 3 defaults to frame 64.
5. `variantWord`/doctor check id `rom-mapper` leftover is mentioned; the NES-flavoured doctor id will look odd for a Game Boy kit.

No other errors found.
