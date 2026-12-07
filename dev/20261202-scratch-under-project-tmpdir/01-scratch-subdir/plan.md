# Plan — 01-scratch-subdir

> Structure only. The charter (posture / definition of done) lives in the separate `charter-builder.md` the spawn-prompt names, never in this file.

## Scope / motivation

Jason's rule (jbc-prefs B3): test and build scratch lives in a folder named after the project's folder, under the OS temp dir. For this project that is `<os tmpdir>/itch-io-console-kit/`. Today the project's scripts put scratch in two other places: directly in the temp dir (`fs.mkdtempSync(path.join(os.tmpdir(), 'console-kit-rom-check-'))` and its siblings `console-kit-itch-images-`, `console-kit-vendor-`, `console-kit-itch-verify-`, the itch-zip stage) and under `<tmpdir>/console-kit/` (dev shots, the electron run folder, the fixture kit, the browser and electron test output, most unit tests). All of it moves under the project-named folder.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| No script, tool, build library or test in `src/` (or `scripts/`, `bin/`, `package.json` scripts, if they make scratch) creates anything directly in the OS temp dir or under `<tmpdir>/console-kit/` | the changed files in `src/` | `grep -rn "tmpdir()" src` and `grep -rn "'console-kit'" src` reviewed line by line; every hit either goes through the one helper or is not a scratch path (for example the `move-aside.mjs` never-list, `pkgFree(os.tmpdir())`) and is listed as such in the handoff |
| One helper owns the scratch root, so the name is written once | a new module (suggested `src/build/scratch.mjs`) with its own unit test | unit test passes; `docs/source-layout.md` lists the file |
| The unit suite is green | `npm test` output | count matches or exceeds the 514 baseline, zero failures; the exact numbers are in the handoff |
| The browser suite is green | `npm run test:browser` output | 43 pass (or the new count, explained) |
| The docs quote the new path | `CLAUDE.md`, `docs/*.md`, `src/tools/README.md`, file header comments | `grep -rn "tmpdir.*console-kit\|console-kit/" CLAUDE.md docs src/tools/README.md` shows no stale scratch path |
| A real run lands where it should | a listing of the temp dir after the suites | `ls "$TMPDIR"` shows no new `console-kit*` entry made by this run, `ls "$TMPDIR/itch-io-console-kit"` shows the scratch (or is empty after cleanup) |

## Task / method

1. Read the conventions named in the spawn prompt, then `docs/source-layout.md` and `docs/testing.md`.
2. Inventory: every place in the project (outside `node_modules/`, `tmp/` and `dev/`) that builds a path from `os.tmpdir()` or `$TMPDIR`. Start from `grep -rn "tmpdir()" src` and `grep -rn "TMPDIR" . --include=*.mjs --include=*.json --include=*.sh`. Write the inventory to `findings/inventory.md` (file, line, what it makes, old path, new path).
3. Add one helper for the scratch root. The orchestrator's call, made on Jason's behalf: the folder name is derived, not typed. `scratchRoot(projectRoot)` returns `<realpath of os.tmpdir()>/<basename of realpath(projectRoot)>`. SDK tools running for a kit pass `kit.root`, so a kit's scratch lands under that kit's own folder name (for example `<tmpdir>/itch-io-gb-kit/`), and the SDK's own tests pass the SDK root, which gives `<tmpdir>/itch-io-console-kit/`. This keeps a project name out of `src/` (the SDK rule: neutral names, no console facts) and makes every kit follow the same rule without a change in the kit. If you find a strong reason this does not work (for example a caller with no root in reach), stop guessing: record it in `findings/questions.md` with your recommendation and take the simplest option that still puts the scratch under `<tmpdir>/itch-io-console-kit/` for this project.
4. Route every scratch path through the helper. Keep the sub-folder names that exist (`dev-shots`, `electron/<run>`, `fixture-kit`, `browser-tests`, `electron-tests`, `t1-02` and so on); a former top-level `console-kit-rom-check-XXXX` becomes `<root>/rom-check/XXXX` or similar. `mkdtempSync` needs its parent to exist, so the helper (or the caller) makes it.
5. Keep every cleanup guard correct. The pattern `if (realpath(scratch).startsWith(realpath(os.tmpdir()) + path.sep)) rmSync(...)` still holds for a deeper path, but check each one. Never remove the shared project-named root itself, only the script's own run folder. `src/tests/unit/cleanup-guards.test.mjs` audits these patterns as text, so update the audit and its samples together with the code.
6. Update tests that assert an old path (for example `build-all.test.mjs` uses `/tmp/console-kit/electron/run-X-1-abc123` as a sample line).
7. Update the docs in the same change (CLAUDE.md "Keep the docs up to date"): the scratch line in `CLAUDE.md` Preferences, `docs/testing.md`, `docs/source-layout.md`, `docs/technical.md`, `docs/kit-contract.md`, `src/tools/README.md`, and the header comment of every file you touched.
8. Run `npm test`, then `npm run test:browser`. Do not run the Electron suite (about 4 minutes and a host zip build); note in the handoff that its paths changed and it was not run, marked **(unverified)** with the command that would settle it.
9. Write `findings/HANDOFF.md`.

## Tools & MCP

- `npm test`, `npm run test:browser` (Playwright, already installed). No Chrome or Safari MCP.
- `npx --no-install jbc doc <path>` for the conventions.
- No `git`, no `rm` (see Constraints).

## Context — folders to read

- `CLAUDE.md` (project root): the SDK rules and preferences.
- `docs/source-layout.md`, `docs/testing.md`.
- `src/tools/*/*-router.mjs`, `src/build/*.mjs`, `src/tests/lib/`, `src/tests/browser/lib/`, `src/tests/electron/`, `src/tests/unit/`.

## Deliverables

- The code, test and doc changes in place in the project.
- `findings/inventory.md`: the before and after table.
- `findings/HANDOFF.md`: what changed, the suite numbers, anything left, anything unverified.
- `findings/questions.md` only if a decision needs Jason.

## Constraints

- This project only. Do not touch `../itch-io-gb-kit`, `../itch-io-nes-kit`, `tmp/nes-kit-copy` or `node_modules/`. If one of them has the same problem, list it in the handoff.
- No `git`. No `rm` of project files: to get rid of something in the project, move it to `tmp/safe-to-delete/`. A script removing its own scratch run folder under the OS temp dir is fine and expected.
- Your own scratch goes in `$TMPDIR/itch-io-console-kit/`, not in the project. Keep it small; do not copy the whole project.
- No new dependencies. Neutral names only in `src/`: no `itch-io-console-kit`, NES or Game Boy literal in `src/` outside `src/tests/`.
- Markdown paragraphs are one unwrapped line each. Avoid the file names `findings.md` and `results.md`, and `report`, `summary`, `analysis`, `findings` in a file name.
- Check `df -h /System/Volumes/Data` before the browser suite; under 3 GB free, stop and say so.
- Do not run two Playwright suites at once.

## Time budget

2 hours. Retries: 5 on a failing suite before recording the failure and stopping.

## When done

Return a short message: what changed (file count), the unit and browser numbers, the helper's name and signature, anything unverified, anything for Jason in `findings/questions.md`, and the path to `findings/HANDOFF.md`.
