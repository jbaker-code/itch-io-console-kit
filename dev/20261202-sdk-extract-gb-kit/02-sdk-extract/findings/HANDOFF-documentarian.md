# HANDOFF - documentarian (2026-12-02)

## TLDR

Six documents are on disk at the project root: `README.md`, `CLAUDE.md`, `docs/kit-contract.md`, `docs/source-layout.md`, `docs/technical.md`, `docs/testing.md`. Every command and shape in them was run against the fixture kit or read from the code, and each doc says which. The unit suite is green (493/493). The browser suite was not green when I ran it (test-writer was mid-edit), the Electron suite I did not run. Nothing under `src/` was touched, no git, no `rm`.

## What I ran (all on 2026-12-02, Node 26.13.0, npm 11.20.0)

Scratch copy of `src/tests/fixtures/console` under `os.tmpdir()` with `node_modules/@codercowboy/console-kit` symlinked to the repo (what `src/tests/lib/fixture-kit.mjs` does):

- `node bin/fixture-itch --help` exit 0; `node bin/fixture-itch nope` exit 2 with `fixture-itch: unknown suite 'nope' (try fixture-itch --help)`.
- `doctor` -> `29 ok, 0 warnings, 0 errors. All clear.`; `doctor list`, `<suite> --help` for all nine suites, `config get display.aspect` (3:2), `config schema`, `rom info`, `rom info --json`, `rom check` (`ran 240 frames with no emulator error`), `vendor update` (refuses politely, `kit.vendor is null`).
- `build single` twice: `wrote dist/single-file/fixture-demo.html (285811 bytes, 21 modules, ROM game.fix)`, sha256 `20179b22aa25b7421cc0af2aaa53b5139c8af9abb954dcf5a20a9d5b806e8671` both times; `build check` -> `fresh`.
- `itch zip`: zip holds `index.html README.txt LICENSE.txt NOTICE.txt NOTICE.console-kit.txt LICENSE.fakecore.txt OFL.txt privacy-policy.txt`.
- Patched the scratch manifest with `shell.assets` (the fixture's `.bin` and `-glue.js`) and rebuilt: blocks appear after the ROM block and before the module script; `build check` still fresh.
- `npm install` of a scratch project with `file:<repo>` -> symlink; imported the barrel (20 names), `shell/boot.mjs`, `emulator/adapter.mjs`, `build/single-file.mjs`, `tools/dispatcher.mjs`. `@codercowboy/console-kit/src/index.mjs` and `.../itch/frame.html` -> `ERR_PACKAGE_PATH_NOT_EXPORTED`.
- `foldModules` from that scratch project: other bare specifier refused with the documented text, unknown SDK subpath refused, dynamic `import()` refused.
- `npm test` -> 493 tests, 493 pass, 0 fail, 0 skipped, 294 s (log `tmp/documentarian-r1/npm-test.log`).
- `npm run test:browser` -> 37 tests: 24 passed, 7 failed, 6 did not run, exit 1, NOT green. Failures: `config.spec` `display.aspect "4:3"` (NES leftover, fixture aspects are 3:2 and 16:9; the other 6 in that file did not run), `dev.spec` both tests, `itch.spec` I8-3, and three `layout.spec` viewport cases that failed with "Test not found in the worker process" (the spec was edited mid-run). Log `tmp/documentarian-r1/browser.log`. The test-writer was editing at the time, so some of this may already be fixed.
- Both naming greps from build-plan 5.3 (output summarised in `docs/testing.md`); `grep -c jsnes package-lock.json` -> 0.

## Where the artifact disagreed with the plan or the builder's notes

1. **Top-level `await` is accepted by the fold and emits broken code.** Plan and D17 say "unsupported". `foldModules` on a module with `await 1;` returns code with no error; `new Function(code)` throws "await is only valid in async functions". The inliner header does say it is unsupported, but the build does not refuse it. A wasm kit will hit this as a blank page with a SyntaxError. Suggested: make the fold refuse a top-level `await` with an `InlineError`. Documented as it behaves.
2. **`import.meta` is not refused.** Plan section 2.6 listed it among the refused forms. `export const a = import.meta.url;` folded without error. The `inline.mjs` header list also does not name it. I did not run the result in a browser. Documented as "folded without complaint, untested".
3. **`doctor` `config-keymap` says "all eight buttons"** (`src/build/doctor.mjs:356`) for the seven-button fixture. A console fact left in SDK prose; should use `kit.schema.BUTTONS.length`.
4. **The plan said the kit supplies its own `dev-boot` entry.** The code has the SDK's `/__console-kit/dev-boot.mjs` which imports `kit.shell.entry`, so a kit supplies nothing extra for `dev serve`. The contract doc follows the code.
5. **`createAdapter` is called with no arguments on the Node side** (doctor, `rom check`, `itch verify`, `verifyKit`). Only the page passes `{ assets }`. A wasm kit must read its `.wasm` from disk for Node and from `assets` in the page. Documented in kit-contract section 6. The Node wasm path is unverified (no such adapter exists yet).
6. `itch-zip` shells out to system `zip` and `unzip` with no Node fallback (header says so). Documented in technical.md; not tested by me without `zip`.

## Not verified (marked in the docs)

- Electron suite (not run). The builder's 5 pass / 3 skipped / 1 fail (`links`) is quoted as hearsay.
- `dev serve` by hand, `itch images` (needs Chromium), `vendor update` with a real spec (SDK unit tests cover it), running the SDK browser specs against a second kit via `CONSOLE_KIT_ROOT` / `CONSOLE_KIT_FILE`, importing `@codercowboy/console-kit/tests/lib/fixture-kit.mjs` from a scratch project.
- That the about screen shows the `sdk` licence entry in a real browser (read from `shell-texts.mjs`, the zip file I did see).

## For the next phases

- The docs quote `SDK_REQUIRED_KEYS`, `SCHEMA_EXPORTS` and `ROM_EXPORTS` by value. If the builder changes them, update `docs/kit-contract.md` sections 2 and 3.
- `docs/testing.md` needs its browser and Electron lines refreshed once the test-writer's suites are green. Re-run `npm run test:browser` and `npm run test:electron` and replace the status table.
- The documentation standard also wants `docs/alternatives.md` (always required) and a `docs/user-guide.md`/`docs/INSTALL.md` for non-trivial projects. The task list did not include them and I did not write them. For an SDK whose only readers are kit authors the contract doc plays the user-guide role. Say if you want an alternatives page.
- Voice: first person in the README and the caveat/credit parts, plain third person in the reference docs. I scanned for em-dashes (none), semicolons and the antipattern phrases. Paragraphs are one unwrapped line each.

## Tool feedback

The Bash tool moves long foreground commands to the background, which was fine, but `sleep` is blocked and Monitor `until` loops are the only wait. The first Monitor attempts expired at 10 minutes while two suites competed for the CPU, so I ran the unit and browser suites at the same time and both were slower than the builder's numbers.

## Round 2 (2026-12-02)

### TLDR

Refreshed `docs/testing.md` (browser green 41/41 run by me; Electron and unit quoted from the test-writer, not run by me because the verifier had the machine; locked-screen behaviour and Electron scratch documented), updated the fold text in `README.md` and `docs/technical.md` (top-level `await` refused, `import.meta` supported with `url` being the page), wrote `docs/alternatives.md`, bumped `CLAUDE.md` to "D1 to D23", added the alternatives link to the README docs list. No doc said "eight" buttons; nothing to fix there. Nothing under `src/` touched.

### What I ran

- `npm run test:browser` -> `41 passed (1.2m)`, exit 0, 78 s wall. Log `tmp/documentarian-r2/browser.log`.
- `foldModules` on a scratch module starting `await 1;` -> `InlineError: src/a.mjs:1: top-level await is not supported in the single file ...`. On a module exporting `import.meta.url` -> folds, output still contains `import.meta`. (The browser-side meaning of `import.meta.url` is from deviation D21 / `fold.spec`, which the green browser run exercises; I did not read the spec output separately.)
- Fixture kit copy via `copyFixtureKit`: `doctor` prints `ok ✓ config-keymap all 7 buttons ...`, `29 ok, 0 warnings, 0 errors`.
- README "Try it" block, run line by line in a scratch copy under `<tmpdir>/console-kit/r2-readme/`: `--help`, `doctor`, `build single`, `build check`, `itch zip`, `rom check` all exit 0, same output as documented; built file sha256 `20179b22...e8671`, unchanged.
- The two naming greps and `grep -c jsnes package-lock.json` (0); the NES-word grep over `src/shell src/build src/kit src/tools` prints nothing.
- WebFetch of emulatorjs.org, github.com/libretro/RetroArch, github.com/richardtallent/vite-plugin-singlefile, itch.io/docs/creators/html5 for `docs/alternatives.md`.

### Not run / caveats

- `npm test` and `npm run test:electron` not run by me (told not to). The unit row says so and gives no current count; the Electron row quotes `6 passed, 3 skipped (3.9m)` from the test-writer. The 30 s first-frame delay and the 115 MB per-run zip are the test-writer's figures, not mine.
- `docs/alternatives.md`: EmulatorJS's page did not state consoles or licence, so the doc says so. No communities section (nothing I could confirm). The em-dash in the "— Coder Cowboy" sign-off follows the spec. The design-choice section comes from `dev/20261202-initial-version/plan.md`.
- `docs/kit-contract.md` and `docs/source-layout.md` were not changed; neither describes the fold's refusals or the doctor's button count.
- Leftover scratch in `<tmpdir>/console-kit/` (fixture-kit-*, r2-readme) was not cleared; no `rm` allowed.
