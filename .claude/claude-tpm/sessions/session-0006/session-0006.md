# Session 0006 · 2026-12-16

> _Generated from `session-0006.json` — do not hand-edit; regenerated and overwritten on every save._
> _Change it via `tpm session` ops or import (`#1115`). · session 0006 · **closed** · schema 1.0.0 · id b0a5b7da…1642 (generated from: 26f727c35501)_

## Handoff

**Where we are:**
=== KIT-POLISH STAGE B — START HERE (fresh session pickup) ===

You are the TPM orchestrator for the kit-polish epic. STAGE A IS DONE, VERIFIED, AND COMMITTED. Your job now is STAGE B: update the three consuming kits to the new core, de-square them, and ship their console-specific pieces. Work in the SIBLING kit repos, ONE KIT AT A TIME.

PROJECT ANCHOR: this console-kit session lives at /Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit. The kit repos are siblings under /Volumes/My Shared Files/claude/itch-io-workspace/: itch-io-nes-kit, itch-io-gameboy-kit, itch-io-game-gear-kit.

------------------------------------------------------------
WHAT STAGE A DELIVERED (the core the kits now consume)
------------------------------------------------------------
All 10 phases DONE + verifier-PASS, committed to itch-io-console-kit on 2026-12-16. Console-neutral mechanisms the kits must now adopt/supply:
- Layered itch-io-kit.cfg config system (5-rung precedence, per-key deep merge, env, where/set) replacing per-file build-config.json. Design: dev/20261216-kit-polish/00-epic-plan/decisions.md D3/D3a/D3b.
- paths.root defaults to ./itch-io-kit/ (consumer gets one folder).
- Placeholder/unset metadata omitted; credits switches; licence files always ship.
- Outputs owned by kit-made set; romBuild step; rom accepts out-of-folder path.
- Screenshots from config.itch.screenshots[]; neutral verify.
- shell.storagePrefix is now a kit MANIFEST field (SDK default console-kit).
- init + sample verbs (npx-only init scaffold).
- Generic on-screen TOUCH controls in the web shell (console-neutral): auto-show on touch devices, kit supplies button names via its pad (optional pad.touch override). Kits should default features.touchControls true/omitted (D6).
- ROM zip ship target dist/rom/<slug>-rom.zip + optional kit hook texts.romHowToRun (console-specific how-to-run blurb — a kit MAY supply it in Stage B).
- licenses/ subfolder across itch zip / Electron / ROM zip.
- Greens at Stage A close: unit 616 / browser 50 / electron 7+3 / stranger 11/11.

