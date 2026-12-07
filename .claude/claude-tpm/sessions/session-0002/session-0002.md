# Session 0002 · 2026-12-02

> _Generated from `session-0002.json` — do not hand-edit; regenerated and overwritten on every save._
> _Change it via `tpm session` ops or import (`#1115`). · session 0002 · **closed** · schema 1.0.0 · id 786e3687…7a6e (generated from: ec471e5a8c1c)_

## Handoff

**Where we are:**
Epic dev/20261202-sdk-extract-gb-kit is complete: phases 01 to 05 all verifier PASS (with concerns, none blocking). Nothing is running. Epic docs: dev/20261202-sdk-extract-gb-kit/00-epic-plan/{epic-plan,punchlist,decisions}.md; each phase's plan is dev/20261202-sdk-extract-gb-kit/0N-*/plan.md and its verdict dev/20261202-sdk-extract-gb-kit/0N-*/findings/verifier-r1-v1-verdict.md.

What exists: the SDK @codercowboy/console-kit at the project root (unit 514, browser 43, Electron 6 + 3 skipped). The NES copy on the SDK at tmp/nes-kit-copy (unit 108, browser 37; Electron 7 pass on mac zips; Windows zips are stale after SDK change S8 and were moved aside, npm run build:electron:win there rebuilds them). The Game Boy kit at ../itch-io-gb-kit on binjgb 666cb0c (unit 150, browser 54, Electron 8 + 2 skipped), which plays squares.gbc and squares.gb. ../itch-io-game-gear-kit is empty. The real ../itch-io-nes-kit is untouched.

Decisions made on Jason's behalf are in the session log and dev/20261202-sdk-extract-gb-kit/00-epic-plan/decisions.md; the ones he may want to reverse: S8 (start screen does not focus its button in a framed page before user activation), prebuilt binjgb wasm with a left/right swap in the adapter, battery saves out of scope, repo URL guess https://github.com/jbaker-code/itch-io-gb-kit, bin and storage prefix gb-itch, harness* API names kept.

Cleanup done at the end of the session: phase tmp folders and root tmp scratch are in tmp/safe-to-delete/cleanup-20261202 (reusable phase 05 scripts were copied to 05-gb-kit-build/tools/ first); this session's OS temp scratch is in <os tmpdir>/safe-to-delete/itch-io-console-kit. Jason runs the rm commands.

VM notes: a locked screen delays the first animation frame about 30 s; an Electron suite takes about 4 minutes, needs the host zip built first, and two must never run at once. Spawn mechanics that worked: tpm workflow compose, fill {{TASK_CONTEXT}}, lint, signoff spawn --round <phase dir>, then the Agent call on sonnet (a short prompt carrying the marker line and pointing at the composed prompt file passes the gate).

**Next:**
Nothing is in flight. Ask Jason which follow-up to take: confirm names and the GB kit repo URL; port tmp/nes-kit-copy back to the real NES kit (tmp/ is not durable, so do this or move the copy somewhere durable first); or start the Game Gear kit train (ROM ../../squares-workspace/squares-game-gear/dist/100-squares.gg; read dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/findings/HANDOFF.md section 'What the Game Gear kit should expect' and docs/kit-contract.md section 16). Smaller follow-ups are in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md.

**Must not redo:**
- GB emulator research (binjgb approved by Jason)
- SDK extraction and the phase 01 baseline measurement

## Punchlist

**Open (4)**
1. `#2.3` ⤴ _carried from 0001_ — Confirm SDK package name (@codercowboy/console-kit working name) + per-kit bin names (gb-itch, gg-itch) _(7h ago)_
2. `#2.7` Game Gear kit (../itch-io-game-gear-kit, empty folder created; ROM ../../squares-workspace/squares-game-gear/dist/100-squares.gg) — later train _(7h ago)_
3. `#2.10` [epic-followups] SDK extract + GB kit epic done; follow-ups and Jason decisions listed in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md (names, port NES copy back, Game Gear kit, itch verify check 3, vendor menu, battery saves) _(1h ago)_
4. `#2.11` [trash] Jason to run the rm commands for staged trash: project tmp/safe-to-delete (238 MB), tmp/nes-kit-copy/tmp/safe-to-delete (1.0 GB), ../itch-io-gb-kit/tmp/safe-to-delete (472 MB), and <os tmpdir>/safe-to-delete/itch-io-console-kit (4.6 GB). SDK concerns from phase 02 (second pad test, mappers wording, conformance suite) remain listed in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md _(47m ago)_

