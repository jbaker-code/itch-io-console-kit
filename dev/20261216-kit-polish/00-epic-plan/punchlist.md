# Punchlist — kit-polish

Running done / pending / cut. Tasks are #1001–#1017 in the console-kit ledger (`tpm task list --label kit-polish`). Item↔task map: `../itch-io-nes-kit/dev/2026-12-15-feedback/polish-scope-and-tasks.md`.

## Done

- **01-design** (Stage A) — DONE 2026-12-16 (Opus, plan-only, no source touched). Delivered `01-design/findings/build-plan.md` (authoritative), `HANDOFF.md`, `questions.md`. Orchestrator reviewed + reconciled: Q1–Q7 resolved (decisions.md D5), two added items folded in (D4), phase map 02–10 in epic-plan.md.

## Done (build phases)

- **Phase 02 config-foundation** (KEYSTONE) — DONE. Verifier PASS on all 4 DoD rows; bug-fix r1 resolved the legacy `config set` trap (refuse-on-collision) + cosmetic ROM-missing message + 3 test gaps. Unit 558/558, browser 43, electron 6+3 green (orchestrator re-ran unit). Resolver seam + `paths` now available to all later phases.

- **Phase 03 placeholders-credits** (M4 + M9) — DONE. Verifier PASS (unit 566 / browser 43 / electron 6+3). New shared `src/shell/placeholder.mjs`; about-screen + notices omit unset/placeholder metadata; doctor warns the dev; credits switches gate text, license files always ship. M9 PARTIAL (see Stage B carry items).
- **Phase 04 output-rombuild** (M5 + M12) — DONE. Verifier PASS (unit 576 / browser 43 / electron 6+3). New `output-set.mjs` + `rom-source.mjs`; build-all/release own only kit-made outputs (release passthrough bug fixed — unknown files ignored, not copied); `romBuild` step runs first + stops on failure; `rom` accepts an out-of-folder path (copied in, different dest moved aside, no rm). N9 skipped.
- **Phase 05 screenshots-verify** (M2 + M3) — DONE. Verifier PASS + bug-fix r1 (unit 586 / browser 43 / electron 6+3). Screenshots read from `config.itch.screenshots[]`; neutral presses/titleFrame overridable; "nothing changed after Start" is a PASS-note (only boot/console/page/network errors FAIL check 3); N7 done (Menu button hidden in gameplay shots); one-shot listing + caption-`<...>` safety fixed.
- **Phase 06 storage-prefix** (M6) — DONE. Verifier PASS + bug-fix r1 (unit 587 / browser 43 / electron 6+3). `shell.storagePrefix` is now a kit MANIFEST field (SDK default `console-kit`); core `electron.spec.mjs` reads `kit.shell.storagePrefix`; the dead config key was removed (prefix is manifest-only, an unknown cfg key is refused).

- **Phase 07 init-sample-listing** (M10 + M8 core + N5) — DONE. Verifier FAIL→bug-fix r1 (unit 599 / browser 43 / electron 6+3). `npx <kit> init` scaffold (npx-only, `--with-scripts`/`--dry-run`/idempotent, legacy-guard now covers root + game folders); explicit `sample` verb; last in-repo `example/` fallback closed; cleaned starter listing (no Jason habits, no pre-answered AI Q, `npx <command>` commands, placeholders not `null`).

- **Phase 08 touch-controls** (TOUCH + N4) — DONE. Verifier PASS; r2 flipped the default to auto-show on touch devices (D6). Unit 608 / browser 50 / electron 7. Web-only (Electron excluded via UA/protocol gate — cleaner preload signal is a tracked followup), on-page toggle persisted in `ui.touch`, dev can force off; N4 keeps warning gamepad/runtimeRemap/saveStates. Real-iPhone-over-http is a manual check for Jason (D6).

- **Phase 09 stranger-test-docs** — DONE. Verifier PASS + bug-fix r1 (unit 611 / browser 50 / electron 7+3; stranger 11/11, 0 todo). New `src/tests/stranger/` + `test:stranger` (not in `npm test`); CHANGELOG + pin-by-tag + file:-linking docs; full five-doc sweep. Bug-fix closed 3 stranger-found consumer defects (config-set `_comment` trap; `title-set` doctor warning; placeholder metadata stripped from the embedded page config) and narrowed step-4 to scan the embedded config. Tiny follow-up: mutation-test the new step-4 config scan (unverified).

