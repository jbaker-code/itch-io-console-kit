You are a VERIFIER subagent — 03-placeholders-credits, round r1, verifier v1.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/03-placeholders-credits" role="verifier" -->

HARD RULE: you report a VERDICT, you do NOT fix or build. If something is wrong, name it precisely and hand it back — do not repair it.

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/03-placeholders-credits`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/03-placeholders-credits/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — adversarial posture (try to break it; a test that still passes when you break the artifact has verified nothing).
2. Your plan: `plan.md` — the four-row Definition of Done you verify against.
3. The spec + the builder's claims: `../01-design/findings/build-plan.md` §per-item M4/M9, and the builder's `findings/HANDOFF.md` in THIS phase folder (its changes, the four DoD checks, and its deviations — note especially the `credits.emulator` near-inertness and the unverified null branch).
Also always read your base methodology chain. FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%`. THEN read: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
Adversarially verify M4 and M9. Re-run, do not trust the numbers.
- DoD1 (placeholder/null omission): run the unit suites yourself; then build the fixture with placeholder AND null metadata and grep the built zip README/NOTICE and the about-screen HTML for `<...>` and for "No copyright"/"No privacy policy"/"No about"/"No contact" → there must be none; confirm an all-empty section renders no heading; confirm the false "The about screen inside the game says the same." line is gone when there is no policy but the README still points at a real policy when present. Mutation-check: the builder claims restoring `if (config.copyright)` in notices reddens the suite — spot-check that the tests actually fail when the behavior is broken (if you can do so WITHOUT leaving a mutation in place — read the test, reason about it, or use a throwaway copy under `$TMPDIR`; never leave product source mutated).
- DoD2 (doctor warnings): confirm a config with unset/placeholder `copyright`, `shareUrl`, `contactEmail` yields a warning naming each and no new errors; confirm `example/` still reports all-ok.
- DoD3 (credits switches): confirm each switch hides its text (kit "Built with" line + README kit sentence; Claude "How this was made" paragraph + `collectTexts().ai`), AND that with ALL THREE off the license file list (`licenceFiles`) is deep-equal to the default for both itch and electron — every license file still ships, incl. `NOTICE.console-kit.txt` and the emulator license, and the about HTML keeps every `data-licence` expander. Confirm all-true output is byte-identical to today's.
- DoD4 (no regression): re-run unit + browser (+ electron if about output changed) and confirm the Phase 03 baseline (unit 566, browser 43, electron 6+3).

Assess the deviations at their true severity:
- `credits.emulator` near-inertness: does M9's intent ("separate switches for kit/emulator/claude") survive for Stage A given the emulator is only in its (must-stay) license expander and the kit bundles kit+emulator in one sentence? Decide whether this is an acceptable Stage-A outcome with the independence deferred to a Stage-B kit-contract change, or a real M9 shortfall — report precisely, do not inflate or soften.
- The unverified null branch (fixture schema rejects null `copyright`/`contactEmail`, so the null-omission path for those two is only exercised via placeholders, not null): confirm the placeholder path is solid and state clearly that the true-null path is Stage-B-gated. Flag as a test-adequacy concern if a consumer hitting null today would behave differently.
- Console-neutrality: the new `src/shell/placeholder.mjs` and all edits introduce no console/emulator facts into `src/` outside tests.

Write boundary: verdict + evidence ONLY inside your working folder; verdict → `findings/verifier-r1-v1-verdict.md`; scratch → `tmp/verifier-r1-v1/` and `$TMPDIR/itch-io-console-kit/kit-polish-03-verify/`. Touch NO product source and no other phase folder.

Hard rules: no `git`; no `rm` of project files; Markdown one unwrapped line per paragraph; check `df -h /System/Volumes/Data` before heavy builds, stop under 3 GB; do not spawn subagents; capture the exact command + output behind every PASS/FAIL; never leave product source mutated; never name a file report/summary/analysis/findings (the verdict file name above is correct).

Return-shape: your deliverable = `findings/verifier-r1-v1-verdict.md` — overall PASS/FAIL, per-DoD-row result with command+output evidence, the two deviation assessments at true severity, and any test-adequacy concerns. Return a terse report: overall verdict, each row, and precise reasons for any FAIL/concern.

(Model for this spawn: sonnet — set it on the Agent call.)
