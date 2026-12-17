# Pre-task — phase 13 (sample-dir): configurable sample/example directory in the core

**Accepted:** Jason chose "new core round, then src/" when the NES adapt-cleanup planner surfaced that the core `sample` verb (and `config docs` default `--example`, `electron test --sample`, and doctor's `isKitExample`) hard-code `<kit.root>/example`, which breaks `npm run sample` once a kit moves `example/` under `src/`. This phase adds the principled SDK fix so all three kits can then relocate their sample cleanly. Session 0007 decision #55.

## Scope (accepted)

Add one console-neutral resolver `resolveSampleDir(kitRoot)` that prefers an existing `example/` and falls back to `src/example/` (and defaults to `example/` for error messaging when neither exists). Route all four hard-coded sites through it:

- `src/tools/sample/sample-router.mjs:40` — the `sample` verb's `example` dir.
- `src/tools/config/config-router.mjs:243` — the default `--example` fallback (`<dir>/<CONFIG_FILE>`).
- `src/build/doctor.mjs:74` — `isKitExample` (so `doctor --game src/example` keeps its softening).
- `src/tools/electron/electron-router.mjs` — the `--sample`/`CONSOLE_KIT_SAMPLE` path (and whatever consumes `CONSOLE_KIT_SAMPLE` in the electron test spec) resolve the same dir.

Backward-compatible: with `example/` still at root (current state of all three kits) behaviour is unchanged; once a kit moves to `src/example/` the resolver finds it. No kit-manifest field required (fallback chain keeps `SDK_REQUIRED_KEYS`/docs churn out of it) — the builder may propose a manifest field instead if it is clearly better, but default to the fallback chain.

Tests: Fixture Pocket unit test proving resolution for both layouts (root `example/`, `src/example/`, and neither). Docs: `docs/kit-contract.md` (the sample/example section), `CHANGELOG.md`, `docs/source-layout.md` if a file is added, `CLAUDE.md` status line.

## Out of scope

The kit-side `example/` -> `src/example/` move itself (that is each kit's adapt-cleanup phase 02, which resumes after this core round is pushed + the kits re-`npm update`). No git, no publish (Jason gates).

## Team

Full-team charters scaffolded; orchestrator runs builder -> test-writer -> documentarian -> verifier (planner skipped — scope is fully mapped by the NES planner's recon in `../../../itch-io-nes-kit/dev/2026-12-16-kit-polish/02-nes-adapt-cleanup/findings/build-plan.md` §B1). Verify<->bug-fixer on FAIL only (auto-run cap 3 then halt). Sonnet.
