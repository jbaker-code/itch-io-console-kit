You are a BUILDER subagent — 04-output-rombuild, round r1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/04-output-rombuild" role="builder" -->

Working folder (notes/scratch ONLY inside here; you also edit the Phase-04 product source named below):
`dev/20261216-kit-polish/04-output-rombuild`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/04-output-rombuild/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-builder.md` — your posture (ship the artifact + passing checks).
2. Your plan: `plan.md` — the task, the five-row Definition of Done, the method, the reading list, the constraints.
3. The AUTHORITATIVE spec: `../01-design/findings/build-plan.md` §per-item M5 and M12 (cited files + lines) and §risks R5 (do not over-exclude a legitimate passthrough). The seam you build on: `../02-config-foundation/findings/HANDOFF.md` (the `paths`/`resolved` config, `outputNames(config,{os,arch,projectRoot})`, `paths.dist` default `./itch-io-kit/dist/`).
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Implement M5 and M12 exactly as `build-plan.md` specifies. M5: make `src/build/build-all.mjs` `record.outputs` list ONLY the files the build itself produced (track the step outputs, or restrict `listOutputs` to the known internal subfolders single-file/itch-io/electron plus the `outputNames` names) — not every file in `dist/`; and invert `src/build/release.mjs` `planSnapshot`/`writeSnapshot` so it snapshots ONLY recognised build outputs and IGNORES unknown files (today it copies arbitrary non-recognised files — the real bug), while still listing a legitimate passthrough a game wants (R5 — do not over-exclude). M12: add a first `romBuild` step in `planSteps` that runs `config.romBuild` (if set) before the icon step and stops the build non-zero on failure; add an SDK helper `resolveRomSource({ config, paths })` that, when `config.rom` is an out-of-folder path (contains `/` or `..`), copies it into `paths.game` and hands a bare name to the rest of the pipeline (a bare filename keeps working unchanged). The `vRom` schema validator that currently rejects a path lives in the KIT schema — do NOT edit a kit; record the "vRom accepts a path" relaxation as a kit-contract note in your HANDOFF for Stage B. N9 (ONLY if cheap): same OS default for `build all` and `build electron`, and skip-rebuild-when-unchanged — skip if it risks the budget. Add tests on the Fixture Pocket kit for each DoD row and re-run the suites to prove the Phase 03 baseline stays green (unit 566 / browser 43 / electron 6+3, plus your new tests). Follow the build-plan; record any deviation + justification in `findings/HANDOFF.md`.

Write boundary: product source — ONLY `src/build/build-all.mjs`, `src/build/release.mjs`, a new SDK helper module for `resolveRomSource` (under `src/build/`), `src/build/names.mjs` only if the output-listing needs it, the relevant test files under `src/tests/`, and the Phase-04 sections of `docs/kit-contract.md` (§2/§12) + `docs/technical.md`. Do NOT touch the config resolver core (`kit-config.mjs`), placeholders/credits (about-screen/notices/shell-texts), itch-scenes/verify, init/sample, touch, the electron app internals, or any kit repo. Scratch → `$TMPDIR/itch-io-console-kit/kit-polish-04/`.

Jason's conventions, not inherited (from the SDK root; `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`, `conventions/build-and-ship/layout-and-artifact.md` (dist/releases layout + staleness), `test-design.md`. Read the SDK `CLAUDE.md` in full.

Hard rules: no `git`; no `rm` (trash → `tmp/safe-to-delete/`); Markdown one unwrapped line per paragraph; check `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; do not spawn subagents; console-neutral (no console facts in `src/` outside tests); do not present an unchecked claim as verified.

Constraints: Phase 04 ONLY (M5 + M12, N9 if cheap); do not over-exclude a legitimate release passthrough (R5); never name a file report/summary/analysis/findings (a `findings/` folder is fine).

Return-shape: your deliverable = M5 + M12 implemented and tested, suites green. Write `findings/HANDOFF.md` and return a terse report: files changed, the DoD checks each with the command output proving pass/fail, any deviations with justification, and the `vRom`-accepts-a-path kit-contract note for Stage B.

(Model for this spawn: sonnet — set it on the Agent call.)
