# HANDOFF, 03-nes-copy-consume (builder, 2026-12-02)

## TLDR

The NES kit copy at `tmp/nes-kit-copy` now stands on `@codercowboy/console-kit` and builds the same game. Its source shrank to 8 files plus the vendored jsnes tree; the other 173 files are in `tmp/safe-to-delete/nes-kit-copy-removed/`. Against the phase 01 baseline: the embedded ROM and all 37 jsnes modules are byte-identical, the "other" differences are 13 segments (all explained, 0 unexplained), the game's frame hash matches at 24 of 24 checkpoints, and every one of the baseline's 505 unit tests, 37 browser tests and 9 Electron tests is accounted for. Running the real kit on the SDK found four SDK gaps a fixture console could not show (G1, G2, G5, G6 in `sdk-changes.md`); all four are fixed in the SDK with tests, and the two carried-over concerns (the shell-boundary allow-list, the current counts in `docs/testing.md`) are closed.

## Numbers (observed 2026-12-02, one VM, screen locked)

| | Copy (`tmp/nes-kit-copy`) | SDK (project root) |
| --- | --- | --- |
| Unit (`npm test`) | 108 tests in 11 files, 108 pass, 0 fail, 0 skipped (the baseline's 1 skip, a `dev/` folder check, is gone with the stubs); `pretest` `build:check` fresh | 508 tests in 45 files, 508 pass, 0 fail, 0 skipped |
| Browser (`npm run test:browser`) | 37 passed (1.4 min) | 41 passed (1.2 min) |
| Electron (`npm run test:electron`) | 9 passed (3.9 min), all four zips built | 6 passed, 3 skipped by name (mac-x64, win-x64, win-arm64 zips not built) (3.7 min) |

Reconciliation (`findings/test-reconciliation.md`): of the baseline's 505 unit tests, **102 kept in the kit** (99 under the same name, 3 moved into the new `kit-build.test.mjs` because they need jsnes), **392 covered by an SDK test** (named per test), **11 dropped with reasons** (9 "every unbuilt X verb is a stub", "every verb is built", "every phase a stub names exists": the stub mechanism is gone), 0 unaccounted. All 37 browser tests kept and passing; all 9 Electron tests pass. Ten kit tests were added (`kit.test.mjs` 7, `kit-build.test.mjs` 3).

Output diff (`findings/output-diff.md`): 75 segments compared: 6 identical, 50 neutral rename (43 rename-only, 7 comment-only), 2 font moved, 2 SDK notice and licence entry, 2 banner or version text, **13 other, 0 unexplained**. ROM byte-identical (349548 base64 chars); the 37 `src/vendor/jsnes/**` modules identical. Build is deterministic: two `build:single` runs both gave sha256 `661b3c7d0d349d915dd115fbbf431ce400d27eebcfc3ae018d8dd8af555f9ece` (1057267 bytes) and `build:check` says fresh; the itch zip (8 files, with `NOTICE.console-kit.txt`) gave `eadb0453733085c5e00382dc2dba4322c34cb2bd9a3ed7f898e8187b51f12448` twice, after the SDK fix, with `build:itch` exit 0 and `itch verify` 5 of 5 checks (the baseline never compared zip hashes: this is new). Frames: `findings/frame-parity.txt`, 24 of 24 checkpoints identical.

`../itch-io-nes-kit` untouched: `findings/nes-kit-manifest-now.txt` is byte-identical to `../01-nes-copy-baseline/findings/nes-kit-original-manifest.txt` (1095 files).

## Commands (all from the project root unless noted)

- Copy: `cd tmp/nes-kit-copy && npm install` (exit 0), `npm run build:single` twice, `npm run build:check`, `npm run build:itch` twice, `node bin/nes-itch itch verify`, `npm test`, `npm run test:browser`, `npm run build:electron:mac`, `npm run build:electron:win`, `npm run test:electron`.
- SDK: `npm test` (through `tools/list-tests.mjs`, one `node --test` per file), `npm run test:browser`, `npm run test:electron`.
- Comparisons: `node dev/.../03-nes-copy-consume/tools/output-diff.mjs <baseline.html> <new.html> --json ...`, `.../tools/frame-parity.mjs <baseline.html> <new.html>`, `.../tools/compose-reconciliation.mjs --phase ... --logs ... --out ...`, `.../tools/check-links.mjs README.md CLAUDE.md docs/*.md`. Everything the final numbers come from was run in order by `tools/final-runs.sh` (and `tmp/builder-r1/final2.sh` for the SDK unit and browser reruns after the last SDK change); logs are in `tmp/builder-r1/` and are deleted after the round, the findings carry the content.

## The two carried-over concerns

1. Shell boundary allow-list: done (`sdk-changes.md` C1). A file under `src/shell/` may import only relative files inside `src/shell/` and `emulator/adapter.mjs`; an unknown bare specifier turns it red (shown on the real tree with a scratch `import { Gb } from 'binjgb'`, and by 13 snippet cases).
2. `docs/testing.md`: the counts for all three suites are the observed ones above (508 / 41 / 6 + 3 skipped), the stale "42 files" and 493 are gone, and all 29 links in README, CLAUDE.md and docs resolve (`findings/sdk-doc-links.txt`).

## SDK changes in one line each (details and tests in `sdk-changes.md`)

C1 allow-list; C5 testing.md; G1 `electron/*` export; G2 new `dev-cli.test.mjs` (the file the docs named but that did not exist); G3 a comment fix in `storage.mjs`; G4 four contract-doc clarifications; G5 `page.mjs` no longer imports Playwright, so `itch images` and `itch verify` work for a kit with its own Playwright (new `itch-own-playwright.test.mjs`); G6 optional `itch.titleFrame` so `itch verify` check 3 can wait for a game whose title ignores Start for a while.

## Caveats and what is not claimed

- **The Electron suite on all four zips is 9 of 9 only because the Windows zips were rebuilt** (`build:electron:win`). The baseline's Windows zips in the copy's `dist/electron/` were built from the pre-rewire code; I moved them aside (`tmp/nes-kit-copy/tmp/safe-to-delete/stale-win-zips/`) and rebuilt. The Windows zips were built on macOS and **not run** (the build says so).
- The first full Electron run of the rewired copy had 8 of 9 passing: `save` failed because the spec I ported from the SDK had the SDK's `console-kit:` storage key. I changed it to `nes-itch:` and the final full run (9 of 9) is after that.
- The first browser run had 35 of 37: two `screens.spec` tests failed on the default 5 s wait for the first frame (locked screen) and on the Tab order (one more licence expander). Both fixed as the SDK did; see `test-reconciliation.md`.
- No SDK test pins that `itch verify` check 3 *uses* `itch.titleFrame` (the fixture's title accepts Start at any frame). It is shown end to end on the NES kit (4 of 5 checks with the default 64, 5 of 5 with 500) and the field's shape is tested. A discriminating SDK test needs a fixture ROM that ignores Start for its first N frames.
- The SDK Electron suite was not re-run after the last SDK edits (G6, `define-kit` default, `itch-verify`, `page.mjs`): none of them is on its path (it builds the fixture app and drives it); its 6 passed, 3 skipped result is from the same session, before those edits. The SDK unit (508) and browser (41) suites were re-run after the last change.
- `findings/frame-parity.txt` compares through the page's test hooks (`advanceFrame`, `press`), not real key presses: `screens.spec`, `wiring.spec` and `keyboard.spec` cover real keys in both builds.
- The copy's `docs/` carry text written for the old layout where they describe history (prd, delivery plan, technical); only the docs that state the current structure or what ships were updated (README, CLAUDE.md, `source-layout.md`, `licensing.md`, `publishing.md`, `config-guide.md`, `game/README.md`). `docs/technical.md` and `docs/prd.md` still describe the pre-SDK tree in places.
- Porting back to the real NES kit: what to apply is the diff of `tmp/nes-kit-copy` against the baseline copy (`../01-nes-copy-baseline/tools/compare-copy.mjs <manifest> tmp/nes-kit-copy` lists it) plus the one decision that changes with it: the `file:` path of the SDK dependency (`file:../..` here).
- Chromium or Electron on an unlocked screen was not tried; every timing here is from the locked-screen VM.

## What a new console kit needs (for whoever builds the Game Boy kit)

The honest list of what it took to stand the NES kit on the SDK, in the order I hit it. The rewire itself was small: one new manifest (80 lines), one shared-facts file (65), a 11-line entry, a 15-line bin, 40 lines added to `rom.mjs`, a deleted `@font-face`. It built the same game on the first try (doctor 29 ok, single file built, frames identical at 24 of 24 checkpoints). What cost time was the tests, and four places where the SDK or its docs were thinner than the code needs.

**1. The folder.** `docs/kit-contract.md` section "The kit, at a glance" is accurate. Start from `src/tests/fixtures/console/` (a whole kit in miniature) and from this copy (`tmp/nes-kit-copy`, a real one): `package.json` (name, version, `"type": "module"`, `engines.node >= 20.11`, `bin`, the SDK as a `file:` dependency, your emulator pinned exactly as a dev dependency if it is vendored), `LICENSE`, `NOTICE`, `bin/<command>`, `example/`, `game/`, `src/kit.mjs`, `src/console.mjs`, `src/build/schema.mjs`, `src/build/rom.mjs`, `src/emulator/<adapter>`, `src/shell/entry.mjs`, `src/shell/styles/theme-<id>.css`, `src/vendor/<emulator>/`. `npm install` links the SDK (a symlink); the path in `file:` has to resolve from the kit folder.

**2. The manifest, field by field.** The table in the contract is right. The fields people forget: `romCheck.presses` and `skipColumns` (a kit with no blanked left edge leaves `skipColumns` at 0; the default press list is `start@60,a@60`, which means nothing for a console whose Start is not the first thing a game wants), `itch.scenes` per game slug (the screenshots), `texts` (three pieces of licence wording, the AI statement), `vendor` (or `null`), `emulator.licenceName` (the file name in every zip), `repoUrl` and `kitName` (the about screen's "Built with" line; the NES build used to hard-code them). `kit.command` does not exist until `loadKit` sets it: a unit test that imports the manifest directly must load it through `loadKit({ kitFile, command })` before printing anything that includes the command (I hit this in `renderConfigGuide`: it printed `undefined`).

**3. The schema.** Copy the NES schema and change values. It already had all 35 keys the SDK reads by name and all 13 exports, so `defineKit` passed with no edits. The `display.aspect` enum must agree with `kit.display.aspects`; the `shell.theme` enum with your theme ids; the `rom` validator with your extension. `docs/config-guide.md` is generated from the schema (`<command> config docs`): regenerate it, its banner line changed, and a test should compare it.

**4. The ROM module.** Seven members were missing from the NES `rom.mjs` and the contract lists them (`supportedVariants`, `variantOf`, `variantName`, `variantWord`, `headerName`, `describeHeader`, optional `infoRows`). To keep the doctor's and `rom info`'s old text word for word, `describeHeader` is the old doctor line and `infoRows` the old rows. **Not in the docs until now:** `rom info` prints a `file` row first and a `size` row last by itself, so `infoRows` must return only the rows between (my first version printed `size` twice, the contract is fixed). The doctor check ids still say `rom-mapper` (a vocabulary leftover, listed as C6 in the SDK verdict); the printed words come from `variantWord`.

**5. The entry and the adapter.** The entry is three lines. `boot({ createAdapter, aspects, pad, defaultTheme, storagePrefix })`. A kit with players already out there passes its old `storagePrefix` (NES: `nes-itch`), and its tests must pin it: the Electron spec copied from the SDK carried `console-kit:` as the key and failed `save` until I changed it, which is the right failure. `createAdapter` is called with `{ assets }` in the page and with no argument in Node (doctor, `rom check`, `verifyKit`): jsnes ignores the argument; a wasm core must read its file from disk in Node (**still unverified**: no kit has done it).

**6. The theme.** No `@font-face`: the SDK's `font.css` declares Press Start 2P, a theme only names it in `--ui-font`. Set the 16 `--ui-*` properties on `.stage[data-theme="<id>"]` (`theme-contract.test` in the SDK shows the list; copy that test into the kit). Style your pad class (`PAD.className`), which the SDK no longer names.

**7. Tests.** What the kit must have, from what this phase needed:
- `verifyKit(kit)` returns `[]` (the behavioural check), and the manifest loads through `loadKit`. Done in `src/tests/unit/kit.test.mjs`; copy it.
- A scan that every import of the SDK goes through its `exports` map and no relative import leaves the kit, and that no file in the kit also exists in the SDK (the copy-source-back guard). Same file.
- The README table, reserved names and `.gitignore` tests (`game-folder.test.mjs`): the table test caught that `game/README.md` did not list `NOTICE.console-kit.txt`.
- The npm-script table test (`cli.test.mjs`): a kit with `docs/source-layout.md` keeps its script table honest.
- Browser specs: take the NES set, not the fixture's, as the template for a real console (it has the probe-ROM audio test, the player-2 test and the shape tests). Expect four licence expanders and a longer Tab path through the about screen (the SDK entry). Give every wait on the loop's first frames `LOOP_WAIT_MS`; this VM's locked screen holds the first animation frame back for up to about 30 s, and the default 5 s failed two tests.
- Electron spec: copy the SDK's (it has `animationFramesFlowing` for the locked screen). `window-state.js` is now importable through `@codercowboy/console-kit/electron/*` (SDK change G1). `dist/electron/` zips left by earlier builds are read by the zip checks; the baseline's stale Windows zips would have been checked against old content, so move them aside (or rebuild all four) before the run. `build:electron:mac` builds both mac arches; `:win` both Windows ones; the Electron run needs the host zip and about 30 s per launch here.
- A kit's own tests of anything that needs its emulator (the NES kept: the jam-ROM doctor test, the folded jsnes equals native test, the example config test). The SDK cannot test those.

**8. Things the SDK does that change a kit's output** (already known, now confirmed by the diff in `output-diff.md`): neutral names in the page (`window.__consoleKit`, `#console-kit-*`), the SDK licence entry and `NOTICE.console-kit.txt` in every zip, `<main data-theme>` and `<canvas width height>` set by `boot()` at run time instead of in the template, and a `GENERATED by console-kit build single` banner.

**9. The one SDK bug this found that a fixture kit could not.** `itch images` and `itch verify` failed for a kit with its own Playwright copy (SDK change G5). Any kit with `@playwright/test` pinned in its own `devDependencies` (all of them, per the contract) would have hit it. Fixed; the SDK has a test with a kit that has its own copy.

**10. Open items for the Game Boy kit** (not done here, so not claimed): a kit whose `createAdapter` needs `assets` in Node (wasm) is untested; a one-pad console cannot test `keymap.player2` or a working second pad through the shell (the NES specs do, the fixture's do not); `skipColumns` for a console with no blanked edge is the default and is exercised only by the fixture; the SDK's `itch/frame.html` boxes (384 x 360, 512 x 480) are sized for a roughly 16:15 picture.
