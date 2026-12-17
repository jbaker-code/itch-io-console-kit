# Epic: kit-polish

Round 1 of the consumer-feedback loop. The `squares-nes` consumer installed `@jbaker-code/itch-io-nes-kit` as a dependency, built everything through it, and wrote a feedback doc. This epic applies that feedback across the core kit and all three console kits so a stranger can install a kit, drop in their own ROM, and ship a clean game that contains nothing of ours.

## Source material (breadcrumbs)

- Consumer feedback: `../itch-io-nes-kit/dev/2026-12-15-feedback/itch-kit-feedback.md` (MUST M1–M12, NICE N1–N9, FUTURE F1–F8, plus "A test to add to the kits").
- Kit-side scope + task map: `../itch-io-nes-kit/dev/2026-12-15-feedback/polish-scope-and-tasks.md`.
- Task ledger: `tpm task list` filtered `--label kit-polish` → tasks **#1001–#1017**.

## Goal

Get our game and Jason's details out of the framework (a stranger's build contains only their stuff plus the kit's own credits), make setup one command, make the games playable on a phone, and add one test that keeps all of it fixed.

## Scope (decided with Jason 2026-12-16)

In: all 12 MUST, NICE N4/N5/N8, a new touch-controls item (TOUCH), and the automated stranger test. Deferred: N1 (theme colours), N2 (finer chrome control), N3 (physical gamepad), N6 (optional desktop tools). Opportunistic only: N7, N9. Out: all FUTURE.

## Two stages, hard-gated on Jason's push

**Stage A — `itch-io-console-kit` (this repo).** Build every console-neutral mechanism. When Stage A lands, Jason pushes + tags the core kit on GitHub (M7).

**Stage B — the three kit repos** (`itch-io-nes-kit`, then `itch-io-gameboy-kit`, then `itch-io-game-gear-kit`). Each `npm update`s to the tagged core and does its de-squaring + console-specific pieces. Jason gates each publish (NES after a `squares-nes` check; GB/GG held until he works with those consumers). Stage B cannot start until the push, so it is tracked here but planned as its own trains after the gate.

## Phase map (from 01-design's build-plan; `01-design/findings/build-plan.md` §phase-map is authoritative)

Stage A, team `ship` (builder + verifier) on Sonnet unless noted. Phase 02 is the keystone and lands first; 03/04/05 are parallel-safe after it; 06 and 08 are near-independent; 07 needs 02; 09 and 10 are packaging/validation and come after the work they cover.

