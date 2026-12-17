# Plan — 09-stranger-test-docs

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

Two jobs that close out Stage A. (1) The automated "stranger" test: most MUST items were invisible from inside the kit because the sample always filled the gaps — one test that installs the kit like a stranger and proves none of them regressed. (2) The docs: M7 (pin core by tag + a changelog), N8 (the `file:` local-linking gotcha), and a full sweep so all five docs match the code after phases 02-08. Authoritative spec: `../01-design/findings/build-plan.md` §per-item (stranger test, N8, M7). This is a HEAVY phase (pack + install + full build) — df-gate and clean up.

Phase 09 ONLY. Touch no product behavior from earlier phases except the small stale-comment rewordings listed; this phase adds a test and updates docs/comments.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| The stranger test enforces the six feedback steps | new `src/tests/stranger/` + a `test:stranger` npm script (NOT in `npm test`) | On the Fixture Pocket kit (NOT squares): `npm pack` → install the tarball into an empty temp project under `$TMPDIR` → `build all` with no ROM FAILS and writes nothing → add a neutral ROM → `build all`/`build check`/`itch verify`/`electron test` all pass → search all of `dist/` (incl. inside the zips) for a leftover `<placeholder>` and the fixture's own sentinel → none → put an unrelated file in `dist/` and confirm release does not list/move/include it → run `init` in an empty folder and in one with an existing `game/`+`dist` script, changing nothing pre-existing. |
| The stranger suite is runnable and isolated | the script + a dry run | `test:stranger` runs the sequence, writes only under `$TMPDIR` (never the repo or `node_modules`), reuses `copyFixtureKit`/`npm pack`, df-gates, and cleans up (move-aside, no rm). It is NOT part of `npm test` (too heavy). Report the measured disk + time cost. |
| Core is pinned-by-tag + a changelog (M7) | `CHANGELOG.md` + `README.md`/`docs/technical.md` | `CHANGELOG.md` exists at the repo root with the kit-polish changes; the docs tell consumers to depend on a tag (`...console-kit.git#vX.Y.Z`) and to pin the kits likewise. (Jason does the actual git tag/push — this is the changelog + the guidance only.) |
| The `file:` local-linking gotcha is documented (N8) | `README.md`/`docs/technical.md` | The docs explain that a `file:` dep only links the folder (the kit needs its own `npm install`) and that `npm ls` may report "invalid" though it works. |
| All five docs match the code after 02-08 | `docs/kit-contract.md`, `docs/technical.md`, `docs/source-layout.md`, `docs/testing.md`, `src/tools/README.md` | Each changed field/verb/key/path/count across phases 02-08 is documented; the stale "example/"-fallback wording and stale code comments are cleared (see the list in the method); `README.md` "Try it" commands still run as written. The suite counts in `docs/testing.md` match reality. |
| No regression | the suites | `npm test` (unit + browser + electron) stays green at the Phase 08 baseline (unit 608, browser 50, electron 7+3), plus the new stranger suite passing separately. |

## Task / method

1. Read `../01-design/findings/build-plan.md` §per-item (stranger test, N8, M7) and the "A test to add to the kits" section of the feedback. Read every phase's `findings/HANDOFF.md` (02-08) so the docs sweep reflects what actually shipped (the config system, paths.root, credits/placeholders, output ownership, romBuild/rom, screenshots/verify, storagePrefix manifest-only, init/sample/listing, touch auto-show). Read the current five docs + `src/tests/lib/fixture-kit.mjs` (`copyFixtureKit`).
2. Build `src/tests/stranger/` + the `test:stranger` script per the DoD. Use the fixture kit and its `make-rom.mjs` neutral ROM. df-gate (`df -h /System/Volumes/Data`, stop under 3 GB), scratch + temp project under `$TMPDIR/itch-io-console-kit/stranger/`, clean up at the end (move-aside, never rm). Do a dry run first and record the disk/time cost. Do NOT add it to `npm test`.
3. M7: add `CHANGELOG.md`; add the pin-by-tag guidance to `README.md`/`docs/technical.md`.
4. N8: document the `file:` local-linking gotcha.
5. Docs sweep: update all five docs to match phases 02-08. Clear the stale wording/comments the earlier verifies flagged: now-false "falls back to example/" in `dev-router.mjs:13` and `docs/technical.md:57`; stale "game/ or example/" in `rom-router.mjs:16`, `config-router.mjs:28`, `doctor.mjs:223` and `:634`, `docs/kit-contract.md:23`. Confirm `docs/testing.md` suite counts are right. Keep prose in Jason's voice (see conventions) and scan for LLM-isms.
6. Re-run `npm test` to confirm no regression; run `test:stranger` to confirm it passes. Record outputs.
7. Deviate from the build-plan only with written justification in `findings/HANDOFF.md`.

## Tools & MCP

Bash (`npm pack`, `npm install`, `npm test`, the new `test:stranger`, `df -h`, grep, unzip to search inside zips), Read, Edit, Write, Grep.

## Context — folders to read

- `../01-design/findings/build-plan.md` §per-item (stranger test, N8, M7) — AUTHORITATIVE; and `../02..08/findings/HANDOFF.md` for what shipped.
- `../00-epic-plan/{epic-plan.md,punchlist.md,decisions.md}` — the phase map, the deferred-wording list, the decisions to document (the config system, init npx-only, manifest-only storagePrefix, touch auto-show).
- This repo: `CLAUDE.md` (keep-docs-current + the doc list), the five docs, `src/tools/README.md`, `src/tests/lib/fixture-kit.mjs`, the Fixture Pocket kit, and the code comments listed in step 5.
- Jason's conventions (not inherited; from the SDK root, `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/testing.md` + `test-design.md` (the stranger suite placement + the Playwright/electron suites), `conventions/project-structure/documentation-standards/README.md`, and the voice: `jason-voice/jason-voice-instructions.md` scanned against `jason-voice/jason-voice-antipatterns.md` for the prose docs (README/technical/changelog).

## Deliverables

- `src/tests/stranger/` + the `test:stranger` script in `package.json`.
- `CHANGELOG.md`; the M7 + N8 doc additions; the full five-doc sweep + the stale-comment fixes.
- `findings/HANDOFF.md`: what shipped, the DoD checks with output (incl. the stranger run's measured disk/time), deviations, and confirmation `npm test` is still green and `test:stranger` passes.

## Constraints

- Phase 09 ONLY (stranger test + docs). The only code changes are the new test, the `package.json` script, and the stale-comment rewordings — no behavior changes to phases 02-08.
- The stranger suite is NOT in `npm test` (too heavy); it writes only under `$TMPDIR`, never the repo/`node_modules`, and cleans up (no rm — move-aside).
- Prose in Jason's voice; one unwrapped line per Markdown paragraph; no LLM-isms.
- No `git` (Jason does the tag/push), no `rm`. `df -h` before the build, stop under 3 GB; if free space drops under 5 GB, move `$TMPDIR` scratch to a `safe-to-delete` subfolder and say so (do not delete). No subagents.
- Do not present an unchecked claim as verified — the stranger run must actually be executed, not described.

## Time budget

Up to 3 hours (heavy: a full pack+install+build plus a five-doc sweep).

## When done

Write `findings/HANDOFF.md` and return a terse report: the stranger suite + its measured cost, the M7/N8 doc additions, the docs-sweep coverage (which docs/comments changed), the `npm test` + `test:stranger` results, and any deviation.
