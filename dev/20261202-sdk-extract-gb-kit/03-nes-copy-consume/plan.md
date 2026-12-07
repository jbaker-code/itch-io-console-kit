# Plan — 03-nes-copy-consume

> Structure only. The charter (posture / definition of done) lives in the separate `charter-<role>.md` the spawn-prompt names — never in this file.

Paths below are relative to the project root `/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit` unless they start with `/` or `..`. This phase folder is `dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume`.

## Scope / motivation

This repo now holds `@codercowboy/console-kit`, the console-agnostic core lifted out of the NES itch.io kit. So far it has only been run against a made-up fixture console. This phase proves it on a real one: the copy of the NES kit at `tmp/nes-kit-copy` is rewired to depend on the SDK and to keep only what is NES-specific. If the SDK is right, the rewired copy builds the same game and passes the same tests as before. Anything that breaks is either a mistake in the rewiring or a gap in the SDK, and SDK gaps are fixed in the SDK, with a test, in this phase.

The copy is kept afterwards: the owner intends to port it back to the real NES kit later. So leave it clean and understandable, not merely passing.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| The copy depends on the SDK | `tmp/nes-kit-copy/package.json` | `@codercowboy/console-kit` is a `file:` dependency pointing at the project root; `npm install` in the copy exits 0 |
| The copy keeps only NES-specific source | `tmp/nes-kit-copy/src/` | every file the SDK now provides is gone from the copy (moved to `tmp/safe-to-delete/nes-kit-copy-removed/`, not deleted); what remains is the kit manifest (`src/kit.mjs`), the entry module, the jsnes adapter, console facts, `schema.mjs`, `rom.mjs`, the NES theme, pad geometry, the vendored emulator, the bin shim, the example game, and NES-specific tests. `findings/kit-inventory.md` lists every remaining file with why it is kit-owned |
| The kit follows the documented contract | `tmp/nes-kit-copy/src/kit.mjs` | the SDK's own manifest check (`verifyKit` or the doctor) passes; nothing in the copy reaches into SDK internals past the `exports` map |
| Players keep their saved settings | the built single file | storage keys still use the `nes-itch:<slug>:` prefix, pinned by a test |
| The unit suite is accounted for | `findings/test-reconciliation.md` | every one of the baseline's 505 unit tests is listed as: still in the kit and passing, now covered by the SDK suite (name the SDK test), or dropped with reason. `npm test` green in the copy |
| Browser and Electron suites pass | the copy | `npm run test:browser` green with the baseline's 37 tests accounted for the same way; `npm run test:electron` green on the host zip, others skipped by name. Counts verbatim |
| The built game is the same game | `findings/output-diff.md` | `npm run build:single` in the copy; the new single file is diffed against `../01-nes-copy-baseline/findings/baseline-artifacts/one-hundred-squares.html`. Every difference is classified as one of: the neutral rename, the font moved out of the theme, the SDK notice and licence entry, banner or version text, or other. "Other" must be empty or each entry explained and justified. The embedded ROM bytes and the emulator code are byte-identical to the baseline's |
| The game still plays | Playwright evidence in `findings/` | the rewired build boots to the start screen, starts, and produces the same frame hash as the baseline build at the same frame count with the same input script (a frame-for-frame comparison at several checkpoints, run against both HTML files) |
| Build is still deterministic | the copy | two `build:single` runs give the same sha256; itch zip builds |
| SDK gaps found here are fixed in the SDK | `src/` at the project root, `findings/sdk-changes.md` | each SDK change has a test in the SDK suite; SDK `npm test`, `test:browser` and `test:electron` still green afterwards |
| Carried-over SDK concerns are closed | SDK | (1) `src/tests/unit/shell-boundary.test.mjs` uses an allow-list: a file under `src/shell/` may import only relative files inside `src/shell/` and `emulator/adapter.mjs`; adding any other import, including an unknown bare specifier, turns it red. (2) `docs/testing.md` states the current, observed counts for all three SDK suites and its links resolve |
| The real NES kit is untouched | `../itch-io-nes-kit` | `../01-nes-copy-baseline/tools/manifest.mjs` output matches `../01-nes-copy-baseline/findings/nes-kit-original-manifest.txt` |

## Task / method

