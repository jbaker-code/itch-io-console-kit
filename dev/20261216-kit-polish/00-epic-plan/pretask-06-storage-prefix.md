# Pre-task acceptance — 06-storage-prefix round

**Round:** 06-storage-prefix (epic kit-polish, Stage A / console-kit).

**Roster:** team `ship` — builder then verifier on Sonnet, verify↔bug-fixer loop on FAIL.

**Definition of done:** the Phase 06 acceptance triples from `01-design/findings/build-plan.md` §phase-map / §per-item M6 — `shell.storagePrefix` is a kit manifest field (SDK default `console-kit`), the page/boot and the core `electron.spec.mjs` both read it, and the Electron save test passes with a non-`console-kit` prefix.

**Accepted:** standing autonomous-train grant (jbc-train-auto-run, Jason 2026-12-16); the epic's Gate-B spawn sign-off covers subsequent Stage-A phases. Near-independent; note Phase 02 already added `shell.storagePrefix` to config/base defaults.
