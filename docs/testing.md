# Testing

Back to [README](../README.md). Related docs: [source-layout.md](source-layout.md) (test directory structure), [kit-contract.md](kit-contract.md) (`verifyKit` for downstream kit test suites).

Four test suites live under `src/tests/` (unit, browser, Electron, and the stranger test, which is not part of `npm test`). Because the SDK bundles no emulator, all SDK tests run against the synthetic Fixture Pocket console (`src/tests/fixtures/console/`, documented in [source-layout.md](source-layout.md)). Counts below were last recorded on 2026-12-17 for the unit suite (core patch `11-sdk-gaps`) and on 2026-12-16 or 2026-12-17 for the others, as each row says; older figures carry their date. The first baseline was recorded on 2026-12-02 during `03-nes-copy-consume` on a macOS arm64 VM running Node 26.13 with a locked screen, with later updates noted inline. Downstream kits maintain their own test suites (for example, [itch-io-nes-kit](https://github.com/jbaker-code/itch-io-nes-kit)).

## Status at a glance

| Suite | Command | Last observed result |
| --- | --- | --- |
| Unit | `npm test` | `ℹ tests 652` and `ℹ pass 652`, `ℹ fail 0`, `ℹ skipped 0` across 60 files (2026-12-17, phase `13-sample-dir`, run by the documentarian). The phase added 5 tests in `resolve-sample-dir.test.mjs` (new): `resolveSampleDir` with only `example/`, only `src/example/`, both (`example/` wins) and neither, and the `sample` verb's error when the folder is missing. Before that, 647 across 59 files at 140 s (batched core round `12-core-batch`). That round added 12 tests to the 635 of the core patch: the comment strip and its safety net (`inline.test.mjs`, `single-file.test.mjs`), the derived default press schedule, the `--game` legacy presses and the both-files error (`rom-check.test.mjs`), the `rom check` and `build all` scratch folders, the layered `paths` helper (`layered-paths.test.mjs`, new), and `config where` printing `resolves to` (`kit-config.test.mjs`). Before that: 635 on 2026-12-17 at `11-sdk-gaps`, 616 at kit-polish phase 10, 611 at phase 09, 576 after phase 04, 534 across 50 files after `external-project.test.mjs`, 528 on 2026-12-03. |
| Browser | `npm run test:browser` | `55 passed`, 0 failed, 35.9 s, 13 spec files (2026-12-17, `12-core-batch`, run by the documentarian). The round added 5 to the 50 of the core patch, all in `touch.spec.mjs`: with a synthetic pad that has a Select/Start centre group, every box stays inside the viewport at 390x844 and 360x640 portrait, the centre row sits above the d-pad and is centred, and in 844x390 landscape the centre group stays between the d-pad and the actions. Previously `43 passed (1.0m)` on 2026-12-03. |
| Electron | `npm run test:electron` | 7 passed, 3 skipped, 0 failed (2026-12-17, run by the builder of the core patch, not re-run by the documentarian, figure quoted from the builder of `12-core-batch`, who ran it with the round's changes; timing from 2026-12-16, phase 09, 13 s once the zip is built; the `touch` test is new). The 3 skipped tests correspond to unbuilt non-host target zips (`mac-x64`, `win-x64`, `win-arm64`), since `pretest:electron` builds only the host target and missing zips skip explicitly by name. |
| Stranger | `npm run test:stranger` | 11 passed, 0 failed (2026-12-17, run by the builder of `12-core-batch`, 60 s and 486 MB, quoted here and not re-run by the documentarian; step 3a now parses the full log folder that `build all` prints and step 5 reads that folder, no "newest folder" guess; the earlier run, after `strangerEnv` was added, took about 120 s and 617 MB; the details below are from 2026-12-16, phase 10, about 66 s; step 4 now also requires the ROM zip in `dist/rom/`, its `HOW-TO-RUN.txt` and `licenses/NOTICE.console-kit.txt`, and no loose licence file in the itch or ROM zip; step 5 requires the ROM zip in the build record and the release). Phase 09 figures: 58 s and 105 s in two runs, about 480 MB of disk. Not part of `npm test`; see [Stranger suite](#stranger-suite). |

For comparison on 2026-12-03, the Game Gear kit's own test suites reported 129 unit tests, 60 browser tests, and 8 passed / 2 skipped Electron tests (see its `docs/testing.md`). Markdown links were checked on 2026-12-03 with `dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/tools/check-links.mjs README.md CLAUDE.md docs/*.md` (38 links, 0 broken).

## Unit suite

```sh
npm test
```

Runs `node --test src/tests/unit/`, covering all 60 `*.test.mjs` files:

```text
ℹ tests 652
ℹ pass 652
ℹ fail 0
ℹ skipped 0
```

A full run took 84 seconds on 2026-12-17 and 55 seconds on 2026-12-16 (it was 4 to 5 minutes on 2026-12-02; the CLI and itch tests still spawn child processes and drive Chromium). To run a single test file (individual file timings were not recorded):

```sh
node --test src/tests/unit/define-kit.test.mjs
```

### Coverage by subsystem

(The phase test ledger maps every original NES-kit test file to its current location.)

- **Touch controls (`touch-controls.test.mjs`, `doctor.test.mjs`, `src/tests/browser/touch.spec.mjs`, the `touch` test in `electron.spec.mjs`):** the layout and markup, pointer-to-`setButton` translation with a fake root (multi-touch, release, no layer under the wrapper), the `config-features` doctor check no longer warning on `touchControls`, and in Chromium with real touch input (CDP `Input.dispatchTouchEvent`) the pad's size and `touch-action`, a touch on Start moving the game, two fingers at once, release on blur / hidden tab / overlay, auto-show with no config setting it, the on/off toggle surviving a reload, a build with `features.touchControls: false` having neither pad nor toggle, and no pad without touch; in the desktop app no pad even with touch reported.
- **Shell boundary (`shell-boundary.test.mjs`, `boot.test.mjs`):** Verifies that modules in `src/shell/` import only relative files inside `src/shell/` or `emulator/adapter.mjs` (an allow-list rejecting unknown bare packages, `node:` built-ins, vendored code, Node-side SDK modules, paths escaping `src/`, and dynamic `import()`; checked against the real tree plus 13 rejected and 6 allowed snippets). Also confirms only `boot.mjs` touches browser globals, synchronous adapters boot in the same tick, and async adapters are awaited.
- **Inliner (`inline.test.mjs`, `single-file.test.mjs`, `assets.test.mjs`):** Verifies cross-package module folding, rejection of unmapped bare specifiers, embedded asset blocks, and byte-identical output through symlinked `node_modules`.
- **CLI factory (`cli.test.mjs`, `dev-cli.test.mjs`, `itch-cli.test.mjs`, `itch-own-playwright.test.mjs`, `config-cli.test.mjs`, `vendor.test.mjs`):** Verifies the fixture CLI displays help under its configured command name and dispatches real suite verbs.
- **Kit manifest & Three Roots (`define-kit.test.mjs`, `load-kit.test.mjs`, `verify-kit.test.mjs`, `package-exports.test.mjs`, `external-project.test.mjs`):** Verifies manifest validation rules, confirms a downstream `file:` consumer can import `boot`, the adapter contract, build libraries, and `createDispatcher`, and tests running a kit installed under an external ROM repo's `node_modules/` (or via `node_modules/.bin/` symlink, `--project <dir>`, or `CONSOLE_KIT_PROJECT`) without mutating `node_modules/` or falling back to `example/`.
- **Theme and fold contracts (`theme-contract.test.mjs`, `inline.test.mjs`, `doctor.test.mjs`):** Checks missing `--ui-*` CSS custom property reporting, rejection of top-level `await`, verbatim preservation of `import.meta`, and dynamic button counts in doctor's `config-keymap` output.
- **Static source audits (`cleanup-guards.test.mjs`, `source-audit.test.mjs`):** Runs `deleteAudit` and `scratchAudit` from `src/tests/lib/source-audit.mjs` across all files in `src/`. `source-audit.test.mjs` verifies both rejected patterns (including the NES port verifier's M3 and M4 cases) and permitted SDK/kit patterns. Downstream kits import the same helper ([kit-contract.md](kit-contract.md) section 17).
- **Build libraries:** Unit coverage for config, game folder scanning, doctor, notices, itch zip, Electron app packaging, release snapshots, move-aside, icon generation, PNG encoding, display, audio, input, storage, main loop, fullscreen, and UI screens.

## Naming prefix check

To confirm no NES-specific identifiers remain in SDK code, run these two greps from the repository root (last verified 2026-12-02, round 2):

```sh
grep -rniE 'nes-itch|nesitch|jsnes|nes-harness' src/ package.json
grep -rnE '\biNES\b|\bNES\b|\.nes\b' src/
```

Expected results (observed 2026-12-02):

- First command: matches only four unit tests asserting that legacy names are gone (`cli.test.mjs`, `shell-boundary.test.mjs`, `vendor.test.mjs`, `package-exports.test.mjs`).
- Second command: matches only files under `src/tests/` — the NES pad golden (`fixtures/nes-pad.mjs`), a comment in `fixtures/console/src/console.mjs`, and tests using that pad or verifying that a `.fix` kit rejects `.nes` files.
- Neither command produces matches under `src/shell/`, `src/build/`, `src/kit/`, or `src/tools/`.
- `grep -c jsnes package-lock.json` returns `0`.

## Browser suite

```sh
npm run test:browser
```

`pretest:browser` builds the fixture single-file HTML into `<os.tmpdir()>/itch-io-console-kit/fixture-kit/itch-io-kit/dist/single-file/fixture-demo.html` (`src/tests/browser/lib/build-fixture.mjs`) and checks that Chromium is installed (`check-chromium.mjs`). Playwright (`@playwright/test` 1.65.0, Chromium revision 1254, single worker) then runs the specs directly against that file via `file://` without rebuilding.

Specs: `audio`, `boot`, `config`, `dev`, `itch`, `keyboard`, `layout`, `runtime`, `screens`, `wiring` (the ten ported from the NES kit), plus `boot-async.spec.mjs`, `fold.spec.mjs` and `touch.spec.mjs` (13 files).

**Observed (2026-12-17):** Exited 0 with `55 passed (35.9s)`. History: `50 passed (32.6s)` on 2026-12-16, `41 passed` on 2026-12-02, `43 passed` after phase 05 added two sandboxed-iframe tests (`I8-2b` in `itch.spec.mjs`, via `startCrossOrigin({ sandbox })`), then 50 after kit-polish phase 08 added `touch.spec.mjs` and the config-driven changes. `touch.spec.mjs` grew from 6 tests to 11 in `12-core-batch` (the narrow-screen Select/Start row). `fold.spec.mjs` verifies in Chromium that native module scripts support top-level `await` (confirming the restriction belongs to the inliner, not the browser) and that `import.meta.url` resolves to the page URL.

Key implementation notes:

- **Locked-screen frame timeout:** First-frame waits use `LOOP_WAIT_MS` (30 s, in `lib/page.mjs`) because Chromium delays the initial animation frame for several seconds when the host screen is locked, causing Playwright's 5 s default poll to fail on healthy pages.
- **No `@playwright/test` import in `lib/page.mjs`:** `itch images` and `itch verify` import `lib/page.mjs` from the kit's Node process using the kit's own Playwright copy; loading a second copy is forbidden (`itch-own-playwright.test.mjs` enforces this).
- **Running against a downstream kit's build:** `lib/env.mjs` supports `CONSOLE_KIT_ROOT` (kit directory), `CONSOLE_KIT_FILE` (built single-file HTML), and `CONSOLE_KIT_SLUG` (example game slug, default `fixture-demo`). Scratch files and Playwright output write to `os.tmpdir()`. Because the NES and Game Boy kits maintain their own browser specs for their specific ROMs and pad layouts, running the SDK's browser suite against a second kit remains **unverified** beyond the fixture.

## Electron suite

```sh
npm run test:electron
```

`npm run test:electron` is the SDK's own run, so it checks the fixture's `example/` game. For a kit, `<command> electron test` checks the game folder the build uses (`paths.game`); `--sample` checks the kit's own `example/` instead, and `--sample` with `--game <dir>` is a usage error (exit 2, run on 2026-12-17). A kit that used to lean on the `example/` default now passes `--sample`.

`pretest:electron` builds the fixture's `mac-arm64` zip (roughly 35 s), and the spec launches the packaged app with Playwright's `_electron` driver. **Observed (2026-12-16):** `7 passed, 3 skipped (13.1s)` with the zip already built, 0 failed, with the three unbuilt target zips skipped by name (`6 passed, 3 skipped (3.7m)` on 2026-12-02 on a locked screen, before the `touch` test). In the NES kit (with all four target zips built), the same spec reported `9 passed (3.9m)`.

### Locked-screen VM delay

On a locked macOS VM (`CGSSessionScreenIsLocked = Yes`), Chromium and Electron withhold animation frames for roughly 30 s after opening a window. Playwright's `click()` waits for two animation frames to confirm element stability, which previously caused the `links` test to time out.

The spec now waits for `animationFramesFlowing` before clicking and uses a 180 s test timeout. This adds ~30 s per Electron launch (matching the logged 30.4 s for a launch-and-quit test), bringing the full suite to roughly 4 minutes in a locked VM compared to an estimated ~30 s on an unlocked machine (not yet benchmarked on an unlocked Mac). A slow run in a locked VM is expected and does not indicate a hang.

### Leftover scratch files

Electron test runs write under `<os.tmpdir()>/itch-io-console-kit/` (`electron/`, `electron-tests/`, and `fixture-kit/`). Each `electron build` moves the prior zip to `<tmpdir>/itch-io-console-kit/fixture-kit/tmp/safe-to-delete/` (up to ~115 MB per run; disk free space measured 12 GB before and after with NES kit builds in between, making 115 MB an upper bound rather than a fixed increment). Because `cleanup-guards.test.mjs` prohibits automatic deletion, clear that directory manually when reclaiming disk space.

## Stranger suite

```sh
npm run test:stranger
```

Not in `npm test` or any `pretest`. It is the one test that installs the kit the way a stranger does: `npm pack` of this package and of the Fixture Pocket kit (never a real console), `npm install` of the kit tarball into an empty project, then the first consumer's steps against the installed CLI (`src/tests/stranger/stranger.test.mjs`, helpers in `lib/stranger-env.mjs`, built on `strangerEnv`). Most of what the first consumer hit was invisible from inside the kit repo, because the kit's own sample always filled the gaps; this test has no sample.

1. `build all` with no ROM fails and writes nothing (a snapshot of the project before and after, `node_modules` aside), both in a bare project and after `init`.
2. A neutral ROM (`make-rom.mjs`) goes in, the project's title is set in `itch-io-kit.cfg`, and the embed size in the listing is filled.
3. `build all`, `build check`, `itch verify` and `electron test` all exit 0.
4. Every file in `dist/`, and every entry inside the zips, is searched for the fixture example's own text (`Fixture Demo`, `fixture-demo`, `fixture@example.com`, `Fixture Maker`), and every text file for a `<placeholder>`. It reads 570 or so files and 28 texts in 3 zips; it asserts it read enough, so a search that read nothing cannot pass.
5. An unrelated `trailer.mp4` and `extras/notes.txt` placed in `dist/` are not in the build record, not moved, not in the release and not in its `MANIFEST.txt`.
6. `init` in an empty folder writes the starter and nothing else (and a second run changes nothing); `init` and `init --with-scripts` in a folder with a `game/`, a `dist/dist.mjs`, a `package.json` with a `dist` script and a `.gitignore` change nothing that was there (the `.gitignore` only gains lines at the end).

What it leaves out on purpose: `itch-io/itch-page.md` (the developer's page draft, placeholders by design), Electron's `LICENSES.chromium.html`, and `app.asar` (binary). The built page's own `.html` is scanned: the build leaves unset and placeholder metadata out of the embedded config. It also has a test that `config set` works on the file `init` wrote and keeps its `_comment`.

**Cost, measured 2026-12-16 on the macOS arm64 VM (Node 26.13, npm 11.20), two runs:** 58 s and 105 s wall clock (the second ran with the machine busier). In the 58 s run setup (two `npm pack`s and the install) was 2 s, `build all` 31 s (the Electron build) and `electron test` 13 s. About 475 to 485 MB of disk at the peak (the Electron zip, the release copy of it, scratch): 10.1 GB free before and 9.4 GB after in one run, 7.9 GB and 7.4 GB in the other. The suite checks `df` before it starts and stops under 3 GB free; under 5 GB it warns. Everything is written under `<os.tmpdir()>/itch-io-console-kit/stranger/<run>/` (the child processes get `TMPDIR` pointed inside the run, so the Electron scratch is there too). When every step passes the run folder is moved to `stranger/safe-to-delete/<run>` (never deleted: roughly 480 MB each, clear the folder by hand), when a step fails it stays where it is so you can look. The packagers are linked from this repository's `node_modules` (offline), and the Chromium cache is Playwright's own, so it needs `npm install` here first.

**Proof it can fail:** the first runs of the suite were red on real problems, which is how the two defects in the CHANGELOG were found (`electron test` ignoring the project's config, `config set` refusing the file `init` wrote), and a mutation was run on step 5: restoring the old release filter (copy every file the build does not recognise) turned it red with `the release does not hold the stranger's files`, then it was put back. Steps 1, 4 and 6 have not had a mutation run **(unverified)**: break one on purpose (write a file in a refused build, leave `<Product Name>` in `about.md`, make `init` overwrite) and watch its step go red.

## Testing a downstream kit

- **Kit unit tests:** Run `node --test` over the kit's `src/tests/unit/`, including a test asserting `await verifyKit(kit)` returns `[]`.
- **SDK browser specs against a kit build:** Build the kit's single file and run the SDK browser specs with `CONSOLE_KIT_ROOT`, `CONSOLE_KIT_FILE`, and `CONSOLE_KIT_SLUG` set. (**Unverified** for a second kit, though mutation tests confirmed `CONSOLE_KIT_FILE` overrides work against mutated fixture builds.)
- **Imported test helpers (`./tests/*`):** Kits can import SDK helpers such as `copyFixtureKit` (`@jbaker-code/itch-io-console-kit/tests/lib/fixture-kit.mjs`). **Observed (phase 05):** The Game Boy kit imports `startCrossOrigin` from `@jbaker-code/itch-io-console-kit/tests/browser/lib/cross-origin.mjs` and runs `check-chromium.mjs` from `pretest:browser`. `startCrossOrigin({ file, sandbox, gameHeaders })` sets the iframe `sandbox` attribute (`''` for strictest, `null` to omit) and extra HTTP response headers on the game response; covered by `cross-origin-helper.test.mjs` and the `I8-2b` browser tests.
- **Source audits:** Run `scratchAudit` and `deleteAudit` from `@jbaker-code/itch-io-console-kit/tests/lib/source-audit.mjs` over the kit's `src/`, `scripts/`, and `bin/` ([kit-contract.md](kit-contract.md) section 17). **Observed (2026-12-03):** The Game Gear kit's `scratch-rule.test.mjs` runs both audits and catches the NES port verifier's M3 and M4 mutations in a scratch copy.
- **A stranger test of your own:** the SDK's runs on the fixture. A kit adds its own with a sentinel only that kit has (the example game's title, its author's e-mail) and the same six steps. Import `strangerEnv` from `@jbaker-code/itch-io-console-kit/tests/stranger/lib/stranger-env.mjs` and call `strangerEnv({ kitDir, command, filesList, projectRoot })`. It returns `makeRun`, `packSdk`, `packKit`, `installKit`, `cli` and `moveAsideRun`, closed over the kit's folder and bin name. `packKit` copies the kit's working tree (skipping top-level `node_modules`, `dist`, `itch-io-kit`, `tmp` and `.git`) and rewrites its dependency on the SDK to the SDK tarball so the install works offline. `projectRoot` is the kit's root and names the scratch folder (`<tmpdir>/<kit folder>/stranger/<run>`); without it the scratch is the SDK's. The pure parts (the `package.json` rewrite, the copy filter, the scratch name) are unit tested in `stranger-env.test.mjs`. Running it against a real kit's `package.json` (a git or `file:` SDK dependency, `bin`, `files`) is **(unverified)**: the first kit to use it settles that.
- **Isolating build tests:** Tests that build artifacts or invoke the CLI should copy the kit into `os.tmpdir()` and symlink the SDK into `node_modules` (as `copyFixtureKit` does) so the repository does not accumulate `dist/` or `tmp/` files.
- **Playwright Chromium cache:** Browser tests require Playwright's Chromium binary (`~/Library/Caches/ms-playwright/chromium-1254` on macOS). Run `doctor` (`playwright-chromium` check) to verify availability.

## Scratch directories and disk usage

Test scratch lives under `<os.tmpdir()>/itch-io-console-kit/` (`fixture-kits/`, `fixture-kit/`, `browser-tests/`, and per-tool/per-test subdirectories). `scratchRoot` in `src/build/scratch-root.mjs` derives the subdirectory name from the project folder name (each downstream kit gets its own directory, and a kit copied inside the temp dir shares the scratch root of its containing folder). No test deletes a directory it did not create.

Check `df -g /` before running full suites on constrained VMs (12 GB remained free at the end of the 2026-12-02 runs; Electron builds consume the most space).
