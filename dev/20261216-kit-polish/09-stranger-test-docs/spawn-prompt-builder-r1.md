You are a BUILDER subagent — 09-stranger-test-docs, round r1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/09-stranger-test-docs" role="builder" -->

Working folder (notes/scratch ONLY inside here; you also edit the Phase-09 product source named below):
`dev/20261216-kit-polish/09-stranger-test-docs`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/09-stranger-test-docs/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture (ship the artifact + passing checks).
2. Your plan: `plan.md` — the task, the six-row Definition of Done, the method, the reading list, the constraints.
3. The AUTHORITATIVE spec: `../01-design/findings/build-plan.md` §per-item (stranger test, N8, M7) and the feedback's "A test to add to the kits". For the docs sweep, read EACH earlier phase's `findings/HANDOFF.md` (`../02-config-foundation/`, `../03-placeholders-credits/`, `../04-output-rombuild/`, `../05-screenshots-verify/`, `../06-storage-prefix/`, `../07-init-sample-listing/`, `../08-touch-controls/`) so the docs reflect what actually shipped, and `../00-epic-plan/decisions.md` (the config system, init npx-only, manifest-only storagePrefix, touch auto-show).
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Two jobs. (A) Build the automated STRANGER test: a new `src/tests/stranger/` suite + a `test:stranger` npm script (NOT added to `npm test` — too heavy). On the Fixture Pocket kit (NOT squares): `npm pack` the kit, install the tarball into an empty temp project under `$TMPDIR`, then assert the six feedback steps — (1) `build all` with no ROM FAILS and writes nothing; (2) add a neutral ROM (the fixture `make-rom.mjs`); (3) `build all`/`build check`/`itch verify`/`electron test` all pass; (4) grep all of `dist/` INCLUDING inside the zips for a leftover `<placeholder>` and the fixture's sentinel → none; (5) an unrelated file placed in `dist/` is not listed/moved/included by release; (6) `init` in an empty folder and in one with an existing `game/`+`dist` script changes nothing pre-existing. It must write ONLY under `$TMPDIR/itch-io-console-kit/stranger/`, reuse `copyFixtureKit`/`npm pack`, df-gate (`df -h /System/Volumes/Data`, stop under 3 GB), and clean up (move-aside, never `rm`). Do a dry run first and RECORD the measured disk + time cost. (B) The DOCS: add `CHANGELOG.md` (M7) + the pin-by-tag guidance in `README.md`/`docs/technical.md`; document the `file:` local-linking gotcha (N8); and do a FULL sweep of all five docs (`docs/kit-contract.md`, `docs/technical.md`, `docs/source-layout.md`, `docs/testing.md`, `src/tools/README.md`) so they match the code after phases 02-08, clearing the stale "example/"-fallback wording and stale comments: now-false "falls back to example/" in `dev-router.mjs:13` and `docs/technical.md:57`; stale "game/ or example/" in `rom-router.mjs:16`, `config-router.mjs:28`, `doctor.mjs:223` and `:634`, `docs/kit-contract.md:23`. Confirm `docs/testing.md` suite counts are right, and that `README.md` "Try it" commands still run. Re-run `npm test` (no regression; baseline unit 608 / browser 50 / electron 7+3) and run `test:stranger` to confirm it passes. Follow the build-plan; record deviations + justification in `findings/HANDOFF.md`.

Write boundary: product source — the NEW `src/tests/stranger/` tree, `package.json` (add `test:stranger` only; do not touch other scripts/deps), the new `CHANGELOG.md`, the five docs (`docs/kit-contract.md`, `docs/technical.md`, `docs/source-layout.md`, `docs/testing.md`, `src/tools/README.md`) + `README.md`, and ONLY the stale COMMENT lines named above in `dev-router.mjs`, `rom-router.mjs`, `config-router.mjs`, `doctor.mjs` (comment text only — no logic). Do NOT change any product behavior, the config resolver, the shell, build/release logic, or any kit repo. Scratch + the temp consumer project → `$TMPDIR/itch-io-console-kit/stranger/`.

Jason's conventions, not inherited (from the SDK root; `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/testing.md` + `test-design.md` (the stranger-suite placement; the Playwright/electron suites), `conventions/project-structure/documentation-standards/README.md`, and for the prose docs (README/technical/CHANGELOG) `jason-voice/jason-voice-instructions.md` scanned against `jason-voice/jason-voice-antipatterns.md`. Read the SDK `CLAUDE.md` in full (keep-docs-current + the doc list).

Hard rules: no `git` (Jason does the tag/push); no `rm` (trash/move-aside → `tmp/safe-to-delete/` or `$TMPDIR`); Markdown one unwrapped line per paragraph; prose in Jason's voice, no LLM-isms; check `df -h /System/Volumes/Data` before the pack/install/build and stop under 3 GB — if free space drops under 5 GB, move `$TMPDIR` scratch to a `safe-to-delete` subfolder and SAY SO (do not delete); do not spawn subagents; do not present an unchecked claim as verified — actually RUN the stranger sequence, do not describe it.

Constraints: Phase 09 ONLY (stranger test + docs); the only code changes are the new test, the `test:stranger` script, and the named stale COMMENTS — no behavior changes; the stranger suite is NOT in `npm test`, writes only under `$TMPDIR`, cleans up; never name a file report/summary/analysis/findings (a `findings/` folder is fine).

Return-shape: your deliverable = the stranger suite (actually run + passing) + the docs sweep, `npm test` still green. Write `findings/HANDOFF.md` and return a terse report: the stranger suite + its MEASURED disk/time cost + its pass output, the M7/N8 additions, which docs/comments changed, the `npm test` + `test:stranger` results (counts, 0 fail), and any deviation.

(Model for this spawn: sonnet — set it on the Agent call.)
