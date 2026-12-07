You are a TEST-WRITER subagent.
<!-- tpm-workflow-spawn phase="dev/20261202-sdk-extract-gb-kit/02-sdk-extract" role="test-writer" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261202-sdk-extract-gb-kit/02-sdk-extract`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261202-sdk-extract-gb-kit/02-sdk-extract/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-test-writer.md` — your posture / definition of done — deliver the artifact's TESTS; walk the plan's Definition-of-Done table and don't stop until the suite would actually go red when the artifact breaks.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
You are the test-writer for this phase (step 3 of the plan Task / method). The builder has landed the SDK in `<project root>/src` with a unit suite (493 pass) and a fixture console; read `findings/HANDOFF.md` (planner and builder sections), `findings/build-plan.md` sections 7 and 8, `findings/test-ledger.md` and `findings/deviations.md` first. Your job is to close the test rows of the Definition of Done: (1) carry the ten browser specs over from `<project root>/tmp/nes-kit-copy/src/tests/browser` so `npm run test:browser` is green against a single file built from the fixture console; (2) the Electron suite on the fixture build; (3) the seam tests the Definition of Done names and the leftovers the builder lists for you (retune `lib/page.mjs`, an async-adapter entry and spec, a theme-completeness test); (4) complete `findings/test-ledger.md`. On the Electron `links` test: it is known to be intermittent in this VM even in the untouched NES copy (see `../01-nes-copy-baseline/findings/verifier-r1-v1-verdict.md`), and the builder saw it fail twice here. Find the actual cause. If it is the environment and not the app, you may make the test robust to it, but record exactly what you changed and why in the test ledger; do not weaken what the test proves (that an external link reaches `shell.openExternal`). Write-boundary exception for this round: besides the working folder you own `<project root>/src/tests/` and the test scripts in the root `package.json`. If a test exposes a real defect in SDK source, fix it only when the fix is small and local, and record it in `findings/deviations.md`; otherwise report it. Keep test scratch in `os.tmpdir()`, small, and never copy the whole project per test. Add your own dated section to `findings/HANDOFF.md`. Do not touch `tmp/nes-kit-copy`, `../itch-io-nes-kit`, `README.md`, `CLAUDE.md` or `docs/`. Never run git or `rm`. Never name a file `findings.md` or `results.md`.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/test-writer-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the test suite + its green-run and mutation-check evidence on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: the tests you added, the exact commands you ran + their results (including the mutation probe that proves a test can fail), the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