- **Phase 10 romzip-licenses** (#1018 + #1019) — DONE. FINAL Stage-A phase. Verifier PASS on all 5 DoD rows, mutation-tested; no bug-fix round needed. ROM zip ship target `dist/rom/<slug>-rom.zip` (raw ROM + `HOW-TO-RUN.txt` + `licenses/`) wired through `names.mjs`/`output-set.mjs`/`planSteps` + `build rom` verb; how-to-run note console-neutral with optional `texts.romHowToRun` kit hook (validated in `define-kit.mjs`, documented kit-contract §8); license/NOTICE files collected into a `licenses/` subfolder across the itch zip, the mac Electron app, and the ROM zip, with `NOTICE.console-kit.txt` preserved under `licenses/`. unit 616/browser 50/electron 7+3/stranger 11/11. Carries (non-blocking): Windows Electron layout is cross-built and UNVERIFIED (unit test simulates the loose-file move; settle with `electron build --os win` + `unzip -l`); `build rom` is only exercised via `build all`'s spawn, no standalone-verb test; the one itch-cli/images flake did not reproduce in 3 full unit runs and stays unexplained; `itch-verify.mjs` `licenses/` allowance (deviation 1) not mutation-tested.

## STAGE A COMPLETE — awaiting PUSH GATE

All ten build phases (01–10) DONE + verifier-PASS. Console-neutral mechanisms built and green. **Next: Jason tags + pushes the core kit on GitHub (M7, #1007).** Orchestrator holds here — it does NOT start Stage B until Jason pushes.

## Pending

- **PUSH GATE (Jason):** tag + push core kit (M7). Then Stage B per-kit trains (NES → GB → GG), each publish Jason-gated.

## Stage-A follow-ups (not blocking; fold into Phase 09 or a later round)

- Release `include` passthrough needs a config/CLI key (Phase 04 left it a function option only; resolver was out of scope then).
- `rom-build` step not recorded in `build.json`/build log when the router runs it pre-doctor (observability).
- Optional guard (M6 follow-up): a `verifyKit`/doctor check that a kit's `boot({ storagePrefix })` matches its manifest `shell.storagePrefix`, so a kit that forgets to pass it doesn't silently save under `console-kit`. Additive, not a trap — defer.
- Phase 09 wording sweep (from Phase 07 verify): stale "game/ or example/" / "falls back to example/" now-false claims in `dev-router.mjs:13`, `docs/technical.md:57`, plus stale spots `rom-router.mjs:16`, `config-router.mjs:28`, `doctor.mjs:223`/`:634`, `docs/kit-contract.md:23`.
- First-run polish (from Phase 07 verify; defer to Phase 09 or later): `build itch` with no ROM throws a raw `GameFolderError` stack instead of the tidy doctor error (`build single`/`build all` are tidy); an invalid `itch-io-kit.cfg` makes every verb die with a raw `ConfigError` stack rather than a clean message. Not init-specific.
- `kit.init` manifest field (from Phase 07): `defineKit` passes it through unvalidated; a missing `init.icon` dies with a raw ENOENT mid-scaffold. Add a `defineKit` type check + an icon-exists check in `planInit` — Stage B or a quick follow-up.

## Core patch 11-sdk-gaps (2026-12-17)

- **GAP-1 deferred:** a per-game `itch-io-kit.cfg` rung (a game folder's own `itch-io-kit.cfg`) was not built. It is a D3/D3a/D3b config-precedence redesign: `resolveRawConfig` has no game-dir input, `paths.game` is itself a config value (two-pass resolve), the default game folder would silently become a new rung, and it interacts with the "both files is an error" rule. Needs its own round and a decision from Jason. Until then `--game <dir>` is documented as a legacy `build-config.json` input only (kit-contract section 19, CHANGELOG "Not done"). The NES kit's workaround is a legacy file in `example/`.

## Stage B carry items (surfaced during Stage A)

- **M9 emulator credit independence (#1009):** split the kit-supplied `licenceSentence` into kit + emulator parts so `credits.emulator` works independently of `credits.kit`. Until then `credits.emulator=false` only bites when `credits.kit` is also false. License files ship regardless, so legally safe.
- **Null-metadata doctor test (M4):** the fixture schema still rejects null `copyright`/`contactEmail`; when the kit flips those defaults to null in Stage B, add a doctor test exercising the true-null omission path (today only the placeholder path is proven).
- Minor/optional (Phase 09 or Stage B): a `renderAbout` test passing `texts.ai` with `credits.claude=false` directly (the pipeline nulls `ai` upstream, so the gate is currently untested).
- Phase 09 doc sweep owes (from Phase 02 handoff): `docs/technical.md` line 57 + "Try it" transcript (still say `dist/`), the kits' `game/README.md`, the fixture schema "written to dist/itch-io/" strings, AND documenting the new `config set` refuse-on-legacy-collision behavior.
- **Push gate (Jason):** after Stage A, Jason pushes + tags the core kit on GitHub (M7). Stage B cannot start until then.
- Stage B per-kit trains (NES → GB → GG): tasks #1001, #1011, and the kit sides of #1002/#1003/#1006/#1008/#1010/#1016/#1017.

## Decisions logged

- Scope (2026-12-16, Jason): all MUST + N4/N5/N8 + TOUCH (new) + stranger test. Deferred N1/N2/N3/N6; opportunistic N7/N9. See `decisions.md` and the scope doc.
- 01-design runs on Opus; build rounds default Sonnet (Jason, Gate A).
- All three kits get Stage B this epic; Jason gates each publish.

## Cut / deferred (not this epic)

- N1 theme colours · N2 finer chrome control · N3 physical gamepad · N6 optional desktop tools. All FUTURE (F1–F8).