**Done (5)**
- ~~`#2.1` Phase 0 gate: Jason reviews/approves the carve plan (dev/20261202-initial-version/plan.md) and carve map (dev/20261202-initial-research/carve-map.md)~~ _(closed 14:33)_
- ~~`#2.4` Train dev/20261202-sdk-extract-gb-kit: 01 nes-copy-baseline -> 02 sdk-extract -> 03 nes-copy-consume -> (Jason approves emulator from 04) -> 05 gb-kit-build. Live state in dev/20261202-sdk-extract-gb-kit/00-epic-plan/{epic-plan,punchlist,decisions}.md~~ _(closed 21:13)_
- ~~`#2.5` Jason approves the GB emulator from dev/20261202-sdk-extract-gb-kit/04-gb-emulator-research/findings/emulator-survey.md before phase 05 starts~~ _(closed 15:21)_
- ~~`#2.8` SDK concerns left open after phase 02 (see dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md): no browser test for a working second pad or licence-text keyboard focus; NES words kept in the adapter API (constants.mappers, doctor id rom-mapper); itch frame boxes sized for a 16:15 picture; shared kit conformance suite deferred~~ _(closed 21:13)_
- ~~`#2.9` OS temp dir scratch from this train needs clearing by Jason (no rm for agents): gbres (126 MB), raf-probe-*, dbg-*, vr1*-*, console-kit/ (Electron runs add ~115 MB each), nes-harness (1.6 GB). VM had 8 GB free at phase 03 start~~ _(closed 21:13)_

## Log
_Newest first._

2026-12-02 21:13: NOTE — Cleanup (jbc-cleanup): phase tmp folders of all 5 phases and root tmp/{builder-r1,documentarian-r1,test-writer-r1} moved to tmp/safe-to-delete/cleanup-20261202; 05 verifier and documentarian scripts copied to 05 tools/ first. Some log paths cited in 01-03 hand-off docs now point into the trash. OS tmpdir: 4.6 GB of this session's scratch moved to <tmpdir>/safe-to-delete/itch-io-console-kit. Other projects' temp scratch left alone.

2026-12-02 20:08: NOTE — 05 verifier PASS with minor concerns; all counts reproduced. Epic complete. Moved the NES copy's stale Windows zips aside. Follow-ups in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md.

2026-12-02 19:43: NOTE — 05 test-writer done: kit 150 unit / 54 browser / 8 Electron + 2 skipped; SDK 514 / 43. It marked cart types 0x08, 0x09 unsupported (binjgb gives them no RAM), fixed schema wording and NOTICE. Open: itch verify check 3 is vacuous for a game with an animated title (SDK weakness); vendor verbs exit 1 when kit.vendor is null. 05 verifier r1 spawned. dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/findings/HANDOFF.md

2026-12-02 19:31: NOTE — 05 documentarian done (kit docs + SDK contract section 16 'A WebAssembly kit'; fresh-install full build ok; 104 links 0 broken). Its code-side findings (schema.mjs NES wording, cleanup-guards failure in new SDK test, vendor verbs exit 1, NOTICE wording) sent to the still-running test-writer. Left ~600 MB in os tmpdir gb-doc-r1. dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/findings/HANDOFF-documentarian.md

2026-12-02 19:01:
🔹 DECISION — 05 builder done (GB kit builds and plays both squares ROMs; kit 62/44/8+2 skipped; SDK 512/43/6+3; wasm works in Electron). Accepted SDK change S8 (start screen does not focus its button in a framed page with no user activation); NES copy single-file sha256 changed to 12157315... because of S8. Test-writer and documentarian spawned in parallel.
why: Disjoint write paths as in phase 02. S8 changes behaviour for every kit inside itch's iframe: keyboard users must click or tab first; verifier told to judge it. dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/findings/HANDOFF.md

2026-12-02 18:06: NOTE — 03 verifier PASS with concerns V1-V5 (no blocker): no SDK test pins itch verify check 3 uses itch.titleFrame; copy duplicates some SDK test helpers; one broken link in copy docs/technical.md. 03 closed. 05 builder r1 spawned. Verdict: dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/findings/verifier-r1-v1-verdict.md

2026-12-02 18:05:
🔹 DECISION — 05 build plan accepted; rulings: prebuilt binjgb wasm with adapter-side L/R swap (no Emscripten rebuild), 10:9 only, battery saves out of scope and documented, generated tone ROM for sound tests, repo URL is a guess pending Jason
why: Planner defaults, all reversible. Rulings in dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/plan.md; design in dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/findings/build-plan.md. For Jason later: battery-save support needs an SDK adapter hook; rebuilt wasm would remove the swap.

