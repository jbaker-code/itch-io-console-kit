# Inventory, 02-kits-scratch

Kit: `../itch-io-gb-kit`. Old paths were `<tmpdir>/console-kit/...`; new paths are `<tmpdir>/itch-io-gb-kit/...` via `scratchRoot(ROOT)` / `scratchDir(ROOT, ...)` from `@codercowboy/console-kit/build/scratch-root.mjs`.

| File | What it makes | Old | New |
|------|---------------|-----|-----|
| src/tests/unit/cli.test.mjs | per-test shim folders | console-kit/gb-cli/ | itch-io-gb-kit/gb-cli/ |
| src/tests/unit/rom-check.test.mjs | BASE for game folders | console-kit/gb-rom-check/ | itch-io-gb-kit/gb-rom-check/ |
| src/tests/unit/package.test.mjs | BASE (mkdtemp inside) | console-kit/gb-package/ | itch-io-gb-kit/gb-package/ |
| src/tests/unit/config-cli.test.mjs | per-test folders | console-kit/gb-config-cli/ | itch-io-gb-kit/gb-config-cli/ |
| src/tests/unit/game-folder.test.mjs | per-test folders | console-kit/gb-game-folder/ | itch-io-gb-kit/gb-game-folder/ |
| src/tests/browser/lib/env.mjs | run-<pid> scratch for specs | console-kit/t2-04/run-<pid> | itch-io-gb-kit/t2-04/run-<pid> |
| src/tests/browser/dev.spec.mjs | dev-<pid> | console-kit/browser-tests/dev-<pid> | itch-io-gb-kit/browser-tests/dev-<pid> (cleanup guard now compares against realpath of tmpdir) |
| src/tests/browser/playwright.config.mjs | outputDir | console-kit/t2-04/test-results | itch-io-gb-kit/t2-04/test-results |
| src/tests/electron/playwright.config.mjs | outputDir | console-kit/electron-tests/test-results | itch-io-gb-kit/electron-tests/test-results |
| src/tests/electron/electron.spec.mjs | mkdtemp app folders | <tmpdir>/console-kit-electron-<name>-XXXX (loose in tmpdir) | itch-io-gb-kit/electron-tests/<name>-XXXX |
| header comments in badrom.spec.mjs, itch-package.spec.mjs | comments | console-kit/t2-04 | itch-io-gb-kit/t2-04 |

Not scratch paths (left as is): `src/tests/unit/schema.test.mjs:92` uses `cwd: os.tmpdir()` for a spawned process, writes nothing; the cleanup guards `startsWith(os.tmpdir()...)` in the unit tests (they only gate removal of the run's own folders); `scripts/` and `bin/` have no tmpdir use.

SDK: `src/tests/unit/itch-own-playwright.test.mjs` now hoists the `own-playwright-<pid>` folder as `OUT` and removes it in `after()`, with the `os.tmpdir()` check on the same line (`cleanup-guards.test.mjs` accepts it).

Docs: GB `CLAUDE.md` (Scratch line), `docs/source-layout.md` rule 7, `docs/testing.md` (scratch line, Electron spec), `docs/technical.md` (line 110).
