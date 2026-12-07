# Testing

Back to [README](../README.md). Related docs: [source-layout.md](source-layout.md) (test directory structure), [kit-contract.md](kit-contract.md) (`verifyKit` for downstream kit test suites).

Three test suites live under `src/tests/`. Because the SDK bundles no emulator, all SDK tests run against the synthetic Fixture Pocket console (`src/tests/fixtures/console/`, documented in [source-layout.md](source-layout.md)). Baseline counts below were recorded on 2026-12-02 during `03-nes-copy-consume` on a macOS arm64 VM running Node 26.13 with a locked screen, with later updates noted inline. Downstream kits maintain their own test suites (for example, [itch-io-nes-kit](https://github.com/jbaker-code/itch-io-nes-kit)).

## Status at a glance

| Suite | Command | Last observed result |
| --- | --- | --- |
| Unit | `npm test` | `ℹ tests 534`, `ℹ pass 534`, `ℹ fail 0`, `ℹ skipped 0` across 50 files (after adding `external-project.test.mjs` for Three Roots: SDK, kit, and external project workspace). Previously: 528 tests across 49 files in 248 s (2026-12-03, after S1 added `source-audit.test.mjs` and a scratch audit in `cleanup-guards.test.mjs`). |
| Browser | `npm run test:browser` | `43 passed (1.0m)`, 0 failed (2026-12-03, Game Gear kit documentarian run after S1; previously `43 passed (1.1m)` by test-writer on 2026-12-02). |
| Electron | `npm run test:electron` | 6 passed, 3 skipped, 0 failed (2026-12-02, builder run: 1.9m; phase 03 verifier run: 3.7 min; not re-run by documentarian). The 3 skipped tests correspond to unbuilt non-host target zips (`mac-x64`, `win-x64`, `win-arm64`), since `pretest:electron` builds only the host target and missing zips skip explicitly by name. |

For comparison on 2026-12-03, the Game Gear kit's own test suites reported 129 unit tests, 60 browser tests, and 8 passed / 2 skipped Electron tests (see its `docs/testing.md`). Markdown links were checked on 2026-12-03 with `dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/tools/check-links.mjs README.md CLAUDE.md docs/*.md` (38 links, 0 broken).

## Unit suite

```sh
npm test
```

Runs `node --test src/tests/unit/`, covering all 50 `*.test.mjs` files:

```text
ℹ tests 534
ℹ pass 534
ℹ fail 0
ℹ skipped 0
```

A full run takes around 4 to 5 minutes because CLI and itch tests spawn child processes and drive Chromium. To run a single test file (individual file timings were not recorded):

```sh
node --test src/tests/unit/define-kit.test.mjs
```

### Coverage by subsystem

(The phase test ledger maps every original NES-kit test file to its current location.)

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

`pretest:browser` builds the fixture single-file HTML into `<os.tmpdir()>/itch-io-console-kit/fixture-kit/dist/single-file/fixture-demo.html` (`src/tests/browser/lib/build-fixture.mjs`) and checks that Chromium is installed (`check-chromium.mjs`). Playwright (`@playwright/test` 1.65.0, Chromium revision 1254, single worker) then runs the specs directly against that file via `file://` without rebuilding.

Specs: `audio`, `boot`, `config`, `dev`, `itch`, `keyboard`, `layout`, `runtime`, `screens`, `wiring` (the ten ported from the NES kit), plus `boot-async.spec.mjs` and `fold.spec.mjs`.

**Observed (2026-12-02):** Exited 0 with `41 passed (1.2m)`, and `43 passed (33.5s)` after phase 05 added two sandboxed-iframe tests (`I8-2b` in `itch.spec.mjs`, via `startCrossOrigin({ sandbox })`). `fold.spec.mjs` verifies in Chromium that native module scripts support top-level `await` (confirming the restriction belongs to the inliner, not the browser) and that `import.meta.url` resolves to the page URL.

Key implementation notes:

- **Locked-screen frame timeout:** First-frame waits use `LOOP_WAIT_MS` (30 s, in `lib/page.mjs`) because Chromium delays the initial animation frame for several seconds when the host screen is locked, causing Playwright's 5 s default poll to fail on healthy pages.
- **No `@playwright/test` import in `lib/page.mjs`:** `itch images` and `itch verify` import `lib/page.mjs` from the kit's Node process using the kit's own Playwright copy; loading a second copy is forbidden (`itch-own-playwright.test.mjs` enforces this).
- **Running against a downstream kit's build:** `lib/env.mjs` supports `CONSOLE_KIT_ROOT` (kit directory), `CONSOLE_KIT_FILE` (built single-file HTML), and `CONSOLE_KIT_SLUG` (example game slug, default `fixture-demo`). Scratch files and Playwright output write to `os.tmpdir()`. Because the NES and Game Boy kits maintain their own browser specs for their specific ROMs and pad layouts, running the SDK's browser suite against a second kit remains **unverified** beyond the fixture.

## Electron suite

```sh
npm run test:electron
```

`pretest:electron` builds the fixture's `mac-arm64` zip (roughly 35 s), and the spec launches the packaged app with Playwright's `_electron` driver. **Observed (2026-12-02):** `6 passed, 3 skipped (3.7m)`, 0 failed, with the three unbuilt target zips skipped by name. In the NES kit (with all four target zips built), the same spec reported `9 passed (3.9m)`.

### Locked-screen VM delay

On a locked macOS VM (`CGSSessionScreenIsLocked = Yes`), Chromium and Electron withhold animation frames for roughly 30 s after opening a window. Playwright's `click()` waits for two animation frames to confirm element stability, which previously caused the `links` test to time out.

The spec now waits for `animationFramesFlowing` before clicking and uses a 180 s test timeout. This adds ~30 s per Electron launch (matching the logged 30.4 s for a launch-and-quit test), bringing the full suite to roughly 4 minutes in a locked VM compared to an estimated ~30 s on an unlocked machine (not yet benchmarked on an unlocked Mac). A slow run in a locked VM is expected and does not indicate a hang.

### Leftover scratch files

Electron test runs write under `<os.tmpdir()>/itch-io-console-kit/` (`electron/`, `electron-tests/`, and `fixture-kit/`). Each `electron build` moves the prior zip to `<tmpdir>/itch-io-console-kit/fixture-kit/tmp/safe-to-delete/` (up to ~115 MB per run; disk free space measured 12 GB before and after with NES kit builds in between, making 115 MB an upper bound rather than a fixed increment). Because `cleanup-guards.test.mjs` prohibits automatic deletion, clear that directory manually when reclaiming disk space.

## Testing a downstream kit

- **Kit unit tests:** Run `node --test` over the kit's `src/tests/unit/`, including a test asserting `await verifyKit(kit)` returns `[]`.
- **SDK browser specs against a kit build:** Build the kit's single file and run the SDK browser specs with `CONSOLE_KIT_ROOT`, `CONSOLE_KIT_FILE`, and `CONSOLE_KIT_SLUG` set. (**Unverified** for a second kit, though mutation tests confirmed `CONSOLE_KIT_FILE` overrides work against mutated fixture builds.)
- **Imported test helpers (`./tests/*`):** Kits can import SDK helpers such as `copyFixtureKit` (`@jbaker-code/itch-io-console-kit/tests/lib/fixture-kit.mjs`). **Observed (phase 05):** The Game Boy kit imports `startCrossOrigin` from `@jbaker-code/itch-io-console-kit/tests/browser/lib/cross-origin.mjs` and runs `check-chromium.mjs` from `pretest:browser`. `startCrossOrigin({ file, sandbox, gameHeaders })` sets the iframe `sandbox` attribute (`''` for strictest, `null` to omit) and extra HTTP response headers on the game response; covered by `cross-origin-helper.test.mjs` and the `I8-2b` browser tests.
- **Source audits:** Run `scratchAudit` and `deleteAudit` from `@jbaker-code/itch-io-console-kit/tests/lib/source-audit.mjs` over the kit's `src/`, `scripts/`, and `bin/` ([kit-contract.md](kit-contract.md) section 17). **Observed (2026-12-03):** The Game Gear kit's `scratch-rule.test.mjs` runs both audits and catches the NES port verifier's M3 and M4 mutations in a scratch copy.
- **Isolating build tests:** Tests that build artifacts or invoke the CLI should copy the kit into `os.tmpdir()` and symlink the SDK into `node_modules` (as `copyFixtureKit` does) so the repository does not accumulate `dist/` or `tmp/` files.
- **Playwright Chromium cache:** Browser tests require Playwright's Chromium binary (`~/Library/Caches/ms-playwright/chromium-1254` on macOS). Run `doctor` (`playwright-chromium` check) to verify availability.

## Scratch directories and disk usage

Test scratch lives under `<os.tmpdir()>/itch-io-console-kit/` (`fixture-kits/`, `fixture-kit/`, `browser-tests/`, and per-tool/per-test subdirectories). `scratchRoot` in `src/build/scratch-root.mjs` derives the subdirectory name from the project folder name (each downstream kit gets its own directory, and a kit copied inside the temp dir shares the scratch root of its containing folder). No test deletes a directory it did not create.

Check `df -g /` before running full suites on constrained VMs (12 GB remained free at the end of the 2026-12-02 runs; Electron builds consume the most space).
