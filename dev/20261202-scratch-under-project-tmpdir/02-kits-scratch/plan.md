# Plan — 02-kits-scratch

> Structure only. The charter (posture / definition of done) lives in the separate `charter-builder.md` the spawn-prompt names, never in this file.

## Scope / motivation

Jason's rule (jbc-prefs B3): test and build scratch lives in a folder named after the project's folder, under the OS temp dir. Phase 01 of this epic did it for the SDK (`itch-io-console-kit`): every scratch path goes through `scratchRoot(projectRoot)` / `scratchDir(projectRoot, ...parts)` in `src/build/scratch-root.mjs`, which kits can import as `@codercowboy/console-kit/build/scratch-root.mjs` (the `./build/*` export). The SDK's own tools already pass `kit.root`, so the kits get the right folder from SDK tools. What is left is the kits' own code: their tests, scripts and Playwright configs still build paths from `os.tmpdir()` directly, mostly `<tmpdir>/console-kit/...` (for example `src/tests/browser/lib/env.mjs` line 23 in the GB kit). One kit in this phase: `../itch-io-gb-kit` (the Game Boy kit, sibling folder of this project), whose scratch should land under `<tmpdir>/itch-io-gb-kit/`. The NES kit is out of scope: `tmp/nes-kit-copy` is about to be ported back into the real NES kit by a separate train, which applies the rule there itself. Do not touch `tmp/nes-kit-copy` or `../itch-io-nes-kit`.

Second item, in the SDK itself (punchlist #3.7): `src/tests/unit/itch-own-playwright.test.mjs` passes an `--out` folder `own-playwright-<pid>` under `<tmpdir>/itch-io-console-kit/` and never removes it, so those folders pile up. Its header claims cleanup. Make it remove its own folder after the test, in the form `src/tests/unit/cleanup-guards.test.mjs` accepts (a per-pid or mkdtemp folder, with the `os.tmpdir()` check on the same line).

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| No test, script, tool or Playwright config in the GB kit makes scratch directly in the OS temp dir or under `<tmpdir>/console-kit/` | the changed files in the GB kit | `grep -rnE "tmpdir\(\)\|TMPDIR\|'console-kit'" src scripts bin` in the kit (excluding `node_modules`, `tmp`, `dev`, vendored emulator code) reviewed line by line; every hit either goes through `scratchRoot`/`scratchDir` or is not a scratch path (a cleanup guard, a comment) and is listed as such in `findings/inventory.md` |
| GB kit unit suite green | `npm test` in `../itch-io-gb-kit` | zero failures; count before and after in the handoff |
| GB kit browser suite green | `npm run test:browser` in `../itch-io-gb-kit` | zero failures; count before and after |
| SDK leak fixed | `src/tests/unit/itch-own-playwright.test.mjs` | `npm test` in the SDK green (520 or more, zero failures, includes `cleanup-guards.test.mjs`); after the run, no new `own-playwright-*` folder under `$TMPDIR/itch-io-console-kit/` |
| Scratch lands where it should | listings of the temp dir after the runs | `ls "$TMPDIR"` shows no new `console-kit` content or loose entries from these runs; `$TMPDIR/itch-io-gb-kit/` holds the scratch (or are empty after cleanup) |
| Kit docs quote the new path | the GB kit's `CLAUDE.md`, `docs/*.md`, file header comments; the SDK test's header | grep for `console-kit/` and `tmpdir` scratch wording in the GB kit's docs shows no stale path |

## Task / method

1. Read the conventions named in the spawn prompt, the SDK's `CLAUDE.md`, `src/build/scratch-root.mjs`, `src/tests/unit/cleanup-guards.test.mjs` (the text audit of delete guards, so you know what form passes), and this epic's phase 01 `findings/HANDOFF.md` and `findings/inventory.md` (`dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/findings/`) for the pattern used in the SDK. Then the GB kit's `CLAUDE.md` and `docs/testing.md`; the GB kit's own rules apply inside it.
2. Baseline first: run `npm test` and `npm run test:browser` in the GB kit before changing anything and record the counts (if a suite is already red, record which tests and carry on; do not fix unrelated failures, list them).
3. Inventory the GB kit: every place outside `node_modules/`, `tmp/`, `dev/` and vendored emulator code that builds a path from `os.tmpdir()` or `$TMPDIR`. Write it to `findings/inventory.md` (kit, file, line, what it makes, old path, new path).
4. Route every scratch path through `scratchRoot(KIT_ROOT)` / `scratchDir(KIT_ROOT, ...)` imported from `@codercowboy/console-kit/build/scratch-root.mjs`, where `KIT_ROOT` is the kit's own root (find it from `import.meta.dirname`, as the kit's existing code does). Keep the existing sub-folder names (`t2-04`, `browser-tests`, and so on). Keep every cleanup guard correct: a script removes only its own run folder, never the shared root.
5. If a kit's test asserts an old path, update the test. If a kit has its own copy of a delete-guard audit, keep it passing.
6. Fix the SDK leak in `src/tests/unit/itch-own-playwright.test.mjs` (see Scope). Update its header comment if needed.
7. Update docs in the GB kit and the SDK in the same change: anywhere that names the old scratch path (`CLAUDE.md` Preferences, `docs/testing.md`, `docs/source-layout.md`, header comments). If the SDK's `docs/testing.md` mentions the own-playwright folder, update it.
8. Run the suites after the change: the GB kit's unit and browser suites, then the SDK's unit suite. Do not run any Electron suite (heavy); note in the handoff that the Electron spec paths changed and were not run, marked **(unverified)** with the command that would settle it (`npm run test:electron` in that kit).
9. Write `findings/HANDOFF.md`.

