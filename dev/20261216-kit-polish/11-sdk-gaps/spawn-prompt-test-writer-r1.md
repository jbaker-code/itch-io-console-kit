You are a TEST-WRITER subagent of the kit-polish core-patch (SDK gaps).
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/11-sdk-gaps" role="test-writer" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/11-sdk-gaps`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/11-sdk-gaps/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-test-writer.md` — your posture / definition of done — deliver the artifact's TESTS; walk the plan's Definition-of-Done table and don't stop until the suite would actually go red when the artifact breaks.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
You are the TEST-WRITER of a CORE-PATCH round in `itch-io-console-kit`. The BUILDER finished items 1–6 (all suites green) and wrote exactly what it left for you. Read `findings/HANDOFF.md` in your working folder FIRST — it records what landed, which inline tests the builder added, and the gaps you fill. Do NOT re-test what the builder already covers; extend to the full matrix and prove the tests can actually fail.

SCOPE OVERRIDE: your findings/scratch stay in the phase folder, but your DELIVERABLE TREE is the SDK's test suite — you MAY add/extend files under `src/tests/`. Do NOT edit `src/` production code (if a test reveals a real bug, record it in `findings/HANDOFF.md` for the orchestrator — do not fix it here). Do NOT touch the kit repos or `node_modules/`.

Fill these gaps the builder named (full context in its HANDOFF.md):
1. The full **credit-flag matrix** across split vs combined licence sentence (kit on/emulator off, kit off/emulator on, both on, both off) — including the electron/about target wherever the sentence renders. Confirm `credits.emulator` now works on its own with the split pair.
2. `CONSOLE_KIT_SAMPLE=1` actually reaching the fake Playwright cli in the electron path (that the `--sample` env propagates end-to-end, not just that the flag parses).
3. A test for the `packKit` copy filter in `strangerEnv` (excludes `node_modules`/`dist`/`itch-io-kit`; rewrites the SDK dep to the tarball; keeps the kit's real `name`/`bin`/`version`).
4. A green `verifyKit` case with a REAL `pad.touch` (the builder's is synthetic) — build a valid pad.touch whose names are in the adapter's button constants, plus the existing negative cases (bad shape, unknown button, `init.icon` pointing nowhere, non-string `init.about`).

For EACH new/extended test, run a mutation probe: break the code path momentarily (in a scratch copy or by a reverted local tweak you do NOT commit) to confirm the test goes red, then restore — report the probe in HANDOFF.md. This is your definition of done: a test that cannot fail is not done.

Everything console-neutral (no NES/GB/GG facts in `src/` outside the fixtures you build in `src/tests/`). Keep the whole suite green at the end; run `npm test` (unit), and `npm run test:stranger` only if you changed stranger coverage (check `df -h /System/Volumes/Data` > 3 GB first; ~617 MB/~120 s). Record exact commands + results in `findings/HANDOFF.md` — never invent counts. Follow Jason's test conventions: `npx --no-install jbc doc conventions/project-structure/test-design.md` and `testing.md`.

Constraints: deliverable tree = `src/tests/` (as granted above); findings + scratch stay in the phase working folder; no git, no rm (trash → `tmp/safe-to-delete/`); scratch → `tmp/test-writer-r1/` or `$TMPDIR/itch-io-console-kit/...`; zero runtime deps; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the test suite + its green-run and mutation-check evidence on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: the tests you added, the exact commands you ran + their results (including the mutation probe that proves a test can fail), the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
