You are a TEST-WRITER subagent of the kit-polish.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/13-sample-dir" role="test-writer" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/13-sample-dir`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/13-sample-dir/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-test-writer.md` — your posture / definition of done — deliver the artifact's TESTS; walk the plan's Definition-of-Done table and don't stop until the suite would actually go red when the artifact breaks.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

Task for this round:
WRITE BOUNDARY (overrides the generic "write ONLY inside the working folder" line below): you add/modify TEST files under `src/tests/` in the `itch-io-console-kit` repo (plus your own `findings/` + `tmp/test-writer-r1/`). Do NOT change production code in `src/build`/`src/tools`/`src/kit` (that is the builder's; if a test reveals a real bug, record it in HANDOFF for the verify↔bug-fixer loop, don't fix it yourself). Do NOT touch the three kit repos or `node_modules`.

The builder (r1, done) added `resolveSampleDir(kitRoot)` to `src/build/layout.mjs` — returns `<root>/example` if it exists, else `<root>/src/example` if that exists, else `<root>/example` (the fallback used only to word the "no example" error). It routed `src/tools/sample/sample-router.mjs`, `src/tools/config/config-router.mjs` (the `--example` default), `src/build/doctor.mjs` (`isKitExample`), and `src/tests/electron/electron.spec.mjs` (`OWN_EXAMPLE`, where `CONSOLE_KIT_SAMPLE` is consumed) through it; and adjusted `src/tests/unit/electron.test.mjs:549` which pinned the old literal. Read the builder HANDOFF: `findings/HANDOFF.md`.

YOUR JOB — add the tests that lock this behaviour, console-neutral, using the Fixture Pocket fake console in `src/tests/fixtures/console/`:
1. A new unit test (e.g. `src/tests/unit/resolve-sample-dir.test.mjs`) for `resolveSampleDir` covering all three layouts against scratch roots built under `scratchDir` (NOT the project): (a) only `example/` exists → returns `<root>/example`; (b) only `src/example/` exists → returns `<root>/src/example`; (c) NEITHER exists → returns `<root>/example` (the error-wording default); and, if both exist, `example/` wins (document that precedence). Use `node:test` + `assert`, zero deps, portable.
2. Cover the `sample` verb's refusal/`does not exist` message path at least at the unit level — assert the message names the resolved dir. If the existing `sample` test already exercises the router, extend it rather than duplicating; otherwise a focused test is fine. Do not spawn real child builds in a unit test.
3. MUTATION CHECK (required, report it in HANDOFF): temporarily break `resolveSampleDir` (e.g. force it to always return `<root>/example`) and show your new test goes RED on the `src/example/`-only case; revert. This proves the test actually binds the fallback, not just the happy path.
4. Keep EVERY existing test green on the current root-`example/` layout. Run `npm test` and record the exact pass/fail/skip counts (baseline was 647 pass / 0 fail before your additions). The browser/electron/stranger suites are the verifier's to run; you need only `npm test` (unit) green, but NOTE in HANDOFF that the Electron spec change (`electron.spec.mjs` + `electron.test.mjs:549`) still needs the Electron suite run by the verifier.

CONSTRAINTS: console-neutral (no NES/GB/GG facts — only Fixture Pocket). No git, no rm (trash → `tmp/safe-to-delete/`). Scratch via `scratchDir(projectRoot, ...)` under `$TMPDIR/itch-io-console-kit/...`. Read Jason's test conventions FIRST: `npx --no-install jbc doc conventions/project-structure/test-design.md` and `.../testing.md`. Never name a file report/summary/analysis/findings.

Constraints: write ONLY inside the working folder above; zero external deps; portable `node <file>`; scratch → `tmp/test-writer-r1/`; never name a file report/summary/analysis/findings (server-side blocked).

Return-shape: your deliverable = the test suite + its green-run and mutation-check evidence on disk, plus `findings/HANDOFF.md`. Return a one-paragraph summary: the tests you added, the exact commands you ran + their results (including the mutation probe that proves a test can fail), the `findings/HANDOFF.md` path, and any caveat.

(Model for this spawn: sonnet — set it on the Agent call.)
