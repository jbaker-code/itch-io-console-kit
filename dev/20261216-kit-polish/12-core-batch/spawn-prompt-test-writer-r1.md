You are a TEST-WRITER subagent of the kit-polish.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/12-core-batch" role="test-writer" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/12-core-batch`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/12-core-batch/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-test-writer.md` — your posture / definition of done — deliver the artifact's TESTS; walk the plan's Definition-of-Done table and don't stop until the suite would actually go red when the artifact breaks.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

You are the TEST-WRITER for the batched core-fix round in `@jbaker-code/itch-io-console-kit`, following the builder who landed the inliner comment-strip (GAP-8/12/12b) and the GAP-9/10/11/13/14 + string-drift fixes, each with a test, core suites green (unit 644, browser 53, electron 7+3, stranger 11/11). Close the two coverage holes the builder named and prove every load-bearing new test can actually fail. Do NOT re-do the builder's work; keep the suites green. Console-neutral. Do NOT touch the three kits or git.

WRITE BOUNDARY — this overrides the generic "write ONLY inside the working folder" line below. Your real write boundary is the core repo's `src/tests/**` (plus any pinned-string file a new test forces — note it in HANDOFF) AND this phase working folder. OFF-LIMITS: the NES/GB/GG kits; git.

READ ORDER — after `charter-test-writer.md` and `plan.md`, read `findings/HANDOFF.md` (builder section = what landed + the two TODOs for you) and `findings/risk-map.md`.

YOUR DELIVERABLES:
1. **Token-equality safety-net test (builder TODO):** a test that feeds `stripJsComments` (or the inline path) input where stripping WOULD change a token, and asserts it throws `InlineError`. This proves the guard that protects against the strip corrupting code actually fires — without it the safety net is unverified. Also a positive test: a docblock with `one-hundred-squares`/`<contact-email>` is stripped, while a `/*! @license */` banner, a `// ── module` marker, and comment-like text INSIDE a string / template literal / regex all SURVIVE (the strip must never touch non-code).
2. **Mutation proofs for all five fixes (builder didn't run them):** break each, watch its test go red, restore byte-identical, re-run. At minimum: put a leaking docblock back → the built-page no-leak test red; break `defaultPresses` so it emits `a` on an a-less adapter → the GAP-14 test red; make the Electron spec ignore `paths` again → the GAP-9 `layered-paths.test.mjs` red; remove the `touch.css` wrap → the synthetic-pad browser test red (the builder already saw this one fail pre-fix — reproduce + record it); make `rom check --game` ignore the folder's legacy presses → the GAP-10 test red. Preserve the command + red/green in HANDOFF.
3. **Any thin coverage you find** across the five fixes (e.g. the `config where` "resolves to" line, the both-files throw on `rom check --game`), added as real assertions, not smoke.

Keep the whole thing console-neutral and in the core's test style (`src/tests/unit`, `src/tests/browser`, the fixture console). The three kits WILL be red against this core change until the adaptation round — that is expected, do NOT touch them or try to make them green.

MUTATION PROOF is your charter's bar: a test you have never seen fail is a test you do not yet know works. RUN each probe; do not just describe it.

Constraints: write per the WRITE BOUNDARY above (NOT "only inside the working folder"); console-neutral; NO git; NO rm (trash → `tmp/safe-to-delete/`); build/test scratch under `$TMPDIR/itch-io-console-kit/...` via `scratchDir`/`scratchRoot`, NOT the project `tmp/` (phase `tmp/test-writer-r1/` only for tiny notes); run `df -h /System/Volumes/Data` before the heavy steps (stranger + any electron build) and stop + report under 3 GB free (disk is ~6.8 GB now); web testing is Playwright; never name a file report/summary/analysis/findings — use `verdict.md`/`notes-<topic>.md`/`HANDOFF.md`.

Return-shape: your deliverable = the test suite + its green-run and mutation-check evidence on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: the tests you added, the exact commands you ran + their results (including the mutation probe that proves a test can fail), the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
