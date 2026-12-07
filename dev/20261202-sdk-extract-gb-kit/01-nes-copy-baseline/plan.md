# Plan — 01-nes-copy-baseline

> Structure only. The charter (posture / definition of done) lives in the separate `charter-<role>.md` the spawn-prompt names — never in this file.

Paths below are relative to the project root `/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit` unless they start with `/` or `..`. This phase folder is `dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline`.

## Scope / motivation

The NES kit at `../itch-io-nes-kit` is the source the SDK is being carved out of, and it must not be touched. Later phases need a NES kit they are free to change, so they can rewire it onto the SDK and check nothing broke. This phase makes that copy at `tmp/nes-kit-copy`, gets it building and passing its own tests exactly as the original does, and records what "passing" and "built" look like so a later phase has something exact to compare against.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| A hash manifest of the real NES kit exists, taken before anything else | `findings/nes-kit-original-manifest.txt` (sha256 and path for every file outside `.git`, `node_modules`, `tmp`) plus the script that made it in `tools/` | re-running the script at the end of the phase produces an identical manifest |
| The copy exists and holds the kit's source | `tmp/nes-kit-copy/` | every file under the original's `src/`, `example/`, `bin/`, `docs/`, `game/` and its root files is present with the same sha256, apart from the deliberate edits listed in `findings/baseline.md` |
| The copy installs | `tmp/nes-kit-copy/node_modules` | `npm install` (or `npm ci`) exits 0 in the copy |
| The copy's suites pass | `findings/baseline.md` | `npm test`, `npm run test:browser`, `npm run test:electron` run in the copy; pass/fail/skip counts recorded verbatim; expected 488 unit, 37 browser, 9 Electron, all green. Any difference from those numbers is reported, not hidden |
| The copy's build outputs are recorded | `findings/baseline-build-hashes.txt` and a saved copy of the built single file under `findings/baseline-artifacts/` | `npm run build:single` and `npm run build:itch` exit 0 in the copy; sha256 of each output listed; building twice gives the same single-file hash (if it does not, say which outputs are non-deterministic) |
| The baseline can be re-measured by one command | `tools/measure-baseline.mjs` (or `.sh`) | running it against the copy reproduces the counts and hashes in `findings/baseline.md` |

## Task / method

1. Before copying, write a script that walks `../itch-io-nes-kit` read-only and writes the hash manifest. Skip `.git`, `node_modules` and `tmp`.
2. Copy the kit to `tmp/nes-kit-copy`, leaving out `.git`, `node_modules`, `dist`, `releases`, `tmp`, `dev`, `.claude` and `.DS_Store`. Use `rsync -a --exclude` or `cp`; do not use git.
3. The kit's `package.json` has two `file:` devDependencies (`@codercowboy/claude-tpm` at `../../tpm-workspace/claude-tpm-current`, `jason-code` at `../../jason-code`) that are relative to the original location. From the copy the same targets are `../../../../tpm-workspace/claude-tpm-current` and `../../../../jason-code`. Fix those two paths in the copy's `package.json` (and lockfile if needed) and record the edit in `findings/baseline.md` as a deliberate difference. Make no other source change.
4. `npm install` in the copy. This puts Electron and Playwright on the shared volume, which is accepted for this one folder. If Playwright's Chromium is missing, the kit's own `pretest:browser` check will say how it expects it installed; follow that.
5. Run the three suites and the builds in the copy. `dist/` is absent in the copy at first, and `pretest` runs `build:check`; read how the kit handles a stale or missing build (its `README.md` and `docs/`) and build first if needed.
6. Record everything in `findings/baseline.md`: exact commands, counts, durations, hashes, the deliberate differences, and anything that behaves differently in the copy than the original's docs claim.
7. Re-run the manifest script against the original and confirm it is unchanged.

If the Electron suite cannot run in this VM for an environmental reason, establish that with evidence (the actual error), record it, and still deliver the unit and browser baselines; do not mark Electron green.

## Tools & MCP

- Node 20.11 or newer, npm, rsync, shasum are available. Use Playwright (already a devDependency of the kit) for anything browser-related; do not reach for Chrome or Safari tooling.
- The kit's own CLI: `node src/tools/nes-itch.js <suite> <verb>` (see its `package.json` scripts and `src/tools/README.md`).
- No git. No `rm`; move unwanted files to `tmp/safe-to-delete/` at the project root.

## Context — folders to read

- This folder, and `../00-epic-plan/epic-plan.md` (standing rules).
- `../../../../itch-io-nes-kit/README.md`, `CLAUDE.md`, `package.json`, `docs/source-layout.md` — how the kit builds and tests. Read-only.
- `../../20261202-initial-research/notes.md` — optional background on the kit's structure.

## Deliverables

- `tmp/nes-kit-copy/` at the project root: installed, built, suites run.
- In this phase folder: `findings/nes-kit-original-manifest.txt`, `findings/baseline.md`, `findings/baseline-build-hashes.txt`, `findings/baseline-artifacts/` (the built single file only; not the zips or Electron apps), `findings/HANDOFF.md`, `tools/` scripts.
- Standing: a short TLDR at the top of `findings/HANDOFF.md`; tool feedback if any tool got in the way.

## Constraints

- Write only inside this phase folder and `tmp/nes-kit-copy/` (plus `os.tmpdir()` scratch and `tmp/safe-to-delete/`). `../itch-io-nes-kit` is strictly read-only: no install, no build, no test run, no file written there.
- Do not build Electron desktop packages (`build:electron`) for the baseline; they are hundreds of MB. The Electron test suite is in scope, the packaged apps are not.
- Check free space with `df -g /` before the install and stop to report if under 3 GB.

## Time budget

2 hours.

## When done

Reply with: the three suite counts, whether the single-file build is deterministic, the list of deliberate differences between copy and original, whether the original's manifest is unchanged, and anything surprising. Point at `findings/baseline.md` for the rest.
