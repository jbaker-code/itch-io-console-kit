# Plan — 03-placeholders-credits

> Structure only. The charter (posture / definition of done) lives in the
> separate `charter-<role>.md` the spawn-prompt names — never in this file.

## Scope / motivation

Two consumer-facing fixes that build on the Phase 02 config seam: M4 (unfilled placeholders reach players) and M9 (no way to hide the kit credits without killing the whole about screen). The design is authoritative in `../01-design/findings/build-plan.md` §per-item M4 and M9 (and §config-keys for the `credits.*` and metadata keys). Phase 02 already landed the config foundation: every loaded config now carries `credits.{kit,emulator,claude}` (default true) and the metadata keys default to `null` on the SDK side, with a shared placeholder notion available. Implement the behavior; the keys already exist.

M4: when a metadata value is unset (null) or still a `<placeholder>`, omit that line or section from the shipped output everywhere (the zip README/NOTICE and the about screen), and tell the DEVELOPER in `doctor` instead of showing the PLAYER "No copyright line is set." M9: the three credits switches hide the credit TEXT on the about screen and in the README, but the LICENSE FILES always ship in the zip (the files do the legal work); document plainly what each switch hides and that the legal responsibility is the developer's (Jason's rule 5).

Phase 03 ONLY. Do not touch the config resolver, paths, itch-scenes, verify, build-all/release ownership, init/sample, touch, or any kit repo — those are other phases or Stage B.

## Definition of Done

| Claim | Artifact | Check |
|-------|----------|-------|
| Unset/placeholder metadata is omitted from shipped output, not shown to players | `src/shell/screens/about-screen.mjs`, `src/build/notices.mjs`, a shared SDK placeholder helper | A fixture build with null/placeholder metadata: grep the built zip's README/NOTICE and the about-screen HTML for `<...>` placeholders and for "No copyright"/"No privacy policy came with this game" → none; a section whose body is entirely empty renders no heading. The privacy sentence that falsely claims "The about screen inside the game says the same" is gone when there is no policy. |
| The developer is warned about unset essentials, in doctor | `src/build/doctor.mjs` | `doctor` on a config with unset/placeholder `copyright` and `shareUrl` emits a warning naming each (existing `contact-email`/`text-placeholders` checks extended); errors vs warnings unchanged otherwise. |
| Credits switches hide text but keep license files | `src/shell/screens/about-screen.mjs`, `src/build/shell-texts.mjs`, `src/build/notices.mjs` | A fixture build with `credits.kit=false`/`credits.emulator=false`/`credits.claude=false`: the about-screen HTML lacks the corresponding credit text (the "Built with" line, the emulator credit mention, the "How this was made" AI paragraph) and the zip README lacks those lines — BUT every license file (incl. `NOTICE.console-kit.txt` and the emulator license expander/file) still ships. Default (all true) is unchanged from today. |
| No regression | the suites | unit + browser (+ electron if about-screen output is exercised) stay green at the Phase 02 baseline (unit 558, browser 43, electron 6+3). |

## Task / method

1. Read `../01-design/findings/build-plan.md` §per-item M4 + M9 (they cite exact files and line numbers) and §config-keys. Read `../02-config-foundation/findings/HANDOFF.md` for the resolver seam (the config now carries `credits` + metadata). Read the cited source.
2. M4: introduce ONE shared SDK placeholder/`isSet` helper (console-neutral) and use it in both `about-screen.mjs` and `notices.mjs`; switch the `missing(...)` fallbacks to omission; fix the false privacy sentence; add the doctor warnings. Follow build-plan §M4's cited lines.
3. M9: thread `config.credits` into `shell-texts.mjs` `collectTexts`, and gate the credit text in `about-screen.mjs` and `notices.mjs` per build-plan §M9 (kit credit line, emulator credit mention, Claude paragraph) — leaving the license file list and the license `<details>` expander untouched.
4. Add/extend tests on the Fixture Pocket kit for every DoD row. Re-run unit + browser suites (electron only if about output is touched); check `df -h` before heavy builds; scratch under `$TMPDIR`.
5. Deviate from the build-plan only with written justification in `findings/HANDOFF.md`.

## Tools & MCP

Bash (`node --test`, `npm run ...`, `df -h`, grep), Read, Edit, Write, Grep. Playwright only if a browser spec must be re-run.

## Context — folders to read

- `../01-design/findings/build-plan.md` (§per-item M4, M9; §config-keys) — AUTHORITATIVE.
- `../02-config-foundation/findings/HANDOFF.md` — the config seam (`credits`, metadata on the loaded config).
- `../00-epic-plan/{epic-plan.md,decisions.md}` — phase map + locked decisions.
- This repo: `CLAUDE.md`, `docs/kit-contract.md` (§7/§8 about/credits), and the cited source: `src/shell/screens/about-screen.mjs`, `src/build/notices.mjs`, `src/build/shell-texts.mjs`, `src/build/doctor.mjs`, `src/build/itch-listing.mjs`, and the Fixture Pocket kit under `src/tests/fixtures/console/`.
- Jason's conventions (not inherited; from the SDK root, `jbc` not on PATH): `npx --no-install jbc doc conventions/project-structure/code-design.md`; `conventions/build-and-ship/privacy-and-about.md` for the about/credits/privacy wording; `test-design.md` before tests.

## Deliverables

- The code edits to the files above + one shared placeholder helper.
- Tests covering the DoD rows (extend the relevant unit suite; a browser assertion if the about-screen HTML omission is best checked there).
- Doc touch: update `docs/kit-contract.md` §7/§8 for the credits-switch behavior (what each hides; license files always ship). The full doc sweep is Phase 09 — keep it to the sections this phase changes.
- `findings/HANDOFF.md`: what changed, the DoD checks run with output, any deviations + justification.

## Constraints

- Phase 03 ONLY (M4 + M9). Touch no config resolver/paths, itch-scenes, verify, build/release ownership, init/sample, touch, or any kit repo.
- Console-neutral (no console facts in `src/` outside tests). License files always ship, incl. `NOTICE.console-kit.txt`; credits switches hide TEXT only.
- No `git`, no `rm` (trash → `tmp/safe-to-delete/`). Scratch → `$TMPDIR/itch-io-console-kit/...`; minimal; `df -h` before heavy builds, stop under 3 GB. No subagents. Markdown one unwrapped line per paragraph.
- Do not present an unchecked claim as verified — run the check or mark it (unverified).

## Time budget

Up to 2 hours.

## When done

Write `findings/HANDOFF.md` and return a terse report: files changed, the four DoD checks each with the command output proving pass/fail, and any deviations with justification.