| Phase | What | Tasks | Status |
|-------|------|-------|--------|
| 01-design | The Stage-A build-plan (done, plan-only) | all | **done** |
| 02 config-foundation | KEYSTONE: `kit-config.mjs` resolver (5-rung, per-key deep merge, env, where/set), `paths.root` default `./itch-io-kit/` threaded through routers + build libs, `loadConfig` refactor, legacy `build-config.json` read | config system | **DONE** (verifier PASS; bug-fix r1 for the legacy `config set` trap; unit 558/558, browser 43, electron 6+3 green) |
| 03 placeholders-credits | M4 (omit unset lines, warn dev) + M9 (credits switches; license files always ship) | #1004, #1009 | **DONE** (verifier PASS; unit 566/browser 43/electron 6+3. M9 PARTIAL: `credits.emulator` independence deferred to Stage B — split kit `licenceSentence`) |
| 04 output-rombuild | M5 (own only kit-made outputs; fix release passthrough) + M12 (romBuild + rom path); N9 opp | #1005, #1012 | **DONE** (verifier PASS; unit 576/browser 43/electron 6+3. N9 skipped=not cheap. Follow-ups: release `include` config key; romBuild in build.json. M12 full path-rom e2e gated on kit `vRom` — Stage B) |
| 05 screenshots-verify | M2 (screenshot steps from game) + M3 (neutral verify; nothing-after-Start → warning); N7 opp | #1002, #1003 | **DONE** (verifier PASS; bug-fix r1 for one-shot listing + caption safety; unit 586/browser 43/electron 6+3. N7 done. Stage-B: move squares titleFrame/presses/scenes into the sample cfg; kit tests expecting check-3 FAIL now expect PASS+note) |
| 06 storage-prefix | M6 (`shell.storagePrefix` manifest field; core Electron test reads it) | #1006 | **DONE** (verifier PASS; bug-fix r1 made prefix manifest-only — removed the dead config key; unit 587/browser 43/electron 6+3) |
| 07 init-sample-listing | M10 (`init`, npx-only) + M8 core (`sample` verb, gate the fallback) + N5 (clean listing) | #1010, #1008, #1014 | **DONE** (verifier FAIL→bug-fix r1 fixed the init game-folder legacy-guard trap + null-title starter; unit 599/browser 43/electron 6+3). Phase-09 sweep owes extra stale "example/" wording + raw-stack polish — see punchlist |
| 08 touch-controls | TOUCH (web-only on-screen controls, on-page on/off) + N4 (dead-switch warnings) | #1016, #1013 | **DONE** (verifier PASS; r2 flipped default to auto-show on touch devices per D6; unit 608/browser 50/electron 7. Followups: cleaner Electron signal; real-iPhone http manual check — see decisions D6) |
| 09 stranger-test-docs | Stranger test suite + N8 + M7 docs + refresh all 5 docs + clear deferred stale wording | #1017, #1015, #1007 | **DONE** (verifier PASS; bug-fix r1 closed 3 stranger-found consumer defects: config-set/`_comment` trap, placeholder-title doctor warning, placeholder metadata stripped from the shipped page config. stranger 11/11; unit 611/browser 50/electron 7+3) |
| 10 romzip-licenses | ROM zip ship target + collect license/NOTICE files into a `licenses/` subfolder across itch zip / Electron / ROM zip | #1018, #1019 | **DONE** (verifier PASS all 5 DoD rows, mutation-tested; no bug-fix round. `dist/rom/<slug>-rom.zip` wired in names/output-set/planSteps; neutral `HOW-TO-RUN.txt` with optional `texts.romHowToRun` kit hook; `licenses/` in itch zip + mac Electron + ROM zip, `NOTICE.console-kit.txt` preserved. unit 616/browser 50/electron 7+3/stranger 11/11. Caveats: Windows Electron layout cross-built, unverified; `build rom` verb exercised only via `build all`; one unexplained itch-cli/images flake did not reproduce in 3 runs) |
| (Stage B) | Per-kit de-squaring + console pieces, after Jason's push | #1001, #1011, kit sides of #1002/#1003/#1006/#1008/#1010/#1016/#1017 | gated on push |
| 11 sdk-gaps | Core-patch round for gaps the kits hit (define-kit/notices/verify-kit/electron + strangerEnv helper) | — | **DONE** (verifier PASS; pushed to main as `65ec92c`) |
| 12 core-batch | Batched core round: inliner comment-strip (GAP-8/12/12b), adapter-derived rom-check presses (GAP-14), `rom check --game` legacy + both-files (GAP-10), electron layered paths (GAP-9), touch wrap (GAP-11), scratch→os-tmpdir (GAP-13), config-where resolves-to, 34 doctor checks | — | **DONE** (verifier PASS; pushed to main as `ed4a2a7`. unit 647/browser 55/electron 7+3/stranger 11/11) |
| 13 sample-dir | `resolveSampleDir(kitRoot)` so the sample dir is found at `example/` OR `src/example/`; route sample-router/config-router/doctor/electron through it, backward-compatible | — | **DONE** (verifier PASS; no bug-fix round. Resolver in `src/build/layout.mjs`, 4 sites routed, not in exports; new `resolve-sample-dir.test.mjs` 5 tests mutation-proven. unit 652/browser 55/electron 7+3/stranger 11/11. Uncommitted — awaits Jason's review + push, then the 3 adapt-cleanup trains resume with a clean `example/`→`src/example/` move) |

**STAGE A COMPLETE (2026-12-16).** All ten build phases (01–10) are DONE and verifier-PASS. The console-neutral mechanisms are built and green: unit 616 / browser 50 / electron 7+3 / stranger 11/11. Next is the **PUSH GATE** — Jason tags + pushes the core kit on GitHub (M7, #1007). Stage B (the three per-kit trains) cannot start until that push. The orchestrator holds here; it does not begin Stage B autonomously.

Open-question resolutions (Q1–Q7) and the two added items (#1018/#1019) are logged in `decisions.md` (D4, D5). Q1 (schema split) was taken as the MINIMAL cut to preserve the CLAUDE.md schema-ownership invariant.

## Deliverable

A core kit where an empty `game/` plus a neutral ROM produces a clean build with no trace of One Hundred Squares or Jason, a one-command `init`, on-screen touch controls in the web shell, and a stranger test that proves it — ready for Jason to push and for the kits to consume.

## Operating notes

- Autonomous-train grant in force (jbc-train-auto-run): orchestrator drives phases without pausing; on a blocker, up to 3 verifier+bug-fixer rounds, then halt and surface. Subagents default to Sonnet; the 01-design round runs on Opus per Jason.
- No git, no rm (orchestrator and subagents). Trash → `tmp/safe-to-delete/`. Scratch → `$TMPDIR/itch-io-console-kit/...`, never the VirtioFS share.
- Keep SDK free of console facts: Stage A changes stay console-neutral (CLAUDE.md). Console-specific data lands in Stage B.
