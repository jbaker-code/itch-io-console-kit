# Pre-task receipt — 02 kits-scratch: the scratch rule in the kits, and the own-playwright leak

One phase, one builder, no train. Recorded in session 0004 on 2026-12-03.

## Roster

- 02 kits-scratch (build): one builder on sonnet. Route every scratch path in `../itch-io-gb-kit` and `tmp/nes-kit-copy` (tests, scripts, Playwright configs) through the SDK's `scratchRoot` / `scratchDir` (`@codercowboy/console-kit/build/scratch-root.mjs`), so each kit's scratch lands under `<tmpdir>/<kit folder>/`. Fix `src/tests/unit/itch-own-playwright.test.mjs` in this SDK so it removes its own `own-playwright-<pid>` output folder. Punchlist #3.6 and #3.7.
- Time 2h, retries 5. Disk check (3 GB free or more) before the spawn: 9.8 GB free.

## Orchestrator calls (made under the jbc-train-auto-run rule 3)

- Role is builder, not a full team: Jason approved "one Sonnet subagent".
- `tmp/nes-kit-copy` lives under this project's `tmp/`, so `scratchRoot` names its folder `nes-kit-copy` (`<tmpdir>/nes-kit-copy/`). That is the derived name and is fine; no special case.
- The kits run their unit and browser suites; the Electron suites are not run (heavy, and the paths are the same shape as the SDK's, which passed). Marked unverified in the handoff.
- No separate verifier: the suites are the check, and the orchestrator greps for leftovers.

## Jason's direction (quoted)

> That's fine all of those, I have several projects updating their code so didn't know which already had.

(in answer to: "Should I send one Sonnet subagent to bring both kits (`../itch-io-gb-kit` and `tmp/nes-kit-copy`) under the scratch rule (#3.6) and fix the `own-playwright-<pid>` leak (#3.7)?")

**Accepted:** explicit direction to spawn one Sonnet subagent on #3.6 and #3.7; defaults for everything else

## Narrowed (session 0004, before the spawn)

The NES half of #3.6 moved to the NES port train (it applies the scratch rule as it ports). This phase is the GB kit plus the SDK leak (#3.7). Jason confirmed the real NES kit is committed and said "Okay yep I've committed it, go ahead".
