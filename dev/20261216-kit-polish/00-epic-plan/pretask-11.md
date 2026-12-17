# Pre-task receipt 11 — core-patch round (SDK gaps for the kits)

_Captured 2026-12-17, console-kit session 0007. Gate A (scaffolding) sign-off. Stage-A epic reopened: the NES Stage-B train hit 7 SDK gaps; per CLAUDE.md (fix SDK gaps in the core with a test, never a kit workaround) Jason chose to patch the core first, re-push `main`, then resume the kits._

## Roster shown

```
full team · serial · 1 each · sonnet
     planner        · charter: planning       · sonnet (lean; leans on the NES planner's risk-map)
     builder        · charter: shipping        · sonnet
     test-writer    · charter: test-writer     · sonnet
     documentarian  · charter: documentarian   · sonnet
     verifier       · charter: verifier        · sonnet
     ↳ on FAIL only: verify ↔ bug-fixer loop   · bug-fixer · sonnet · cap 5
Advanced: time 2h · scope console-kit repo · retries builder 5 / verify-loop 5 / everyone-else 1
```

## Definition of done (drafted, accepted)

- GAP-2 (M9/#1009): optional `texts.licenceSentenceKit` / `licenceSentenceEmulator` manifest fields; NOTICE + about screen use the split when present, fall back to combined `licenceSentence`. Test + kit-contract.
- GAP-3: `verifyKit` checks `pad.touch` shape + `init` (incl. `init.icon` file exists). Test + doc.
- GAP-4: shared `strangerEnv({ kitDir, command, filesList })` in the SDK test lib; the SDK's fixture-kit stranger test refactored onto it. Test + doc.
- GAP-6: `defineKit` accepts `romCheck.presses: null` (= SDK default). Test + doc.
- GAP-7: `electron test` defaults to `paths.game`, falls back to `example/` only under `--sample`. Test + doc.
- GAP-1 (if clean): per-game `<gameDir>/itch-io-kit.cfg` rung just under the project file for `--game <dir>`; else document `--game` as legacy-only and defer with a note.
- CHANGELOG actually ships in the installed package; Stage-A + this-round entries; kit-contract §14 + README say kits track `main` HEAD, no tag.
- Console-neutral (no NES/GB/GG facts in `src/` outside tests); all suites green (unit / browser / electron / stranger).

## Paths

- in: `../itch-io-nes-kit/dev/2026-12-16-kit-polish/01-nes-phase-b/findings/risk-map.md` + `HANDOFF.md`; core `src/`; `docs/kit-contract.md`; Stage-A epic `00-epic-plan/`.
- out: console-kit `src/`, `src/tests/`, `docs/`, `CHANGELOG.md`, `README.md`.
- train docs: `dev/20261216-kit-polish/11-sdk-gaps/`.

## User response (quoted)

Gate A asked via AskUserQuestion. Jason answered: "All defaults — scaffold it".
Prior same-turn decisions (AskUserQuestion): SDK gaps → "Core-patch round first (Recommended)"; core tag → "no tag it should be using latest from HEAD on branch main"; ROM blurb → "Generic + a couple examples".

**Accepted:** all defaults
