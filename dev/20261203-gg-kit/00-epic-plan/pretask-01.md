# Pre-task receipt — epic: Game Gear kit

Covers both phases: 01 gg-emulator-research and 02 gg-kit-build. Presented to Jason in session 0004 on 2026-12-03.

## Roster shown (serial)

- 01 gg-emulator-research (research): researcher · charter: research · opus. Survey Game Gear emulators usable behind the adapter, licences verified from the actual source files, headless Node probe of the top two against both ROMs.
- 02 gg-kit-build (full): planner · opus, builder · shipping · opus, test-writer · sonnet, documentarian · sonnet, verifier · opus. Builds `../itch-io-game-gear-kit` on the SDK.
- On FAIL only: verify ↔ bug-fixer loop, bug-fixer · sonnet, cap 3, then halt and report.

## Definition of done shown

The Game Boy kit's bar: single file and itch zip build from `100-squares.gg` and `square-lab.gg` and run with no network; Playwright sees non-blank frames and input; page-versus-Node frame parity; sound; doctor passes; unit, browser and Electron suites green; docs true; SDK suites stay green; any SDK gap fixed in the SDK with a test.

## Paths

- in: `../../squares-workspace/squares-game-gear/dist/100-squares.gg` and `square-lab.gg` (read-only, copied out), the SDK, `../itch-io-gb-kit` as the worked example.
- out: `../itch-io-game-gear-kit` (empty now). Train folder `dev/20261203-gg-kit/`.

## Orchestrator calls shown with the roster

- Emulator: the orchestrator picks from the research. Permissive (MIT, BSD, Apache, zlib and similar) → the train carries on. If only copyleft cores are workable → the train stops for Jason.
- Names: `gg-itch` for the command, storage prefix to match (#4.1 can still rename).
- Scope (battery saves, Master System mode, Gear-to-Gear link): decided by the planner and recorded.
- Decisions for Jason to review go in one tpm task.

## Advanced

2h per agent, builder 3h; retries builder 5, everyone else 1; disk check (3 GB free or more) before every spawn; no git, no rm; scratch under `$TMPDIR/<project folder>/`.

## Jason's direction (quoted)

> Okay go have a train make the game gear kit, document decisions you make that I'd like to review in a tpm task along the way.

Answer to the pre-task roster (AskUserQuestion): "All defaults (Recommended)".

**Accepted:** all defaults
