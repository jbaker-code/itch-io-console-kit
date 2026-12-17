# Plan — 12-core-batch

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

The single consolidated core-fix pass that the three Stage-B kit trains (NES, Game Boy, Game Gear — all done + verified) accumulated gaps for. Fix them in `@jbaker-code/itch-io-console-kit`, each with a test, console-neutral, so the follow-up adaptation round can drop the kit-side workarounds. The authoritative, de-duplicated gap list is the session-0007 punchlist (#7.29–#7.44) and each kit's `findings/notes-core-gaps.md`; `00-epic-plan/pretask-12.md` summarises it. This phase stops at "ready for Jason's review + re-push of `main`"; it does NOT git/push.

The three kits are NOT touched this round (they still carry the GAP allow-lists; those drop in the SEPARATE adaptation round after Jason re-pushes). Note the ripple: once the inliner stops shipping comments, the kits' stranger allow-lists (which pin a hit count) will expect zero and go red until the adaptation round — expected, out of scope here. This phase runs only the CORE's own suites.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| The single-file build ships no source-comment docblocks (root-cause fix) | the inliner / single-file builder + a test | a built fixture-kit single file and zip `index.html` contain none of `one-hundred-squares`, `<contact-email>`, `<itch-user>`, bare `<placeholder>`; a new core test asserts the built page carries no JS line-comment / docblock marker. Clears GAP-8/12/12b |
| `electron test` resolves its game folder through the layered config | SDK electron spec + a test | a rung-3 `paths.game` is honoured by `electron test` (no `--game` needed); a test covers it. GAP-9 |
| `rom check` reads a `--game <dir>` folder's legacy `verify.romCheck.presses` | `rom check` + a test | `rom check --game <dir>` whose `build-config.json` sets a press schedule uses it; a test covers it. GAP-10 |
| Touch pad does not overhang at 390px portrait | touch layout CSS + the SDK touch spec | at 390px portrait the pad fits (no button past the viewport, centre cluster stacks/wraps cleanly); a test/spec pins it. GAP-11 |
| `rom check` and `build all` write scratch under `os.tmpdir()`, not the project | the tools + a test/audit | no `tmp/rom-check`/`tmp/builds` written into the project; scratch goes through `scratchDir`/`scratchRoot`; a test covers it. GAP-13 |
| The default `rom check` press schedule is adapter-derived, not hard-coded `a` | `rom-check.mjs` default + a test | a console whose adapter lacks `a` (fixture) gets a working default (e.g. `start` + first non-direction/non-start button); a test covers it. GAP-14 |
| Core-generated strings and display match reality | config-guide generator, error strings, `config where`, CHANGELOG | `config where paths.dist` expands `{root}`; the drifted `build-config.json`/`game/` error strings and the 33-vs-34 doctor-check count are corrected; a test or regenerated artifact proves it. #7.35/#7.40 |
| Docs + CHANGELOG updated; all core suites green | `CHANGELOG.md`, `docs/*`, the suites | `npm test`, `npm run test:stranger`, browser + electron suites green; `docs/technical.md` single-file byte count re-measured (it changes when comments are stripped); `docs/kit-contract.md`/`docs/testing.md` match; CHANGELOG has the entry |

## Task / method

Full-team pipeline, serial: **planner → builder → test-writer → documentarian → verifier** (verify↔bug-fixer loop on FAIL only, cap 5 / auto-run cap 3 then halt+surface). THIS round spawns the PLANNER.

- **Planner.** Recon the blast radius — ESPECIALLY the inliner comment-strip: which core tests grep the built page for a comment or pin an exact byte count (`docs/technical.md`, any single-file size test), whether stripping comments can break source that relies on a comment (e.g. sourceURL pragmas), and the safest mechanism (strip line/block comments in the inline step vs. reword docblocks — prefer the general fix but confirm it is safe). Produce an item-by-item build breakdown (one per gap) with files/seam/change/accept, a build order, and a risk map. The first core-patch round's phase folder `dev/20261216-kit-polish/11-sdk-gaps/findings/` is the pattern. Do NOT write code.
- **Builder.** Implement the breakdown, each gap with its test, console-neutral. Keep the core suites green as you go.
- **Test-writer.** Any additional tests/mutation proofs the gaps need beyond the builder's; prove each can fail.
- **Documentarian.** CHANGELOG entry, `docs/kit-contract.md`, `docs/technical.md` (byte count), `docs/testing.md` (counts), any string the fixes touched; Jason's voice.
- **Verifier.** Walk the DoD; run the core suites; confirm the built fixture page is comment-free; write a PASS/FAIL verdict.

## Tools & MCP

Baseline: Read/Grep/Glob/Edit/Write/Bash. No git (Jason runs it), no rm (trash to `tmp/safe-to-delete/`). Build/test scratch under `$TMPDIR/itch-io-console-kit/...` via `scratchDir`/`scratchRoot`. Web testing is Playwright. Check `df -h /System/Volumes/Data` before heavy runs (stranger + electron); under 3 GB free, stop and report.

## Context — folders to read

- `00-epic-plan/pretask-12.md` — the batched gap list (this phase's scope).
- The three kits' gap notes (cross-repo absolute paths), the authoritative per-gap detail with measured root causes and the asks: `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-nes-kit/dev/2026-12-16-kit-polish/01-nes-phase-b/findings/risk-map.md` (the original GAP-1..7), `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-gameboy-kit/dev/2026-12-16-kit-polish/01-gb-phase-b/findings/notes-core-gaps.md` (GAP-8..13), `/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-game-gear-kit/dev/2026-12-16-kit-polish/01-gg-phase-b/findings/notes-core-gaps.md` (GAP-14 + confirmations).
- `dev/20261216-kit-polish/11-sdk-gaps/findings/` — the FIRST core-patch round (GAP-2/3/4/6/7, CHANGELOG, the patterns + the verifier's checks).
- Core `CLAUDE.md`, `docs/kit-contract.md`, `docs/source-layout.md`, `docs/technical.md`, `docs/testing.md`, `src/tools/README.md`, `CHANGELOG.md` — the SDK rules + the docs to keep in step.
- The relevant source: `src/build/` (the inliner / single-file builder, `notices.mjs`), `src/tools/electron/`, `src/build/rom-check.mjs`, `src/shell/screens/touch-controls.mjs` + `src/shell/styles/touch.css`, `src/tools/config/` + `config where`, `src/build/scratch-root.mjs`.
- Jason's conventions (`npx --no-install jbc doc <path>`): `code-design.md`, `test-design.md` + `testing.md` before code/tests; the voice docs for the CHANGELOG/doc prose.

## Deliverables

- Core source + test + doc changes across `itch-io-console-kit` (uncommitted, for Jason to review + re-push).
- Each agent updates `findings/HANDOFF.md`.
- Planner: the item-by-item breakdown + blast-radius risk map in `findings/`.
- Verifier: a PASS/FAIL `verdict.md`.

## Constraints

- Console-neutral: no NES/GB/GG facts in `src/` outside `src/tests/`. The fixes serve all kits, not one.
- Do NOT touch the three kits (they adapt in the next round). Do NOT git/push.
- No git, no rm; scratch under `$TMPDIR/itch-io-console-kit/...`.
- Keep the `exports` map, the two-roots rule, and the neutral-names rule (CLAUDE.md) intact.

## Time budget

2h per agent. Serial pipeline.

## When done

Each agent ends with a terse `findings/HANDOFF.md`. The verifier writes a PASS/FAIL `verdict.md` against the DoD and reports the suite results verbatim. The phase is "ready for Jason's review + re-push of main" — it does not publish or git. After the re-push, a separate adaptation round updates the three kits onto the fixed core and drops their workarounds.
