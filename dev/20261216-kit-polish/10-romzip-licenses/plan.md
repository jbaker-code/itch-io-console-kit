# Plan — 10-romzip-licenses

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

Two Jason-added items (decisions.md D4), the last Stage-A phase. #1018 a ROM zip: itch can also host a plain download — a zip with the raw ROM plus text docs so people can play on their own hardware or an emulator. #1019 the Electron app (and likely the itch zip) dumps many license/NOTICE files in the package root; collect them into a `licenses/` subfolder across all shipped outputs. Both build on the Phase 02 `paths`/config seam and the Phase 04 output-ownership work. There is no design-doc spec for these (they were added after 01-design) — follow this plan + read the current build/packaging source.

Phase 10 ONLY. Touch no config resolver core, shell/touch, placeholders/credits logic, itch-scenes/verify, init/sample — only the build/packaging that produces the outputs.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| A ROM zip ship target exists | a new `src/build/rom-zip.mjs` (or similar) wired into the build (`build all` and/or a `build rom` verb) | Building the fixture produces a ROM zip under `paths.dist` (e.g. `dist/rom/<name>.zip`) containing: the raw ROM file, a license/NOTICE text (the kit + emulator license, via the existing notices/license assembly), and a short how-to-run note. It is a normal build output (listed by `build all`, owned by release per M5). |
| The how-to-run note is console-neutral with a kit hook | the rom-zip builder + a kit-contract addition | The SDK writes a generic how-to-run note (play the ROM on real hardware or an emulator); a kit MAY supply a console-specific blurb (recorded as a kit-contract addition for Stage B). No console fact is baked into the SDK — the fixture proves the generic default. |
| License/NOTICE files live under `licenses/` in every shipped output | the itch zip, the Electron app, the ROM zip | In each built artifact, the license/NOTICE files are under a `licenses/` subfolder, not loose in the root. `NOTICE.console-kit.txt` still ships (under `licenses/`). The source of the current root-level sprawl is identified (electron-builder bundling dependency licenses vs our own copying) and handled as far as is feasible; anything electron-builder controls that cannot be relocated is documented. |
| The ROM zip is clean (stranger-safe) | the stranger suite | The stranger suite's dist-scan (Phase 09 step 4) covers the ROM zip: it contains no `<placeholder>`, no squares, no placeholder email. The ROM zip is owned by build-all/release (M5), not treated as foreign. |
| No regression | the suites | `npm test` (unit + browser + electron) stays green at the Phase 09 baseline (unit 611, browser 50, electron 7+3), plus new tests; `test:stranger` still passes. |

## Task / method

1. Read the current build/packaging source: `src/build/build-all.mjs` (`planSteps`/`listOutputs`/`outputNames`), `src/build/itch-zip.mjs`, `src/build/electron-app.mjs`, `src/build/notices.mjs` + the license-file assembly (`licenceFiles`), `src/build/names.mjs`, `src/build/release.mjs`, and the electron-builder config. Read `../04-output-rombuild/findings/HANDOFF.md` (the output-set/ownership model) and `../09-.../findings/HANDOFF-r1-fix.md` (the stranger dist-scan). Determine WHERE the root-level license sprawl comes from before changing anything.
2. ROM zip: add a builder that assembles `{the ROM, a license/NOTICE text, a how-to-run note}` into a zip under `paths.dist`. Wire it as a build target (a new `build rom` verb and/or a step in `build all` — justify the choice). Reuse the notices/license assembly for the license text. The how-to-run note: a neutral SDK default + an optional kit hook (kit-contract addition for Stage B). Register it in `outputNames` / the output set so M5 ownership + the stranger scan include it.
3. licenses/ subfolder: move the license/NOTICE files under `licenses/` in the itch zip, the Electron app, and the ROM zip. For the Electron app, determine if the sprawl is electron-builder bundling node_modules licenses (its own behavior) or our copying; relocate what we control, and document what electron-builder controls if it cannot be moved. Keep `NOTICE.console-kit.txt` shipping (under `licenses/`).
4. Add tests on the Fixture Pocket kit for each DoD row (the ROM zip contents; the `licenses/` placement in each output). Re-run `npm test` and `test:stranger`. df-gate before builds; scratch under `$TMPDIR`; clean up.
5. Record any deviation + the kit-contract addition (console-specific how-to-run blurb) in `findings/HANDOFF.md`.

## Tools & MCP

Bash (`node --test`, `npm run test:*`, `df -h`, `unzip -l` to inspect zips, grep), Read, Edit, Write, Grep.

## Context — folders to read

- `../00-epic-plan/decisions.md` D4 (the two items) + `epic-plan.md`.
- `../04-output-rombuild/findings/HANDOFF.md` (output ownership) and `../09-stranger-test-docs/findings/HANDOFF.md` + `HANDOFF-r1-fix.md` (the stranger dist-scan).
- This repo: `CLAUDE.md`, `docs/kit-contract.md`, `docs/technical.md`, `docs/source-layout.md`, and the cited build/packaging source + the Fixture Pocket kit + the electron-builder config.
- Jason's conventions (not inherited; from the SDK root, `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`; `conventions/build-and-ship/itch-io.md` (itch downloads) + `electron.md` (packaging, license files) + `layout-and-artifact.md` (dist layout); `test-design.md`.

## Deliverables

- The ROM-zip builder + its wiring; the `licenses/` relocation across itch/Electron/ROM zip.
- Tests on the fixture for the DoD rows.
- Doc touch: `docs/kit-contract.md` (the how-to-run kit hook), `docs/technical.md` (the licence trail now under `licenses/`), `docs/source-layout.md` (new build file), `src/tools/README.md` (the new verb if added), `CHANGELOG.md`. Full sweep was Phase 09 — keep to what this phase changes.
- `findings/HANDOFF.md`: what shipped, the source of the license sprawl + how it was handled, the DoD checks with output (incl. `unzip -l` of the ROM zip + a built artifact showing `licenses/`), deviations, and the Stage-B kit-contract note (console-specific how-to-run blurb).

## Constraints

- Phase 10 ONLY (#1018 + #1019). Touch no config resolver core, shell/touch, placeholders/credits logic, itch-scenes/verify, init/sample.
- Console-neutral: the how-to-run note's generic default is SDK; the console-specific blurb is a kit-contract addition. `NOTICE.console-kit.txt` must still ship (under `licenses/`).
- The ROM zip is a kit-made output (M5 ownership) and must be stranger-clean (no placeholder/squares/email).
- No `git`, no `rm` (trash/move-aside → `tmp/safe-to-delete/`). Scratch → `$TMPDIR/itch-io-console-kit/...`; `df -h` before builds, stop under 3 GB; if under 5 GB move scratch to a safe-to-delete subfolder and say so. No subagents. Markdown one unwrapped line per paragraph.
- Do not present an unchecked claim as verified — actually build and `unzip -l` the outputs.

## Time budget

Up to 2.5 hours (a new build target + a packaging change across three outputs).

## When done

Write `findings/HANDOFF.md` and return a terse report: the ROM-zip target + a `unzip -l` of it, the `licenses/` placement across the three outputs (with the sprawl source identified), the DoD checks with output, the `npm test` + `test:stranger` results, deviations, and the Stage-B kit-contract note.
