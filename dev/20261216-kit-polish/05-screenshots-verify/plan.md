# Plan — 05-screenshots-verify

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

Two items that make a stranger's game pass the store-image and verify steps without editing the kit. M2: store-screenshot button-steps are hardcoded in the kit under our slug (`SQUARES_SCENES` via `itch-scenes.mjs`), so any other game gets a generic "press Start and wait" and a stranger ROM produced two identical shots. M3: `rom check` presses buttons that walk our menus, and `itch verify` waits 500 frames for our title then presses Start and FAILS ("the game does not play", exit 1) if the picture doesn't change — a stranger ROM that ignores Start fails while running fine. Authoritative spec: `../01-design/findings/build-plan.md` §per-item M2 and M3 (cited files + lines). The Phase 02 config already carries `itch.screenshots[]` and `verify.{romCheck.presses,titleFrame}`; implement the behavior that reads them.

Phase 05 ONLY. Do not touch the config resolver core, placeholders/credits, build/release ownership, init/sample, touch, or any kit repo.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| Per-game screenshot steps come from the game config | `src/build/itch-scenes.mjs` + its callers (`itch-images.mjs`, `release.mjs`, `itch-listing.mjs`) | A fixture config with `itch.screenshots[]` (≥2 shots, each `{name,steps,caption}`): `itch images` uses those steps and the shots differ; with NO `itch.screenshots`, the kit default scene is used, and with neither, a neutral default — no kit edit needed. Precedence: `config.itch.screenshots[]` → `kit.itch.scenes[slug]` → `DEFAULT_SCENE`. The caption also feeds the listing. |
| Step tuples are validated, console-neutral | `src/build/itch-scenes.mjs` | The SDK validates only the step-tuple shape (`['wait',n]`/`['hold',b]`/`['release',b]`/`['tap',b,hold,after]`); button names are checked against `kit.schema.BUTTONS` (kit-owned), so no console fact enters the SDK. |
| Neutral rom-check / verify with per-game override | `src/build/rom-check.mjs`, `src/build/itch-verify.mjs`, `src/tools/rom/rom-router.mjs`, `src/build/doctor.mjs` | `rom check` resolves presses as `config.verify.romCheck.presses ?? kit.romCheck.presses ?? DEFAULT_PRESSES`; `itch verify` prefers `config.verify.titleFrame` over the kit default. A fixture override changes the presses/frame used. |
| "Nothing changed after Start" is a warning, not a FAIL | `src/build/itch-verify.mjs` `check3` | A fixture ROM that ignores Start: `itch verify` check 3 PASSES with a note (same shape as the existing `flat` branch), exit 0. Only a crash, boot failure, console error or page error FAILs check 3. The console-error collection stays the only behavioral FAIL source. |
| No regression | the suites | unit + browser (+ electron if touched) stay green at the Phase 04 baseline (unit 576, browser 43, electron 6+3), plus new tests. |

## Task / method

1. Read `../01-design/findings/build-plan.md` §per-item M2 + M3 (cited lines) and §collisions C1 (itch-scenes is read by images, listing AND release — change all callers in THIS phase to avoid a half-migrated state). Read `../02-config-foundation/findings/HANDOFF.md` for the `itch`/`verify` config keys on the loaded config. Read the cited source.
2. M2: give `itch-scenes.mjs` `sceneFor`/`sceneNames` a `config` source with the precedence above; update ALL callers (`itch-images.mjs` `renderImages`, `release.mjs planSnapshot`, `itch-listing.mjs fillTemplate`) together. Allow any number of shots; validate the tuple shape only; buttons against `kit.schema.BUTTONS`.
3. M3: resolve `rom check` presses and `itch verify` titleFrame from `config.verify.*` with the kit default as fallback; refactor `check3` so the "no change after Start" case always produces a note (PASS-with-note), reserving FAIL for boot/console/page errors.
4. N7 (opportunistic, only if a line or two): hide the dim Menu button in gameplay screenshots (`src/itch/frame.html` / `itch-images.mjs`). Skip if not trivial.
5. Add/extend tests on the Fixture Pocket kit for each DoD row (incl. a fixture ROM variant that ignores Start, if the fixture supports it; otherwise simulate the no-change condition). Re-run the suites; `df -h` before heavy builds; scratch under `$TMPDIR`.
6. Deviate from the build-plan only with written justification in `findings/HANDOFF.md`.

## Tools & MCP

Bash (`node --test`, `npm run ...`, `df -h`, grep), Read, Edit, Write, Grep. Playwright if the itch-images/verify browser path must be re-run.

## Context — folders to read

- `../01-design/findings/build-plan.md` (§per-item M2, M3; §collisions C1) — AUTHORITATIVE.
- `../02-config-foundation/findings/HANDOFF.md` — the `itch`/`verify` config keys.
- `../00-epic-plan/{epic-plan.md,decisions.md}`.
- This repo: `CLAUDE.md`, `docs/kit-contract.md` (§10 romCheck, §12 itch/scenes), `docs/technical.md`, and the cited source: `src/build/itch-scenes.mjs`, `src/build/itch-images.mjs`, `src/build/itch-listing.mjs`, `src/build/release.mjs`, `src/build/rom-check.mjs`, `src/build/itch-verify.mjs`, `src/tools/rom/rom-router.mjs`, `src/build/doctor.mjs`, `src/itch/frame.html`, and the Fixture Pocket kit under `src/tests/fixtures/console/`.
- Jason's conventions (not inherited; from the SDK root, `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`; `conventions/build-and-ship/itch-io.md` (screenshots, verify, titleFrame); `test-design.md`.

## Deliverables

- The code edits (itch-scenes + its three callers; rom-check/itch-verify/rom-router/doctor), plus N7 if trivial.
- Tests covering the DoD rows on the fixture.
- Doc touch: `docs/kit-contract.md` §10/§12 and `docs/technical.md` for what this phase changes (full sweep is Phase 09); record any kit-contract note (the kit's neutral `romCheck.presses`/`titleFrame` defaults must be game-NEUTRAL, and the per-console default scene) for Stage B.
- `findings/HANDOFF.md`: what changed, the DoD checks run with output, any deviations + justification, the kit-contract notes for Stage B.

## Constraints

- Phase 05 ONLY (M2 + M3, N7 if trivial). Touch no config resolver core, placeholders/credits, build/release ownership (beyond the `itch-scenes` caller in release), init/sample, touch, or any kit repo.
- Console-neutral: the SDK validates tuple shape only; button names stay kit-validated. "Nothing changed" must be a note, never a FAIL.
- No `git`, no `rm` (trash → `tmp/safe-to-delete/`). Scratch → `$TMPDIR/itch-io-console-kit/...`; minimal; `df -h` before heavy builds, stop under 3 GB. No subagents. Markdown one unwrapped line per paragraph.
- Do not present an unchecked claim as verified.

## Time budget

Up to 2 hours.

## When done

Write `findings/HANDOFF.md` and return a terse report: files changed, the DoD checks each with the command output proving pass/fail, any deviations with justification, and the Stage-B kit-contract notes.
