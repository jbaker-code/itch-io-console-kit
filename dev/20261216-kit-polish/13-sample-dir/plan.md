# Plan — 13-sample-dir

> Structure only. The charter (posture / definition of done) lives in the separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

The three kits are moving their shipped sample `example/` under `src/` so it ships in the npm tarball (Jason's decision). But four core sites hard-code `<kit.root>/example`, so `npm run sample` and friends break once a kit relocates. This phase adds the principled SDK fix — a single resolver that finds the sample dir in either place — so the kits can relocate cleanly. Full accepted scope: `../00-epic-plan/pretask-13.md`. The blast-radius recon is in the NES adapt-cleanup planner's output: `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/dev/2026-12-16-kit-polish/02-nes-adapt-cleanup/findings/build-plan.md` §B1 + §4 (R8). This is a core (SDK) change: console-neutral, no NES/GB/GG facts.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| One resolver finds the sample dir in either layout | new `resolveSampleDir(kitRoot)` (home: `src/tools/lib/router-kit.mjs` or `src/build/layout.mjs` — builder's call, must be reachable by all four callers without widening the public `exports` map) | returns `<root>/example` when it exists, else `<root>/src/example` when that exists, else `<root>/example` (for the "does not exist" error message). Pure, uses `fs.existsSync`. |
| All four hard-coded sites route through it | `src/tools/sample/sample-router.mjs:40`, `src/tools/config/config-router.mjs:243`, `src/build/doctor.mjs:74` (`isKitExample`), `src/tools/electron/electron-router.mjs` (`--sample`/`CONSOLE_KIT_SAMPLE`, incl. wherever the electron test spec consumes `CONSOLE_KIT_SAMPLE`) | grep shows no remaining `join(KIT_ROOT, 'example')`-style literal outside the resolver; each site calls the resolver |
| Backward compatible | existing suites | with `example/` at root (today's layout, and the Fixture Pocket fixture) every current test still passes unchanged; `npm test` green |
| Both layouts proven | new Fixture Pocket unit test | a test that creates a scratch kit root with `example/` only, then `src/example/` only, then neither, and asserts the resolver + at least the `sample` refusal message resolve correctly |
| Neutral, no console facts | `src/` outside tests | no NES/GB/GG/console strings added; `shell-boundary`/source-audit style guards still green |
| Docs current | `docs/kit-contract.md`, `CHANGELOG.md`, `docs/source-layout.md` (if a file is added), `CLAUDE.md` status | the sample/example section documents the `example/` → `src/example/` resolution; CHANGELOG has a phase-13 entry; doctor-check count updated if it changes |
| All suites green | unit/browser/electron/stranger | `npm test` + browser + electron + stranger all green; counts updated in `docs/testing.md` |

## Task / method

Full-team charters are present; the orchestrator runs **builder → test-writer → documentarian → verifier** (planner skipped — the NES planner already mapped the blast radius; see the file above). Verify↔bug-fixer on FAIL only (cap 5 / auto-run cap 3 then halt). Default design = the fallback chain (no kit-manifest field, so no `SDK_REQUIRED_KEYS`/kit-contract churn); the builder may instead add a manifest field only if clearly better, and must then update `define-kit.mjs` + kit-contract. Keep `example/`-first so nothing breaks before the kits move.

## Tools & MCP

Baseline Read/Grep/Glob/Edit/Write/Bash. No git (Jason), no rm (trash → `tmp/safe-to-delete/`, prefer os-tmpdir). Scratch under `$TMPDIR/itch-io-console-kit/...` via `scratchDir`. Playwright for web. `df -h /System/Volumes/Data` before heavy builds; under 3 GB stop.

## Context — folders to read

- `../00-epic-plan/pretask-13.md` — accepted scope.
- The NES planner recon: `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/dev/2026-12-16-kit-polish/02-nes-adapt-cleanup/findings/build-plan.md` (§B1 the four sites + exact line numbers; §4 R8 doctor softening).
- `dev/20261216-kit-polish/12-core-batch/findings/HANDOFF.md` — the prior core round's shape and conventions.
- `docs/kit-contract.md`, `docs/source-layout.md`, `docs/technical.md`; `CLAUDE.md`; Jason's conventions via `npx --no-install jbc doc` (code-design, test-design, voice).

## Deliverables

Core source + test + doc changes (uncommitted, for Jason to review + push). `findings/HANDOFF.md` per agent. Verifier `verdict.md`. No publish, no git.

## Constraints

Scope boundary: the console-kit repo only. `node_modules` read-only. Do NOT touch the kits. No git, no rm. Keep the SDK free of console facts. Model sonnet.

## When done

Each agent ends with a terse `findings/HANDOFF.md`. The verifier writes a PASS/FAIL `verdict.md` against the DoD and reports suite counts. Phase is "ready for Jason's review + push" — it does not publish. After the push, the three kits re-`npm update` and their phase-02 adapt-cleanup trains resume (now with a clean `example/` → `src/example/` move).