## Tools & MCP

- `npm test`, `npm run test:browser` (Playwright, already installed in the GB kit). No Chrome or Safari MCP.
- `npx --no-install jbc doc <path>` from the SDK root for the conventions.
- No `git`, no `rm` (see Constraints).

## Context — folders to read

- SDK: `CLAUDE.md`, `src/build/scratch-root.mjs`, `src/tests/unit/scratch-root.test.mjs`, `src/tests/unit/cleanup-guards.test.mjs`, `src/tests/unit/itch-own-playwright.test.mjs`, `docs/testing.md`.
- Phase 01: `dev/20261202-scratch-under-project-tmpdir/01-scratch-subdir/findings/HANDOFF.md`, `inventory.md`.
- GB kit: `../itch-io-gb-kit/CLAUDE.md`, `docs/`, `scripts/vendor-binjgb.mjs`, `src/tests/`.

## Deliverables

- The code, test and doc changes in place in the GB kit and in the one SDK test.
- `findings/inventory.md`: the before and after table for the GB kit and the SDK test.
- `findings/HANDOFF.md`: what changed, suite numbers before and after for each suite, anything left, anything unverified.
- `findings/questions.md` only if a decision needs Jason.

## Constraints

- Write only in: `../itch-io-gb-kit` (outside `node_modules/`), the SDK file `src/tests/unit/itch-own-playwright.test.mjs` and SDK docs that describe it, and this phase folder. Do not touch `../itch-io-nes-kit` (the real NES kit), `tmp/nes-kit-copy` or any other SDK source. If the fix seems to need an SDK source change, stop and write it in `findings/questions.md`.
- Neutral names in the SDK's `src/` (no NES or Game Boy words).
- No `git`. No `rm` of project files: to get rid of something in a project, move it to that project's `tmp/safe-to-delete/`. A script removing its own scratch run folder under the OS temp dir is fine and expected.
- Your own scratch goes in `$TMPDIR/itch-io-console-kit/`, not in a project folder. Keep it small; do not copy whole projects.
- No new dependencies.
- Markdown paragraphs are one unwrapped line each. Avoid the file names `findings.md` and `results.md`, and `report`, `summary`, `analysis`, `findings` in a file name.
- Check `df -h /System/Volumes/Data` before each browser suite; under 3 GB free, stop and say so.
- Never run two Playwright suites at once.

## Time budget

2 hours. Retries: 5 on a failing suite before recording the failure and stopping.

## When done

Return a short message: files changed per kit, every suite's before and after numbers, the SDK leak fix in one line, anything unverified, anything for Jason in `findings/questions.md`, and the path to `findings/HANDOFF.md`.
