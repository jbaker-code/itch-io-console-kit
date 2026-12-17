# Session 0007 · 2026-12-17

> _Generated from `session-0007.json` — do not hand-edit; regenerated and overwritten on every save._
> _Change it via `tpm session` ops or import (`#1115`). · session 0007 · **open** · schema 1.0.0 · id 3ab11820…06b7 (generated from: dae393af3949)_

## Handoff

**Where we are:**
KIT-POLISH STAGE B — CORE-PATCH ROUND DONE (verifier PASS). Awaiting Jason's re-push of main.

Session 0007 picked up Stage B of kit-polish (update 3 kits to the Stage-A core, NES first). Confirmed Stage A pushed; NES npm update pulls it clean. Kits track main HEAD via bare git+https (NO tag, Jason's call; M7 reinterpreted).

Kicked off the NES Phase B train (../itch-io-nes-kit/dev/2026-12-16-kit-polish/01-nes-phase-b/). Its PLANNER surfaced 7 SDK gaps. Per console-kit CLAUDE.md (fix SDK gaps in the core, not the kit), Jason chose to PAUSE NES and patch the core first.

CORE-PATCH ROUND (phase 11 of the console-kit Stage-A epic, dev/20261216-kit-polish/11-sdk-gaps/) is COMPLETE and verifier-PASS. Full team ran planner->builder->test-writer->documentarian->verifier, all sonnet, no bug-fixer loop needed. Landed (console-neutral, additive with fallbacks): GAP-2 split texts.licenceSentenceKit/licenceSentenceEmulator (M9/#1009 core side); GAP-3 verifyKit checks pad.touch/init/init.icon; GAP-4 shared strangerEnv({kitDir,command,filesList,projectRoot}); GAP-6 defineKit accepts romCheck.presses:null; GAP-7 electron test defaults to paths.game + --sample (BREAKING, in CHANGELOG); CHANGELOG now ships in the package + Stage-A/this-round entries + kit-contract §14/README say track main. GAP-1 (per-game cfg rung) DEFERRED as a D3 precedence redesign (its own round if wanted); --game documented legacy-build-config.json-only. Tests: npm test 635/0, stranger 11/11, browser 50, electron 7+3. Verdict: dev/20261216-kit-polish/11-sdk-gaps/findings/verifier-r1-v1-verdict.md.

The console-kit repo is EDITED + UNCOMMITTED, ready for Jason to review + re-push main. Swept 1.1G $TMPDIR scratch to $TMPDIR/safe-to-delete/itch-io-console-kit-20261217-004051 (rm is Jason's).

NES Phase B remains PARKED after planning r1 (builder not spawned); its planner's plan is in 01-nes-phase-b/findings/{HANDOFF,risk-map,questions}.md. On resume most kit-local workarounds for GAP-2/3/4/6/7 fall away.

Auto-run grant in force (drive phases; 3 verify/fix rounds then halt; sonnet; each new train needs Gate B). No git/rm for Claude (push is Jason's). Scratch -> $TMPDIR, sweep to top-level $TMPDIR/safe-to-delete. Disk ~13 GB free.

**Next:**
AWAIT Jason's re-push of main (console-kit repo is edited+uncommitted, verifier PASS). ON RE-PUSH: resume NES Phase B -> cd ../itch-io-nes-kit; npm update @jbaker-code/itch-io-console-kit to pull the patched core; confirm GAP fixes present; then compose+lint+spawn the NES builder from the parked plan dev/2026-12-16-kit-polish/01-nes-phase-b/ (planner's HANDOFF/risk-map are the build spec; most kit-local workarounds now fall away). NES train's whole-train Gate B was already given; re-stamp the spawn token per phase.

**In flight:**
- Core-patch round COMPLETE (verifier PASS), console-kit uncommitted. NES Phase B parked after planning r1.

**Must not redo:**
- Do NOT re-run the core-patch phases (done+PASS). Do NOT start/resume NES builder before Jason re-pushes main. Do NOT patch node_modules. One kit at a time, NES first. No git, no rm.

## Punchlist

**Open (27)**
1. `#7.1` ⤴ _carried from 0006_ — Confirm SDK package name (@codercowboy/console-kit working name) + per-kit bin names (gb-itch, gg-itch) _(32m ago)_
2. `#7.2` ⤴ _carried from 0006_ — [epic-followups] SDK extract + GB kit epic done; follow-ups and Jason decisions listed in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md (names, port NES copy back, Game Gear kit, itch verify check 3, vendor menu, battery saves) _(32m ago)_
3. `#7.3` ⤴ _carried from 0006_ — [trash] Jason to run the rm commands for staged trash: project tmp/safe-to-delete (238 MB), tmp/nes-kit-copy/tmp/safe-to-delete (1.0 GB), ../itch-io-gb-kit/tmp/safe-to-delete (472 MB), and <os tmpdir>/safe-to-delete/itch-io-console-kit (4.6 GB). SDK concerns from phase 02 (second pad test, mappers wording, conformance suite) remain listed in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md _(32m ago)_
4. `#7.4` ⤴ _carried from 0006_ — GB kit Electron suite not rerun after the scratch path change (npm run test:electron in ../itch-io-gb-kit); vendor-binjgb.mjs scratch change not run. See dev/20261202-scratch-under-project-tmpdir/02-kits-scratch/findings/orchestrator-notes.md _(32m ago)_
5. `#7.5` ⤴ _carried from 0006_ — Decide: publish (or vendor) @codercowboy/console-kit? A fresh clone of the NES or GB kit can't npm install without the SDK folder beside it. See dev/20261203-nes-kit-port/01-port/findings/questions.md item 1 _(32m ago)_
6. `#7.6` ⤴ _carried from 0006_ — Jason: clear ../itch-io-nes-kit/tmp/safe-to-delete/ (about 1 GB) and retire tmp/nes-kit-copy (about 1 GB) once happy with the port; commit the ported NES kit _(32m ago)_
7. `#7.7` ⤴ _carried from 0006_ — Jason: run the rm commands from the session 0004 cleanup (project tmp/safe-to-delete 544M, $TMPDIR/safe-to-delete/itch-io-console-kit-20261203 128M); kits' own tmp/safe-to-delete optional _(32m ago)_
8. `#7.8` ⤴ _carried from 0006_ — NES and GB kits: adopt the SDK's new scratch audit (src/tests/lib/source-audit.mjs, kit-contract section 17) in their own tests; GB's schema.test.mjs:92 cwd: os.tmpdir() is its one hit. See dev/20261203-gg-kit/02-gg-kit-build/findings/sdk-changes.md _(32m ago)_
9. `#7.9` ⤴ _carried from 0006_ — GG kit follow-ups from its verifier (task #1000 d22): scratch-audit spellings (C3), the kit's modified copy of the SDK test page.mjs and the no-copy test blind spot (C5), SDK Electron save-launch flake (C6), test gaps (C8) _(32m ago)_
10. `#7.10` ⤴ _carried from 0006_ — Jason: review tpm task #1000 (Game Gear kit decisions d1-d24); commit ../itch-io-game-gear-kit and the SDK changes (S1 source-audit, docs) _(32m ago)_
11. `#7.11` ⤴ _carried from 0006_ — Consumer-First Phase 2 train SCAFFOLDED (not started): dev/20261211-consumer-first-phase2/ (00-epic-plan/{epic-plan,punchlist}.md). Makes NES/GB/GG kits installable as npm devDeps into standalone ROM repos. Four-step-per-kit recipe from /Volumes/My Shared Files/claude/itch-io-workspace/handoff.md section 3. _(32m ago)_
12. `#7.12` ⤴ _carried from 0006_ — NES Phase 2 state research DONE: all four steps NOT STARTED on NES; NES pinned to OLD SDK commit 4d8cebea and cannot see Three Roots (node_modules/@jbaker-code/itch-io-console-kit is a plain dir, no --project/projectRoot/external-project.test.mjs). Detail: dev/20261211-consumer-first-phase2/01-nes-state-research/findings/outcome.md _(32m ago)_
13. `#7.13` ⤴ _carried from 0006_ — BLOCKING Jason decision before any Phase 2 conversion: push Three Roots SDK to GitHub (kits install via git+https per handoff) OR have the train install SDK via file:../itch-io-console-kit locally. Claude forbidden from git. _(32m ago)_
14. `#7.14` ⤴ _carried from 0006_ — All 3 kits npm-updated to Three Roots SDK e347b26 (uncommitted lockfile/node_modules changes in each kit await their Phase 2 commit). SDK push is live on GitHub. _(32m ago)_
15. `#7.15` ⤴ _carried from 0006_ — Consumer-First Phase 2 CODE-COMPLETE across NES(110)/GB(151)/GG(130), all verifier-PASS no defects. Each kit uncommitted: package.json+tests+docs Phase 2 edits + regenerated package-lock.json. Jason to: commit each kit; run a real git+https install per kit after pushing each (the one push-gated check). Epic: dev/20261211-consumer-first-phase2/. _(32m ago)_
16. `#7.16` ⤴ _carried from 0006_ — POSSIBLE PHASE 3 (parked, Jason to decide after Phase 2 commit + test-repo adaptation): consumer scaffold + multi-kit layout. VERIFIED by reading source: projectRoot is the single anchor; game/ dist/ tmp/ releases/ all hang off it (src/tools/lib/router-kit.mjs:11, src/kit/load-kit.mjs:38-43, src/build/game-folder.mjs:65-85). Default when kit is in node_modules = process.cwd(), overridable by --project <dir> or CONSOLE_KIT_PROJECT (propagated to child procs, router-kit.mjs:31). So multi-kit-in-one-repo isolation ALREADY WORKS today via --project (each kit its own subfolder). Missing is ergonomics only: (a) an 'npx <kit> init [dir]' scaffold that makes the subfolder + game/ skeleton + starter build-config.json + writes an npm script carrying --project; (b) a documented default subfolder-name convention. Recommendation: do NOT change the default resolution (keep cwd); let scaffold write --project into npm scripts. NOT yet run: a real two-kit-in-one-repo build end to end. _(32m ago)_
17. `#7.17` ⤴ _carried from 0006_ — PUSH GATE (Jason): after Stage A, push+tag core kit on GitHub (M7/#1007); Stage B per-kit trains (NES->GB->GG) gated on it; Jason gates each publish. _(32m ago)_
18. `#7.18` ⤴ _carried from 0006_ — SESSION RULE (this session, Jason-set): after each subagent finishes, sweep ITS scratch to TOP-LEVEL $TMPDIR/safe-to-delete/<project>-<YYYYMMDD-HHMMSS>/ (NOT nested under $TMPDIR/<project>/) so Jason's auto-pruner reclaims while other Claudes contend for the VM disk. Pruner confirmed working: cleared 7.9G, disk now 15G free. _(32m ago)_
19. `#7.19` ⤴ _carried from 0006_ — Tightened the os-tmpdir safe-to-delete phrasing in TWO shared jason-code skills: jbc-cleanup Step 2 + jbc-prefs B6 (both now mandate top-level $TMPDIR/safe-to-delete, rule out $TMPDIR/<project>/safe-to-delete, add per-session <project>-<ts> subfolder). UNCOMMITTED in the jason-code repo (/Volumes/My Shared Files/claude/jason-code/.claude/skills/) - Jason to commit; git forbidden for Claude. _(32m ago)_
20. `#7.20` ⤴ _carried from 0006_ — tpm task #1020 logged (label future): optional default-OFF shell.allowRomDownload flag to let users download the ROM from the browser page. Key open question = itch.io iframe sandbox needs allow-downloads (itch controls it) so may no-op on the itch page; verify on a real itch page first. NOT this epic; possible Stage-B or later. _(32m ago)_
21. `#7.21` ⤴ _carried from 0006_ — TRASH for Jason rm: 1.1G project scratch swept at Phase-10 close to TOP-LEVEL $TMPDIR/safe-to-delete/itch-io-console-kit-20261216-220908/ (pruner-watched). rm: rm -rf "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/safe-to-delete/itch-io-console-kit-20261216-220908" _(32m ago)_
22. `#7.22` ⤴ _carried from 0006_ — STAGE B (next session, lightweight agent): update the 3 consuming kits to the new Stage-A core, de-square, ship console pieces. RUN ONE KIT AT A TIME, SERIAL, NES FIRST (Jason's explicit instruction): finish itch-io-nes-kit fully + clear any fallout (incl. the squares-nes consumer check Jason gates) BEFORE touching Game Boy; then itch-io-gameboy-kit; then itch-io-game-gear-kit. Do NOT parallelize. Jason gates each publish. All 3 kits pin the core via git+https (default-branch HEAD) -> needs the Stage-A commit PUSHED to github.com/jbaker-code/itch-io-console-kit, then per kit: npm update @jbaker-code/itch-io-console-kit (or rm node_modules/@jbaker-code + reinstall) to pull it. Stage B tasks: #1001, #1011, M9 split #1009, + kit sides of #1002/#1003/#1006/#1008/#1010/#1016/#1017/#1018. Kit-side task map: ../itch-io-nes-kit/dev/2026-12-15-feedback/polish-scope-and-tasks.md. Carry items: dev/20261216-kit-polish/00-epic-plan/punchlist.md (Stage B carry items section). _(32m ago)_
23. `#7.24` NES Phase B PARKED after planning r1: ../itch-io-nes-kit/dev/2026-12-16-kit-polish/01-nes-phase-b/ (plan.md + findings/{HANDOFF,risk-map,questions}.md). Resume after core patch + Jason re-pushes main + NES npm updates. Builder NOT spawned. _(32m ago)_
24. `#7.25` AFTER core-patch PASS: Jason re-pushes main (Claude forbidden git), then each kit npm updates core. Re-triggers push gate for all 3 kit trains. _(32m ago)_
25. `#7.26` GAP-1 per-game itch-io-kit.cfg rung DEFERRED (D3 config-precedence redesign, not additive). Documented --game as legacy build-config.json-only. Needs its own round if Jason wants it. Noted in dev/20261216-kit-polish/00-epic-plan/punchlist.md by the documentarian. _(31m ago)_
26. `#7.27` CORE-PATCH DONE + verifier PASS (phase 11). AWAITING JASON: re-push main to github.com/jbaker-code/itch-io-console-kit (Claude forbidden git) so kits pull GAP-2/3/4/6/7 + CHANGELOG. THEN resume NES: npm update core in ../itch-io-nes-kit, then spawn NES builder from parked plan 01-nes-phase-b. _(1m ago)_
27. `#7.28` TRASH for Jason rm: 1.1G core-patch scratch swept to TOP-LEVEL $TMPDIR/safe-to-delete/itch-io-console-kit-20261217-004051 (pruner-watched). rm -rf "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/safe-to-delete/itch-io-console-kit-20261217-004051" _(0m ago)_

**Done (1)**
- ~~`#7.23` Core-patch round RUNNING: dev/20261216-kit-polish/11-sdk-gaps/ (phase 11, full team serial sonnet). 7 SDK gaps (GAP-2 M9 licence split, GAP-3 verifyKit pad.touch/init, GAP-4 shared strangerEnv, GAP-6 null presses, GAP-7 electron --game default, GAP-1 per-game cfg if clean) + CHANGELOG ship + track-main docs. Planner spawned.~~ _(closed 00:40)_

## Log
_Newest first._

2026-12-17 00:40: PASS — Core-patch round (phase 11) VERIFIER PASS: GAP-2/3/4/6/7 + CHANGELOG fixed in core; npm test 635/0, stranger 11/11, browser 50 + electron 7+3 (builder's), console-neutral, GAP-1 deferred+documented, fixture-kit (no new fields) still green, docs voice-clean. Verdict: dev/20261216-kit-polish/11-sdk-gaps/findings/verifier-r1-v1-verdict.md

2026-12-17 00:09:
🔹 DECISION — GAP-2 rule: texts.licenceSentence required only when the split pair (licenceSentenceKit+licenceSentenceEmulator) is absent
why: backward-compatible for all Stage-A kits; lets a kit supply only the split; planner's recommended option

2026-12-17 00:09:
🔹 DECISION — GAP-1 (per-game itch-io-kit.cfg rung) DEFERRED out of the core-patch round
why: planner: it is a D3/D3a config-precedence redesign (two-pass resolve, new rung for every consumer, collides with both-files-error rule), not an additive patch; --game documented as legacy build-config.json-only; own round if Jason wants it

2026-12-17 00:08:
🔹 DECISION — M7/#1007: no tag; kits track main HEAD via bare git+https
why: Jason's call 2026-12-17; 'pin by tag' dropped, CHANGELOG still added, README says track main

2026-12-17 00:08:
🔹 DECISION — Patch the core first for the 7 SDK gaps the NES kit hit, then re-push main and resume kits
why: console-kit CLAUDE.md mandates fixing SDK gaps in the SDK with a test, never a kit workaround; fixes are console-neutral so GB/GG inherit them
