# Scratch path inventory (before and after)

Helper: `src/build/scratch-root.mjs`, `scratchRoot(projectRoot, { tmp? })` and `scratchDir(projectRoot, ...parts)`. For this project the root is `<realpath tmpdir>/itch-io-console-kit/`.

| File | What it makes | Old path | New path |
|---|---|---|---|
| src/tools/rom/rom-router.mjs | PNG scratch | `<tmp>/console-kit-rom-check-XXXX` | `<root>/rom-check/run-XXXX` |
| src/tools/itch/itch-router.mjs | images scratch | `<tmp>/console-kit-itch-images-XXXX` | `<root>/itch-images/run-XXXX` |
| src/tools/dev/dev-router.mjs | shots page | `<tmp>/console-kit/dev-shots/run-X` | `<root>/dev-shots/run-X` |
| src/tools/vendor/vendor-router.mjs | vendor stage | `<tmp>/console-kit-vendor-XXXX` | `<root>/vendor/run-XXXX` |
| src/build/itch-zip.mjs | zip stage | `<tmp>/console-kit-itch-zip-XXXX` | `<root>/itch-zip/run-XXXX` |
| src/build/itch-verify.mjs | extract scratch | `<tmp>/console-kit-itch-verify-XXXX` | `<root>/itch-verify/run-XXXX` |
| src/build/version-check.mjs | asar scratch | `<tmp>/console-kit-vcheck-XXXX` | `<root>/version-check/run-XXXX` |
| src/build/electron-package.mjs | electron run folder (createRun, openRun), asar inspect | `<tmp>/console-kit/electron/run-...`, `<tmp>/console-kit-asar-XXXX` | `<root>/electron/run-...` (createRun and openRun now take `root`), `<root>/asar/run-XXXX` |
| src/tests/lib/fixture-kit.mjs | fixture kit copies | `<tmp>/console-kit/fixture-kit-XXXX` | `<root>/fixture-kits/fixture-kit-XXXX` |
| src/tests/browser/lib/env.mjs, build-fixture.mjs, playwright.config.mjs; src/tests/electron/{electron.spec,playwright.config,lib/build-fixture-zips}.mjs | fixture-kit, browser-tests, electron-tests | `<tmp>/console-kit/...`, `<tmp>/console-kit-electron-<name>-XXXX` | `<root>/...`, `<root>/electron-tests/<name>-XXXX` |
| about 25 files in src/tests/unit | per-test scratch (t1-02, t2-01, ... , own-playwright-PID, vendor-test, package-exports) | `<tmp>/console-kit/<sub>` | `<root>/<sub>` |
| src/tests/unit/load-kit.test.mjs | mkdtemp | `<tmp>/console-kit-load-XXXX` | `<root>/load-kit/run-XXXX` |

Not scratch paths, left alone: `src/build/move-aside.mjs:42` (never-list), `src/tools/build/build-router.mjs:73` (`pkgFree(os.tmpdir())`, a free-disk probe), `src/build/doctor.mjs:652` (free-disk probe on the temp dir), every `realpathSync(os.tmpdir()) + path.sep` cleanup guard (still correct for the deeper path, checked by cleanup-guards.test.mjs), comments.

Rule for a project that lives under the temp dir (a test's copy of a kit): its scratch root is the top folder it lives in, so tool runs against `fixture-kits/fixture-kit-XXXX` land in `itch-io-console-kit/` too.