1. Read `docs/kit-contract.md`, `docs/technical.md` and `docs/source-layout.md` at the project root: they are the contract a kit follows. Then read the fixture console at `src/tests/fixtures/console/` as a worked example of a kit. If the docs are wrong or silent on something you needed, fix the doc and note it in `findings/sdk-changes.md`; that is a finding in itself.
2. Read what the SDK phase left for this one: `../02-sdk-extract/findings/HANDOFF.md` (the builder section lists what the NES kit must supply: a `storagePrefix: 'nes-itch'` argument to `boot`, dropping `@font-face` from the NES theme, the extra rom-module members and manifest fields including `romCheck` with `skipColumns: 8` and its press list, the NES pad data already present at `src/tests/fixtures/nes-pad.mjs`, the itch scenes table, and the vendor spec), `../02-sdk-extract/findings/deviations.md`, `../02-sdk-extract/findings/test-ledger.md` (which NES tests were left for the kit), and `../02-sdk-extract/findings/verifier-r1-v1-verdict.md` (concerns C1 to C8).
3. Rewire the copy. Work so the copy's unit suite is runnable again as early as possible, then keep it runnable.
4. Reconcile the tests, then build and compare output and behaviour against the baseline.
5. Close the two carried-over SDK concerns.

Known conditions of this machine, from earlier phases:
- The VM screen is locked, so the first animation frame arrives about 30 s after an Electron window opens. The SDK's Electron `links` test already waits for frames to flow; the copy's own version of that test, if it stays in the kit, needs the same treatment.
- The Electron suite needs the host platform's zip built first and skips other platforms' zips by name. Never run two Electron suites at once.
- Each Electron build leaves about 115 MB under the OS temp dir. Free space was 8 GB at the start of this phase. Check `df -g /` before each Electron run; if under 4 GB, stop and report.

## Tools & MCP

- Node, npm, Playwright (already installed in both the SDK and the copy). No Chrome or Safari tooling.
- `../01-nes-copy-baseline/tools/measure-baseline.mjs`, `compare-copy.mjs`, `manifest.mjs`; the baseline numbers and hashes in `../01-nes-copy-baseline/findings/baseline.md` and `baseline-build-hashes.txt`.
- Jason's conventions before changing code or tests: `npx --no-install jbc doc conventions/project-structure/code-design.md` and `.../test-design.md`, run from the project root.
- No git. No `rm`; move unwanted files to `tmp/safe-to-delete/` at the project root.

## Context — folders to read

- This folder, and `../00-epic-plan/epic-plan.md` (standing rules).
- Project root `README.md`, `CLAUDE.md`, `docs/`.
- `../02-sdk-extract/findings/` as listed above.
- `../01-nes-copy-baseline/findings/baseline.md`.
- `tmp/nes-kit-copy/` itself.

## Deliverables

- The rewired `tmp/nes-kit-copy/`, with its own `README.md` and `CLAUDE.md` updated where they describe structure that moved to the SDK (short and accurate; point at the SDK docs).
- SDK fixes with tests, if any, in the project root's `src/`, and the refreshed `docs/testing.md`.
- In this phase folder: `findings/kit-inventory.md`, `findings/test-reconciliation.md`, `findings/output-diff.md`, `findings/sdk-changes.md`, `findings/HANDOFF.md`, tools used for the comparisons in `tools/`.
- In `findings/HANDOFF.md`, a section "What a new console kit needs": the honest list of what it took to stand a kit on the SDK, written for whoever builds the Game Boy kit next.

## Constraints

- Write boundary: this phase folder; `tmp/nes-kit-copy/`; the project root's `src/`, `docs/`, `README.md`, `CLAUDE.md`, `package.json` and lockfile (SDK fixes only, each recorded); `tmp/safe-to-delete/`; `os.tmpdir()` scratch.
- `../itch-io-nes-kit` is strictly read-only: no install, build or test run there.
- Do not weaken a test to make it pass. A test that cannot survive the move is listed in the reconciliation with the reason.
- Do not copy SDK source back into the kit to get something working. If the kit needs behaviour the SDK does not expose, extend the SDK contract.
- Keep the SDK free of NES specifics while fixing gaps: the naming check in `../02-sdk-extract/findings/build-plan.md` section 5.3 must still print only the deliberate files.

## Time budget

Builder 3 hours. Verifier 2 hours.

## When done

Reply with: the three suite counts in the copy and in the SDK, the reconciliation totals (kept, covered by SDK, dropped), the output-diff classes with a count for "other", whether frames match the baseline, each SDK change made, and what a new console kit needs that the docs did not say. Point at `findings/HANDOFF.md` for the rest.
