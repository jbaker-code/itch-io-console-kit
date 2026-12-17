# Session 0005 · 2026-12-11

> _Generated from `session-0005.json` — do not hand-edit; regenerated and overwritten on every save._
> _Change it via `tpm session` ops or import (`#1115`). · session 0005 · **closed** · schema 1.0.0 · id cc36c2b0…c9cb (generated from: b9df73caf316)_

## Handoff

**Where we are:**
Session 0005, CLOSED. Nothing is running. Consumer-First Phase 2 epic is CODE-COMPLETE across all three kits; what remains is Jason-only (git commits + one push-gated check per kit). No new code work this session after the conversions — only a design discussion and commit-message delivery.

COMMITS ALREADY DRAFTED AND HANDED TO JASON (do NOT redraft): a per-kit Phase 2 commit for NES/GB/GG (each: `git add -A` minus dist/+node_modules, message covering deps-move + files whitelist + tests + doc reframe, with Claude attribution), AND a commit for THIS SDK repo's already-staged dev trail (dev/20261211-consumer-first-phase2/** + session-0005 notes; no SDK source changed; sits on top of pushed e347b26, kits still pin e347b26 unless re-npm-updated). Whether Jason has run them is unknown to me (Claude forbidden from git).

CONTEXT: Gemini handoff /Volumes/My Shared Files/claude/itch-io-workspace/handoff.md. Phase 1 (Three Roots in SDK @jbaker-code/itch-io-console-kit) was done and Jason PUSHED it this session (squash; live SDK HEAD = commit e347b26). Phase 2 = make NES/GB/GG kits installable as npm dependencies into standalone ROM projects. Epic home: dev/20261211-consumer-first-phase2/ (00-epic-plan/{epic-plan,punchlist}.md; per-phase folders 01-nes-state-research, 02-nes-convert, 03-gb-convert, 04-gg-convert, each with findings/{outcome.md, verifier-verdict.md}).

DONE THIS SESSION:
1. Jason pushed Three Roots SDK; ran `npm update @jbaker-code/itch-io-console-kit` in all 3 kits (4d8cebea -> e347b26). The command that moves a kit to a new SDK push is `npm update <sdk>`, NOT a bare `npm install` (lockfile pins the old sha).
2. NES Phase 2 (02-nes-convert): PASS, no defects. 110 unit tests.
3. GB Phase 2 (03-gb-convert): PASS, no defects. 151 unit tests. binjgb.wasm/.js confirmed shipping.
4. GG Phase 2 (04-gg-convert): PASS, no defects. 130 unit tests. mastersystem bundle + adapter confirmed shipping. README .gg only (doctor rejects .sms).
5. DESIGN DISCUSSION (no code, this save): the consumer-facing folder contract. Verified by reading source that projectRoot is the single anchor for game/ dist/ tmp/ releases/ (src/kit/load-kit.mjs:38-43, src/build/game-folder.mjs:65-85, src/tools/lib/router-kit.mjs:11,31); default=cwd when the kit is in node_modules, override via --project/CONSOLE_KIT_PROJECT (which propagates to re-spawned routers). Conclusion: multi-kit-in-one-repo isolation ALREADY works today via --project (each kit gets its own subfolder). Parked a possible Phase 3 (scaffold command + default subfolder-name convention) as punchlist #5.16 + decision note #7.

THE PHASE 2 CHANGE, PER KIT (all three): moved @playwright/test 1.65.0 + electron 45.0.0 + electron-builder 25.1.8 from devDependencies into dependencies; added files whitelist ["bin","src","LICENSE","NOTICE","README.md"]; NES keeps jsnes in devDependencies, GB+GG have empty devDependencies {}; flipped/added unit-test assertions; reframed README+docs/technical.md+docs/source-layout.md+game/README.md to the "install the kit into your own ROM project" workflow as primary (clone-and-build demoted to demo) in Jason's voice. Orchestrator narrowed the `(to verify)` markers in each kit's docs to match exactly what the smoke test exercised.

VERIFICATION METHOD NOTE: a `file:` install only symlinks the kit and does NOT pull its dependencies, so each verifier proved the consumer install via `npm pack` tarball instead (all four deps come along; emulator asset ships; doctor/build single/build check/itch zip all exit 0; outputs isolated to the consumer dir; bare-dir --project works with `--game` AFTER the verb). NOT exercised anywhere (push-gated or out of scope): a real `git+https` consumer install, the CONSOLE_KIT_PROJECT env override, `build all` as one command, browser/Electron suites, a two-kit-in-one-repo build.

