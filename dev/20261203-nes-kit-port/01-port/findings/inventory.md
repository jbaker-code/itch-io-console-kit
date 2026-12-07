# Scratch-path inventory, the real NES kit (2026-12-03)

The rule (Jason's prefs B3, the SDK's `CLAUDE.md`): every scratch folder comes from `scratchRoot(<kit root>)` or `scratchDir(<kit root>, ...)` in `@codercowboy/console-kit/build/scratch-root.mjs`, so it lands under `<os.tmpdir()>/itch-io-nes-kit/`. Paths below are relative to `../itch-io-nes-kit`.

## What changed

| File | Before (the copy) | After |
| --- | --- | --- |
| `src/tests/unit/cli.test.mjs` | `<tmpdir>/nes-harness/t1-01/` | `scratchDir(ROOT, 't1-01')` |
| `src/tests/unit/config-cli.test.mjs` | `<tmpdir>/nes-harness/t1-02/` | `scratchDir(ROOT, 't1-02')` |
| `src/tests/unit/game-folder.test.mjs` | `<tmpdir>/nes-harness/t1-02/` | `scratchDir(ROOT, 't1-02')` |
| `src/tests/unit/rom-check.test.mjs` | `<tmpdir>/nes-harness/t1-03/` | `scratchDir(ROOT, 't1-03')` |
| `src/tests/unit/vendor.test.mjs` | `<tmpdir>/nes-harness/t1-03/` | `scratchDir(ROOT, 't1-03')` |
| `src/tests/unit/kit-build.test.mjs` | `<tmpdir>/nes-harness/kit-build/` | `scratchDir(ROOT, 'kit-build')` |
| `src/tests/browser/lib/env.mjs` | `<realpath tmpdir>/console-kit/t2-04/run-<pid>/` | `scratchRoot(KIT_ROOT)/t2-04/run-<pid>/`, `KIT_ROOT` from `import.meta.dirname` so a `CONSOLE_KIT_ROOT` override does not rename it |
| `src/tests/browser/playwright.config.mjs` | `<realpath tmpdir>/console-kit/t2-04/test-results/` | `scratchRoot(<kit root>)/t2-04/test-results/` |
| `src/tests/browser/dev.spec.mjs` | `<tmpdir>/console-kit/browser-tests/dev-<pid>/` | `scratchRoot(<kit root>)/browser-tests/dev-<pid>/` |
| `src/tests/electron/playwright.config.mjs` | `<realpath tmpdir>/console-kit/electron-tests/test-results/` | `scratchRoot(<kit root>)/electron-tests/test-results/` |
| `src/tests/electron/electron.spec.mjs` | `mkdtemp(<realpath tmpdir>/console-kit-electron-<name>-)` straight in the temp dir | `mkdtemp(scratchDir(<kit root>, 'electron-tests')/<name>-)` |

