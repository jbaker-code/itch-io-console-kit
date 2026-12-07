# Testing

Back to the [README](../README.md). Siblings: [source-layout.md](source-layout.md) for where the test files are, [kit-contract.md](kit-contract.md) for `verifyKit`, which is the check a kit adds to its own suite.

Three suites live under `src/tests/`, all run against a fake console called Fixture Pocket (`src/tests/fixtures/console/`, described in the source-layout doc), because the SDK ships no emulator. The counts below were observed on 2026-12-02 in the `03-nes-copy-consume` phase, after its last SDK change, on one VM (Node 26.13, macOS arm64, the screen locked). A kit that depends on this package has its own suites; the NES kit's are in `tmp/nes-kit-copy` and are the worked example.

## Status at a glance

| Suite | Command | Observed |
|---|---|---|
| Unit | `npm test` | `ℹ tests 528`, `ℹ pass 528`, `ℹ fail 0`, `ℹ skipped 0`, in 49 files, 248 s (documentarian of the Game Gear kit, 2026-12-03, last run of that phase; the builder's earlier run was 143 s) after S1 added `source-audit.test.mjs` and a scratch test in `cleanup-guards.test.mjs`). Before that: 520 in 48 files (test-writer, 2026-12-02), whose two new tests were `itch-title-frame.test.mjs`: `itch verify` check 3 presses Start only after `kit.itch.titleFrame` frames, proved against a fixture ROM (`roms/slow-start.fix`, flag bit 2) with a still title that ignores Start until frame 400. |
| Browser | `npm run test:browser` | `43 passed (1.0m)` (documentarian of the Game Gear kit, 2026-12-03, after S1; `43 passed (1.1m)` by the test-writer on 2026-12-02), 0 failed. |
| Electron | `npm run test:electron` | 6 passed, 3 skipped, 0 failed (builder, 2026-12-02, 1.9m; the phase 03 verifier's run was 3.7 min, not re-run by the documentarian). The 3 skips are the zips of the other targets (mac-x64, win-x64, win-arm64): `pretest:electron` builds only the host's, and a zip that is not built skips by name, it is not counted as a pass. |

The Game Gear kit's own suites, for the same date: unit 129, browser 60, Electron 8 passed and 2 skipped (its `docs/testing.md`). The links in this file were resolved by a script on 2026-12-03 (`dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/tools/check-links.mjs README.md CLAUDE.md docs/*.md`: 38 links, 0 broken).

## Unit suite

```
npm test
```

It runs `node --test src/tests/unit/`, which is every `*.test.mjs` there (49 files). Last lines of the run (the Game Gear kit's build phase, 2026-12-03, after S1):

```
ℹ tests 528
ℹ pass 528
ℹ fail 0
ℹ skipped 0
```

It is slow (about five minutes) because the CLI and itch tests spawn child processes and drive Chromium. If one test file is what you want, run it directly, for example `node --test src/tests/unit/define-kit.test.mjs`. I did not time individual files.

What the unit tests cover, by seam (the test-ledger in the phase folder maps every NES-kit test file to its new home):

- **Shell boundary** (`shell-boundary.test.mjs`, `boot.test.mjs`): a file under `src/shell/` may import only a relative file inside `src/shell/` and `emulator/adapter.mjs` (an allow-list: an unknown bare package such as an emulator's, a `node:` module, a vendored tree, the Node side, a path out of `src/` or a dynamic `import()` all turn it red; it is checked on the real tree and on 13 refused and 6 allowed snippets), only `boot.mjs` touches the real world, and a sync adapter boots in the same tick while an async one is awaited.
- **Inliner** (`inline.test.mjs`, `single-file.test.mjs`, `assets.test.mjs`): the fold across the package boundary, other bare specifiers refused, the asset blocks, byte-identical output through a symlinked `node_modules`.
- **CLI factory** (`cli.test.mjs`, `dev-cli.test.mjs`, `itch-cli.test.mjs`, `itch-own-playwright.test.mjs`, `config-cli.test.mjs`, `vendor.test.mjs`): the fixture bin prints help under its own command name and dispatches real verbs.
- **Kit manifest** (`define-kit.test.mjs`, `load-kit.test.mjs`, `verify-kit.test.mjs`, `package-exports.test.mjs`): every shape check, and that a project depending on the SDK by `file:` can import the boot function, the adapter interface, the build library and the dispatcher factory.
- **Theme and fold contracts** (`theme-contract.test.mjs`: every `--ui-*` property named when missing; `inline.test.mjs`: top-level `await` refused, `import.meta` kept verbatim; `doctor.test.mjs`: the `config-keymap` ok line uses the kit schema's button count).
- **The project rules as text** (`cleanup-guards.test.mjs`, `source-audit.test.mjs`): the delete audit and the scratch audit from `src/tests/lib/source-audit.mjs` run over every file under `src/`, and `source-audit.test.mjs` feeds the scratch audit the shapes it must refuse (the NES port verifier's M3 and M4 among them) and the ones the SDK and kits use. Kits import the same helper ([kit-contract.md](kit-contract.md) section 17).
- **The libraries** behind the commands (config, game folder, doctor, notices, itch zip, Electron app, release, move-aside, icon, png, display, audio, input, storage, loop, fullscreen and the screens).

## The naming check

The neutral-prefix rule has two greps. From the project root, I ran both on 2026-12-02:

```
grep -rniE 'nes-itch|nesitch|jsnes|nes-harness' src/ package.json
grep -rnE '\biNES\b|\bNES\b|\.nes\b' src/
```

Re-run in round 2 (2026-12-02). The first printed only four test files that assert the old names are gone (`cli.test.mjs`, `shell-boundary.test.mjs`, `vendor.test.mjs`, `package-exports.test.mjs`). The second printed only files under `src/tests/`: the NES pad golden `fixtures/nes-pad.mjs`, a comment in `fixtures/console/src/console.mjs`, and unit and browser specs that use the pad or check that a `.nes` file is refused by a `.fix` kit. Neither printed anything under `src/shell/`, `src/build/`, `src/kit/` or `src/tools/` (I confirmed the second grep over exactly those four folders prints nothing). `grep -c jsnes package-lock.json` printed 0.

## Browser suite

```
npm run test:browser
```

`pretest:browser` first builds the fixture console's single file into `<os.tmpdir()>/itch-io-console-kit/fixture-kit/dist/single-file/fixture-demo.html` and checks Chromium exists (`src/tests/browser/lib/build-fixture.mjs`, `check-chromium.mjs`). Then Playwright (`@playwright/test` 1.65.0, Chromium revision 1254, one worker) opens that file from `file://`. The suite never builds. Specs: `audio boot config dev itch keyboard layout runtime screens wiring`.

**Observed (2026-12-02).** Exit 0, `41 passed (1.2m)`; after phase 05 added the two sandboxed-frame tests (`I8-2b` in `itch.spec.mjs`, through `startCrossOrigin({ sandbox })`), `43 passed (33.5s)`. The specs are the ten carried over from the NES kit plus `boot-async.spec.mjs` and `fold.spec.mjs`. `fold.spec` pins the single-file fold in a real Chromium: a native module script with top-level `await` does run, so the refusal is the fold's limit and not the browser's, and `import.meta.url` is the page's address. Waits on a fresh page's first frames carry `LOOP_WAIT_MS` (30 s, `lib/page.mjs`): with the screen locked, Chromium holds the first animation frame back for several seconds, and a default 5 s poll failed a sound page in the NES kit's run.

`lib/page.mjs` imports no `@playwright/test`, on purpose: `itch images` and `itch verify` import it from the kit's Node process, which has the kit's own copy of Playwright, and loading a second copy is refused (`itch-own-playwright.test.mjs` pins it).

Pointing the specs at a kit's own build (so a kit runs the SDK's specs against its ROM): `lib/env.mjs` reads `CONSOLE_KIT_ROOT` (the kit folder), `CONSOLE_KIT_FILE` (its built single file) and `CONSOLE_KIT_SLUG` (the example game's slug, default `fixture-demo`). Scratch and Playwright output go to `os.tmpdir()`, never into the project. No kit runs these specs against its own build yet: the NES kit and the Game Boy kit each have their own specs (their ROMs, pads and shapes), so this path is still **unverified** beyond the fixture.

## Electron suite

```
npm run test:electron
```

`pretest:electron` builds the fixture mac-arm64 zip (about 35 s) and the spec drives a built app with Playwright's `_electron`. **Observed (2026-12-02):** `6 passed, 3 skipped (3.7m)`, nothing failed; the three skips are the zips of other targets and show as skipped by name. In the NES kit, built with all four zips, the same spec gave `9 passed (3.9m)`.

**The locked screen.** In this VM the screen is locked (`CGSSessionScreenIsLocked = Yes`, per the test-writer). Chromium and Electron then deliver no animation frame for about 30 s after a window opens, and Playwright's click waits for two frames before it calls a target stable. That was the earlier `links` flake: the click timed out waiting for stability. The spec now waits for frames to flow first (`animationFramesFlowing`) and leaves the click unchanged, with a 180 s test timeout. The cost is that every Electron launch takes about 30 s here, so the whole suite is about 4 minutes and would be roughly 30 s on an unlocked machine. A slow Electron run in this VM is not a hang. The 30 s per launch matches the per-test times in the log (30.4 s for a launch-and-quit test); a comparison on an unlocked Mac has not been made.

**Scratch Electron runs leave behind.** Under `<os.tmpdir()>/itch-io-console-kit/`: `electron/` and `electron-tests/`, plus `fixture-kit/`, the scratch copy of the fixture kit. Each run's `electron build` moves the previous zip aside into `<tmpdir>/itch-io-console-kit/fixture-kit/tmp/safe-to-delete/`, about 115 MB per run (measured: the disk went 12 GB free before and after, with the NES kit's own builds in between, so the figure is a ceiling, not a fixed cost). Nothing deletes it, because the project's no-delete rule is enforced by `cleanup-guards.test.mjs`. Clear that folder by hand now and then.

## Running a kit's own tests on this package

- Unit tests of a kit: `node --test` over the kit's own `src/tests/unit/`, and one test that calls `verifyKit(kit)` and asserts `[]`.
- Build the kit's single file, then run the SDK's browser specs against it with `CONSOLE_KIT_ROOT`, `CONSOLE_KIT_FILE` and `CONSOLE_KIT_SLUG` set (**unverified** for a second kit: the test-writer's mutation probes ran mutated builds of the fixture's file through `CONSOLE_KIT_FILE`, which shows the file override works).
- The SDK exports its test helpers through `"./tests/*"`, so a kit can `import { copyFixtureKit } from '@codercowboy/console-kit/tests/lib/fixture-kit.mjs'`. **Observed** (phase 05): the Game Boy kit imports `startCrossOrigin` from `@codercowboy/console-kit/tests/browser/lib/cross-origin.mjs` in its browser specs and runs the SDK's `check-chromium.mjs` from `pretest:browser`, and both resolve. `startCrossOrigin({ file, sandbox, gameHeaders })` takes a `sandbox` attribute for the framed page (`''` is the strictest, `null` writes none) and extra response headers for the game page; `cross-origin-helper.test.mjs` covers it over plain HTTP and the two `I8-2b` browser tests use it.
- The scratch and delete rules: run `scratchAudit` and `deleteAudit` from `@codercowboy/console-kit/tests/lib/source-audit.mjs` over the kit's own `src/`, `scripts/` and `bin/` ([kit-contract.md](kit-contract.md) section 17). **Observed** (2026-12-03): the Game Gear kit's `scratch-rule.test.mjs` does, and it goes red on the NES port verifier's M3 and M4 mutations in a scratch copy.
- A test that builds or runs the CLI should copy the kit to `os.tmpdir()` and link the SDK into its `node_modules` (what `copyFixtureKit` does), so the repo never collects `dist/` or `tmp/` output.
- Tests that boot Chromium need Playwright's Chromium in the cache (`~/Library/Caches/ms-playwright/chromium-1254` on this Mac). The doctor's `playwright-chromium` check says whether it is there.

## Scratch and disk

Test scratch lives under `<os.tmpdir()>/itch-io-console-kit/` (`fixture-kits/`, `fixture-kit/`, `browser-tests/`, and a folder per tool or test file). The folder is named after the project folder by `scratchRoot` in `src/build/scratch-root.mjs` (a kit running its own tools gets its own name), and a copy of a kit made under the temp dir shares the scratch root of the folder it lives in. Nothing deletes a folder it was not given. Check `df -g /` before a full run, the VM has limited headroom (`df -g /` showed 12 GB available at the end of the 2026-12-02 runs, and desktop-app builds are the big consumers).