UNCOMMITTED STATE IN EACH KIT (Claude forbidden from git; Jason commits): the Phase 2 source edits (package.json, tests, docs) PLUS a regenerated package-lock.json (from the SDK npm update early-on and the verifier npm install). All intended.

**Next:**
Hand back to Jason (session closed). (1) Run the drafted commits: per-kit Phase 2 commit in NES/GB/GG, plus the SDK dev-trail commit (already staged in itch-io-console-kit). (2) Push each kit to GitHub, then run the one remaining verification per kit: a real git+https consumer install into a fresh ROM project + doctor/build (not runnable by Claude). (3) Adapt the test repo to consume a kit this way. (4) Optionally decide Phase 3 (consumer scaffold + multi-kit layout, punchlist #5.16). Pending from before: session 0004 punchlist (commits for NES port/GG kit/SDK S1, task #1000 24 decisions, staged trash rm commands, publish/vendor SDK #5.5, naming #5.1). Optional cleanup: 3 ephemeral smoke-test dirs under OS tmpdir.

**In flight:**
- Consumer-First Phase 2 CODE-COMPLETE (NES/GB/GG converted, verifier-PASS); all kits uncommitted, commit messages drafted + delivered, awaiting Jason's commits + per-kit git+https check
- Possible Phase 3 (consumer scaffold + multi-kit layout) parked as punchlist #5.16 — design verified, nothing built
- Session 0004 punchlist (10 carried items) still open

**Must not redo:**
- NES/GB/GG Phase 2 conversions + verifies (all PASS this session)
- Redrafting the commit messages — already written and handed to Jason
- npm update of the SDK to e347b26 in all 3 kits
- The (to verify) marker narrowing in each kit's docs
- Everything completed in session 0004

## Punchlist

**Open (16)**
1. `#5.1` ⤴ _carried from 0004_ — Confirm SDK package name (@codercowboy/console-kit working name) + per-kit bin names (gb-itch, gg-itch) _(2d ago)_
2. `#5.2` ⤴ _carried from 0004_ — [epic-followups] SDK extract + GB kit epic done; follow-ups and Jason decisions listed in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md (names, port NES copy back, Game Gear kit, itch verify check 3, vendor menu, battery saves) _(2d ago)_
3. `#5.3` ⤴ _carried from 0004_ — [trash] Jason to run the rm commands for staged trash: project tmp/safe-to-delete (238 MB), tmp/nes-kit-copy/tmp/safe-to-delete (1.0 GB), ../itch-io-gb-kit/tmp/safe-to-delete (472 MB), and <os tmpdir>/safe-to-delete/itch-io-console-kit (4.6 GB). SDK concerns from phase 02 (second pad test, mappers wording, conformance suite) remain listed in dev/20261202-sdk-extract-gb-kit/00-epic-plan/punchlist.md _(2d ago)_
4. `#5.4` ⤴ _carried from 0004_ — GB kit Electron suite not rerun after the scratch path change (npm run test:electron in ../itch-io-gb-kit); vendor-binjgb.mjs scratch change not run. See dev/20261202-scratch-under-project-tmpdir/02-kits-scratch/findings/orchestrator-notes.md _(2d ago)_
5. `#5.5` ⤴ _carried from 0004_ — Decide: publish (or vendor) @codercowboy/console-kit? A fresh clone of the NES or GB kit can't npm install without the SDK folder beside it. See dev/20261203-nes-kit-port/01-port/findings/questions.md item 1 _(2d ago)_
6. `#5.6` ⤴ _carried from 0004_ — Jason: clear ../itch-io-nes-kit/tmp/safe-to-delete/ (about 1 GB) and retire tmp/nes-kit-copy (about 1 GB) once happy with the port; commit the ported NES kit _(2d ago)_
7. `#5.7` ⤴ _carried from 0004_ — Jason: run the rm commands from the session 0004 cleanup (project tmp/safe-to-delete 544M, $TMPDIR/safe-to-delete/itch-io-console-kit-20261203 128M); kits' own tmp/safe-to-delete optional _(2d ago)_
8. `#5.8` ⤴ _carried from 0004_ — NES and GB kits: adopt the SDK's new scratch audit (src/tests/lib/source-audit.mjs, kit-contract section 17) in their own tests; GB's schema.test.mjs:92 cwd: os.tmpdir() is its one hit. See dev/20261203-gg-kit/02-gg-kit-build/findings/sdk-changes.md _(2d ago)_
9. `#5.9` ⤴ _carried from 0004_ — GG kit follow-ups from its verifier (task #1000 d22): scratch-audit spellings (C3), the kit's modified copy of the SDK test page.mjs and the no-copy test blind spot (C5), SDK Electron save-launch flake (C6), test gaps (C8) _(2d ago)_
10. `#5.10` ⤴ _carried from 0004_ — Jason: review tpm task #1000 (Game Gear kit decisions d1-d24); commit ../itch-io-game-gear-kit and the SDK changes (S1 source-audit, docs) _(2d ago)_
11. `#5.11` Consumer-First Phase 2 train SCAFFOLDED (not started): dev/20261211-consumer-first-phase2/ (00-epic-plan/{epic-plan,punchlist}.md). Makes NES/GB/GG kits installable as npm devDeps into standalone ROM repos. Four-step-per-kit recipe from /Volumes/My Shared Files/claude/itch-io-workspace/handoff.md section 3. _(2d ago)_
12. `#5.12` NES Phase 2 state research DONE: all four steps NOT STARTED on NES; NES pinned to OLD SDK commit 4d8cebea and cannot see Three Roots (node_modules/@jbaker-code/itch-io-console-kit is a plain dir, no --project/projectRoot/external-project.test.mjs). Detail: dev/20261211-consumer-first-phase2/01-nes-state-research/findings/outcome.md _(2d ago)_
13. `#5.13` BLOCKING Jason decision before any Phase 2 conversion: push Three Roots SDK to GitHub (kits install via git+https per handoff) OR have the train install SDK via file:../itch-io-console-kit locally. Claude forbidden from git. _(2d ago)_
14. `#5.14` All 3 kits npm-updated to Three Roots SDK e347b26 (uncommitted lockfile/node_modules changes in each kit await their Phase 2 commit). SDK push is live on GitHub. _(23h ago)_
15. `#5.15` Consumer-First Phase 2 CODE-COMPLETE across NES(110)/GB(151)/GG(130), all verifier-PASS no defects. Each kit uncommitted: package.json+tests+docs Phase 2 edits + regenerated package-lock.json. Jason to: commit each kit; run a real git+https install per kit after pushing each (the one push-gated check). Epic: dev/20261211-consumer-first-phase2/. _(23h ago)_
16. `#5.16` POSSIBLE PHASE 3 (parked, Jason to decide after Phase 2 commit + test-repo adaptation): consumer scaffold + multi-kit layout. VERIFIED by reading source: projectRoot is the single anchor; game/ dist/ tmp/ releases/ all hang off it (src/tools/lib/router-kit.mjs:11, src/kit/load-kit.mjs:38-43, src/build/game-folder.mjs:65-85). Default when kit is in node_modules = process.cwd(), overridable by --project <dir> or CONSOLE_KIT_PROJECT (propagated to child procs, router-kit.mjs:31). So multi-kit-in-one-repo isolation ALREADY WORKS today via --project (each kit its own subfolder). Missing is ergonomics only: (a) an 'npx <kit> init [dir]' scaffold that makes the subfolder + game/ skeleton + starter build-config.json + writes an npm script carrying --project; (b) a documented default subfolder-name convention. Recommendation: do NOT change the default resolution (keep cwd); let scaffold write --project into npm scripts. NOT yet run: a real two-kit-in-one-repo build end to end. _(21h ago)_

## Log
_Newest first._

2026-12-13 15:48: DONE — Delivered paste-ready commits to Jason: per-kit Phase 2 commits for NES/GB/GG (git add -A then commit, deps-move/files-whitelist/tests/docs message, with attribution) AND a commit for THIS SDK repo's staged dev trail (dev/20261211-consumer-first-phase2/** + session-0005 notes; no SDK source changed, sits on top of pushed e347b26). Also answered an npm question: git deps can pin #branch/#tag/#sha (branch pins float, re-resolve via npm update, lockfile freezes the sha); note the workspace's TPM deps (@codercowboy/claude-tpm, jason-code) are file: path deps today, not git, so the branch-pin trick applies only once one is switched to git+https.

2026-12-12 18:36:
🔹 DECISION — Multi-kit-in-one-repo containment is already supported via --project; recommend a scaffold command (ergonomics) over re-architecting the folder contract
why: Jason asked whether several kits in one repo would collide on game/ and dist/ and floated namespacing everything under per-kit subfolders (itch-io-nes-kit/ etc) with an npx install command. Reading the source settles it: projectRoot is the single root that game/ dist/ tmp/ releases/ all derive from (load-kit.mjs:38-43, game-folder.mjs:65-85, router-kit.mjs:11,31), so pointing each kit at its own --project <dir> already isolates it fully, and CONSOLE_KIT_PROJECT propagates to re-spawned routers. The gap is only ergonomic (no scaffold, no default subfolder-name convention). Changing the default resolution to auto-namespace would surprise single-kit users; instead a scaffold writes --project into npm scripts. Parked as punchlist #5.16 until Jason finishes Phase 2 commits + adapts his test repo.

2026-12-12 16:42: DONE — GG Phase 2 (phase 04-gg-convert) COMPLETE, verifier PASS, no defects. 130 unit tests; devDependencies {}; files whitelist; mastersystem.mjs+LICENSE+VERSION+adapter confirmed shipping (npm pack --dry-run + installed copy); tarball smoke PASS (489KB HTML); .gg only (doctor rejects .sms). Orchestrator narrowed 4 (to verify) markers. EPIC CODE-COMPLETE: NES/GB/GG all converted and verifier-PASS. Remaining is Jason-only (commits + push-gated per-kit git+https check).

2026-12-12 16:33: DONE — GB Phase 2 (phase 03-gb-convert) COMPLETE, verifier PASS, no defects. Steps 1-3 (deps move, devDependencies {}, files whitelist, 151 unit tests incl null-safe binjgb check + files assertion + binjgb.wasm existence, consumer-install docs). Verifier: lockfile resync clean (SDK e347b26), build+151 green, 67 md links 0 broken, npm-pack-tarball smoke PASS, binjgb.js/.wasm confirmed in npm pack --dry-run (59 files) AND installed copy, build single wrote 535KB wasm HTML, bare-dir --project 0 ENOENT. Orchestrator narrowed 4 (to verify) markers in GB README/docs/technical/source-layout (kept git+https/CONSOLE_KIT_PROJECT/build all as unverified). All GB changes uncommitted. Detail: 03-gb-convert/findings/{outcome.md,verifier-verdict.md}.

2026-12-12 16:26:
🔹 DECISION — Continuing the train to GB (phase 03) then GG (phase 04) autonomously after NES PASS
why: jbc-train-auto-run grant: Jason's train sign-off covers subsequent phases and I drive to completion without stopping to ask. NES proved the recipe. Jason told me tokens are tight and may ask to halt after a phase (grant point 6); I will keep him informed so he can halt, but will not stall the train to ask permission.

2026-12-12 16:26: DONE — NES Phase 2 (phase 02-nes-convert) COMPLETE, verifier PASS, no kit defects. Steps 1-3 by builder (deps move + files whitelist, 110 unit tests, consumer-install docs reframe), step 4 by verifier (lockfile resync, build+110 green, 76 md links 0 broken, tarball smoke test PASS, bare-dir --project OK). All NES changes uncommitted (await Jason). Orchestrator narrowed one (to verify) marker. Lessons for GB/GG recorded in epic punchlist (file: install only symlinks so smoke test uses npm pack tarball; --game goes after the verb; real git+https install per kit stays Jason-push-gated).

2026-12-12 16:11: DONE — Ran 'npm update @jbaker-code/itch-io-console-kit' in all three downstream kits (NES, Game Boy, Game Gear). All moved from old pinned SDK commit 4d8cebea to the freshly pushed e347b26 (Three Roots); external-project.test.mjs now PRESENT and --project(9)/projectRoot(6) hits in each. Jason's squashed push confirmed live. Each kit's package-lock.json + node_modules are now changed (uncommitted) and must go into that kit's eventual Phase 2 commit.

2026-12-11 12:37: RESEARCH — NES research subagent (Sonnet, read-only) confirmed Gemini handoff Phase 2 is untouched in the NES kit and NES is still bound to the pre-Three-Roots SDK commit 4d8cebea.
