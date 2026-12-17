# Plan — 04-output-rombuild

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

Two items on the build pipeline, both building on the Phase 02 `paths.dist` seam. M5: `build all` lists every file in `dist/` as its output (hundreds of lines) and — the real bug the design found — `release.mjs planSnapshot` COPIES arbitrary non-recognised files out of `dist/` (a stranger's ROMs, prototypes, a trailer would land in a release). M12: a project that compiles its ROM from source wants one command that compiles then packages; today a `rom` path is an error so the consumer copies the file and writes their own script. Authoritative spec: `../01-design/findings/build-plan.md` §per-item M5 and M12 (cited files + lines). The `paths.dist` default (`./itch-io-kit/dist/`) from Phase 02 is the structural half of M5; this phase adds the defensive half and the ROM-build plumbing.

Phase 04 ONLY. Do not touch the config resolver core, placeholders/credits, itch-scenes/verify, init/sample, touch, docs beyond what this phase changes, or any kit repo.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| build-all lists only the files the build produced | `src/build/build-all.mjs` | A fixture `dist/` (i.e. `itch-io-kit/dist/`) with an unrelated junk file present: `build all`'s recorded outputs exclude the junk file and list only the build's own artifacts (single-file/itch-io/electron under the resolved `paths.dist`). |
| release snapshots only recognised outputs, never arbitrary passthrough | `src/build/release.mjs` `planSnapshot`/`writeSnapshot` | With an unrelated file in `dist/`, `release snapshot` does NOT copy it into the release; only recognised build outputs are snapshotted. The filter is inverted so unknown files are ignored, not passed through. A legitimate passthrough a game wants is still listed (do not over-exclude) — document the rule. |
| `romBuild` runs before the build and stops on failure | `src/build/build-all.mjs` `planSteps` | A fixture config with `romBuild` set: `build all` runs that command as the first step (before icon); a failing `romBuild` stops the build with a non-zero exit and no partial artifacts. |
| `rom` accepts an out-of-folder path | a new SDK helper (e.g. `resolveRomSource`) + `build-all` | A fixture config whose `rom` is a path (contains `/` or `..`): the build copies it into `paths.game` and proceeds; a bare filename still works unchanged. The kit-schema `vRom` relaxation to accept a path is a Stage-B kit-contract note (flag it) — the copy mechanism is SDK and console-neutral. |
| No regression | the suites | unit + browser (+ electron if build/release paths are exercised) stay green at the Phase 03 baseline (unit 566, browser 43, electron 6+3), adjusted for new tests. |

## Task / method

1. Read `../01-design/findings/build-plan.md` §per-item M5 + M12 (cited lines) and §risks R5 (don't over-exclude a legitimate passthrough). Read `../02-config-foundation/findings/HANDOFF.md` for the `paths`/`resolved` seam and `outputNames(config,{os,arch,projectRoot})`. Read the cited source.
2. M5: make `build-all.mjs` `record.outputs` list only the build's own produced files (track step outputs, or restrict `listOutputs` to the known internal subfolders + `outputNames`). Invert `release.mjs planSnapshot` so only recognised outputs are snapshotted and unknown files are ignored (not copied); keep a wanted passthrough listed per R5.
3. M12: add a first `romBuild` step in `planSteps` (run `config.romBuild` if set, before icon; stop the build on failure). Add an SDK `resolveRomSource({ config, paths })` helper that copies an out-of-folder `rom` path into `paths.game` and hands a bare name to the rest of the pipeline. The `vRom` validator change is kit-side — record it as a kit-contract note, don't edit a kit.
4. N9 (opportunistic, only if cheap): same OS default for `build all` and `build electron`; skip-rebuild-when-unchanged. Skip if it risks the phase budget.
5. Add/extend tests on the Fixture Pocket kit for each DoD row. Re-run the suites; `df -h` before heavy builds; scratch under `$TMPDIR`.
6. Deviate from the build-plan only with written justification in `findings/HANDOFF.md`.

## Tools & MCP

Bash (`node --test`, `npm run ...`, `df -h`, grep), Read, Edit, Write, Grep. Playwright only if a browser spec must be re-run.

## Context — folders to read

- `../01-design/findings/build-plan.md` (§per-item M5, M12; §risks R5) — AUTHORITATIVE.
- `../02-config-foundation/findings/HANDOFF.md` — the `paths`/`resolved` seam, `outputNames`.
- `../00-epic-plan/{epic-plan.md,decisions.md}` — phase map + locked decisions.
- This repo: `CLAUDE.md`, `docs/kit-contract.md` (§2 rom, §12), `docs/technical.md`, and the cited source: `src/build/build-all.mjs`, `src/build/release.mjs`, `src/build/names.mjs`, `src/build/game-folder.mjs`, and the Fixture Pocket kit under `src/tests/fixtures/console/`.
- Jason's conventions (not inherited; from the SDK root, `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`; `conventions/build-and-ship/layout-and-artifact.md` (dist/releases layout, staleness); `test-design.md`.

## Deliverables

- The code edits (build-all, release, the `resolveRomSource` helper).
- Tests covering the DoD rows on the fixture.
- Doc touch: update `docs/kit-contract.md` §2/§12 and `docs/technical.md` only for what this phase changes (the full sweep is Phase 09); record the `vRom`-accepts-a-path kit-contract note for Stage B.
- `findings/HANDOFF.md`: what changed, the DoD checks run with output, any deviations + justification, and the `vRom` kit-contract note.

## Constraints

- Phase 04 ONLY (M5 + M12, N9 if cheap). Touch no config resolver core, placeholders/credits, itch-scenes/verify, init/sample, touch, or any kit repo.
- Console-neutral (no console facts in `src/` outside tests). Do not over-exclude a legitimate passthrough from a release (R5).
- No `git`, no `rm` (trash → `tmp/safe-to-delete/`). Scratch → `$TMPDIR/itch-io-console-kit/...`; minimal; `df -h` before heavy builds, stop under 3 GB. No subagents. Markdown one unwrapped line per paragraph.
- Do not present an unchecked claim as verified.

## Time budget

Up to 2 hours.

## When done

Write `findings/HANDOFF.md` and return a terse report: files changed, the DoD checks each with the command output proving pass/fail, any deviations with justification, and the `vRom` kit-contract note for Stage B.