The cleanup guards in the six unit files compared `path.resolve(os.tmpdir())`, which on macOS is `/var/folders/...` while `scratchRoot` returns the realpath `/private/var/folders/...`. Left as it was, every guard would have been false and no run folder removed. They now compare against `fs.realpathSync(os.tmpdir())`, the same as `env.mjs`, `dev.spec.mjs` and `electron.spec.mjs` already did. After the unit run the `t1-0x` and `kit-build` folders were empty, which shows the guards fire. The Game Boy kit has the same mismatch in `cli.test.mjs`, `config-cli.test.mjs` and `game-folder.test.mjs` (`path.resolve(os.tmpdir())` against a `scratchDir` path), and its run folders are left behind: on 2026-12-03 `$TMPDIR/itch-io-gb-kit/gb-cli/` held two `shim-*` folders and `gb-config-cli/` five (`bad-*`, `clock-*`, `docs-*`, `empty-*`, `game-dmg-*`) from an earlier GB run (`gb-game-folder/` was empty, so that file may differ; not traced). Not fixed here (outside this round's write boundary): it is the same one-word change, `path.resolve(os.tmpdir())` to `fs.realpathSync(os.tmpdir())`.

`bin/nes-itch` makes no scratch. There is no `scripts/` folder. `backup.sh` writes a tarball to `../` by design (Jason's backup script, not scratch). The SDK's own tools (build, itch, Electron, rom check, vendor, dev shots) already take their scratch from `scratchDir(kit.root, ...)`: their folders showed up under `<tmpdir>/itch-io-nes-kit/` (`electron`, `itch-zip`, `itch-images`, `itch-verify`, `rom-check`, `vendor`, `dev-shots`).

## The grep, every hit

`grep -rnE "os\.tmpdir\(\)|'console-kit'" src bin scripts` in the kit after the change (`scripts` does not exist; `src/vendor/` has no hit):

| Hit | What it is |
| --- | --- |
| `src/tests/unit/kit-build.test.mjs:7` | comment (the scratch path) |
| `src/tests/unit/kit-build.test.mjs:26` | cleanup guard (realpath of the temp dir) |
| `src/tests/unit/cli.test.mjs:6` | comment |
| `src/tests/unit/cli.test.mjs:35` | comment |
| `src/tests/unit/cli.test.mjs:38` | cleanup guard |
| `src/tests/unit/vendor.test.mjs:6` | comment (what the test does) |
| `src/tests/unit/vendor.test.mjs:11` | comment |
| `src/tests/unit/vendor.test.mjs:30` | cleanup guard |
| `src/tests/unit/config-cli.test.mjs:28` | comment |
| `src/tests/unit/config-cli.test.mjs:31` | cleanup guard |
| `src/tests/unit/rom-check.test.mjs:10` | comment |
| `src/tests/unit/rom-check.test.mjs:31` | cleanup guard |
| `src/tests/unit/rom-check.test.mjs:198` | comment (why the mini project lives in scratch) |
| `src/tests/unit/game-folder.test.mjs:6` | comment |
| `src/tests/unit/game-folder.test.mjs:22` | comment |
| `src/tests/unit/game-folder.test.mjs:25` | cleanup guard |
| `src/tests/browser/playwright.config.mjs:6` | comment |
| `src/tests/browser/dev.spec.mjs:10` | comment |
| `src/tests/browser/dev.spec.mjs:28` | cleanup guard |
| `src/tests/browser/lib/env.mjs:7` | comment |
| `src/tests/browser/lib/env.mjs:36` | cleanup guard |
| `src/tests/electron/playwright.config.mjs:6` | comment |
| `src/tests/electron/electron.spec.mjs:62` | `TMP`, the realpath used by the cleanup guard in `afterAll` |
| `src/tests/electron/electron.spec.mjs:64` | comment |

No hit makes a scratch path. A wider grep (`tmpdir|nes-harness|console-kit-`) adds only the page's DOM ids (`#console-kit-screen`, `#console-kit-start`, `console-kit-stage`, ...) in the browser specs, which are the SDK's neutral names, not paths.

## The temp dir after the runs

Listings of `$TMPDIR` were taken before the unit, browser and Electron runs (`ls -1a`) and compared after each. No `console-kit*`, `nes-harness*` or `nes-*` entry appeared. The existing `$TMPDIR/console-kit/` folder was last changed at 10:34, before this round started (11:30), and `find $TMPDIR/console-kit -newer <marker>` found nothing. Everything the kit made is under `$TMPDIR/itch-io-nes-kit/`: `t1-01 t1-02 t1-03 kit-build t2-04 browser-tests electron-tests electron asar itch-zip itch-images itch-verify rom-check vendor dev-shots` (`asar` is where the SDK's zip check reads `app.asar`), all empty after the runs except Playwright's `test-results` folders (left for the OS on purpose, as before).

What did change at the top of `$TMPDIR` was Playwright's own `playwright_chromiumdev_profile-*` and `playwright-artifacts-*` folders (Chromium's profile and Playwright's artifacts, which Playwright puts in `os.tmpdir()` itself and removes on a clean close; about 495 of them were already there from earlier work) and `pixel-rts-run-*` folders from another project running on the same VM. Neither is this kit's scratch, and the kit has no setting for Playwright's own folders short of changing `TMPDIR` for the whole run.