2026-12-02 17:50:
🔹 DECISION — 05 plan written; 05 planner started while the 03 verifier runs
why: The planner only reads and experiments in os.tmpdir; the 05 builder waits for the 03 verdict. Plan choices made for Jason: bin and storage prefix gb-itch, aspect 10:9 only, squares.gbc as the example game, kit licence same as the NES copy, SDK API names (mappers, harness*) not renamed in this phase. Plan: dev/20261202-sdk-extract-gb-kit/05-gb-kit-build/plan.md

2026-12-02 17:48: NOTE — 03 builder done (copy on SDK: unit 108, browser 37, Electron 9; SDK 508/41/6+3 skipped; 4 SDK gaps fixed G1,G2,G5,G6; frame parity 24/24). Spawned 03 verifier r1 (sonnet). Builder decisions accepted on Jason's behalf, reversible: SDK as dependencies not devDependencies; new optional manifest field itch.titleFrame; bin/nes-itch is a node file. See dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/findings/{HANDOFF,questions}.md

2026-12-02 17:31: SAVE — Checkpoint at Jason's request while the 03 builder runs.

2026-12-02 17:00: PHASE-DONE — 02 sdk-extract closed: verifier PASS with concerns (dev/20261202-sdk-extract-gb-kit/02-sdk-extract/findings/verifier-r1-v1-verdict.md); SDK unit 502/502, browser 41, Electron 6+3 skipped. 03 plan written (dev/20261202-sdk-extract-gb-kit/03-nes-copy-consume/plan.md), builder spawned. VM disk 8 GB free.

2026-12-02 16:44: PROGRESS — 02 test-writer done: browser 41 pass, Electron 6 pass/3 skipped (links root cause = VM screen locked, first rAF ~30 s after window open), TLA now refused by fold, import.meta supported, doctor button count from schema. Verifier r1 and documentarian r2 (testing.md refresh + alternatives.md) spawned. VM disk 9 GB free; Electron runs leave ~115 MB each in os tmpdir.

2026-12-02 16:02: PROGRESS — 02 builder done: @codercowboy/console-kit 0.1.0 in src/, unit 493 pass, fixture console builds deterministically; browser specs not yet carried over, Electron links failing. Test-writer and documentarian spawned in parallel. See dev/20261202-sdk-extract-gb-kit/02-sdk-extract/findings/{HANDOFF,deviations,carve-ledger,test-ledger}.md

2026-12-02 15:21:
🔹 DECISION — GB kit emulator is binjgb (MIT); boytacean is the fallback
why: Jason approved the phase 04 recommendation; phase 05 is no longer gated on him

2026-12-02 15:13: PHASE-DONE — 01 nes-copy-baseline closed: verifier PASS with concerns (dev/20261202-sdk-extract-gb-kit/01-nes-copy-baseline/findings/verifier-r1-v1-verdict.md). Baseline reproduced by one command; itch zip also deterministic; real NES kit byte-identical. Electron links test intermittent (fail, fail, pass standalone).

2026-12-02 15:12: PROGRESS — 02 planner done: dev/20261202-sdk-extract-gb-kit/02-sdk-extract/findings/build-plan.md accepted with rulings in 02 plan.md (keep harness* names, itch scenes per-kit, conformance suite deferred, async adapter + asset embedding in). 02 builder spawned. 01 verifier still finishing its re-measure.

2026-12-02 15:00: PROGRESS — 01 builder done: tmp/nes-kit-copy installs, builds, suites green (unit 505 = 504 pass + 1 skip, not 488 as the old notes said; browser 37; Electron 9, links test flaky in VM). Real NES kit manifest unchanged. 01 verifier and 02 planner spawned. 02 plan written at dev/20261202-sdk-extract-gb-kit/02-sdk-extract/plan.md.

2026-12-02 14:50: PHASE-DONE — 04 gb-emulator-research delivered: recommends binjgb (MIT, 88 KB wasm), runner-up boytacean 0.15.0 (Apache-2.0, ships a DMG boot ROM array). Survey at dev/20261202-sdk-extract-gb-kit/04-gb-emulator-research/findings/emulator-survey.md. Awaiting Jason's approval before phase 05.

2026-12-02 14:33: KICKOFF — Jason: 'all defaults, kick off the train.' Spawned 01 builder and 04 researcher (sonnet, background).

2026-12-02 14:33:
🔹 DECISION — Subagents on sonnet, verify/bug-fixer loop cap 3; phase 03 parity = green suite + rename-only diffs; 04 research started alongside 01
why: Jason's prefs and auto-run rule; orchestrator calls recorded in dev/20261202-sdk-extract-gb-kit/00-epic-plan/decisions.md

2026-12-02 14:33:
🔹 DECISION — Real NES kit stays untouched; SDK is proven against a copy at tmp/nes-kit-copy, kept for later port-back
why: Jason, 2026-12-02; replaces refactor-NES-in-place from the initial plan
