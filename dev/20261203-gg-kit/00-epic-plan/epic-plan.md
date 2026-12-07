# Epic — Game Gear kit

> The ONE mutable cross-phase home. Orchestrator-write-only; subagents read it.

## Goal / deliverable

A Game Gear kit at `../itch-io-game-gear-kit`, standing on `@codercowboy/console-kit` the way `../itch-io-gb-kit` does, that builds a single HTML file, an itch.io zip and Electron apps from the squares Game Gear ROMs (`../../squares-workspace/squares-game-gear/dist/100-squares.gg`, `square-lab.gg`).

Standing rules for every phase: no `git`, no `rm` (move to the project's `tmp/safe-to-delete/`); `../../squares-workspace/**` is read-only (copy a ROM out); `../itch-io-nes-kit` and `../itch-io-gb-kit` are read-only examples; scratch under `$TMPDIR/<project folder>/`; disk check before heavy runs (stop under 3 GB); SDK gaps are fixed in the SDK with a test, never worked around in the kit, and keep the SDK free of Game Gear facts; never name a file `findings.md` or `results.md`; Markdown paragraphs unwrapped; read Jason's conventions before designing.

## Phase map (serial)

| NN | Phase | Team | Status |
|----|-------|------|--------|
| 01 | gg-emulator-research: ranked, licence-verified survey with Node probes; the orchestrator picks (permissive → continue, copyleft only → halt for Jason) | research (opus) | DONE 2026-12-03: mohrt/mastersystem (MIT) chosen, d4 |
| 02 | gg-kit-build: planner → builder → test-writer → documentarian → verifier | full (opus planner/builder/verifier, sonnet test-writer/documentarian) | DONE 2026-12-04: verifier PASS with concerns, bug-fixer r1 closed the kit-only ones; kit unit 129, browser 60, Electron 8 + 2 skipped |

Loop: verify ↔ bug-fixer (sonnet), cap 3, then halt and report.

## Deliverable acceptance

| Claim | Artifact | Check |
|---|---|---|
| Emulator chosen on evidence | 01 findings, decision in `decisions.md` and tpm task #1000 | every licence quoted from its source file |
| Kit plays the squares ROMs | `../itch-io-game-gear-kit` | single file and itch zip build from both ROMs; Playwright sees non-blank frames and input; page-versus-Node frame parity; doctor passes; suites green |
| SDK not bent | the SDK | SDK suites green; no Game Gear words in `src/` outside tests; any SDK change has a test and is in docs/kit-contract.md |

Decisions for Jason to review: tpm task #1000.
