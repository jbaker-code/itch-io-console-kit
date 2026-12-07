# HANDOFF, 02-kits-scratch, builder r1

Landed: the Game Boy kit's tests and Playwright configs now take scratch from the SDK's `scratchRoot(ROOT)` / `scratchDir(ROOT, ...)`, so it lands under `<tmpdir>/itch-io-gb-kit/` (nothing under `<tmpdir>/console-kit/` any more). The SDK leak is fixed: `src/tests/unit/itch-own-playwright.test.mjs` removes its `own-playwright-<pid>` folder in `after()`, with the `os.tmpdir()` check on the line. Table of every change: `findings/inventory.md`. No scripts or bin file in the GB kit made scratch.

Results:
- GB `npm test`: 150 pass, 0 fail, before and after.
- GB `npm run test:browser`: baseline not taken before editing (my slip; `docs/testing.md` records 54 passed). After: 54 passed (1.5m). One earlier run had 53 passed, 1 failed (`dev.spec.mjs` dev shots, "Unable to capture screenshot", a Chromium flake); the spec passed alone and the full suite passed on the rerun.
- SDK `npm test`: 520 pass, 0 fail (includes `cleanup-guards.test.mjs`). The six old `own-playwright-*` folders under `$TMPDIR/itch-io-console-kit/` are from earlier runs; no new one appeared after two runs.
- Temp dir: GB scratch under `$TMPDIR/itch-io-gb-kit/`; no new `console-kit*` entry from these runs (old `$TMPDIR/console-kit/` and `console-kit-shot.png` predate them, Jason can clear them).
- Docs updated: GB `CLAUDE.md`, `docs/source-layout.md`, `docs/testing.md`, `docs/technical.md`, header comments. The SDK `docs/testing.md` does not describe the own-playwright folder, so no change there.

Unverified: Electron paths changed (`src/tests/electron/playwright.config.mjs`, `electron.spec.mjs` now mkdtemps inside `scratchDir(ROOT, 'electron-tests')` instead of loose `console-kit-electron-*` in the temp dir) and were not run. Settle with `npm run test:electron` in `../itch-io-gb-kit`. The GB Electron mkdtemp prefix is now `<name>-` rather than `console-kit-electron-<name>-`.
