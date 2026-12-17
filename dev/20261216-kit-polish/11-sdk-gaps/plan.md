# Plan — 11-sdk-gaps (core-patch round)

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

The Stage-A core (`@jbaker-code/itch-io-console-kit`) shipped and was pushed, then Stage B began with the NES kit. The NES-kit planner hit **7 SDK gaps** where the kit cannot do its job without a core change — and CLAUDE.md is explicit: *where a kit hits an SDK gap, the fix goes in the SDK with a test, never a workaround in the kit.* So before any kit proceeds, this round patches the core for those gaps (the fixes are console-neutral and benefit all three kits: NES now, Game Boy and Game Gear later), adds the missing CHANGELOG shipping, and corrects the "pin by tag" docs to "track `main` HEAD" (Jason's call — no tag). Then Jason re-pushes `main` and the kit trains resume.

This is phase 11 of the Stage-A kit-polish epic — a deliberate reopen, not new scope beyond the gaps the NES planner surfaced.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| GAP-2 (M9/#1009): the kit can supply the licence sentence as two halves | `src/kit/define-kit.mjs`, `src/build/notices.mjs`, the about screen | optional `texts.licenceSentenceKit({harnessVersion})` + `texts.licenceSentenceEmulator({emulatorLabel})`; when present, NOTICE + about screen render the split; when absent, fall back to the combined `licenceSentence` unchanged. Unit test both paths; kit-contract documents them |
| GAP-3: `verifyKit` validates the new kit surfaces | `src/kit/verify-kit.mjs` (or wherever verifyKit lives) | verifyKit checks `pad.touch` shape and `init` (incl. that `init.icon` resolves to a file on disk); a malformed `pad.touch`/missing icon fails verifyKit with a clear message. Test + kit-contract |
| GAP-4: one shared stranger harness for all kits | SDK test lib (e.g. `src/tests/lib/stranger-env.mjs`) | `strangerEnv({ kitDir, command, filesList })` replaces the fixture-kit-hardcoded `makeRun/packKit/installKit/cli`; the SDK's own fixture-kit stranger test is refactored onto it and still passes. Documented in testing.md / kit-contract §17 |
| GAP-6: `romCheck.presses: null` is accepted | `src/kit/define-kit.mjs:133` | `defineKit` accepts `presses: null` as "SDK default" (alongside undefined/string); test that an explicit null is accepted and resolves to the null default; kit-contract §1 note |
| GAP-7: `electron test` defaults to the real game | the core Electron spec + its `--game` resolution | `electron test` uses `paths.game` by default and falls back to `example/` only under `--sample` (matching M8). Test or documented check; no longer silently tests the sample |
| GAP-1 (if clean): per-game cfg rung | the config stack (`src/.../kit-config.mjs`) | either `<gameDir>/itch-io-kit.cfg` is read as a rung just under the project file for `--game <dir>` (with a test), OR, if the planner finds it risky/out-of-scope, `--game` is documented as legacy-`build-config.json`-only and GAP-1 is deferred with a punchlist note. The planner decides go/no-go and says why |
| CHANGELOG ships + "track main" docs | `CHANGELOG.md`, `package.json` `files`/exports, `docs/kit-contract.md` §14, `README.md` | `CHANGELOG.md` is present in a fresh install (verify it is not excluded by `files`); it carries Stage-A + this-round entries; kit-contract §14 + README say kits pin via bare git+https = `main` HEAD (no tag), M7 reinterpreted |
| Console-neutral + green | `src/` outside tests; all suites | no NES/GB/GG facts leak into `src/` outside `src/tests/`; `npm test` (unit) + browser + electron + stranger suites pass (Stage-A close counts were unit 616 / browser 50 / electron 7+3 / stranger 11/11 — do not regress) |

## Task / method

Full-team pipeline, serial: **planner → builder → test-writer → documentarian → verifier** (verify↔bug-fixer on FAIL only, cap 5).

- **Planner (lean).** The gap analysis is largely done by the NES-kit planner (read its `risk-map.md` — the SDK-gap section names each fix site and a proposed signature). Your job: validate each proposal against the LIVE core source (not node_modules), confirm the exact edit sites and the fallback behaviour, and make the **GAP-1 go/no-go call** (config-rung change is the one genuinely-risky item). Produce an item-by-item build breakdown in `findings/HANDOFF.md`. Do NOT write code. Keep it fast — do not re-derive what risk-map.md already establishes; confirm and sequence.
- **Builder.** Implement GAP-2/3/6/7, GAP-4 (shared strangerEnv + refactor the fixture stranger test), CHANGELOG shipping, and GAP-1 if the planner greenlit it. Keep every suite green. Each change is console-neutral — these are SDK mechanisms, not console facts.
- **Test-writer.** Tests for each gap fix (split-licence both paths, verifyKit pad.touch/init/icon, strangerEnv, null presses, electron --game default, and the per-game cfg rung if built). Extend, don't duplicate existing coverage.
- **Documentarian.** Update `docs/kit-contract.md` (manifest `texts` split, `romCheck.presses` null, verifyKit's new checks, electron default, strangerEnv), `docs/testing.md` (strangerEnv + counts), `docs/source-layout.md` (new files), `docs/technical.md` if a boundary moved, `src/tools/README.md` if a verb changed, `CHANGELOG.md`, and `README.md` (track-main, no tag). Voice-checked against jason-voice. Update `SDK_REQUIRED_KEYS`/`SCHEMA_EXPORTS`/`ROM_EXPORTS` quotes in the doc if they changed.
- **Verifier.** Run every suite; confirm the DoD table; voice-check the docs; confirm console-neutrality (no console facts in `src/` outside tests).

## Tools & MCP

Baseline: Read/Grep/Glob/Edit/Write/Bash. No git (Jason pushes), no rm (trash → `tmp/safe-to-delete/`). Build/test scratch under `$TMPDIR/itch-io-console-kit/...` via `scratchRoot`/`scratchDir` — never the VirtioFS share; minimize scratch; never copy the whole project per test. Web testing = Playwright. Check `df -h /System/Volumes/Data` before heavy runs; under 3 GB free, stop and report.

## Context — folders to read

- `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/dev/2026-12-16-kit-polish/01-nes-phase-b/findings/risk-map.md` — THE gap specs (SDK-gap section): each fix site + proposed signature. The planner confirms these against live source; the builder implements them.
- `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/dev/2026-12-16-kit-polish/01-nes-phase-b/findings/HANDOFF.md` — the NES planner's fuller breakdown, for the consuming-side intent behind each gap.
- `docs/kit-contract.md` — the authoritative kit contract these fields/checks live in; `SDK_REQUIRED_KEYS`/`SCHEMA_EXPORTS`/`ROM_EXPORTS` in `src/kit/define-kit.mjs` that the doc quotes.
- `src/kit/define-kit.mjs` (presses guard at ~:133; licenceSentence), `src/build/notices.mjs` (licence sentence render), the verifyKit source, the core Electron spec + dispatcher, the config stack (`kit-config.mjs`), and the SDK stranger test + its helper lib.
- `dev/20261216-kit-polish/00-epic-plan/{epic-plan,punchlist,decisions}.md` — the Stage-A epic context (phases 01-10) and the carry items (esp. M9 split #1009, M7).
- `CLAUDE.md` (repo root) — the SDK rules: no console facts in `src/` outside tests, neutral names, the SDK-gap discipline, keep-docs-up-to-date, no git / no rm, scratch to `$TMPDIR`.
- Jason's conventions via `npx --no-install jbc doc <path>`: `conventions/project-structure/code-design.md` (code), `test-design.md` + `testing.md` (tests), and the `jbc-voice` skill + `jason-voice/` (docs).

## Deliverables

- Console-neutral core changes across `src/` + `src/tests/` + `docs/` + `CHANGELOG.md` + `README.md`.
- Each agent updates `findings/HANDOFF.md` (the single rolling phase doc): state, next, what-not-to-redo, any new gap.
- Verifier: a PASS/FAIL `verdict.md` in `findings/` (NOT `findings.md`/`results.md`/`report`/`summary`/`analysis`).
- Do NOT publish, do NOT run git — leave the repo edited for Jason to review + push.

## Constraints

- Scope boundary: write ONLY inside the console-kit repo (`src/`, `docs/`, `CHANGELOG.md`, `README.md`, and this phase's `11-sdk-gaps/` working folder). Do NOT touch the NES / Game Boy / Game Gear kits. Do NOT add console facts to `src/` outside `src/tests/`.
- Keep the fixes minimal and additive: new fields/behaviours are OPTIONAL with fallback to the current behaviour, so Stage-A consumers that haven't adopted them still build unchanged.
- No git, no rm. Trash → `tmp/safe-to-delete/`. Scratch → `$TMPDIR/itch-io-console-kit/...`.

## Time budget

2h per agent (builder may use its retry budget of 5). Serial.

## When done

Each agent ends with a terse `findings/HANDOFF.md` update. The verifier writes a PASS/FAIL `verdict.md` against the DoD table and reports suite counts verbatim (unit / browser / electron / stranger). On PASS, the deliverable is "core ready for Jason to review + re-push `main`"; the kit trains resume after that push.
