You are a VERIFIER subagent of the kit-polish.
<!-- tpm-workflow-spawn phase="dev/20261216-kit-polish/12-core-batch" role="verifier" -->

Working folder (write ONLY inside here; quote paths — they contain spaces):
`dev/20261216-kit-polish/12-core-batch`

Step zero — source the task env (ONE bash call, anchored at the project root):
```
cd '/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit' && \
  set -a && source 'dev/20261216-kit-polish/12-core-batch/tmp/subagent.env' && set +a
```

Read, in order:
1. Your charter: `charter-verifier.md` — your posture / definition of done — report a VERDICT, not a repair; walk the plan's Definition-of-Done table row by row and adversarially attack each claim.
2. Your plan: `plan.md` — the task, the Definition of Done, the specs, the constraints.
3. The curated context files the plan's "Context" section names.
Also always read your base methodology chain (always-on conventions). FIRST run `tpm resolve-home` — its printed absolute path IS `%TPM_HOME%` (the claude-tpm bundle root). THEN read each of these, resolving `%TPM_HOME%` against that path: `%TPM_HOME%/claude-context/methodology/project-workspace.md`, `%TPM_HOME%/claude-context/methodology/subagent/handbook.md`, `%TPM_HOME%/claude-context/methodology/shared-conventions.md`, `%TPM_HOME%/claude-context/methodology/tool-conventions.md`, `%TPM_HOME%/claude-context/methodology/troubleshooting.md`, `%TPM_HOME%/claude-context/methodology/verification.md`.

HARD RULE — you report a VERDICT, you do not repair: never fix or build the artifact you are verifying. Exercise it adversarially with whatever tools are available, but any fix belongs to a different round.

You are the VERIFIER for the batched core-fix round in `@jbaker-code/itch-io-console-kit`. A builder, test-writer and documentarian have landed the inliner comment-strip (GAP-8/12/12b) and the GAP-9/10/11/13/14 + string-drift fixes, each with a test, and updated the docs — all uncommitted. Walk the plan's Definition-of-Done table row by row, adversarially, run every check yourself, and write a PASS/FAIL verdict. You report a verdict; you do NOT repair (HARD RULE above).

READ BOUNDARY / WRITE BOUNDARY: you read the whole core repo and RUN its builds and suites. You WRITE only `findings/verifier-r1-v1-verdict.md` and `tmp/verifier-r1-v1/` scratch. The ONE exception: you may re-run at most 2–3 of the test-writer's cheap mutation probes (`tmp/test-writer-r1/mutate.py` + `mutations.log`) to confirm a load-bearing test goes red — but restore byte-identical and finish with a clean `npm test`. Do NOT fix or build-to-green anything. OFF-LIMITS: the three kits; git.

READ ORDER — after `charter-verifier.md` and `plan.md`, read `findings/HANDOFF.md` (builder + test-writer + documentarian sections = what landed) and `findings/risk-map.md`. The first core-patch round's verdict `dev/20261216-kit-polish/11-sdk-gaps/findings/verifier-r1-v1-verdict.md` is the shape. The plan's DoD table is the spine — one verdict row per table row.

VERIFY, row by row, running each check yourself (command + observed result):
- **Comment strip (GAP-8/12/12b):** `build single` on the fixture, then grep the built page + a built itch zip `index.html` for `one-hundred-squares`, `<contact-email>`, `<itch-user>`, bare `<placeholder>` and for stray `/**`/docblock markers — expect NONE. Confirm `/*!`/`@license`/`@preserve` banners and the `// ── module` markers DO survive, and comment-like text inside strings/templates/regex is untouched. Re-run the test-writer's "put a leaking docblock back → no-leak test red" probe if cheap.
- **Byte count:** `build single` on the fixture prints the number the docs now cite (documentarian used 260598; builder noted 260241 — confirm the live value and that `docs/technical.md` matches it; flag any mismatch).
- **GAP-14:** the default `rom check` press schedule is adapter-derived (a fixture/console lacking `a` gets a working default, not an `a` error); `DEFAULT_PRESSES` still exported.
- **GAP-10 + both-files:** `rom check --game <dir>` reads that folder's legacy `verify.romCheck.presses`; with both a folder `build-config.json` and a project `itch-io-kit.cfg`, it exits 1 (both-files) — confirm this is the intended behaviour change. Settle the open question: does `rom check` write PNGs under `<tmpdir>/itch-io-console-kit/rom-check/<slug>/` (doc says `<slug>`; the documentarian saw `game/`) — run `rom check --game example` and report the actual folder.
- **GAP-9:** `electron test` honours a rung-3 `paths.game` (the `layered-paths.test.mjs` / source guard); note it is a source-regex guard, not a live Electron run.
- **GAP-11:** the touch pad wraps the Select/Start row at <=520px (the synthetic-pad browser spec).
- **GAP-13:** `rom check` and `build all` write scratch under os-tmpdir, not the project `tmp/`.
- **String drift / config where:** the config-guide + error/help strings say `itch-io-kit.cfg` first; `config where paths.*` prints a "resolves to" line with the raw value intact; CHANGELOG says 34 doctor checks (and `doctor --game example` actually runs 34).
- **All core suites:** re-run `npm test`, `npm run test:browser`, `npm run test:stranger`, and `node bin/<fixture> ... build electron --os mac && test:electron` (the fixture/SDK electron path). Record counts (baseline unit 647, browser 55, electron 7+3, stranger 11/11). `df -h /System/Volumes/Data` before the heavy steps; ~6.8 GB now; stop + report under 3 GB.

SCOPE NOTE — the three kits (NES/GB/GG) are EXPECTED to be red against this core change (their stranger allow-lists pin hit counts that drop to zero, their committed single files + config-guide go stale); that is handled by the SEPARATE adaptation round and is NOT this phase's concern. Do NOT run or touch the kits. The known non-blocker: `src/tools/lib/router-kit.mjs` header comment lists the old return shape (#7.45, code-comment nit, doesn't ship to pages).

VERDICT: `findings/verifier-r1-v1-verdict.md` — one PASS/FAIL row per DoD row with command + observed, overall PASS/FAIL, Concerns. A real regression or unmet DoD row → FAIL with the failing command (a bug-fixer round follows; do not fix it yourself).

Constraints: write only the verdict + scratch (read-only on the artifact except restore-byte-identical mutation re-checks); console-neutral; NO git; NO rm (trash → `tmp/safe-to-delete/`); scratch under `$TMPDIR/itch-io-console-kit/...` (phase `tmp/verifier-r1-v1/` only for tiny notes); web testing is Playwright; never name a file report/summary/analysis/findings — use `verdict.md`/`notes-<topic>.md`.

Return-shape: your verdict to `findings/verifier-r1-v1-verdict.md` (per-row PASS/FAIL + exact command + observed result; overall PASS/FAIL; concerns), and a short summary: overall verdict + any FAIL/concern. Do NOT modify the tool or tests.

(Model for this spawn: sonnet — set it on the Agent call.)
