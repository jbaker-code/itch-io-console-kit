# Decisions — 20261202-sdk-extract-gb-kit

> ORCHESTRATOR-WRITE-ONLY.

## Decided

| Date | Decision | By | Note |
|---|---|---|---|
| 2026-12-02 | The real NES kit is not touched; the SDK is proven against a copy at tmp/nes-kit-copy | Jason | Replaces "refactor the NES kit to consume the SDK" in the initial plan's Phase 1. The copy is kept so the SDK-consuming NES kit can later be ported back to the real project. |
| 2026-12-02 | GB kit is the first new consumer; Game Gear deferred to a later train | Jason | |
| 2026-12-02 | GB emulator: research, then Jason approves before anything is vendored | Jason | The train stops between 04 and 05. |
| 2026-12-02 | Subagents run on sonnet; verify and bug-fixer loop capped at 3 rounds, then halt | Jason's prefs, applied by orchestrator | Config defaults are opus and cap 5. |
| 2026-12-02 | Phase 03 parity is a green suite plus diffs limited to the neutral rename, not byte-for-byte | orchestrator | Seam 3d renames ids and prefixes inside the built single file, so identical bytes are impossible. |
| 2026-12-02 | Working names: package `@codercowboy/console-kit`, bin `gb-itch` | orchestrator, pending Jason | Open item from the initial plan section 7. Cheap to rename later; flagged to Jason at kickoff. |
| 2026-12-02 | 04 research starts alongside 01 rather than waiting for 02 | orchestrator | It depends on nothing else, and starting early gives Jason more time to review the choice. |
| 2026-12-02 | The NES copy excludes .git, node_modules, dist, releases, tmp, dev and .claude | orchestrator | Keeps about 1.6 GB off the shared volume and keeps a nested tpm project root out of the copy. dist is rebuilt in the copy. |
| 2026-12-02 | 02 planner started while the 01 verifier runs | orchestrator | The planner only reads; the 02 builder waits for the 01 verdict. |
| 2026-12-02 | 02 plan asks the planner to settle async adapter factory and non-module asset embedding now | orchestrator | Both GB emulator candidates are WebAssembly; cheaper to shape the SDK for it now than to reopen it in phase 05. |
| 2026-12-02 | 02 build plan accepted; Q1 corrected grep ratified, Q2 keep harness* names, Q3 conformance suite deferred, Q4 itch scenes per-kit, Q5 no SDK version on About | orchestrator | Rulings recorded in 02-sdk-extract/plan.md. Q2 and Q3 are the ones Jason might want to revisit (API naming; shared kit conformance tests). |
| 2026-12-02 | 02 builder started before the 01 verdict file landed | orchestrator | The 01 verifier had already confirmed the copy is faithful and the real kit untouched; only its re-measure run and flaky-test notes were pending. |
| 2026-12-02 | GB emulator is binjgb (MIT, pinned commit 666cb0c or later), vendored into the GB kit; boytacean is the fallback if Color games break it | Jason | Approved in session 0002 after the phase 04 survey. Keeps the GB kit in the permissive tier like the NES kit. |
| 2026-12-02 | 02 test-writer and documentarian run in parallel, not serially | orchestrator | They write to disjoint paths (src/tests vs README, CLAUDE.md, docs); the documentarian keeps its handoff in a separate file. Saves about an hour. |

## Raise to Jason

- Confirm or change the package and bin names.
- `tmp/nes-kit-copy` holds work meant to be ported back, in a folder his prefs treat as non-durable.
