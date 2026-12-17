# Pre-task acceptance — 09-stranger-test-docs round

**Round:** 09-stranger-test-docs (epic kit-polish, Stage A / console-kit).

**Roster:** team `ship` — builder then verifier on Sonnet, verify↔bug-fixer loop on FAIL.

**Definition of done:** the Phase 09 acceptance triples from `01-design/findings/build-plan.md` §per-item (stranger test, N8, M7) and §phase-map — the automated "stranger" test (`src/tests/stranger/` + a `test:stranger` script, NOT in `npm test`), M7 (CHANGELOG + pin-by-tag docs), N8 (file:-linking docs), and a full docs sweep so all five docs (`kit-contract`, `technical`, `source-layout`, `testing`, `tools/README`) match the code after phases 02-08, including clearing the deferred stale "example/" wording and stale code comments.

**Accepted:** standing autonomous-train grant (jbc-train-auto-run, Jason 2026-12-16); the epic's Gate-B spawn sign-off covers subsequent Stage-A phases. HEAVY phase — df-gate before the build, keep scratch under `$TMPDIR`, clean up the temp project after.
