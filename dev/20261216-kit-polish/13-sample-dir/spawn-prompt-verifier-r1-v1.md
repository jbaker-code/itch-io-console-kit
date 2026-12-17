You are a VERIFIER subagent of the kit-polish.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/13-sample-dir" role="verifier" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/13-sample-dir`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/13-sample-dir/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — your posture / definition of done — report a VERDICT, not a repair; walk the plan's Definition-of-Done table row by row and adversarially attack each claim.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

HARD RULE — you report a VERDICT, you do not repair: never fix or build the artifact you are verifying. Exercise it adversarially with whatever tools are available, but any fix belongs to a different round.

Task for this round:
Independently VERIFY phase 13 (sample-dir) against the plan's Definition-of-Done table. You REPORT a verdict; you do NOT fix (if something fails, write it up precisely so a bug-fixer can act). Write `findings/verifier-r1-v1-verdict.md` with an explicit PASS or FAIL and the evidence.

WHAT CHANGED THIS ROUND: the builder added `resolveSampleDir(kitRoot)` to `src/build/layout.mjs` (returns `<root>/example` if it exists, else `<root>/src/example`, else `<root>/example` for the "no example" error; `example/` wins if both exist), routed through `src/tools/sample/sample-router.mjs`, `src/tools/config/config-router.mjs` (the `--example` default), `src/build/doctor.mjs` (`isKitExample`), and `src/tests/electron/electron.spec.mjs` (`OWN_EXAMPLE`/`CONSOLE_KIT_SAMPLE`), plus a one-line pin fix at `src/tests/unit/electron.test.mjs:549`. The test-writer added `src/tests/unit/resolve-sample-dir.test.mjs` (5 tests, mutation-proven). The documentarian updated `docs/kit-contract.md`, `CHANGELOG.md`, `docs/testing.md` (unit 647→652), `docs/source-layout.md`, `CLAUDE.md`. Read `findings/HANDOFF.md` (all three sections).

VERIFY, running every check yourself (paste real output; do not trust the handoffs):
1. `npm test` — expect 652 pass / 0 fail / 0 skip. Record the real numbers.
2. `npm run test:browser` — expect unchanged (baseline 55 from phase 12). Record.
3. ELECTRON (the spec change MUST be exercised): `df -h /System/Volumes/Data` first (need >3 GB; the mac build is ~1 GB of scratch — if under 5 GB after, sweep to `tmp/safe-to-delete/` or os-tmpdir and note it). `npm run build:electron:mac` then `npm run test:electron`. Expect the phase-12 baseline (7 pass + 3 skip). Record; this is the row that proves `OWN_EXAMPLE`/`electron.test.mjs:549` still hold.
4. `npm run test:stranger` — expect 11/11 (baseline). Record.
5. DoD rows directly: (a) grep `src/` outside `src/tests/` for `join(.*'example')` / `resolve(.*'example')` → only the resolver in `layout.mjs` and the `--example` OPTION NAME in `config-router.mjs` may match; no other literal. (b) Confirm `resolveSampleDir` is NOT added to `package.json` `exports`. (c) Backward compatibility: all suites green with `example/` still at root (today's layout) — that IS the current repo state, so the green runs above prove it. (d) Console-neutral: no NES/GB/GG/console strings added to `src/` outside tests (grep the changed files). (e) Docs: spot-check that kit-contract + CHANGELOG + testing describe the resolution without overclaiming that a kit has moved (none has).
6. OPTIONAL adversarial mutation (cheap, strengthens the verdict): break the fallback in `layout.mjs` (force always-`example`), confirm `resolve-sample-dir.test.mjs` goes RED, revert. Only if time permits; note whether you did it.

Judge against the DoD table in `plan.md`. If every row holds → PASS. If any fails → FAIL with the exact failing check, command, output, and the file:line a fixer should look at. Note any flake (re-run once to see if it reproduces) and label it as such.

CONSTRAINTS: no git, no rm (trash → `tmp/safe-to-delete/`, or os-tmpdir for big Electron scratch). Scratch under `$TMPDIR/itch-io-console-kit/...`. Do NOT touch the kits or `node_modules`. Do NOT edit production code or docs (you verify, not fix). Never name a file report/summary/analysis/findings — the verdict file is `verifier-r1-v1-verdict.md`.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/verifier-r1-v1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your verdict to `findings/verifier-r1-v1-verdict.md` (per-row PASS/FAIL + exact command + observed result; overall PASS/FAIL; concerns), and a short summary: overall verdict + any FAIL/concern. Do NOT modify the tool or tests.

(Model for this spawn: sonnet — set it on the Agent call.)
