You are a BUILDER subagent — 10-romzip-licenses, round r1 (the FINAL Stage-A phase).
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/10-romzip-licenses" role="builder" -->

Working folder (notes/scratch ONLY inside here; you also edit the Phase-10 product source named below):
`dev/20261216-kit-polish/10-romzip-licenses`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/10-romzip-licenses/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture (ship the artifact + passing checks).
2. Your plan: `plan.md` — the task, the five-row Definition of Done, the method, the reading list, the constraints.
3. The items: `../00-epic-plan/decisions.md` D4 (#1018 ROM zip, #1019 licenses/ subfolder). There is NO design-doc spec for these (added after 01-design) — follow `plan.md` + read the real build/packaging source. Context: `../04-output-rombuild/findings/HANDOFF.md` (output ownership/M5) and `../09-stranger-test-docs/findings/HANDOFF.md` + `HANDOFF-r1-fix.md` (the stranger dist-scan the ROM zip must pass).
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Implement the two items. (A) ROM ZIP (#1018): add a builder (e.g. `src/build/rom-zip.mjs`) that assembles a zip under `paths.dist` containing the raw ROM file, a license/NOTICE text (reuse the existing `notices.mjs` license assembly — the kit + emulator license), and a short HOW-TO-RUN note (play the ROM on real hardware or an emulator). The how-to-run note is a NEUTRAL SDK default with an OPTIONAL kit hook for a console-specific blurb (record the hook as a kit-contract addition for Stage B; prove the generic default on the fixture). Wire it as a build target — a new `build rom` verb and/or a step in `build all` (justify your choice) — and register it in `outputNames`/the output set so M5 ownership and the stranger dist-scan include it. (B) LICENSES/ SUBFOLDER (#1019): FIRST determine where the current root-level license/NOTICE sprawl comes from (electron-builder bundling node_modules licenses vs our own copying) — say which in your HANDOFF. Then place the license/NOTICE files under a `licenses/` subfolder in the itch zip, the Electron app, AND the new ROM zip, instead of loose in the root; relocate what WE control; for anything electron-builder controls that cannot be moved, document it. `NOTICE.console-kit.txt` MUST still ship (under `licenses/`). Add fixture tests for each DoD row (the ROM zip contents via `unzip -l`; the `licenses/` placement in each output). Re-run `npm test` (baseline unit 611 / browser 50 / electron 7+3) and `npm run test:stranger` (must still pass; the ROM zip must be stranger-clean). Record deviations + the kit-contract note in `findings/HANDOFF.md`.

Write boundary: product source — a new `src/build/rom-zip.mjs` (or similarly named), `src/build/build-all.mjs` (wire the target), `src/build/names.mjs`/`src/build/output-set.mjs` (register the ROM zip output), `src/build/itch-zip.mjs` + `src/build/electron-app.mjs` + the ROM-zip builder (the `licenses/` placement), `src/build/notices.mjs` ONLY if the license-file placement is assembled there, the electron-builder config (for the Electron `licenses/` placement), a new `build rom` router/verb if you add one (`src/tools/.../` + `src/tools/dispatcher.mjs`), the Fixture Pocket kit under `src/tests/fixtures/console/` (a how-to-run blurb only if needed), test files under `src/tests/`, and the Phase-10 doc sections (`docs/kit-contract.md`, `docs/technical.md`, `docs/source-layout.md`, `src/tools/README.md`, `CHANGELOG.md`). Do NOT touch the config resolver core, the shell/touch, placeholders/credits logic, itch-scenes/itch-verify, init/sample, or any kit repo. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-10/`.

Jason's conventions, not inherited (from the SDK root; `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`; `conventions/build-and-ship/itch-io.md` + `electron.md` + `layout-and-artifact.md`; `test-design.md`. Read the SDK `CLAUDE.md` in full (console-neutrality; keep-docs-current; `NOTICE.console-kit.txt` must ship).

Hard rules: no `git`; no `rm` (trash/move-aside → `tmp/safe-to-delete/`); Markdown one unwrapped line per paragraph; check `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; if free space is under 5 GB move `$TMPDIR` scratch to a `safe-to-delete` subfolder and SAY SO (do not delete); do not spawn subagents; console-neutral (the how-to-run generic default is SDK; the console blurb is a kit-contract addition); do not present an unchecked claim as verified — actually build and `unzip -l` the outputs.

Constraints: Phase 10 ONLY (#1018 + #1019); `NOTICE.console-kit.txt` ships under `licenses/`; the ROM zip is a kit-made output (M5) and must be stranger-clean; never name a file report/summary/analysis/findings (a `findings/` folder is fine).

Return-shape: your deliverable = the ROM zip target + the `licenses/` relocation, tested, suites + stranger green. Write `findings/HANDOFF.md` and return a terse report: the ROM-zip target with a `unzip -l`, the `licenses/` placement across itch/Electron/ROM zip (and the identified source of the sprawl + what if anything electron-builder controls that stayed), the DoD checks with output, the `npm test` + `test:stranger` results, deviations, and the Stage-B kit-contract note (console-specific how-to-run blurb).

(Model for this spawn: sonnet — set it on the Agent call.)
