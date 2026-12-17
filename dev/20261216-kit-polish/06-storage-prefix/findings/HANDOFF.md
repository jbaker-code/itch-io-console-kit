# Bug-fixer r1 handoff: 06-storage-prefix

Removed the dead `shell.storagePrefix` config key. The prefix is manifest-only (`kit.shell.storagePrefix`, validated in `define-kit.mjs`, untouched).

Files: `src/build/base-schema.mjs` (row, `vPrefix`, header), `src/build/kit-config-defaults.json`, `src/tests/unit/kit-config.test.mjs`, `docs/kit-contract.md` (section 9 and 19), `docs/source-layout.md`.

Nothing in `src/` reads `config.shell.storagePrefix`. Suites: unit, browser 43 pass, electron 6 pass + 3 skipped (cross-platform zips, as baseline).
