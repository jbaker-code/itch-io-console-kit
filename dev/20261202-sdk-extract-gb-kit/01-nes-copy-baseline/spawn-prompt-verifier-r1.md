You are a VERIFIER subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline" role="verifier" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — your posture / definition of done — report a VERDICT, not a repair; walk the plan's Definition-of-Done table row by row and adversarially attack each claim.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

HARD RULE — you report a VERDICT, you do not repair: never fix or build the artifact you are verifying. Exercise it adversarially with whatever tools are available, but any fix belongs to a different round.

Task for this round:
Verify the phase deliverable against the plan Definition of Done: the NES kit copy at `<project root>/tmp/nes-kit-copy` and the baseline recorded in `findings/` (start at `findings/HANDOFF.md` and `findings/baseline.md`). Points to press on: (a) the builder reports 505 unit tests (504 pass, 1 skip) where the plan expected 488 — establish the true count and why it differs; (b) the builder says `tools/measure-baseline.mjs` had its unit-count parser fixed AFTER its only full run — run it and check it reproduces the recorded counts and hashes; (c) the Electron `links` test was reported flaky (2 failures, then a pass) — rerun and characterise it; (d) the builder built Electron desktop zips, which the plan said not to — check the suite really needs them and that none landed in `findings/`; (e) re-run `tools/manifest.mjs` and confirm the real `../itch-io-nes-kit` is byte-identical to `findings/nes-kit-original-manifest.txt`. The real NES kit is strictly read-only: no install, build or test run there. You may run commands inside `tmp/nes-kit-copy` but do not edit its source. Scratch in `os.tmpdir()`. Never run git or `rm`. Never name a file `findings.md` or `results.md`.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/verifier-r1-v1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your verdict to `findings/verifier-r1-v1-verdict.md` (per-row PASS/FAIL + exact command + observed result; overall PASS/FAIL; concerns), and a short summary: overall verdict + any FAIL/concern. Do NOT modify the tool or tests.

(Model for this spawn: sonnet — set it on the Agent call.)