------------------------------------------------------------
STEP 0 — THE PUSH GATE (do this FIRST, before any kit work)
------------------------------------------------------------
All three kits pin the core with a BARE git+https URL: "@jbaker-code/itch-io-console-kit": "git+https://github.com/jbaker-code/itch-io-console-kit.git" (no #tag), which resolves to the GitHub DEFAULT-BRANCH HEAD. So the kits pull the core FROM GITHUB, not from the local file tree.
- Jason COMMITTED Stage A locally on 2026-12-16. CONFIRM WITH JASON that the commit is PUSHED to github.com/jbaker-code/itch-io-console-kit (and tagged, M7/#1007, for the release marker). Claude is FORBIDDEN from git — the push is Jason's.
- Until it is pushed, Stage B cannot pull the new core. Do not start kit work before confirming the push.
- Once pushed: for the kit you are working, run `npm update @jbaker-code/itch-io-console-kit` (or remove node_modules/@jbaker-code/itch-io-console-kit and reinstall) to pull the new core, then sanity-check the new config system + hooks are present before de-squaring.

------------------------------------------------------------
THE PLAN — SERIAL, ONE KIT AT A TIME, NES FIRST (Jason's explicit call)
------------------------------------------------------------
Run them in this exact order, each fully finished (including Jason's publish gate and any fallout) before the next. DO NOT run kits in parallel — if NES surfaces fallout, address it before moving on, rather than making a mess across three kits at once.

1. itch-io-nes-kit (Nintendo) — FIRST, ALONE. The worked example; squares-nes is its real consumer. Finish it end to end, then STOP: Jason gates the NES publish after a squares-nes check. Resolve any fallout here before touching Game Boy.
2. itch-io-gameboy-kit (Game Boy) — only after NES is done + gated. WebAssembly emulator (binjgb).
3. itch-io-game-gear-kit (Game Gear) — last. Plain-JS emulator vendored as one esbuild bundle.

Each kit, per the scope doc, does: npm-update to the new core (Step 0); de-square (remove One Hundred Squares / Jason specifics from the shipped build); adopt the itch-io-kit.cfg config; set its console-specific defaults for the new SDK keys (touch pad.touch optional, texts.romHowToRun optional, shell.storagePrefix, credits split, itch.screenshots); and the kit side of each MUST. Jason gates each publish.

------------------------------------------------------------
STAGE B SCOPE — tasks + breadcrumbs
------------------------------------------------------------
- Tasks (console-kit ledger, `tpm task list --label kit-polish`): #1001, #1011, M9 emulator-credit split #1009, plus the kit sides of #1002, #1003, #1006, #1008, #1010, #1016, #1017, #1018.
- Kit-side task map (authoritative per-kit recipe): ../itch-io-nes-kit/dev/2026-12-15-feedback/polish-scope-and-tasks.md
- Source consumer feedback: ../itch-io-nes-kit/dev/2026-12-15-feedback/itch-kit-feedback.md
- Epic plan + Stage B carry items: dev/20261216-kit-polish/00-epic-plan/{epic-plan,punchlist,decisions}.md. The punchlist "Stage B carry items" section lists specifics surfaced during Stage A, e.g. M9 licenceSentence split (#1009), the null-metadata doctor test (M4), the untested renderAbout ai-gate, and doc-sweep owes.

------------------------------------------------------------
OPERATING RULES (in force)
------------------------------------------------------------
- jbc-train-auto-run grant: drive phases autonomously without pausing between them; on a blocker, up to 3 verifier+bug-fixer rounds, then HALT (finish current subagent, do not start the next) and surface to Jason. Transcribe any decisions you make on Jason's behalf into session notes.
- Each /tpm-workflow train still needs Jason's explicit spawn sign-off to ungate (Gate A questions + Gate B spawn); his epic-start sign-off then carries to subsequent phases of that train.
- Subagents default to Sonnet unless Jason says otherwise for a specific role.
- No git, no rm (Claude + subagents). Trash -> <repo>/tmp/safe-to-delete/ (Jason runs rm). The push is Jason's.
- Scratch -> $TMPDIR/<project>/... never the VirtioFS share. After EACH subagent, sweep its scratch to the TOP-LEVEL $TMPDIR/safe-to-delete/<project>-<YYYYMMDD-HHMMSS>/ (NOT nested under $TMPDIR/<project>/, which Jason's auto-pruner does NOT watch) so the pruner reclaims disk amid multi-session VM contention. Check df -h /System/Volumes/Data before spawning; under 3 GB free, start nothing and tell Jason.

------------------------------------------------------------
HOUSEKEEPING AT SESSION 0006 CLOSE
------------------------------------------------------------
- Project trash staged for Jason rm: /Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit/tmp/safe-to-delete (~540K; release.mjs.orig, testing.md.bak, finished-dev-tmp copies). rm: rm -rf "/Volumes/My Shared Files/claude/itch-io-workspace/itch-io-console-kit/tmp/safe-to-delete"
- $TMPDIR itch-io-console-kit scratch already swept + pruner-reclaimed (disk ~14 GB free). Other $TMPDIR entries (doot-farm, gb-sounds, gbs-*, *-lab-* ) belong to OTHER projects/sessions — not ours to move.
- Touch question (Jason, 2026-12-16): yes, the generic/shared touch parts are built into the SDK (src/shell/screens/touch-controls.mjs + styles/touch.css); kits only supply button names. Open: real iOS-Safari-over-http manual check on an iPhone (D6).

**Next:**
STAGE B of kit-polish: update the 3 consuming kits to the new Stage-A core, de-square, ship console pieces. FIRST confirm with Jason that Stage A is PUSHED to github.com/jbaker-code/itch-io-console-kit (kits pin via bare git+https = default-branch HEAD; a local commit alone does NOT unblock them). THEN run the kits SERIALLY, ONE AT A TIME, NES FIRST: finish itch-io-nes-kit fully (incl. Jason's squares-nes publish gate + any fallout) before Game Boy; then itch-io-gameboy-kit; then itch-io-game-gear-kit. Do NOT parallelize. Each kit: npm update @jbaker-code/itch-io-console-kit to pull the new core, then de-square + adopt itch-io-kit.cfg config + supply console defaults for the new SDK keys (pad.touch, texts.romHowToRun, shell.storagePrefix, credits split, itch.screenshots) + the kit side of each MUST. Plan/kick off each kit as its own /tpm-workflow train (needs Jason's spawn sign-off). Tasks: #1001, #1011, #1009, kit sides of #1002/#1003/#1006/#1008/#1010/#1016/#1017/#1018. Recipe: ../itch-io-nes-kit/dev/2026-12-15-feedback/polish-scope-and-tasks.md.

**In flight:**
- Nothing spawned; session 0006 being closed. Stage A done+committed; parked before Stage B.

**Must not redo:**
- Do NOT re-run or re-verify Stage A phases 01-10 (DONE, verifier-PASS, committed 2026-12-16).
- Do NOT start Stage B kit work before confirming Stage A is PUSHED to GitHub (kits pull the core from the GitHub default branch via bare git+https).
- Do NOT run the three kits in parallel; one at a time, NES first, each finished + Jason-gated before the next (Jason's explicit instruction).
- Do NOT use git or rm (both forbidden for Claude); the push is Jason's; trash -> tmp/safe-to-delete; sweep agent scratch to TOP-LEVEL $TMPDIR/safe-to-delete/<project>-<ts>/.

## Punchlist

**Open (22)**
1. `#6.1` ⤴ _carried from 0005_ — Confirm SDK package name (@codercowboy/console-kit working name) + per-kit bin names (gb-itch, gg-itch) _(6h ago)_
2. `#6.2` ⤴ _carried from 0005_ — [epic-followups] SDK extract + GB kit epic done; follow-ups and Jason decisions listed in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md (names, port NES copy back, Game Gear kit, itch verify check 3, vendor menu, battery saves) _(6h ago)_
3. `#6.3` ⤴ _carried from 0005_ — [trash] Jason to run the rm commands for staged trash: project tmp/safe-to-delete (238 MB), tmp/nes-kit-copy/tmp/safe-to-delete (1.0 GB), ../itch-io-gb-kit/tmp/safe-to-delete (472 MB), and <os tmpdir>/safe-to-delete/itch-io-console-kit (4.6 GB). SDK concerns from phase 02 (second pad test, mappers wording, conformance suite) remain listed in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md _(6h ago)_
4. `#6.4` ⤴ _carried from 0005_ — GB kit Electron suite not rerun after the scratch path change (npm run test:electron in ../itch-io-gb-kit); vendor-binjgb.mjs scratch change not run. See dev/20261202-scratch-under-project-tmpdir/02-kits-scratch/findings/orchestrator-notes.md _(6h ago)_
5. `#6.5` ⤴ _carried from 0005_ — Decide: publish (or vendor) @codercowboy/console-kit? A fresh clone of the NES or GB kit can't npm install without the SDK folder beside it. See dev/20261203-nes-kit-port/01-port/findings/questions.md item 1 _(6h ago)_
6. `#6.6` ⤴ _carried from 0005_ — Jason: clear ../itch-io-nes-kit/tmp/safe-to-delete/ (about 1 GB) and retire tmp/nes-kit-copy (about 1 GB) once happy with the port; commit the ported NES kit _(6h ago)_
7. `#6.7` ⤴ _carried from 0005_ — Jason: run the rm commands from the session 0004 cleanup (project tmp/safe-to-delete 544M, $TMPDIR/safe-to-delete/itch-io-console-kit-20261203 128M); kits' own tmp/safe-to-delete optional _(6h ago)_
8. `#6.8` ⤴ _carried from 0005_ — NES and GB kits: adopt the SDK's new scratch audit (src/tests/lib/source-audit.mjs, kit-contract section 17) in their own tests; GB's schema.test.mjs:92 cwd: os.tmpdir() is its one hit. See dev/20261203-gg-kit/02-gg-kit-build/findings/sdk-changes.md _(6h ago)_
9. `#6.9` ⤴ _carried from 0005_ — GG kit follow-ups from its verifier (task #1000 d22): scratch-audit spellings (C3), the kit's modified copy of the SDK test page.mjs and the no-copy test blind spot (C5), SDK Electron save-launch flake (C6), test gaps (C8) _(6h ago)_
10. `#6.10` ⤴ _carried from 0005_ — Jason: review tpm task #1000 (Game Gear kit decisions d1-d24); commit ../itch-io-game-gear-kit and the SDK changes (S1 source-audit, docs) _(6h ago)_
11. `#6.11` ⤴ _carried from 0005_ — Consumer-First Phase 2 train SCAFFOLDED (not started): dev/20261211-consumer-first-phase2/ (00-epic-plan/{epic-plan,punchlist}.md). Makes NES/GB/GG kits installable as npm devDeps into standalone ROM repos. Four-step-per-kit recipe from /Volumes/My Shared Files/claude/itch-io-workspace/handoff.md section 3. _(6h ago)_
12. `#6.12` ⤴ _carried from 0005_ — NES Phase 2 state research DONE: all four steps NOT STARTED on NES; NES pinned to OLD SDK commit 4d8cebea and cannot see Three Roots (node_modules/@jbaker-code/itch-io-console-kit is a plain dir, no --project/projectRoot/external-project.test.mjs). Detail: dev/20261211-consumer-first-phase2/01-nes-state-research/findings/outcome.md _(6h ago)_
13. `#6.13` ⤴ _carried from 0005_ — BLOCKING Jason decision before any Phase 2 conversion: push Three Roots SDK to GitHub (kits install via git+https per handoff) OR have the train install SDK via file:../itch-io-console-kit locally. Claude forbidden from git. _(6h ago)_
14. `#6.14` ⤴ _carried from 0005_ — All 3 kits npm-updated to Three Roots SDK e347b26 (uncommitted lockfile/node_modules changes in each kit await their Phase 2 commit). SDK push is live on GitHub. _(6h ago)_
15. `#6.15` ⤴ _carried from 0005_ — Consumer-First Phase 2 CODE-COMPLETE across NES(110)/GB(151)/GG(130), all verifier-PASS no defects. Each kit uncommitted: package.json+tests+docs Phase 2 edits + regenerated package-lock.json. Jason to: commit each kit; run a real git+https install per kit after pushing each (the one push-gated check). Epic: dev/20261211-consumer-first-phase2/. _(6h ago)_
16. `#6.16` ⤴ _carried from 0005_ — POSSIBLE PHASE 3 (parked, Jason to decide after Phase 2 commit + test-repo adaptation): consumer scaffold + multi-kit layout. VERIFIED by reading source: projectRoot is the single anchor; game/ dist/ tmp/ releases/ all hang off it (src/tools/lib/router-kit.mjs:11, src/kit/load-kit.mjs:38-43, src/build/game-folder.mjs:65-85). Default when kit is in node_modules = process.cwd(), overridable by --project <dir> or CONSOLE_KIT_PROJECT (propagated to child procs, router-kit.mjs:31). So multi-kit-in-one-repo isolation ALREADY WORKS today via --project (each kit its own subfolder). Missing is ergonomics only: (a) an 'npx <kit> init [dir]' scaffold that makes the subfolder + game/ skeleton + starter build-config.json + writes an npm script carrying --project; (b) a documented default subfolder-name convention. Recommendation: do NOT change the default resolution (keep cwd); let scaffold write --project into npm scripts. NOT yet run: a real two-kit-in-one-repo build end to end. _(6h ago)_
17. `#6.18` PUSH GATE (Jason): after Stage A, push+tag core kit on GitHub (M7/#1007); Stage B per-kit trains (NES->GB->GG) gated on it; Jason gates each publish. _(6h ago)_
18. `#6.23` SESSION RULE (this session, Jason-set): after each subagent finishes, sweep ITS scratch to TOP-LEVEL $TMPDIR/safe-to-delete/<project>-<YYYYMMDD-HHMMSS>/ (NOT nested under $TMPDIR/<project>/) so Jason's auto-pruner reclaims while other Claudes contend for the VM disk. Pruner confirmed working: cleared 7.9G, disk now 15G free. _(1h ago)_
19. `#6.24` Tightened the os-tmpdir safe-to-delete phrasing in TWO shared jason-code skills: jbc-cleanup Step 2 + jbc-prefs B6 (both now mandate top-level $TMPDIR/safe-to-delete, rule out $TMPDIR/<project>/safe-to-delete, add per-session <project>-<ts> subfolder). UNCOMMITTED in the jason-code repo (/Volumes/My Shared Files/claude/jason-code/.claude/skills/) - Jason to commit; git forbidden for Claude. _(1h ago)_
20. `#6.25` tpm task #1020 logged (label future): optional default-OFF shell.allowRomDownload flag to let users download the ROM from the browser page. Key open question = itch.io iframe sandbox needs allow-downloads (itch controls it) so may no-op on the itch page; verify on a real itch page first. NOT this epic; possible Stage-B or later. _(1h ago)_
21. `#6.27` TRASH for Jason rm: 1.1G project scratch swept at Phase-10 close to TOP-LEVEL $TMPDIR/safe-to-delete/itch-io-console-kit-20261216-220908/ (pruner-watched). rm: rm -rf "/var/folders/rb/3cnkb0_s7plgzd2s95s7m8w00000gn/T/safe-to-delete/itch-io-console-kit-20261216-220908" _(1h ago)_
22. `#6.28` STAGE B (next session, lightweight agent): update the 3 consuming kits to the new Stage-A core, de-square, ship console pieces. RUN ONE KIT AT A TIME, SERIAL, NES FIRST (Jason's explicit instruction): finish itch-io-nes-kit fully + clear any fallout (incl. the squares-nes consumer check Jason gates) BEFORE touching Game Boy; then itch-io-gameboy-kit; then itch-io-game-gear-kit. Do NOT parallelize. Jason gates each publish. All 3 kits pin the core via git+https (default-branch HEAD) -> needs the Stage-A commit PUSHED to github.com/jbaker-code/itch-io-console-kit, then per kit: npm update @jbaker-code/itch-io-console-kit (or rm node_modules/@jbaker-code + reinstall) to pull it. Stage B tasks: #1001, #1011, M9 split #1009, + kit sides of #1002/#1003/#1006/#1008/#1010/#1016/#1017/#1018. Kit-side task map: ../itch-io-nes-kit/dev/2026-12-15-feedback/polish-scope-and-tasks.md. Carry items: dev/20261216-kit-polish/00-epic-plan/punchlist.md (Stage B carry items section). _(14m ago)_

**Done (6)**
- ~~`#6.17` kit-polish epic RUNNING (Stage A, console-kit): 01-design spawned on Opus (agent a91bd94cfb4471529). Epic: dev/20261216-kit-polish/00-epic-plan/{epic-plan,punchlist,decisions}.md. Tasks #1001-#1017. Scope+map: ../itch-io-nes-kit/dev/2026-12-15-feedback/polish-scope-and-tasks.md; source feedback: itch-kit-feedback.md same folder.~~ _(closed 19:40)_
- ~~`#6.19` kit-polish Stage A RUNNING (console-kit): phases 01-07 DONE+green (verifier-PASS, some bugfixed); 08 touch-controls building (agent af4adce4eef0e9cff); 09 stranger-test+docs and 10 romzip+licenses remain; then Jason push gate -> Stage B. Epic: dev/20261216-kit-polish/00-epic-plan/.~~ _(closed 21:16)_
- ~~`#6.20` kit-polish Stage A: phases 01-09 DONE+green; 10 romzip-licenses BUILDING (agent a7cf7daa84b7a9900, final phase). Then epic-close + Jason push gate -> Stage B. Epic: dev/20261216-kit-polish/00-epic-plan/.~~ _(closed 21:59)_
- ~~`#6.21` CLEANUP staged for Jason rm (nothing durable): project tmp/safe-to-delete (~540K) + $TMPDIR/itch-io-console-kit/safe-to-delete (~3.0G). Big $TMPDIR folders (fixture-kit/electron/stranger run ~3.4G) sweep at Phase-10 close.~~ _(closed 21:59)_
- ~~`#6.22` kit-polish Stage A: Phase 10 romzip-licenses BUILT green (unit 616/browser 50/electron 7+3/stranger 11/11); verifier RUNNING (agent afb1e3a05d1e07bd2, Sonnet) adversarial on ROM zip #1018 + licenses/ #1019. Builder flagged: Windows electron layout unverified (cross-built); one unexplained intermittent itch-cli/images 2-failure under full npm test. Next: bugfix-if-real-finding -> close Phase 10 -> epic-close 00-epic-plan -> Jason push gate. Epic: dev/20261216-kit-polish/00-epic-plan/; phase: 10-romzip-licenses/findings/HANDOFF.md.~~ _(closed 22:19)_
- ~~`#6.26` kit-polish STAGE A COMPLETE (all 10 phases DONE + verifier-PASS). Phase 10 romzip-licenses verifier (afb1e3a05d1e07bd2) returned PASS on all 5 DoD rows, mutation-tested, no FAIL -> no bug-fix round. Epic reconciled: dev/20261216-kit-polish/00-epic-plan/ (phase map Phase10=DONE, punchlist Stage-A-complete banner, decisions D7 logs verdict acceptance). Ledger: #1019 finished; #1018 core/Stage-A done, left OPEN for its phase-b-kits side (a kit optionally supplying its own texts.romHowToRun blurb). Greens: unit 616/browser 50/electron 7+3/stranger 11/11. Now PARKED at push gate (#6.18). Non-blocking carries on epic punchlist: Windows Electron layout unverified (cross-built); 'build rom' verb only via 'build all'; one unexplained itch-cli/images flake (did not reproduce in 3 runs).~~ _(closed 23:15)_

## Log
_Newest first._

2026-12-16 23:30: REAP — Close reap: stopped orphaned dev server PID 52004 (dev-router serve --port 0, ~3h56m, PPID 1) per Jason's explicit choice. Left ~8 brand-new Playwright chrome-headless-shell processes alone (another live session's browser run, not ours); they exited on their own. No subagents of this session were running (Phase 10 verifier had completed).

2026-12-16 23:15: PUSH-GATE — Jason committed Stage A locally 2026-12-16. Kits pin core via bare git+https (GitHub default-branch HEAD), so Stage B is gated on the commit being PUSHED to GitHub (tag M7 is for release marking; the npm pin uses branch HEAD). Next session step 0: confirm pushed, then npm-update each kit to pull the new core.

2026-12-16 22:19: DONE — kit-polish Stage A complete. Phase 10 (ROM zip #1018 + licenses/ #1019) verifier PASS all 5 DoD rows, mutation-tested, no bug-fix needed. All 10 build phases DONE+PASS; console-neutral mechanisms green (unit 616/browser 50/electron 7+3/stranger 11/11). Epic reconciled + scratch swept (1.1G). Orchestrator holds at the push gate (M7/#1007) - does NOT start Stage B until Jason pushes. Touch support (Phase 08) confirmed built generic/console-neutral in the SDK: src/shell/screens/touch-controls.mjs + styles/touch.css, auto-show on touch devices web-only, kit supplies button names via its pad (optional pad.touch override).

2026-12-16 21:59:
🔹 DECISION — Scratch sweeps go to TOP-LEVEL $TMPDIR/safe-to-delete/<project>-<timestamp>/, never nested under $TMPDIR/<project>/; and for this session, sweep each subagent's scratch right after it finishes.
why: Jason's auto-pruner only watches the top-level $TMPDIR/safe-to-delete; deeper staging is stranded. Per-agent sweeps keep the shared VM disk flat while other Claude sessions contend. Codified the phrasing in jbc-cleanup Step 2 + jbc-prefs B6 (uncommitted, Jason to commit).

2026-12-16 21:59: PROGRESS — Phase 10 (romzip/licenses) built green; verifier afb1e3a05d1e07bd2 spawned (Sonnet). Between agents, swept idle scratch; discovered my safe-to-delete was nested at $TMPDIR/itch-io-console-kit/safe-to-delete (pruner missed it) - relocated to top-level $TMPDIR/safe-to-delete/itch-io-console-kit-<ts>; Jason's pruner then cleared it (disk 6.7G->15G). Also found gb-sounds session made the same nesting mistake (21M, live session, left alone). Logged tpm #1020 (shell ROM-download idea + itch iframe caveat).

2026-12-16 21:16: PROGRESS — Stage A 9/10 done (01-09 green incl. bugfixes); 10 romzip+licenses building. Touch auto-show (D6) + stranger suite (found+fixed 3 real defects) landed. Did a jbc-cleanup sweep: ~3.5G staged to safe-to-delete, rm commands given to Jason; big live folders deferred to Phase-10 close. Baseline unit 611/browser 50/electron 7+3, stranger 11/11. Disk ~8GB.

2026-12-16 19:40: PROGRESS — Stage A 7/9 phases closed green (02 keystone, 03 placeholders/credits, 04 output/rombuild, 05 screenshots/verify, 06 storage-prefix, 07 init/sample/listing); 08 touch building. Baseline unit 599/browser 43/electron 6+3. Disk ~11GB.

2026-12-16 18:13: PROGRESS — kit-polish Stage A progress: Phase 02 config keystone DONE (PASS+bugfix), 03 placeholders/credits DONE (PASS; M9 emulator-switch independence deferred to Stage B), 04 output-ownership/rom-build DONE (PASS; release passthrough bug fixed). 05 screenshots/verify BUILDING (agent a7f7eb9cc11e9125f). Live epic state: dev/20261216-kit-polish/00-epic-plan/{epic-plan,punchlist,decisions}.md (phase map 02-10, Stage B carry items, Stage-A follow-ups). Pattern per phase: builder->adversarial verifier->bugfix-on-finding, all Sonnet. Disk 12GB. Remaining Stage A: 06 storage-prefix, 07 init/sample/listing, 08 touch, 09 stranger-test+docs, 10 romzip+licenses; then Jason push gate -> Stage B.

2026-12-16 17:30:
🔹 DECISION — Phase 02 (config keystone) verifier returned PASS (all 4 DoD rows; minimal-cut + console-neutrality confirmed). Chose to FIX now (not defer) the verifier's Concern A: in a legacy project, 'config set' without --game creates itch-io-kit.cfg and bricks the next build via the both-files error — a trap that would hit the 3 existing kits during Stage B. Bundled the cosmetic rom-missing message + Concern B test gaps. Scoped bug-fixer round r1 spawned on Sonnet (agent acb8c6b086b2d5bca).
why: Keystone + a primary consumer verb bricking the build is exactly a round-2 feedback complaint; cheap to fix while config code is fresh. Verdict: dev/20261216-kit-polish/02-config-foundation/findings/verifier-r1-v1-verdict.md

2026-12-16 17:04: PROGRESS — 01-design DONE (Opus, build-plan.md delivered, no source touched). Reviewed+reconciled: Q1-Q7 resolved (decisions.md D5; Q1=minimal schema cut to keep CLAUDE.md invariant), 2 added items folded (D4: ROM zip #1018 + licenses/ subfolder #1019 = Phase 10), phase map 02-10 in epic-plan.md. Phase 02 config-foundation (keystone) builder SPAWNED on Sonnet (agent aae1471c4c6ae72d5), team ship. Tasks #1018/#1019 added.

2026-12-16 16:44:
🔹 DECISION — kit-polish scope: all 12 MUST + N4/N5/N8 + TOUCH + stranger test; defer N1/N2/N3/N6; all 3 kits Stage B, Jason gates publish; 01-design on Opus, builds default Sonnet
why: squares-nes consumer feedback; Jason gates 2026-12-16

2026-12-16 16:44:
🔹 DECISION — Layered itch-io-kit.cfg config system is the Stage-A foundation (5-rung precedence, per-key deep merge, paths.root default ./itch-io-kit/, config verb, subsumes build-config.json); init npx-only (D2); per-console bins + documented generic (D1)
why: Jason direction 2026-12-16; full spec dev/20261216-kit-polish/00-epic-plan/decisions.md D1/D2/D3. Stopped+relaunched 01-design to bake it in.
