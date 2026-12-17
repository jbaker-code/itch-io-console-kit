# Pre-task acceptance — 07-init-sample-listing round

**Round:** 07-init-sample-listing (epic kit-polish, Stage A / console-kit).

**Roster:** team `ship` — builder then verifier on Sonnet, verify↔bug-fixer loop on FAIL.

**Definition of done:** the Phase 07 acceptance triples from `01-design/findings/build-plan.md` §commands and §per-item M8/N5 — M10 (`npx <kit> init`: writes `itch-io-kit.cfg` + the `./itch-io-kit/` skeleton + `.gitignore` + placeholder icon; npx-only, no package.json edit by default, `--with-scripts`, `--dry-run`, idempotent, never-overwrites, never on install), M8 (explicit `sample` verb building the example into its own folder; the silent empty-`game/`→`example/` fallback gated), and N5 (clean the starter listing template of Jason's habits / pre-answered AI question / wrong commands / private paths / always-listed privacy file).

**Accepted:** standing autonomous-train grant (jbc-train-auto-run, Jason 2026-12-16); the epic's Gate-B spawn sign-off covers subsequent Stage-A phases. Builds on the Phase 02 `paths` seam + resolver.
