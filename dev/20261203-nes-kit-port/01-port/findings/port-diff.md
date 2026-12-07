# Port diff: the real NES kit against the rewired copy

Paths are relative to the SDK project root unless they start with `../itch-io-nes-kit/`. "The kit" is `../itch-io-nes-kit`, "the copy" is `tmp/nes-kit-copy`.

## Before the port (2026-12-03)

The kit had not changed since phase 01 took its copy: `node dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline/tools/manifest.mjs ../itch-io-nes-kit <out>` gave a 1095-line manifest byte-identical to `dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline/findings/nes-kit-original-manifest.txt` (saved as `nes-kit-before-port-manifest.txt`). So every difference below is the rewire, and nothing went to `questions.md`.

`diff -rq ../itch-io-nes-kit tmp/nes-kit-copy -x node_modules -x tmp -x dev -x dist -x .git -x .claude` gave 123 lines (`diff-before.txt`): 80 only in the kit, 6 only in the copy, 37 files that differ.

## The plan of moves (written before anything moved)

`tools/port.mjs` (this phase) does it, dry run first: `node dev/20261203-nes-kit-port/01-port/tools/port.mjs --kit ../itch-io-nes-kit --copy tmp/nes-kit-copy --aside tmp/safe-to-delete/port-removed --replaced tmp/safe-to-delete/port-replaced --keep releases,.DS_Store`. The dry run's output is `port-plan.txt`: 78 MOVE, 6 NEW, 37 COPY.

- **78 MOVE**: every entry only in the kit, except two, goes whole to the kit's `tmp/safe-to-delete/port-removed/<same relative path>`. They hold 172 files (`port-moved-files.txt`). With the old bash `bin/nes-itch` (a COPY below, its old bytes kept in `port-replaced/`) that is the 173 files phase 03 removed from the copy.
- **2 kept in place**: `releases/` (the 1.0.0 release snapshot: the copy never had it, phase 01 left it out on purpose, and `release snapshot` still exists as a verb) and `.DS_Store` (Finder's, git-ignored).
- **6 NEW**: `src/kit.mjs`, `src/console.mjs`, `src/shell/entry.mjs`, `src/tests/fixtures/jsnes-boot/`, `src/tests/unit/kit.test.mjs`, `src/tests/unit/kit-build.test.mjs`.
- **37 COPY**: the copy's bytes over the kit's file (the docs, `bin/nes-itch`, `package.json` and lock, `rom.mjs`, the theme, the browser and Electron specs and their `lib/`, seven unit tests). Each old file is saved first to `tmp/safe-to-delete/port-replaced/<same relative path>`, so nothing is lost even outside git.
- Not copied: the copy's `node_modules/`, `tmp/`, `dist/`. The kit's `dist/` is rebuilt in place, old zips moved aside first.

Then the leftovers: the SDK dependency path, the docs, the test helpers and the scratch paths (sections below, filled in as they land).

## The port as applied

`port.mjs ... --apply` printed `applied: 78 move, 6 new, 37 copy` (exit 0). Straight after it, the same `diff -rq` gave two lines: `.DS_Store` and `releases`, the two kept on purpose. In the kit's `tmp/safe-to-delete/`: `port-removed/` 172 files, `port-replaced/` 37 files (the kit's old bytes of every COPY target, the bash `bin/nes-itch` among them). No `rm` was used: `port.mjs` renames and copies only.

## The leftovers, and the diff they leave (after everything, 2026-12-03)

`diff -rq ../itch-io-nes-kit tmp/nes-kit-copy -x node_modules -x tmp -x dev -x dist -x .git -x .claude` now gives 30 lines (`diff-after.txt`). Every one, explained:

| Line | Why |
| --- | --- |
| `Only in ../itch-io-nes-kit: .DS_Store`, `Only in ../itch-io-nes-kit: releases` | kit-only, kept in place (see the plan above) |
| `package.json` | the SDK dependency is `file:../itch-io-console-kit` (the copy had `file:../..`), the two tooling links are back to `file:../../tpm-workspace/claude-tpm-current` and `file:../../jason-code` (the copy's paths were four levels up, right only from `tmp/nes-kit-copy`), and `pretest:browser` runs the SDK's `check-chromium.mjs` from `node_modules/@codercowboy/console-kit/src/tests/browser/lib/` |
| `package-lock.json` | the kit's own original lock plus the SDK link, made by `npm install` from the kit's old lock. The copy's lock, run through `npm install` here first, kept a stale `"../.."` entry (the copy's SDK path, which from this folder means `/Volumes/My Shared Files/claude`); it is in `tmp/safe-to-delete/port-lock/package-lock.from-copy.json`. The final lock differs from the kit's pre-port lock only in the root entry's dependencies and the two new `../itch-io-console-kit` / `node_modules/@codercowboy/console-kit` entries |
| `Only in tmp/nes-kit-copy/src/tests: lib`, `Only in tmp/nes-kit-copy/src/tests/browser/lib: check-chromium.mjs`, `... cross-origin.mjs` | leftover 3: byte copies (png-decode, check-chromium) or an older copy (cross-origin, which the SDK has since grown `sandbox` and `gameHeaders` options on, with the old behaviour as the default) of SDK test helpers. The kit imports them from `@codercowboy/console-kit/tests/...` now; the kit's copies are in `tmp/safe-to-delete/port-helpers/` |
| `src/tests/unit/rom-check.test.mjs`, `src/tests/browser/itch.spec.mjs` | leftover 3 (the two imports above) and, for rom-check, leftover 4 |
| `src/tests/unit/cli.test.mjs`, `config-cli.test.mjs`, `game-folder.test.mjs`, `kit-build.test.mjs`, `vendor.test.mjs`, `src/tests/browser/lib/env.mjs`, `dev.spec.mjs`, `playwright.config.mjs` (both), `src/tests/electron/electron.spec.mjs` | leftover 4, the scratch rule (`inventory.md`) |
| `src/tests/unit/kit.test.mjs` | the dependency test now pins `file:../itch-io-console-kit` and checks the link resolves to that sibling folder; a new test fails when a test helper is a byte copy of the SDK's (seen red with `png-decode.mjs` put back, green without) |
| `src/kit.mjs` | a comment named `test/kit.test.mjs`, a path that never existed; now `src/tests/unit/kit.test.mjs` |
| `CLAUDE.md`, `README.md`, `docs/source-layout.md`, `docs/technical.md`, `docs/prd.md`, `docs/licensing.md`, `docs/publishing.md`, `docs/delivery-plan.md`, `src/tests/browser/TESTS.md` | leftover 2 and the doc pass: the copy's wording ("this copy", `file:../..`, links that were right only from inside the SDK project) is gone, the SDK is linked as `../itch-io-console-kit/`, paths to files the SDK now owns say so, the counts are the ones measured here, and `CLAUDE.md` states the scratch rule |

Nothing else differs: the other 7 of the 8 source files, the vendored jsnes tree, `bin/nes-itch`, `example/`, `game/`, the other specs and the fixtures are byte-identical to the copy.

## Doc paths that still do not exist in the kit

`check-links.mjs` finds 69 relative links in `README.md CLAUDE.md docs/*.md game/README.md src/tests/browser/TESTS.md`, 0 broken. A scan of every backticked path in the same files (outside the history doc `delivery-plan.md`) against the kit, then against the SDK, leaves these that are in neither, all on purpose: run-time outputs the README describes (`tmp/safe-to-delete/electron/`, `tmp/safe-to-delete/icon/`, `tmp/shots/`, `tmp/builds/`), the user's own `game/build-config.json`, paths inside jsnes's upstream repository in `emulators.md` and `prd.md` (`src/mappers/`, `src/index.js`, `dist/jsnes.js`, `src/browser/`, `src/ppu/...`), the squares-nes project's `docs/toolchain.md`, things the PRD says are not made (`dist/web/`, `docs/INSTALL.md`), and history rows in the PRD's decisions log (`src/tools/nes-itch.js`, `src/itch/listing.md`, each superseded by a later row). Every other path is in the kit or is named as the SDK's.
